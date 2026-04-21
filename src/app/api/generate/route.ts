/**
 * POST /api/generate
 *
 * Generates AI flashcards from pre-chunked text using Gemini 1.5 Flash,
 * deduplicates the results, persists them to PostgreSQL, and updates the
 * deck's totalCards counter.
 *
 * ⚠️  SERVER-SIDE ONLY — uses GEMINI_API_KEY secret, never runs in browser.
 *
 * Request body:
 *   {
 *     deckId:     string      — the target deck's ID (must exist in DB)
 *     textChunks: string[]    — array of ~800-word text chunks from pdfParser
 *     deckTitle:  string      — deck title, sent to Gemini as context
 *   }
 *
 * Response:
 *   { success: true, cardCount: number }
 *
 * Error responses:
 *   400 — missing/invalid request body
 *   404 — deck not found
 *   500 — internal error
 */

// Force Node.js runtime — Gemini SDK and Prisma require Node.js APIs
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateFlashcards, FlashcardPair } from "@/lib/gemini";

// ─── Rate Limiting Note ───────────────────────────────────────────────────────
//
// CURRENT: 800ms sequential delay between Gemini calls to avoid quota limits.
//
// FOR PRODUCTION SCALING — add Upstash Redis rate limiting:
//   npm install @upstash/ratelimit @upstash/redis
//   const ratelimit = new Ratelimit({ redis: Redis.fromEnv(),
//     limiter: Ratelimit.slidingWindow(10, "1 m") });
//   const { success } = await ratelimit.limit(req.ip ?? "anonymous");
//   if (!success) return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
//   Add UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN to .env.local and Vercel.

// ─── Deduplication ────────────────────────────────────────────────────────────

function deduplicateCards(cards: FlashcardPair[]): FlashcardPair[] {
  const seen = new Set<string>();
  return cards.filter((card) => {
    // Key = first 60 chars of lowercased question (fast prefix dedup)
    const key = card.question.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // ── 1. Parse & validate request body ──────────────────────────────────────
  let body: { deckId?: unknown; textChunks?: unknown; deckTitle?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON in request body" },
      { status: 400 }
    );
  }

  const { deckId, textChunks, deckTitle } = body;

  if (
    typeof deckId !== "string" || !deckId.trim() ||
    !Array.isArray(textChunks) || textChunks.length === 0 ||
    typeof deckTitle !== "string" || !deckTitle.trim()
  ) {
    return NextResponse.json(
      { success: false, error: "Request body must contain: deckId (string), textChunks (string[]), deckTitle (string)" },
      { status: 400 }
    );
  }

  const chunks = (textChunks as unknown[]).filter(
    (c): c is string => typeof c === "string" && c.trim().length > 0
  );

  if (chunks.length === 0) {
    return NextResponse.json(
      { success: false, error: "textChunks must contain at least one non-empty string" },
      { status: 400 }
    );
  }

  // ── 2. Verify deck exists ──────────────────────────────────────────────────
  const deck = await prisma.deck.findUnique({ where: { id: deckId } });
  if (!deck) {
    return NextResponse.json(
      { success: false, error: `Deck with id "${deckId}" not found` },
      { status: 404 }
    );
  }

  // ── 3. Call Gemini for each chunk (fault-tolerant) ─────────────────────────
  console.log(`[generate] Route received ${chunks.length} chunk(s) for deck "${deckTitle}" (${deckId})`);
  console.log(`[generate] First chunk sample: ${chunks[0]?.slice(0, 200)}`);

  const allPairs: FlashcardPair[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    console.log(`[generate] Processing chunk ${i + 1} of ${chunks.length} (${chunk.split(" ").length} words)`);

    try {
      const pairs = await generateFlashcards(chunk, deckTitle);

      if (pairs && pairs.length > 0) {
        allPairs.push(...pairs);
        console.log(`[generate] ✓ Chunk ${i + 1} → ${pairs.length} cards`);
      } else {
        console.warn(`[generate] ✗ Chunk ${i + 1} returned 0 cards`);
      }
    } catch (err) {
      // Log but don't crash — skip this chunk and continue
      console.error(`[generate] ✗ Chunk ${i + 1} failed:`, (err as Error).message);
    }

    // Rate-limit buffer between Gemini calls (skip after last chunk)
    if (i < chunks.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }

  console.log(`[generate] Total cards generated across all chunks: ${allPairs.length}`);

  if (allPairs.length === 0) {
    console.error("[generate] No cards generated. Check GEMINI_API_KEY and Gemini quota.");
    return NextResponse.json(
      { success: false, error: "Gemini returned no valid flashcards for any chunk. Check API key and quota." },
      { status: 500 }
    );
  }

  // ── 4. Deduplicate ─────────────────────────────────────────────────────────
  const uniqueCards = deduplicateCards(allPairs);
  console.log(`[generate] Deduplication: ${allPairs.length} → ${uniqueCards.length} unique cards`);

  // ── 5. Persist cards + update deck counter ─────────────────────────────────
  try {
    await prisma.$transaction([
      prisma.card.createMany({
        data: uniqueCards.map((card) => ({
          deckId,
          question: card.question,
          answer: card.answer,
          // SM-2 defaults: easinessFactor=2.5, interval=1, nextReviewDate=now()
        })),
        skipDuplicates: true,
      }),
      prisma.deck.update({
        where: { id: deckId },
        data: { totalCards: uniqueCards.length },
      }),
    ]);

    console.log(`[generate] ✅ Saved ${uniqueCards.length} cards to DB for deck ${deckId}`);
  } catch (err) {
    console.error("[generate] DB write failed:", err);
    return NextResponse.json(
      { success: false, error: "Failed to save cards to database." },
      { status: 500 }
    );
  }

  // ── 6. Respond ─────────────────────────────────────────────────────────────
  return NextResponse.json({
    success: true,
    cardCount: uniqueCards.length,
  });
}
