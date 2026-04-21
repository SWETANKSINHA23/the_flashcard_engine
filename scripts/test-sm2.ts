/**
 * SM-2 algorithm smoke test — run with: npx tsx scripts/test-sm2.ts
 *
 * Verifies the core algorithm cases match the SM-2 spec.
 */
import { calculateSM2, getCardStatus } from "../src/lib/sm2";
import { CardStatus } from "@prisma/client";

let passed = 0;
let failed = 0;

function assert(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.error(`  ❌ ${label}`);
    console.error(`     expected: ${JSON.stringify(expected)}`);
    console.error(`     got:      ${JSON.stringify(actual)}`);
    failed++;
  }
}

function assertApprox(label: string, actual: number, expected: number, tolerance = 0.01) {
  const ok = Math.abs(actual - expected) <= tolerance;
  if (ok) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.error(`  ❌ ${label}`);
    console.error(`     expected: ${expected} ± ${tolerance}`);
    console.error(`     got:      ${actual}`);
    failed++;
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

console.log("\n── SM-2 Algorithm Tests ──────────────────────────────────\n");

// 1. First correct review (quality=5, virgin card)
console.log("1. First correct review (q=5):");
{
  const r = calculateSM2({ easinessFactor: 2.5, interval: 1, repetitions: 0, quality: 5 });
  assert("interval = 1 day", r.interval, 1);
  assert("repetitions = 1", r.repetitions, 1);
  assertApprox("easinessFactor increases", r.easinessFactor, 2.6);
  assert("status = LEARNING", r.status, CardStatus.LEARNING);
}

// 2. Second correct review (quality=4)
console.log("\n2. Second correct review (q=4):");
{
  const r = calculateSM2({ easinessFactor: 2.5, interval: 1, repetitions: 1, quality: 4 });
  assert("interval = 6 days", r.interval, 6);
  assert("repetitions = 2", r.repetitions, 2);
  assertApprox("easinessFactor ≈ 2.5", r.easinessFactor, 2.5); // EF unchanged for q=4
  assert("status = LEARNING", r.status, CardStatus.LEARNING);
}

// 3. Third correct review (quality=3, borderline)
console.log("\n3. Third correct review (q=3):");
{
  const r = calculateSM2({ easinessFactor: 2.5, interval: 6, repetitions: 2, quality: 3 });
  assert("interval = round(6 * 2.5) = 15 days", r.interval, 15);
  assert("repetitions = 3", r.repetitions, 3);
  assertApprox("easinessFactor decreases slightly", r.easinessFactor, 2.36);
  assert("status = REVIEW", r.status, CardStatus.REVIEW);
}

// 4. Wrong answer resets (quality=1)
console.log("\n4. Wrong answer (q=1):");
{
  const r = calculateSM2({ easinessFactor: 2.5, interval: 15, repetitions: 3, quality: 1 });
  assert("interval resets to 1", r.interval, 1);
  assert("repetitions resets to 0", r.repetitions, 0);
  assertApprox("easinessFactor decreases", r.easinessFactor, 1.96);
  assert("status = NEW", r.status, CardStatus.NEW);
}

// 5. Mastered card (interval >= 21 days)
console.log("\n5. Mastered card scenario (q=5, reps=3, interval=15):");
{
  const r = calculateSM2({ easinessFactor: 2.5, interval: 15, repetitions: 3, quality: 5 });
  assert("interval = round(15 * 2.5) = 38", r.interval, 38);
  assert("repetitions = 4", r.repetitions, 4);
  assert("status = MASTERED", r.status, CardStatus.MASTERED);
}

// 6. EF floor: quality=0 on a low-EF card
console.log("\n6. EF floor enforcement (q=0):");
{
  const r = calculateSM2({ easinessFactor: 1.4, interval: 3, repetitions: 2, quality: 0 });
  assert("EF must not drop below 1.3", r.easinessFactor >= 1.3, true);
  assert("interval resets to 1", r.interval, 1);
}

// 7. getCardStatus tests
console.log("\n7. getCardStatus:");
assert("0 reps → NEW",      getCardStatus(0, 1),  CardStatus.NEW);
assert("1 rep  → LEARNING", getCardStatus(1, 1),  CardStatus.LEARNING);
assert("2 reps → LEARNING", getCardStatus(2, 6),  CardStatus.LEARNING);
assert("3 reps, 15d → REVIEW", getCardStatus(3, 15), CardStatus.REVIEW);
assert("4 reps, 21d → MASTERED", getCardStatus(4, 21), CardStatus.MASTERED);
assert("5 reps, 38d → MASTERED", getCardStatus(5, 38), CardStatus.MASTERED);

// 8. Invalid quality throws
console.log("\n8. Invalid quality throws:");
try {
  calculateSM2({ easinessFactor: 2.5, interval: 1, repetitions: 0, quality: 6 });
  assert("should have thrown", false, true);
} catch (e) {
  assert("throws RangeError for q=6", (e instanceof RangeError), true);
}

// ─── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${"─".repeat(52)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
