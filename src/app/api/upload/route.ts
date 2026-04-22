/**
 * POST /api/upload
 *
 * Full PDF → flashcard pipeline:
 *  1. Accept multipart/form-data: file (PDF), title
 *  2. Validate file type (PDF only) and size (≤ 10 MB)
 *  3. Extract text from PDF buffer via parsePDF()
 *  4. Create a Deck record in PostgreSQL
 *  5. Chunk the extracted text via chunkText()
 *  6. Concurrently generate Flashcards and Study Guide directly
 *  7. Return { success, deckId, cardCount }
 *
 * userId is hardcoded to "demo-user-001" until authentication is added.
 */

export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { parsePDF, chunkText } from "@/lib/pdfParser";
import { validatePDF, validateDeckTitle } from "@/lib/validation";
import { generateAndSaveFlashcards } from "@/lib/generate";
import { generateStudyGuide } from "@/lib/gemini";

const DEMO_USER_ID = "demo-user-001";
const AVG_CARDS_PER_CHUNK = 10;
const MIN_CHUNK_CHARS = 200;

export async function POST(req: NextRequest) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to parse form data. Send as multipart/form-data." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const titleRaw = formData.get("title");
  const targetCardCountRaw = formData.get("targetCardCount");

  const fileValidation = validatePDF(file);
  if (!fileValidation.valid) {
    return NextResponse.json({ success: false, error: fileValidation.error }, { status: 400 });
  }

  const titleValidation = validateDeckTitle(titleRaw);
  if (!titleValidation.valid) {
    return NextResponse.json({ success: false, error: titleValidation.error }, { status: 400 });
  }

  const pdfFile = file as File;
  const title = (titleRaw as string).trim();
  const targetCardCount = targetCardCountRaw ? parseInt(targetCardCountRaw as string, 10) : 20;
  const originalFilename = pdfFile.name;

  let extractedText: string;
  try {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    extractedText = await parsePDF(buffer);
  } catch (err) {
    console.error("[upload] PDF extraction failed:", err);
    return NextResponse.json(
      { success: false, error: "Failed to extract text from the PDF. The file may be corrupted, encrypted, or image-only." },
      { status: 422 }
    );
  }

  if (!extractedText || extractedText.trim().length < 50) {
    return NextResponse.json(
      { success: false, error: "The PDF appears to contain no readable text. Image-only PDFs are not supported yet." },
      { status: 422 }
    );
  }

  let deck: { id: string; title: string };
  try {
    deck = await prisma.deck.create({
      data: { title, sourceFile: originalFilename, userId: DEMO_USER_ID },
      select: { id: true, title: true },
    });
  } catch (err) {
    console.error("[upload] Failed to create deck:", err);
    return NextResponse.json(
      { success: false, error: "Failed to create deck in database." },
      { status: 500 }
    );
  }

  const rawChunks = chunkText(extractedText);
  const textChunks = rawChunks.filter((c) => c.trim().length >= MIN_CHUNK_CHARS);

  if (textChunks.length === 0) {
    await prisma.deck.delete({ where: { id: deck.id } }).catch(() => {});
    return NextResponse.json(
      { success: false, error: "The PDF text was too short to generate meaningful flashcards." },
      { status: 422 }
    );
  }

  const estimatedCards = textChunks.length * AVG_CARDS_PER_CHUNK;
  let actualCardCount = 0;

  try {
    console.log(`[upload] Generating study guide and flashcards for deck ${deck.id}...`);

    // Run both tasks concurrently
    const [genResult, studyGuideText] = await Promise.all([
      generateAndSaveFlashcards(deck.id, textChunks, deck.title, targetCardCount),
      generateStudyGuide(extractedText, deck.title).catch(err => {
        console.error("[upload] Study guide generation failed, but continuing:", err);
        return "Study guide generation failed. Please try again later.";
      })
    ]);

    if (genResult.success && typeof genResult.cardCount === "number") {
      actualCardCount = genResult.cardCount;
    }

    // Update the deck with the study guide
    await prisma.deck.update({
      where: { id: deck.id },
      data: { studyGuide: studyGuideText },
    });

  } catch (err) {
    console.error(`[upload] Generation failed for deck ${deck.id}:`, err);
  }

  return NextResponse.json({
    success: true,
    deckId: deck.id,
    title: deck.title,
    sourceFile: originalFilename,
    chunkCount: textChunks.length,
    estimatedCards,
    cardCount: actualCardCount,
    message: actualCardCount > 0
      ? `Generated ${actualCardCount} flashcards successfully!`
      : `PDF uploaded. Card generation may still be in progress.`,
  });
}
