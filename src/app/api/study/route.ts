/**
 * /api/study — Study session router
 *
 * Sub-routes:
 *   POST /api/study/session/start   ← start a session, get due cards
 *   POST /api/study/session/answer  ← submit a grade, apply SM-2
 *   GET  /api/study/progress        ← deck progress stats + streak
 *
 * This file intentionally returns a 404 with route documentation
 * so developers get a helpful error instead of an opaque 405.
 */

import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json(
    {
      error: "Use a specific study sub-route:",
      routes: {
        "POST /api/study/session/start":  "Start a study session",
        "POST /api/study/session/answer": "Submit a card review grade",
        "GET  /api/study/progress":       "Get deck progress & streak",
      },
    },
    { status: 404 }
  );
}

export function POST() {
  return GET();
}
