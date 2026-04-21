/**
 * POST /api/study/session/start
 *
 * Begins a study session for a given deck.
 * Returns up to 20 cards that are due for review today, shuffled.
 *
 * Request body: { deckId: string }
 *
 * Response:
 *   {
 *     success: true,
 *     sessionCards: Card[],   ← shuffled, max 20
 *     totalDue: number,       ← total due cards in deck (before limit)
 *     deckTitle: string,
 *   }
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const MAX_CARDS_PER_SESSION = 20;

// ─── Fisher-Yates shuffle (in-place) ─────────────────────────────────────────
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function POST(req: NextRequest) {
  // ── Parse body ─────────────────────────────────────────────────────────────
  let body: { deckId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON in request body." },
      { status: 400 }
    );
  }

  const { deckId } = body;
  if (typeof deckId !== "string" || !deckId.trim()) {
    return NextResponse.json(
      { success: false, error: "deckId is required." },
      { status: 400 }
    );
  }

  // ── Verify deck exists ─────────────────────────────────────────────────────
  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
    select: { id: true, title: true },
  });

  if (!deck) {
    return NextResponse.json(
      { success: false, error: `Deck "${deckId}" not found.` },
      { status: 404 }
    );
  }

  // ── Fetch cards due for review ─────────────────────────────────────────────
  const now = new Date();

  const dueCards = await prisma.card.findMany({
    where: {
      deckId,
      nextReviewDate: { lte: now },
    },
    orderBy: { nextReviewDate: "asc" },  // most overdue first (before shuffle)
    select: {
      id: true,
      question: true,
      answer: true,
      deckId: true,
      status: true,
      easinessFactor: true,
      interval: true,
      repetitions: true,
      nextReviewDate: true,
      lastReviewedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const totalDue = dueCards.length;

  // ── Shuffle and cap at session limit ──────────────────────────────────────
  const sessionCards = shuffle(dueCards).slice(0, MAX_CARDS_PER_SESSION);

  return NextResponse.json({
    success: true,
    deckTitle: deck.title,
    sessionCards,
    totalDue,
    sessionSize: sessionCards.length,
    message:
      totalDue === 0
        ? "No cards due for review — come back later!"
        : `${sessionCards.length} card${sessionCards.length === 1 ? "" : "s"} ready for review.`,
  });
}
