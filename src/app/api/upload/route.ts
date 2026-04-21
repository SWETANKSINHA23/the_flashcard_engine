/**
 * POST /api/upload
 *
 * Full PDF → flashcard pipeline:
 *  1. Accept multipart/form-data: file (PDF), title, userId (optional)
 *  2. Validate file type (PDF only) and size (≤ 10 MB)
 *  3. Extract text from PDF buffer via parsePDF()
 *  4. Create a Deck record in PostgreSQL
 *  5. Chunk the extracted text via chunkText()
 *  6. POST chunks to /api/generate to trigger Gemini card generation
 *  7. Return { success, deckId, title, estimatedCards }
 *
 * userId is hardcoded to "demo-user-001" until authentication is added.
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { parsePDF, chunkText } from "@/lib/pdfParser";
import { validatePDF, validateDeckTitle } from "@/lib/validation";

// ─── Constants ────────────────────────────────────────────────────────────────

/** Hardcoded until auth is wired up */
const DEMO_USER_ID = "demo-user-001";

/** Approximate cards Gemini generates per text chunk (used for estimatedCards) */
const AVG_CARDS_PER_CHUNK = 10;

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // ── 1. Parse multipart form data ───────────────────────────────────────────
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
    return NextResponse.json(
      { success: false, error: fileValidation.error },
      { status: 400 }
    );
  }

  // ── 3. Validate deck title ─────────────────────────────────────────────────
  const titleValidation = validateDeckTitle(titleRaw);
  if (!titleValidation.valid) {
    return NextResponse.json(
      { success: false, error: titleValidation.error },
      { status: 400 }
    );
  }

  const pdfFile = file as File;
  const title = (titleRaw as string).trim();
  const originalFilename = pdfFile.name;

  console.log(
    `[upload] Processing "${originalFilename}" (${(pdfFile.size / 1024).toFixed(1)} KB) → deck: "${title}"`
  );

  // ── 4. Extract text from PDF ───────────────────────────────────────────────
  let extractedText: string;
  try {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    extractedText = await parsePDF(buffer);
  } catch (err) {
    console.error("[upload] PDF extraction failed:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to extract text from the PDF. The file may be corrupted, encrypted, or image-only.",
      },
      { status: 422 }
    );
  }

  if (!extractedText || extractedText.trim().length < 50) {
    return NextResponse.json(
      {
        success: false,
        error: "The PDF appears to contain no readable text. Image-only PDFs are not supported yet.",
      },
      { status: 422 }
    );
  }

  // ── 5. Create Deck record in PostgreSQL ────────────────────────────────────
  let deck: { id: string; title: string };
  try {
    deck = await prisma.deck.create({
      data: {
        title,
        sourceFile: originalFilename,
        userId: DEMO_USER_ID,
      },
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

  // ── 6. Chunk the extracted text ────────────────────────────────────────────
  const textChunks = chunkText(extractedText);
  console.log(`[upload] Split into ${textChunks.length} chunk(s)`);

  if (textChunks.length === 0) {
    // Text was too short to chunk — clean up and return error
    await prisma.deck.delete({ where: { id: deck.id } }).catch(() => {});
    return NextResponse.json(
      { success: false, error: "The PDF text was too short to generate meaningful flashcards." },
      { status: 422 }
    );
  }

  // ── 7. Trigger card generation (fire-and-forget style response) ────────────
  // Derive the correct base URL for server-to-server calls:
  //   - VERCEL_URL is set automatically by Vercel in all deployments
  //   - NEXT_PUBLIC_APP_URL is a manual override (useful for custom domains)
  //   - Fallback to localhost for local dev
  const appUrl = process.env.NEXT_PUBLIC_APP_URL
    ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

  const estimatedCards = textChunks.length * AVG_CARDS_PER_CHUNK;

  // Kick off generation without awaiting — catch errors silently so the
  // upload response is never blocked by a Gemini failure
  void fetch(`${appUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deckId: deck.id,
      textChunks,
      deckTitle: deck.title,
    }),
  }).catch((err) => {
    console.error(`[upload] Background generation failed for deck ${deck.id}:`, err);
  });

  // ── 8. Respond immediately ─────────────────────────────────────────────────
  return NextResponse.json({
    success: true,
    deckId: deck.id,
    title: deck.title,
    sourceFile: originalFilename,
    chunkCount: textChunks.length,
    estimatedCards,
    message: `PDF uploaded. Generating ~${estimatedCards} flashcards in the background.`,
  });
}
