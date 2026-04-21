/**
 * POST /api/upload
 *
 * Full PDF → flashcard pipeline:
 *  1. Accept multipart/form-data: file (PDF), title
 *  2. Validate file type (PDF only) and size (≤ 10 MB)
 *  3. Extract text from PDF buffer via parsePDF()
 *  4. Create a Deck record in PostgreSQL
 *  5. Chunk the extracted text via chunkText()
 *  6. AWAIT /api/generate so cards exist before we redirect
 *  7. Return { success, deckId, cardCount }
 *
 * userId is hardcoded to "demo-user-001" until authentication is added.
 */

// Force Node.js runtime — required for pdf-parse (uses fs, Buffer, etc.)
// The default Edge runtime does NOT support these Node.js built-ins.
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { parsePDF, chunkText } from "@/lib/pdfParser";
import { validatePDF, validateDeckTitle } from "@/lib/validation";

// ─── Constants ────────────────────────────────────────────────────────────────

const DEMO_USER_ID = "demo-user-001";
const AVG_CARDS_PER_CHUNK = 10;
/** Minimum chunk length in characters to be worth sending to Gemini */
const MIN_CHUNK_CHARS = 200;

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // ── 1. Parse multipart form data ──────────────────────────────────────────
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

  // ── 2. Validate PDF file ───────────────────────────────────────────────────
  const fileValidation = validatePDF(file);
  if (!fileValidation.valid) {
    return NextResponse.json({ success: false, error: fileValidation.error }, { status: 400 });
  }

  // ── 3. Validate deck title ─────────────────────────────────────────────────
  const titleValidation = validateDeckTitle(titleRaw);
  if (!titleValidation.valid) {
    return NextResponse.json({ success: false, error: titleValidation.error }, { status: 400 });
  }

  const pdfFile = file as File;
  const title = (titleRaw as string).trim();
  const originalFilename = pdfFile.name;

  // ── DIAGNOSTIC: file metadata ───────────────────────────────────────────────
  console.log("--- UPLOAD HIT ---");
  console.log("File name:", originalFilename);
  console.log("File size:", pdfFile.size, "bytes");
  console.log("File type:", pdfFile.type);

  // ── 4. Extract text from PDF ───────────────────────────────────────────────
  let extractedText: string;
  try {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    console.log("Buffer size:", buffer.length, "bytes");
    extractedText = await parsePDF(buffer);
  } catch (err) {
    console.error("[upload] PDF extraction failed:", err);
    return NextResponse.json(
      { success: false, error: "Failed to extract text from the PDF. The file may be corrupted, encrypted, or image-only." },
      { status: 422 }
    );
  }

  // ── DIAGNOSTIC: extracted text ─────────────────────────────────────────────
  console.log("=== EXTRACTED TEXT SAMPLE ===");
  console.log(extractedText.slice(0, 500));
  console.log("Total text length:", extractedText.length);

  if (!extractedText || extractedText.trim().length < 50) {
    console.error("[upload] Extracted text too short:", extractedText.slice(0, 200));
    return NextResponse.json(
      { success: false, error: "The PDF appears to contain no readable text. Image-only PDFs are not supported yet." },
      { status: 422 }
    );
  }

  // ── 5. Create Deck record in PostgreSQL ────────────────────────────────────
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

  console.log(`[upload] Created deck: ${deck.id} — "${deck.title}"`);

  // ── 6. Chunk the extracted text (filter out tiny chunks) ───────────────────
  const rawChunks = chunkText(extractedText);
  const textChunks = rawChunks.filter((c) => c.trim().length >= MIN_CHUNK_CHARS);

  // ── DIAGNOSTIC: chunking results ───────────────────────────────────────────
  console.log("Number of chunks:", textChunks.length);
  console.log("First chunk sample:", textChunks[0]?.slice(0, 300));
  console.log(
    `[upload] Chunking: ${rawChunks.length} raw → ${textChunks.length} valid (≥${MIN_CHUNK_CHARS} chars)`
  );

  if (textChunks.length === 0) {
    console.error("[upload] No valid chunks. First 500 chars of text:", extractedText.slice(0, 500));
    await prisma.deck.delete({ where: { id: deck.id } }).catch(() => {});
    return NextResponse.json(
      { success: false, error: "The PDF text was too short to generate meaningful flashcards." },
      { status: 422 }
    );
  }

  // ── 7. AWAIT card generation — cards must exist before we respond ──────────
  // We use an absolute URL because Next.js API routes cannot call themselves
  // with a relative path in Node.js server context.
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

  const estimatedCards = textChunks.length * AVG_CARDS_PER_CHUNK;
  let actualCardCount = 0;

  try {
    console.log(`[upload] Calling /api/generate with ${textChunks.length} chunks...`);
    const genResponse = await fetch(`${appUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deckId: deck.id, textChunks, deckTitle: deck.title }),
    });

    const genResult = await genResponse.json() as { success: boolean; cardCount?: number; error?: string };
    console.log(`[upload] Generation result:`, genResult);

    if (genResult.success && typeof genResult.cardCount === "number") {
      actualCardCount = genResult.cardCount;
    } else {
      console.warn(`[upload] Generation returned success=false: ${genResult.error ?? "unknown"}`);
    }
  } catch (err) {
    // Generation failed — deck exists but has 0 cards. Log and continue.
    // The user will see 0 cards but can retry by re-uploading.
    console.error(`[upload] Generation fetch failed for deck ${deck.id}:`, err);
  }

  // ── 8. Respond ─────────────────────────────────────────────────────────────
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
