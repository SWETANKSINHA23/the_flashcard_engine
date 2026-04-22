"use client";

import { motion, AnimatePresence } from "framer-motion";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FlashCardData {
  id: string;
  question: string;
  answer: string;
}

interface FlashCardProps {
  card: FlashCardData;
  isFlipped: boolean;
  onFlip: () => void;
  onGrade: (quality: 1 | 3 | 5) => void;
  isSubmitting: boolean;
  /** Controls the slide-in/out animation direction and presence */
  cardKey: string | number;
}

// ─── Grade button config ──────────────────────────────────────────────────────

const GRADES = [
  {
    quality: 1 as const,
    label: "Forgot",
    key: "1",
    description: "Show again soon",
    style: {
      bg: "bg-[rgba(239,68,68,0.12)]",
      border: "border-[rgba(239,68,68,0.35)]",
      text: "text-[#ef4444]",
      hover: "hover:bg-[rgba(239,68,68,0.22)] hover:border-[rgba(239,68,68,0.6)]",
      shadow: "hover:shadow-[0_0_20px_rgba(239,68,68,0.2)]",
      icon: "✗",
    },
  },
  {
    quality: 3 as const,
    label: "Hard",
    key: "2",
    description: "Correct, with effort",
    style: {
      bg: "bg-[rgba(245,158,11,0.12)]",
      border: "border-[rgba(245,158,11,0.35)]",
      text: "text-[#f59e0b]",
      hover: "hover:bg-[rgba(245,158,11,0.22)] hover:border-[rgba(245,158,11,0.6)]",
      shadow: "hover:shadow-[0_0_20px_rgba(245,158,11,0.2)]",
      icon: "~",
    },
  },
  {
    quality: 5 as const,
    label: "Easy",
    key: "3",
    description: "Perfect recall",
    style: {
      bg: "bg-[rgba(34,197,94,0.12)]",
      border: "border-[rgba(34,197,94,0.35)]",
      text: "text-[#22c55e]",
      hover: "hover:bg-[rgba(34,197,94,0.22)] hover:border-[rgba(34,197,94,0.6)]",
      shadow: "hover:shadow-[0_0_20px_rgba(34,197,94,0.2)]",
      icon: "✓",
    },
  },
] as const;

// ─── 3D Flip Card ─────────────────────────────────────────────────────────────

export default function FlashCard({
  card,
  isFlipped,
  onFlip,
  onGrade,
  isSubmitting,
  cardKey,
}: FlashCardProps) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={cardKey}
        initial={{ opacity: 0, x: 80, scale: 0.96 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: -80, scale: 0.96 }}
        transition={{ duration: 0.32, ease: [0.25, 0.1, 0.25, 1] as [number, number, number, number] }}
        className="w-full flex flex-col items-center gap-6"
      >
        {/* ── 3D card container ── */}
        <div
          className="w-full cursor-pointer"
          style={{ perspective: "1200px" }}
          onClick={!isFlipped ? onFlip : undefined}
          role="button"
          tabIndex={0}
          aria-label={isFlipped ? "Card answer visible" : "Click to reveal answer"}
          onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!isFlipped) onFlip(); } }}
        >
          <motion.div
            animate={{ rotateY: isFlipped ? 180 : 0 }}
            transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] }}
            style={{ transformStyle: "preserve-3d", position: "relative", minHeight: 280 }}
          >
            {/* ── Front face ── */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl p-8 sm:p-12"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                background: "linear-gradient(135deg, var(--background-card) 0%, var(--background-raised) 100%)",
                border: "1px solid var(--border)",
                boxShadow: "0 8px 32px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04)",
              }}
            >
              {/* Question badge */}
              <div className="absolute top-4 left-5 flex items-center gap-1.5 text-xs font-medium text-foreground-subtle tracking-widest uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-accent inline-block animate-pulse-slow" />
                Question
              </div>

              <p className="text-center text-xl sm:text-2xl font-semibold text-foreground leading-relaxed text-balance">
                {card.question}
              </p>

              {/* Flip hint */}
              <div className="absolute bottom-5 flex items-center gap-1.5 text-xs text-foreground-subtle">
                <svg className="w-3.5 h-3.5 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                  <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" />
                </svg>
                Tap to reveal · or press Space
              </div>
            </div>

            {/* ── Back face ── */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl p-8 sm:p-12"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
                background: "linear-gradient(135deg, #0f1117 0%, #111318 100%)",
                border: "1px solid rgba(99,102,241,0.25)",
                boxShadow: "0 8px 32px rgba(0,0,0,0.55), 0 0 60px rgba(99,102,241,0.06), inset 0 1px 0 rgba(255,255,255,0.04)",
              }}
            >
              {/* Answer badge */}
              <div className="absolute top-4 left-5 flex items-center gap-1.5 text-xs font-medium text-accent-light tracking-widest uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-light inline-block" />
                Answer
              </div>

              <p className="text-center text-lg sm:text-xl font-medium text-foreground leading-relaxed text-balance">
                {card.answer}
              </p>
            </div>
          </motion.div>
        </div>

        {/* ── Grade buttons (only after flip) ── */}
        <AnimatePresence>
          {isFlipped && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.28, delay: 0.15, ease: "easeOut" }}
              className="w-full space-y-3"
            >
              <p className="text-center text-xs text-foreground-subtle tracking-wide">
                How well did you know this?
              </p>
              <div className="grid grid-cols-3 gap-3">
                {GRADES.map((g) => (
                  <motion.button
                    key={g.quality}
                    id={`grade-btn-${g.quality}`}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    disabled={isSubmitting}
                    onClick={() => onGrade(g.quality)}
                    className={[
                      "flex flex-col items-center gap-1.5 py-3.5 px-2 rounded-xl border text-sm font-semibold transition-all duration-150",
                      g.style.bg, g.style.border, g.style.text,
                      g.style.hover, g.style.shadow,
                      isSubmitting ? "opacity-50 cursor-not-allowed" : "cursor-pointer",
                    ].join(" ")}
                  >
                    <span className="text-lg leading-none">{g.style.icon}</span>
                    <span>{g.label}</span>
                    <span className="text-[10px] font-normal opacity-70 hidden sm:block">{g.description}</span>
                    <span className="text-[10px] font-mono opacity-40 hidden sm:block">Key: {g.key}</span>
                  </motion.button>
                ))}
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onGrade(3)}
                disabled={isSubmitting}
                className="w-full mt-4 py-3 rounded-xl border border-border bg-background-raised text-foreground font-semibold flex items-center justify-center gap-2 hover:bg-[var(--accent-glow)] hover:border-accent hover:text-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next Question
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
