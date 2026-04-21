/**
 * POST /api/study/session/answer
 *
 * Submits a quality grade for a single card review and applies SM-2.
 *
 * Request body:
 *   {
 *     cardId:    string   — the card being reviewed
 *     quality:   number   — SM-2 grade: 0 (blackout) … 5 (perfect)
 *     sessionId? string   — optional, for future session tracking
 *   }
 *
 * Response:
 *   {
 *     success: true,
 *     updatedCard: Card,
 *     nextReviewDate: string (ISO),
 *     isCorrect: boolean,
 *     message: string,
 *   }
 *
 * Side effects:
 *   - Updates card's SM-2 fields + status in DB
 *   - Recalculates deck.masteredCards count via DB aggregation
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { calculateSM2 } from "@/lib/sm2";
import { CardStatus } from "@prisma/client";

// ─── Human-readable feedback messages per quality ─────────────────────────────
const QUALITY_MESSAGES: Record<number, string> = {
  0: "Don't worry — you'll see this card again very soon.",
  1: "Keep going — repetition is the key to memory.",
  2: "Almost! A little more practice and you'll have it.",
  3: "Good effort! You got it with some work.",
  4: "Nice work! Solid recall.",
  5: "Perfect! This card is well on its way to long-term memory.",
};

export async function POST(req: NextRequest) {
  // ── Parse & validate body ──────────────────────────────────────────────────
  let body: { cardId?: unknown; quality?: unknown; sessionId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON in request body." },
      { status: 400 }
    );
  }

  const { cardId, quality } = body;

  if (typeof cardId !== "string" || !cardId.trim()) {
    return NextResponse.json(
      { success: false, error: "cardId is required." },
      { status: 400 }
    );
  }

  if (
    typeof quality !== "number" ||
    !Number.isInteger(quality) ||
    quality < 0 ||
    quality > 5
  ) {
    return NextResponse.json(
      { success: false, error: "quality must be an integer between 0 and 5." },
      { status: 400 }
    );
  }

  // ── Fetch the current card ─────────────────────────────────────────────────
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    select: {
      id: true,
      deckId: true,
      easinessFactor: true,
      interval: true,
      repetitions: true,
      status: true,
    },
  });

  if (!card) {
    return NextResponse.json(
      { success: false, error: `Card "${cardId}" not found.` },
      { status: 404 }
    );
  }

  // ── Run SM-2 ───────────────────────────────────────────────────────────────
  let sm2Result;
  try {
    sm2Result = calculateSM2({
      easinessFactor: card.easinessFactor,
      interval: card.interval,
      repetitions: card.repetitions,
      quality,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: `SM-2 error: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  const isCorrect = quality >= 3;

  // ── Persist updated card state + recount masteredCards atomically ─────────
  const [updatedCard] = await prisma.$transaction(async (tx) => {
    // Update the card
    const updated = await tx.card.update({
      where: { id: cardId },
      data: {
        easinessFactor: sm2Result.easinessFactor,
        interval:       sm2Result.interval,
        repetitions:    sm2Result.repetitions,
        nextReviewDate: sm2Result.nextReviewDate,
        lastReviewedAt: new Date(),
        status:         sm2Result.status,
      },
    });

    // Recount mastered cards for this deck from the source of truth
    const masteredCount = await tx.card.count({
      where: {
        deckId: card.deckId,
        status: CardStatus.MASTERED,
      },
    });

    await tx.deck.update({
      where: { id: card.deckId },
      data: { masteredCards: masteredCount },
    });

    return [updated];
  });

  // ── Build response message ─────────────────────────────────────────────────
  const message = QUALITY_MESSAGES[quality] ?? "Card reviewed.";

  const nextReviewLabel =
    sm2Result.interval === 1
      ? "tomorrow"
      : `in ${sm2Result.interval} days`;

  return NextResponse.json({
    success: true,
    updatedCard,
    nextReviewDate: sm2Result.nextReviewDate.toISOString(),
    nextReviewLabel,
    isCorrect,
    newStatus: sm2Result.status,
    newInterval: sm2Result.interval,
    newRepetitions: sm2Result.repetitions,
    newEasinessFactor: sm2Result.easinessFactor,
    message,
  });
}
