/**
 * /api/cards
 *
 * GET  ?deckId=xxx — Fetch all cards for a deck (with SM-2 fields + status)
 * POST            — Create a card manually for a deck
 *
 * Note: PATCH and DELETE for individual cards live in /api/cards/[id]/route.ts
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

// ─── GET /api/cards?deckId=xxx ────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const deckId = searchParams.get("deckId");

  if (!deckId || !deckId.trim()) {
    return NextResponse.json(
      { success: false, error: "Missing required query parameter: deckId" },
      { status: 400 }
    );
  }

  // Verify deck exists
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

  try {
    const cards = await prisma.card.findMany({
      where: { deckId },
      orderBy: [
        { nextReviewDate: "asc" },
        { createdAt: "asc" },
      ],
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

    return NextResponse.json({
      success: true,
      deckTitle: deck.title,
      cardCount: cards.length,
      cards,
    });
  } catch (err) {
    console.error("[GET /api/cards] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch cards." },
      { status: 500 }
    );
  }
}

// ─── POST /api/cards ──────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  let body: { deckId?: unknown; question?: unknown; answer?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON in request body." },
      { status: 400 }
    );
  }

  const { deckId, question, answer } = body;

  if (typeof deckId !== "string" || !deckId.trim()) {
    return NextResponse.json({ success: false, error: "deckId is required." }, { status: 400 });
  }
  if (typeof question !== "string" || !question.trim()) {
    return NextResponse.json({ success: false, error: "question must be a non-empty string." }, { status: 400 });
  }
  if (typeof answer !== "string" || !answer.trim()) {
    return NextResponse.json({ success: false, error: "answer must be a non-empty string." }, { status: 400 });
  }

  const deck = await prisma.deck.findUnique({ where: { id: deckId } });
  if (!deck) {
    return NextResponse.json({ success: false, error: `Deck "${deckId}" not found.` }, { status: 404 });
  }

  try {
    const [card] = await prisma.$transaction([
      prisma.card.create({
        data: { deckId, question: question.trim(), answer: answer.trim() },
      }),
      prisma.deck.update({
        where: { id: deckId },
        data: { totalCards: { increment: 1 } },
      }),
    ]);

    return NextResponse.json({ success: true, card }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/cards] Error:", err);
    return NextResponse.json({ success: false, error: "Failed to create card." }, { status: 500 });
  }
}
