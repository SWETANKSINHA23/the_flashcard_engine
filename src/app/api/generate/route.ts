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
 *   { success: true, cardCount: number, cards: Card[] }
 *
 * Error responses:
 *   400 — missing/invalid request body
 *   404 — deck not found
 *   500 — internal error
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateFlashcards, FlashcardPair } from "@/lib/gemini";

// ─── Constants ────────────────────────────────────────────────────────────────

/** Delay between Gemini API calls to respect rate limits (ms) */
const RATE_LIMIT_DELAY_MS = 500;

/** Similarity threshold for deduplication (Jaccard on trigrams, 0–1) */
const DEDUP_THRESHOLD = 0.75;

// ─── Rate Limiting Note ───────────────────────────────────────────────────────
//
// CURRENT: Basic sequential delay (RATE_LIMIT_DELAY_MS) between Gemini calls.
// This prevents hitting Gemini's per-minute quota on large PDFs.
//
// FOR PRODUCTION SCALING — add Upstash Redis rate limiting:
//
//   npm install @upstash/ratelimit @upstash/redis
//
//   import { Ratelimit } from "@upstash/ratelimit";
//   import { Redis } from "@upstash/redis";
//
//   const ratelimit = new Ratelimit({
//     redis: Redis.fromEnv(),
//     limiter: Ratelimit.slidingWindow(10, "1 m"),  // 10 req/min per IP
//   });
//
//   const { success } = await ratelimit.limit(req.ip ?? "anonymous");
//   if (!success) return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
//
// Add UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN to .env.local and Vercel.


// ─── Deduplication ────────────────────────────────────────────────────────────

/**
 * Builds a set of character trigrams from a string (lowercased, normalised).
 * Used for fast fuzzy similarity without external deps.
 */
function trigrams(str: string): Set<string> {
  const s = str.toLowerCase().replace(/\s+/g, " ").trim();
  const result = new Set<string>();
  for (let i = 0; i < s.length - 2; i++) {
    result.add(s.slice(i, i + 3));
  }
  return result;
}

/**
 * Jaccard similarity between two trigram sets (0 = completely different, 1 = identical).
 */
function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  const intersection = Array.from(a).filter((t) => b.has(t)).length;
  return intersection / (a.size + b.size - intersection);
}

/**
 * Removes near-duplicate flashcards using trigram Jaccard similarity on questions.
 * Keeps the first occurrence when two questions exceed the threshold.
 */
function deduplicateCards(cards: FlashcardPair[]): FlashcardPair[] {
  const unique: FlashcardPair[] = [];
  const trigramCache: Set<string>[] = [];

  for (const card of cards) {
    const tg = trigrams(card.question);
    const isDuplicate = trigramCache.some(
      (existing) => jaccardSimilarity(existing, tg) >= DEDUP_THRESHOLD
    );
    if (!isDuplicate) {
      unique.push(card);
      trigramCache.push(tg);
    }
  }

  return unique;
}

// ─── Delay Utility ────────────────────────────────────────────────────────────

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    typeof deckId !== "string" ||
    !deckId.trim() ||
    !Array.isArray(textChunks) ||
    textChunks.length === 0 ||
    typeof deckTitle !== "string" ||
    !deckTitle.trim()
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Request body must contain: deckId (string), textChunks (string[]), deckTitle (string)",
      },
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

  // ── 3. Call Gemini for each chunk ──────────────────────────────────────────
  console.log(
    `[generate] Processing ${chunks.length} chunk(s) for deck "${deckTitle}" (${deckId})`
  );

  const allPairs: FlashcardPair[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    console.log(`[generate] Chunk ${i + 1}/${chunks.length} — ${chunk.split(" ").length} words`);

    try {
      const pairs = await generateFlashcards(chunk, deckTitle);
      console.log(`[generate]   ✓ Got ${pairs.length} cards from Gemini`);
      allPairs.push(...pairs);
    } catch (err) {
      // Log but don't crash — skip this chunk and continue
      console.error(`[generate]   ✗ Chunk ${i + 1} failed:`, (err as Error).message);
    }

    // Rate-limit delay between calls (skip after the last chunk)
    if (i < chunks.length - 1) {
      await delay(RATE_LIMIT_DELAY_MS);
    }
  }

  if (allPairs.length === 0) {
    return NextResponse.json(
      {
        success: false,
        error: "Gemini returned no valid flashcards for any chunk",
      },
      { status: 500 }
    );
  }

  // ── 4. Deduplicate ─────────────────────────────────────────────────────────
  const dedupedPairs = deduplicateCards(allPairs);
  console.log(
    `[generate] Deduplication: ${allPairs.length} → ${dedupedPairs.length} unique cards`
  );

  // ── 5. Persist cards to PostgreSQL ─────────────────────────────────────────
  const createdCards = await prisma.$transaction(async (tx) => {
    // Insert all cards
    const cards = await Promise.all(
      dedupedPairs.map((pair) =>
        tx.card.create({
          data: {
            deckId,
            question: pair.question,
            answer: pair.answer,
            // SM-2 defaults applied by schema: easinessFactor=2.5, interval=1, etc.
          },
        })
      )
    );

    // Update deck's totalCards counter
    await tx.deck.update({
      where: { id: deckId },
      data: { totalCards: { increment: cards.length } },
    });

    return cards;
  });

  console.log(`[generate] ✅ Saved ${createdCards.length} cards to DB`);

  // ── 6. Respond ─────────────────────────────────────────────────────────────
  return NextResponse.json({
    success: true,
    cardCount: createdCards.length,
    cards: createdCards,
  });
}
