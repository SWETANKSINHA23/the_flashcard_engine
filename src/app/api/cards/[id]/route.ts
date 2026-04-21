/**
 * /api/cards/[id]
 *
 * PATCH  — Update a card's question and/or answer content
 * DELETE — Delete a single card (and decrement deck.totalCards)
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// ─── Shared: resolve & verify card ───────────────────────────────────────────

async function getCardOrError(id: string) {
  return prisma.card.findUnique({
    where: { id },
    select: { id: true, deckId: true, question: true, answer: true },
  });
}

// ─── PATCH /api/cards/[id] ────────────────────────────────────────────────────

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const card = await getCardOrError(id);
  if (!card) {
    return NextResponse.json(
      { success: false, error: `Card "${id}" not found.` },
      { status: 404 }
    );
  }

  let body: { question?: unknown; answer?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON in request body." },
      { status: 400 }
    );
  }

  if (body.question === undefined && body.answer === undefined) {
    return NextResponse.json(
      { success: false, error: "Provide at least one field to update: question or answer." },
      { status: 400 }
    );
  }

  // Validate question
  if (body.question !== undefined) {
    if (typeof body.question !== "string" || body.question.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "question must be a non-empty string." },
        { status: 400 }
      );
    }
  }

  // Validate answer
  if (body.answer !== undefined) {
    if (typeof body.answer !== "string" || body.answer.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "answer must be a non-empty string." },
        { status: 400 }
      );
    }
  }

  try {
    const updated = await prisma.card.update({
      where: { id },
      data: {
        ...(body.question !== undefined && { question: (body.question as string).trim() }),
        ...(body.answer !== undefined && { answer: (body.answer as string).trim() }),
      },
    });

    return NextResponse.json({ success: true, card: updated });
  } catch (err) {
    console.error(`[PATCH /api/cards/${id}]`, err);
    return NextResponse.json(
      { success: false, error: "Failed to update card." },
      { status: 500 }
    );
  }
}

// ─── DELETE /api/cards/[id] ───────────────────────────────────────────────────

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const card = await getCardOrError(id);
  if (!card) {
    return NextResponse.json(
      { success: false, error: `Card "${id}" not found.` },
      { status: 404 }
    );
  }

  try {
    await prisma.$transaction([
      // Delete the card
      prisma.card.delete({ where: { id } }),
      // Decrement totalCards on the parent deck (floor at 0)
      prisma.deck.update({
        where: { id: card.deckId },
        data: { totalCards: { decrement: 1 } },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Card deleted.`,
      deletedId: id,
    });
  } catch (err) {
    console.error(`[DELETE /api/cards/${id}]`, err);
    return NextResponse.json(
      { success: false, error: "Failed to delete card." },
      { status: 500 }
    );
  }
}
