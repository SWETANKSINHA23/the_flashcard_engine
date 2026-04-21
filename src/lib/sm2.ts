/**
 * SM-2 Spaced Repetition Algorithm
 *
 * Pure, side-effect-free implementation of the SuperMemo 2 algorithm
 * by Piotr Wozniak. Safe to import in both server and client code.
 *
 * Reference: https://www.supermemo.com/en/blog/application-of-a-computer-to-improve-the-results-obtained-in-working-with-the-supermemo-method
 *
 * ─── Quality grades (0–5) ────────────────────────────────────────────────────
 *   5 — Perfect response
 *   4 — Correct after hesitation
 *   3 — Correct with serious difficulty  ← minimum "correct" threshold
 *   2 — Incorrect; correct one seemed easy
 *   1 — Incorrect; correct one remembered
 *   0 — Blackout; complete failure
 *
 * ─── UI mapping ──────────────────────────────────────────────────────────────
 *   "Again" → quality 1  (wrong, show again soon)
 *   "Hard"  → quality 3  (correct but difficult)
 *   "Easy"  → quality 5  (perfect recall)
 */

import { CardStatus } from "@prisma/client";

// ─── Constants ────────────────────────────────────────────────────────────────

/** Minimum easiness factor — SM-2 spec: must never drop below 1.3 */
const MIN_EASINESS_FACTOR = 1.3;

/** Interval after first successful repetition (days) */
const FIRST_INTERVAL = 1;

/** Interval after second successful repetition (days) */
const SECOND_INTERVAL = 6;

/** Minimum quality considered a "correct" response */
const CORRECT_THRESHOLD = 3;

/** Cards with interval ≥ this value are considered MASTERED */
const MASTERED_INTERVAL_DAYS = 21;

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * The subset of a Card's SM-2 fields needed to compute the next review state.
 * Mirrors the Prisma Card model — field names are kept identical.
 */
export interface CardSM2Data {
  /** Current SM-2 easiness factor (default: 2.5) */
  easinessFactor: number;
  /** Current interval in days (default: 1) */
  interval: number;
  /** Number of consecutive correct repetitions so far (default: 0) */
  repetitions: number;
  /** Quality grade given by the user (0–5) */
  quality: number;
}

/**
 * The updated SM-2 state returned after one review.
 * Every field maps directly to a Prisma Card column.
 */
export interface SM2Result {
  /** New interval in days until next review */
  interval: number;
  /** Updated consecutive-correct-repetition count */
  repetitions: number;
  /** Updated easiness factor */
  easinessFactor: number;
  /** Exact Date the card should next be shown */
  nextReviewDate: Date;
  /** Derived mastery status for the card */
  status: CardStatus;
}

// ─── Core Algorithm ───────────────────────────────────────────────────────────

/**
 * Computes the new SM-2 state for a card after a single review.
 *
 * @param card    - Current SM-2 state of the card
 * @returns       - Updated state to persist to the database
 *
 * @throws        - If quality is not an integer in [0, 5]
 */
export function calculateSM2(card: CardSM2Data): SM2Result {
  const { easinessFactor, interval, repetitions, quality } = card;

  // ── Validate quality ───────────────────────────────────────────────────────
  if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
    throw new RangeError(`SM-2 quality must be an integer between 0 and 5, got: ${quality}`);
  }

  // ── Step 1: Compute new easiness factor ───────────────────────────────────
  // EF' = EF + (0.1 - (5-q) * (0.08 + (5-q) * 0.02))
  // This reduces EF for low grades and increases it for high grades.
  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  const newEasinessFactor = Math.max(
    MIN_EASINESS_FACTOR,
    easinessFactor + delta
  );

  // ── Step 2: Compute new interval and repetitions ──────────────────────────
  let newInterval: number;
  let newRepetitions: number;

  if (quality >= CORRECT_THRESHOLD) {
    // Correct response — advance the schedule
    if (repetitions === 0) {
      newInterval = FIRST_INTERVAL;
    } else if (repetitions === 1) {
      newInterval = SECOND_INTERVAL;
    } else {
      // Subsequent repetitions: scale by the (old) easiness factor
      newInterval = Math.round(interval * easinessFactor);
    }
    newRepetitions = repetitions + 1;
  } else {
    // Incorrect response — reset to the beginning
    newRepetitions = 0;
    newInterval = FIRST_INTERVAL;
  }

  // ── Step 3: Calculate next review date ────────────────────────────────────
  const nextReviewDate = addDays(new Date(), newInterval);

  // ── Step 4: Derive status ─────────────────────────────────────────────────
  const status = getCardStatus(newRepetitions, newInterval);

  return {
    interval: newInterval,
    repetitions: newRepetitions,
    easinessFactor: round2(newEasinessFactor),
    nextReviewDate,
    status,
  };
}

// ─── Status Derivation ────────────────────────────────────────────────────────

/**
 * Derives a card's mastery status from its current SM-2 repetitions and interval.
 *
 * Status tiers:
 *  NEW       — never reviewed (repetitions == 0 with no prior history)
 *  LEARNING  — reviewed < 3 times correctly in a row
 *  REVIEW    — reviewed ≥ 3 times but interval < 21 days (not yet mastered)
 *  MASTERED  — interval ≥ 21 days (long-term memory)
 *
 * @param repetitions - Current consecutive-correct count after this review
 * @param interval    - Current interval in days after this review
 */
export function getCardStatus(
  repetitions: number,
  interval: number
): CardStatus {
  if (interval >= MASTERED_INTERVAL_DAYS) {
    return CardStatus.MASTERED;
  }
  if (repetitions >= 3) {
    return CardStatus.REVIEW;
  }
  if (repetitions > 0) {
    return CardStatus.LEARNING;
  }
  return CardStatus.NEW;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Returns a new Date that is `days` calendar days after `from` (midnight-aligned).
 * Aligning to midnight prevents drift from fractional-hour differences in "today".
 */
function addDays(from: Date, days: number): Date {
  const result = new Date(from);
  result.setHours(0, 0, 0, 0); // normalise to start of day
  result.setDate(result.getDate() + days);
  return result;
}

/** Rounds a number to 2 decimal places (prevents floating-point noise). */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ─── UI Grade Mapping ─────────────────────────────────────────────────────────

/**
 * Maps the simplified 3-button UI grades to SM-2 quality values.
 * Export this so the frontend and API route stay in sync.
 */
export const UI_GRADE_MAP = {
  again: 1,  // Wrong — reset interval
  hard:  3,  // Correct with difficulty
  good:  4,  // Correct with some thought
  easy:  5,  // Perfect recall
} as const;

export type UIGrade = keyof typeof UI_GRADE_MAP;
