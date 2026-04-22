/**
 * /api/decks/[id]
 *
 * GET    — Fetch a single deck with its stats
 * PATCH  — Update deck title / description
 * DELETE — Delete a deck and all its cards (cascade handled by DB)
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateDeckTitle, validateDeckDescription } from "@/lib/validation";

export const dynamic = "force-dynamic";

// ─── Shared: resolve & verify deck ───────────────────────────────────────────

async function getDeckOrError(id: string) {
  const deck = await prisma.deck.findUnique({ where: { id } });
  return deck;
}

// ─── GET /api/decks/[id] ──────────────────────────────────────────────────────

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const now = new Date();

  try {
    const deck = await prisma.deck.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        sourceFile: true,
        studyGuide: true,
        totalCards: true,
        masteredCards: true,
        createdAt: true,
        updatedAt: true,
        cards: {
          where: { nextReviewDate: { lte: now } },
          select: { id: true },
        },
        _count: { select: { cards: true } },
      },
    });

    if (!deck) {
      return NextResponse.json(
        { success: false, error: `Deck "${id}" not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      deck: {
        id: deck.id,
        title: deck.title,
        description: deck.description,
        sourceFile: deck.sourceFile,
        studyGuide: deck.studyGuide,
        totalCards: deck.totalCards,
        masteredCards: deck.masteredCards,
        cardsDueToday: deck.cards.length,
        createdAt: deck.createdAt,
        updatedAt: deck.updatedAt,
      },
    });
  } catch (err) {
    console.error(`[GET /api/decks/${id}]`, err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch deck." },
      { status: 500 }
    );
  }
}

// ─── PATCH /api/decks/[id] ────────────────────────────────────────────────────

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const deck = await getDeckOrError(id);
  if (!deck) {
    return NextResponse.json(
      { success: false, error: `Deck "${id}" not found.` },
      { status: 404 }
    );
  }

  let body: { title?: unknown; description?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON in request body." },
      { status: 400 }
    );
  }

  // At least one field must be provided
  if (body.title === undefined && body.description === undefined) {
    return NextResponse.json(
      { success: false, error: "Provide at least one field to update: title or description." },
      { status: 400 }
    );
  }

  // Validate whichever fields were supplied
  if (body.title !== undefined) {
    const v = validateDeckTitle(body.title);
    if (!v.valid) return NextResponse.json({ success: false, error: v.error }, { status: 400 });
  }

  if (body.description !== undefined) {
    const v = validateDeckDescription(body.description);
    if (!v.valid) return NextResponse.json({ success: false, error: v.error }, { status: 400 });
  }

  try {
    const updated = await prisma.deck.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: (body.title as string).trim() }),
        ...(body.description !== undefined && {
          description:
            typeof body.description === "string" && body.description.trim()
              ? body.description.trim()
              : null,
        }),
      },
    });

    return NextResponse.json({ success: true, deck: updated });
  } catch (err) {
    console.error(`[PATCH /api/decks/${id}]`, err);
    return NextResponse.json(
      { success: false, error: "Failed to update deck." },
      { status: 500 }
    );
  }
}

// ─── DELETE /api/decks/[id] ───────────────────────────────────────────────────

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const deck = await getDeckOrError(id);
  if (!deck) {
    return NextResponse.json(
      { success: false, error: `Deck "${id}" not found.` },
      { status: 404 }
    );
  }

  try {
    // Cards are cascade-deleted by the DB (onDelete: Cascade in schema)
    await prisma.deck.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: `Deck "${deck.title}" and all its cards have been deleted.`,
    });
  } catch (err) {
    console.error(`[DELETE /api/decks/${id}]`, err);
    return NextResponse.json(
      { success: false, error: "Failed to delete deck." },
      { status: 500 }
    );
  }
}
