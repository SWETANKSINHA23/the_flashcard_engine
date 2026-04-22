"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import ProgressBar from "@/components/ProgressBar";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DeckCardProps {
  id: string;
  title: string;
  description?: string | null;
  totalCards: number;
  masteredCards: number;
  dueToday: number;
  createdAt: string | Date;
  /** Stagger index — controls entrance animation delay */
  index?: number;
  onDelete?: (id: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysAgo(date: string | Date): string {
  const ms = Date.now() - new Date(date).getTime();
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

// ─── Animation variants ───────────────────────────────────────────────────────

const cardVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: i * 0.08,
      duration: 0.38,
      ease: [0.25, 0.1, 0.25, 1] as [number, number, number, number],
    },
  }),
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function DeckCard({
  id,
  title,
  description,
  totalCards,
  masteredCards,
  dueToday,
  createdAt,
  index = 0,
  onDelete,
}: DeckCardProps) {
  const masteryPct =
    totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;

  const canStudy = dueToday > 0;

  return (
    <motion.article
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      whileHover={{ y: -4, boxShadow: "0 16px 40px rgba(0,0,0,0.55), 0 0 0 1px var(--border)" }}
      transition={{ type: "spring", stiffness: 340, damping: 28 }}
      className="glass-card flex flex-col gap-4 p-5 cursor-default group"
      aria-label={`Deck: ${title}`}
    >
      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-foreground text-base leading-snug truncate group-hover:text-accent-light transition-colors">
            {title}
          </h2>
          {description && (
            <p className="text-foreground-subtle text-xs mt-0.5 line-clamp-2 leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {/* Due today badge */}
        <span
          className={[
            "flex-shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors",
            canStudy
              ? "bg-[var(--error-bg)] text-[var(--error)] border border-[rgba(239,68,68,0.25)]"
              : "bg-background-raised text-foreground-subtle border border-border",
          ].join(" ")}
        >
          {canStudy && (
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--error)] animate-pulse-slow inline-block" />
          )}
          {dueToday > 0 ? `${dueToday} due` : "Up to date"}
        </span>
      </div>

      {/* ── Stats row ── */}
      <div className="flex items-center gap-4 text-xs text-foreground-muted">
        <span className="flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <line x1="8" y1="21" x2="16" y2="21" />
            <line x1="12" y1="17" x2="12" y2="21" />
          </svg>
          {totalCards} cards
        </span>
        <span className="flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {masteredCards} mastered
        </span>
      </div>

      {/* ── Mastery progress ── */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-foreground-subtle">
          <span>Mastery</span>
        </div>
        <ProgressBar percent={masteryPct} height={5} />
      </div>

      {/* ── Action buttons ── */}
      <div className="flex items-center gap-2.5 mt-auto pt-1">
        {/* Study Now — primary */}
        {canStudy ? (
          <Link
            href={`/study/${id}`}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold bg-accent text-white hover:bg-accent-light transition-colors shadow-glow hover:shadow-[0_0_30px_rgba(99,102,241,0.4)]"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Study Now
          </Link>
        ) : (
          <button
            disabled
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold bg-background-raised text-foreground-subtle border border-border cursor-not-allowed"
            title="No cards due for review"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <polyline points="20 6 9 17 4 12" />
            </svg>
            All caught up
          </button>
        )}

        {/* View Cards — secondary */}
        <Link
          href={`/deck/${id}`}
          className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium border border-border text-foreground-muted hover:text-foreground hover:border-foreground-subtle transition-colors"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          View
        </Link>

        {/* Delete Deck — danger/icon only */}
        {onDelete && (
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDelete(id);
            }}
            className="flex items-center justify-center p-2.5 rounded-lg text-foreground-muted border border-border hover:text-[var(--error)] hover:bg-[var(--error-bg)] hover:border-[rgba(239,68,68,0.3)] transition-colors"
            title="Delete Deck"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
            </svg>
          </button>
        )}
      </div>

      {/* ── Footer ── */}
      <p className="text-xs text-foreground-subtle mt-0.5">
        Created {daysAgo(createdAt)}
      </p>
    </motion.article>
  );
}
