"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import FlashCard, { FlashCardData } from "@/components/FlashCard";
import PageWrapper from "@/components/PageWrapper";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SessionStats {
  correct: number;  // quality ≥ 3
  hard:    number;  // quality = 3
  forgot:  number;  // quality = 1
}

type Phase =
  | { name: "loading" }
  | { name: "empty"; nextReviewDate?: string }
  | { name: "studying" }
  | { name: "complete"; stats: SessionStats; totalReviewed: number }
  | { name: "error"; message: string };

// ─── Confetti (lazy — only import on client when needed) ──────────────────────

async function fireConfetti() {
  try {
    const confetti = (await import("canvas-confetti")).default;
    void confetti({
      particleCount: 140,
      spread: 80,
      startVelocity: 45,
      origin: { y: 0.6 },
      colors: ["#6366f1", "#818cf8", "#22c55e", "#f59e0b", "#ec4899", "#ffffff"],
    });
    setTimeout(() => {
      void confetti({
        particleCount: 60,
        spread: 100,
        startVelocity: 25,
        origin: { x: 0.1, y: 0.5 },
        colors: ["#6366f1", "#22c55e"],
      });
      void confetti({
        particleCount: 60,
        spread: 100,
        startVelocity: 25,
        origin: { x: 0.9, y: 0.5 },
        colors: ["#818cf8", "#f59e0b"],
      });
    }, 350);
  } catch {
    // canvas-confetti unavailable — silently skip
  }
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function LoadingPulse() {
  return (
    <div className="w-full max-w-2xl mx-auto space-y-6 animate-pulse">
      <div className="h-2 bg-background-raised rounded-full" />
      <div className="h-72 bg-background-raised rounded-2xl" />
      <div className="grid grid-cols-3 gap-3">
        {[0,1,2].map(i => (
          <div key={i} className="h-20 bg-background-raised rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function ProgressHeader({
  current, total, stats, deckTitle,
}: {
  current: number; total: number; stats: SessionStats; deckTitle: string;
}) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;

  return (
    <div className="w-full max-w-2xl mx-auto space-y-3">
      {/* Deck title + card counter */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="text-foreground-subtle hover:text-foreground transition-colors p-1 -ml-1 rounded"
            title="Back to dashboard"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <span className="text-sm text-foreground-muted font-medium truncate max-w-[180px] sm:max-w-none">
            {deckTitle}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            Card {Math.min(current + 1, total)}{" "}
            <span className="text-foreground-subtle font-normal">of {total}</span>
          </span>
          <Link
            href="/dashboard"
            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-background-raised border border-border text-foreground-muted hover:text-foreground hover:border-foreground-subtle transition-colors flex items-center gap-1.5"
          >
            Dashboard
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Progress bar track */}
      <div className="h-1.5 bg-border rounded-full overflow-hidden">
        <motion.div
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="h-full rounded-full bg-gradient-to-r from-accent to-accent-light"
        />
      </div>

      {/* Mini stats */}
      <div className="flex items-center gap-4 text-xs text-foreground-subtle">
        <span className="flex items-center gap-1 text-[#22c55e]">
          <span className="font-bold">✓</span> {stats.correct} correct
        </span>
        <span className="flex items-center gap-1 text-[#f59e0b]">
          <span className="font-bold">~</span> {stats.hard} hard
        </span>
        <span className="flex items-center gap-1 text-[#ef4444]">
          <span className="font-bold">✗</span> {stats.forgot} forgot
        </span>
        <span className="ml-auto">⌨ Use 1, 2, 3 keys</span>
      </div>
    </div>
  );
}

function EmptyState({ deckId }: { deckId: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="text-center space-y-5 max-w-md mx-auto"
    >
      <div className="text-6xl">🎉</div>
      <div>
        <h2 className="text-2xl font-bold text-foreground mb-2">You&apos;re all caught up!</h2>
        <p className="text-foreground-muted text-sm leading-relaxed">
          No cards are due for review right now. Check back later or browse your full deck.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          href={`/deck/${deckId}`}
          className="px-6 py-3 rounded-xl border border-border text-sm font-medium text-foreground-muted hover:text-foreground hover:border-foreground-subtle transition-colors"
        >
          Browse all cards
        </Link>
        <Link
          href="/dashboard"
          className="px-6 py-3 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-light transition-colors shadow-glow"
        >
          Back to Dashboard
        </Link>
      </div>
    </motion.div>
  );
}

function CompleteScreen({
  stats,
  totalReviewed,
  onStudyAgain,
}: {
  stats: SessionStats;
  totalReviewed: number;
  onStudyAgain: () => void;
}) {
  const accuracy = totalReviewed > 0
    ? Math.round(((stats.correct + stats.hard) / totalReviewed) * 100)
    : 0;

  const getMessage = () => {
    if (accuracy >= 90) return { emoji: "🔥", text: "Incredible! You're on fire!" };
    if (accuracy >= 70) return { emoji: "⭐", text: "Great job! Keep it up!" };
    if (accuracy >= 50) return { emoji: "💪", text: "Good effort! Practice makes perfect." };
    return { emoji: "📚", text: "Keep studying — you'll get there!" };
  };

  const { emoji, text } = getMessage();

  const StatPill = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <div className={`flex flex-col items-center gap-1 px-5 py-3 rounded-xl border ${color}`}>
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      <span className="text-xs opacity-80">{label}</span>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 32, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 220, damping: 22 }}
      className="w-full max-w-lg mx-auto glass-card p-8 sm:p-10 space-y-7 text-center"
    >
      {/* Trophy */}
      <motion.div
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.2, type: "spring", stiffness: 360, damping: 20 }}
        className="text-5xl"
      >
        {emoji}
      </motion.div>

      {/* Headline */}
      <div>
        <h2 className="text-2xl font-bold text-foreground mb-1">Session Complete!</h2>
        <p className="text-foreground-muted text-sm">{text}</p>
      </div>

      {/* Accuracy ring */}
      <div className="flex justify-center">
        <div className="relative w-28 h-28">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--border)" strokeWidth="2.8" />
            <motion.circle
              cx="18" cy="18" r="15.9" fill="none"
              stroke={accuracy >= 70 ? "#22c55e" : accuracy >= 40 ? "#f59e0b" : "#ef4444"}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="100"
              initial={{ strokeDashoffset: 100 }}
              animate={{ strokeDashoffset: 100 - accuracy }}
              transition={{ duration: 1.2, delay: 0.4, ease: "easeOut" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="text-2xl font-bold text-foreground tabular-nums"
            >
              {accuracy}%
            </motion.span>
            <span className="text-[10px] text-foreground-subtle uppercase tracking-wider">accuracy</span>
          </div>
        </div>
      </div>

      {/* Stats pills */}
      <div className="grid grid-cols-3 gap-2.5">
        <StatPill
          label="Correct"
          value={stats.correct}
          color="border-[rgba(34,197,94,0.3)] text-[#22c55e] bg-[rgba(34,197,94,0.08)]"
        />
        <StatPill
          label="Hard"
          value={stats.hard}
          color="border-[rgba(245,158,11,0.3)] text-[#f59e0b] bg-[rgba(245,158,11,0.08)]"
        />
        <StatPill
          label="Forgot"
          value={stats.forgot}
          color="border-[rgba(239,68,68,0.3)] text-[#ef4444] bg-[rgba(239,68,68,0.08)]"
        />
      </div>

      <p className="text-foreground-subtle text-xs">
        {totalReviewed} card{totalReviewed === 1 ? "" : "s"} reviewed ·{" "}
        Updated intervals have been saved
      </p>

      {/* CTA buttons */}
      <div className="flex flex-col sm:flex-row gap-3 pt-1">
        <button
          onClick={onStudyAgain}
          className="flex-1 py-3 rounded-xl border border-border text-sm font-medium text-foreground-muted hover:text-foreground hover:border-foreground-subtle transition-colors"
        >
          Study Again
        </button>
        <Link
          href="/dashboard"
          className="flex-1 py-3 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-light transition-colors shadow-glow text-center"
        >
          Back to Dashboard
        </Link>
      </div>
    </motion.div>
  );
}

// ─── Main Study Page ──────────────────────────────────────────────────────────

export default function StudyPage() {
  const params = useParams();
  const router = useRouter();
  const deckId = params.id as string;

  // ── State ──────────────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const [cards, setCards] = useState<FlashCardData[]>([]);
  const [deckTitle, setDeckTitle] = useState("Study Session");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stats, setStats] = useState<SessionStats>({ correct: 0, hard: 0, forgot: 0 });
  const [totalReviewed, setTotalReviewed] = useState(0);
  const hasLaunchedConfetti = useRef(false);

  // ── Fetch session ─────────────────────────────────────────────────────────
  const startSession = useCallback(async () => {
    setPhase({ name: "loading" });
    setCurrentIdx(0);
    setIsFlipped(false);
    setStats({ correct: 0, hard: 0, forgot: 0 });
    setTotalReviewed(0);
    hasLaunchedConfetti.current = false;

    try {
      const res = await fetch("/api/study/session/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deckId }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as {
        sessionCards: FlashCardData[];
        deckTitle: string;
        totalDue: number;
      };

      setDeckTitle(data.deckTitle ?? "Study Session");

      if (!data.sessionCards || data.sessionCards.length === 0) {
        setPhase({ name: "empty" });
        return;
      }

      setCards(data.sessionCards);
      setPhase({ name: "studying" });
    } catch (err) {
      setPhase({ name: "error", message: (err as Error).message ?? "Failed to start session." });
    }
  }, [deckId]);

  useEffect(() => { void startSession(); }, [startSession]);

  // ── Complete handler ──────────────────────────────────────────────────────
  const handleComplete = useCallback((finalStats: SessionStats, reviewed: number) => {
    const accuracy = reviewed > 0
      ? Math.round(((finalStats.correct + finalStats.hard) / reviewed) * 100)
      : 0;

    setPhase({ name: "complete", stats: finalStats, totalReviewed: reviewed });

    if (accuracy >= 80 && !hasLaunchedConfetti.current) {
      hasLaunchedConfetti.current = true;
      void fireConfetti();
    }
  }, []);

  // ── Grade a card ──────────────────────────────────────────────────────────
  const handleGrade = useCallback(async (quality: 1 | 3 | 5) => {
    if (isSubmitting || phase.name !== "studying") return;

    const card = cards[currentIdx];
    if (!card) return;

    setIsSubmitting(true);

    // Update local stats immediately for snappy UI
    const newStats = {
      correct: stats.correct + (quality === 5 ? 1 : 0),
      hard:    stats.hard    + (quality === 3 ? 1 : 0),
      forgot:  stats.forgot  + (quality === 1 ? 1 : 0),
    };
    const newReviewed = totalReviewed + 1;

    setStats(newStats);
    setTotalReviewed(newReviewed);

    // POST to API (fire-and-forget style — don't block card advance)
    void fetch("/api/study/session/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: card.id, quality }),
    }).catch((err) => console.error("[study] answer POST failed:", err));

    // Advance to next card
    const nextIdx = currentIdx + 1;
    if (nextIdx >= cards.length) {
      // Small delay so user sees the grade for a moment
      setTimeout(() => {
        setIsSubmitting(false);
        handleComplete(newStats, newReviewed);
      }, 320);
    } else {
      setTimeout(() => {
        setCurrentIdx(nextIdx);
        setIsFlipped(false);
        setIsSubmitting(false);
      }, 280);
    }
  }, [isSubmitting, phase, cards, currentIdx, stats, totalReviewed, handleComplete]);

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase.name !== "studying") return;
      // Ignore when typing in inputs
      if ((e.target as HTMLElement).tagName === "INPUT") return;

      switch (e.key) {
        case " ":
          e.preventDefault();
          if (!isFlipped) setIsFlipped(true);
          break;
        case "1":
          if (isFlipped && !isSubmitting) void handleGrade(1);
          break;
        case "2":
          if (isFlipped && !isSubmitting) void handleGrade(3);
          break;
        case "3":
          if (isFlipped && !isSubmitting) void handleGrade(5);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, isFlipped, isSubmitting, handleGrade]);

  // ── Render ────────────────────────────────────────────────────────────────
  const currentCard = cards[currentIdx];

  return (
    <PageWrapper>
      <div className="min-h-screen flex flex-col items-center px-4 py-8 sm:py-12">

        {/* ── Loading ── */}
        {phase.name === "loading" && (
          <div className="w-full max-w-2xl mx-auto mt-16">
            <LoadingPulse />
          </div>
        )}

        {/* ── Error ── */}
        {phase.name === "error" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-md mx-auto mt-24 text-center space-y-4"
          >
            <div className="text-4xl">⚠️</div>
            <h2 className="text-xl font-bold text-foreground">Something went wrong</h2>
            <p className="text-foreground-muted text-sm">{phase.message}</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => void startSession()}
                className="px-5 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-light transition-colors"
              >
                Try again
              </button>
              <Link href="/dashboard" className="px-5 py-2.5 rounded-xl border border-border text-sm text-foreground-muted hover:text-foreground transition-colors">
                Dashboard
              </Link>
            </div>
          </motion.div>
        )}

        {/* ── Empty ── */}
        {phase.name === "empty" && (
          <div className="mt-24">
            <EmptyState deckId={deckId} />
          </div>
        )}

        {/* ── Complete ── */}
        {phase.name === "complete" && (
          <div className="w-full mt-8 sm:mt-16">
            <CompleteScreen
              stats={phase.stats}
              totalReviewed={phase.totalReviewed}
              onStudyAgain={() => {
                void router.refresh();
                void startSession();
              }}
            />
          </div>
        )}

        {/* ── Studying ── */}
        {phase.name === "studying" && currentCard && (
          <div className="w-full max-w-2xl mx-auto space-y-8">
            <ProgressHeader
              current={currentIdx}
              total={cards.length}
              stats={stats}
              deckTitle={deckTitle}
            />

            <AnimatePresence mode="wait">
              <FlashCard
                key={currentCard.id}
                cardKey={currentCard.id}
                card={currentCard}
                isFlipped={isFlipped}
                onFlip={() => setIsFlipped(true)}
                onGrade={handleGrade}
                isSubmitting={isSubmitting}
              />
            </AnimatePresence>

            {/* Keyboard shortcut hint — subtle footer */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="text-center text-xs text-foreground-subtle"
            >
              Space to flip · 1 = Forgot · 2 = Hard · 3 = Easy
            </motion.p>
          </div>
        )}
      </div>
    </PageWrapper>
  );
}
