/**
 * /api/decks
 *
 * GET  — List all decks for the demo user, enriched with cardsDueToday count
 * POST — Create a new empty deck (for manual card entry)
 *
 * userId is hardcoded to "demo-user-001" until auth is added.
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateDeckTitle, validateDeckDescription } from "@/lib/validation";

export const dynamic = "force-dynamic";

const DEMO_USER_ID = "demo-user-001";

// ─── GET /api/decks ───────────────────────────────────────────────────────────

export async function GET(_req: NextRequest) {
  try {
    const now = new Date();

    // Fetch all decks for the demo user
    const decks = await prisma.deck.findMany({
      where: { userId: DEMO_USER_ID },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        sourceFile: true,
        totalCards: true,
        masteredCards: true,
        createdAt: true,
        updatedAt: true,
        // Count cards due for review today
        _count: {
          select: {
            cards: true,
          },
        },
        cards: {
          where: {
            nextReviewDate: { lte: now },
          },
          select: { id: true },
        },
      },
    });

    // Shape the response — compute cardsDueToday from the filtered cards array
    const decksWithStats = decks.map((deck) => ({
      id: deck.id,
      title: deck.title,
      description: deck.description,
      sourceFile: deck.sourceFile,
      totalCards: deck.totalCards,
      masteredCards: deck.masteredCards,
      cardsDueToday: deck.cards.length,
      createdAt: deck.createdAt,
      updatedAt: deck.updatedAt,
    }));

    return NextResponse.json({ success: true, decks: decksWithStats });
  } catch (err) {
    console.error("[GET /api/decks] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch decks." },
      { status: 500 }
    );
  }
}

// ─── POST /api/decks ──────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // Parse body
  let body: { title?: unknown; description?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON in request body." },
      { status: 400 }
    );
  }

  // Validate title
  const titleValidation = validateDeckTitle(body.title);
  if (!titleValidation.valid) {
    return NextResponse.json(
      { success: false, error: titleValidation.error },
      { status: 400 }
    );
  }

  // Validate optional description
  const descValidation = validateDeckDescription(body.description);
  if (!descValidation.valid) {
    return NextResponse.json(
      { success: false, error: descValidation.error },
      { status: 400 }
    );
  }

  // Check demo user exists (guard against fresh DB without seed)
  const user = await prisma.user.findUnique({ where: { id: DEMO_USER_ID } });
  if (!user) {
    return NextResponse.json(
      {
        success: false,
        error: "Demo user not found. Run: npx prisma db seed",
      },
      { status: 500 }
    );
  }

  try {
    const deck = await prisma.deck.create({
      data: {
        title: (body.title as string).trim(),
        description:
          typeof body.description === "string" && body.description.trim().length > 0
            ? body.description.trim()
            : null,
        userId: DEMO_USER_ID,
      },
    });

    return NextResponse.json({ success: true, deck }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/decks] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to create deck." },
      { status: 500 }
    );
  }
}
