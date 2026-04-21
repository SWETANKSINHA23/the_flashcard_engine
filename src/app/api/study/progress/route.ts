/**
 * GET /api/study/progress?deckId=xxx
 *
 * Returns learning progress statistics for a deck.
 *
 * Response:
 *   {
 *     success: true,
 *     deckId: string,
 *     deckTitle: string,
 *     totalCards: number,
 *     newCards: number,
 *     learningCards: number,
 *     reviewCards: number,
 *     masteredCards: number,
 *     dueToday: number,
 *     masteryPercent: number,    ← 0–100
 *     streak: number,            ← consecutive days with at least 1 review
 *   }
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { CardStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const deckId = searchParams.get("deckId");

  if (!deckId || !deckId.trim()) {
    return NextResponse.json(
      { success: false, error: "Missing required query parameter: deckId" },
      { status: 400 }
    );
  }

  // ── Verify deck ────────────────────────────────────────────────────────────
  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
    select: { id: true, title: true, userId: true },
  });

  if (!deck) {
    return NextResponse.json(
      { success: false, error: `Deck "${deckId}" not found.` },
      { status: 404 }
    );
  }

  const now = new Date();

  // ── Run aggregation queries in parallel ───────────────────────────────────
  const [statusCounts, dueToday] = await Promise.all([
    // Count cards by status in a single grouped query
    prisma.card.groupBy({
      by: ["status"],
      where: { deckId },
      _count: { id: true },
    }),
    // Count cards due for review right now
    prisma.card.count({
      where: {
        deckId,
        nextReviewDate: { lte: now },
      },
    }),
  ]);

  // Build a status → count map (fill missing statuses with 0)
  const countByStatus: Record<CardStatus, number> = {
    [CardStatus.NEW]:      0,
    [CardStatus.LEARNING]: 0,
    [CardStatus.REVIEW]:   0,
    [CardStatus.MASTERED]: 0,
  };

  let totalCards = 0;
  for (const group of statusCounts) {
    countByStatus[group.status] = group._count.id;
    totalCards += group._count.id;
  }

  // ── Compute study streak ───────────────────────────────────────────────────
  // A "day" is counted if the user reviewed at least one card in that deck.
  // We walk backwards from today counting consecutive days with activity.
  const streak = await computeStreak(deck.userId, deckId);

  // ── Compute mastery % ─────────────────────────────────────────────────────
  const masteryPercent =
    totalCards > 0
      ? Math.round((countByStatus[CardStatus.MASTERED] / totalCards) * 100)
      : 0;

  return NextResponse.json({
    success: true,
    deckId,
    deckTitle: deck.title,
    totalCards,
    newCards:      countByStatus[CardStatus.NEW],
    learningCards: countByStatus[CardStatus.LEARNING],
    reviewCards:   countByStatus[CardStatus.REVIEW],
    masteredCards: countByStatus[CardStatus.MASTERED],
    dueToday,
    masteryPercent,
    streak,
  });
}

// ─── Streak Computation ───────────────────────────────────────────────────────

/**
 * Counts the number of consecutive calendar days (ending today) on which
 * the user reviewed at least one card in the given deck.
 *
 * Uses the lastReviewedAt field — a card was "reviewed on day X" if any card
 * in this deck has lastReviewedAt between X 00:00:00 and X 23:59:59.
 *
 * Caps at 365 days to prevent unbounded DB scans.
 */
async function computeStreak(
  _userId: string,
  deckId: string
): Promise<number> {
  const MAX_LOOKBACK_DAYS = 365;

  // Fetch distinct review dates for this deck
  const reviewedCards = await prisma.card.findMany({
    where: {
      deckId,
      lastReviewedAt: { not: null },
    },
    select: { lastReviewedAt: true },
    orderBy: { lastReviewedAt: "desc" },
  });

  if (reviewedCards.length === 0) return 0;

  // Build a Set of "YYYY-MM-DD" strings for days with at least one review
  const reviewedDays = new Set<string>();
  for (const card of reviewedCards) {
    if (card.lastReviewedAt) {
      reviewedDays.add(toDateString(card.lastReviewedAt));
    }
  }

  // Walk backwards from today counting consecutive days
  const today = toDateString(new Date());
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  for (let i = 0; i < MAX_LOOKBACK_DAYS; i++) {
    const dayStr = toDateString(cursor);

    // If no activity on this day, break the streak
    if (!reviewedDays.has(dayStr)) {
      // Allow streak to start from yesterday even if today isn't done yet
      if (i === 0 && dayStr === today) {
        cursor.setDate(cursor.getDate() - 1);
        continue;
      }
      break;
    }

    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

/** Formats a Date as "YYYY-MM-DD" in local time. */
function toDateString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
