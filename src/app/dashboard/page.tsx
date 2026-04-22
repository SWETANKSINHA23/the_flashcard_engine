"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import DeckCard from "@/components/DeckCard";
import PageWrapper from "@/components/PageWrapper";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DeckData {
  id: string;
  title: string;
  description?: string | null;
  totalCards: number;
  masteredCards: number;
  cardsDueToday: number;
  createdAt: string;
}

interface StatsBarItem {
  id: string;
  label: string;
  value: number | string;
  icon: React.ReactNode;
  accent?: boolean;
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="glass-card p-5 space-y-4 animate-pulse">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2 flex-1">
          <div className="h-4 bg-background-raised rounded-lg w-2/3" />
          <div className="h-3 bg-background-raised rounded-lg w-1/2" />
        </div>
        <div className="h-6 w-16 bg-background-raised rounded-full" />
      </div>
      <div className="flex gap-4">
        <div className="h-3 bg-background-raised rounded w-20" />
        <div className="h-3 bg-background-raised rounded w-24" />
      </div>
      <div className="space-y-1.5">
        <div className="h-3 bg-background-raised rounded w-16" />
        <div className="h-1.5 bg-background-raised rounded-full w-full" />
      </div>
      <div className="flex gap-2.5 pt-1">
        <div className="flex-1 h-10 bg-background-raised rounded-lg" />
        <div className="w-20 h-10 bg-background-raised rounded-lg" />
      </div>
      <div className="h-3 bg-background-raised rounded w-28" />
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
      className="col-span-full flex flex-col items-center justify-center py-24 text-center"
    >
      {/* Illustration */}
      <div className="relative mb-8">
        <div className="w-24 h-24 rounded-3xl bg-background-raised border border-border flex items-center justify-center">
          <svg className="w-12 h-12 text-foreground-subtle" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.2}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
        </div>
        <div className="absolute -top-2 -right-2 w-7 h-7 rounded-xl bg-accent flex items-center justify-center shadow-glow">
          <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </div>
      </div>

      <h2 className="text-xl font-bold text-foreground mb-2">No decks yet</h2>
      <p className="text-foreground-muted text-sm max-w-xs leading-relaxed mb-8">
        Upload a PDF and let AI turn it into a smart flashcard deck with spaced repetition.
      </p>

      <Link
        href="/upload"
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent text-white font-semibold text-sm hover:bg-accent-light transition-colors shadow-glow"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <polyline points="16 16 12 12 8 16" />
          <line x1="12" y1="12" x2="12" y2="21" />
          <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
        </svg>
        Upload your first PDF
      </Link>
    </motion.div>
  );
}

// ─── Stats Bar ────────────────────────────────────────────────────────────────

function StatsBar({ decks }: { decks: DeckData[] }) {
  const totalCards = decks.reduce((s, d) => s + d.totalCards, 0);
  const totalDue   = decks.reduce((s, d) => s + d.cardsDueToday, 0);
  const totalMastered = decks.reduce((s, d) => s + d.masteredCards, 0);

  const stats: StatsBarItem[] = [
    {
      id: "decks",
      label: "Decks",
      value: decks.length,
      icon: (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        </svg>
      ),
    },
    {
      id: "cards",
      label: "Total Cards",
      value: totalCards,
      icon: (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      ),
    },
    {
      id: "due",
      label: "Due Today",
      value: totalDue,
      accent: totalDue > 0,
      icon: (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
    {
      id: "mastered",
      label: "Mastered",
      value: totalMastered,
      icon: (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.1 }}
      className="grid grid-cols-2 sm:grid-cols-4 gap-3"
    >
      {stats.map((stat, i) => (
        <motion.div
          key={stat.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 + i * 0.06, duration: 0.3 }}
          className={[
            "glass-card px-4 py-3.5 flex items-center gap-3",
            stat.accent ? "border-[rgba(239,68,68,0.3)] bg-[var(--error-bg)]" : "",
          ].join(" ")}
        >
          <div
            className={[
              "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0",
              stat.accent
                ? "bg-[var(--error-bg)] text-[var(--error)]"
                : "bg-background-raised text-foreground-muted",
            ].join(" ")}
          >
            {stat.icon}
          </div>
          <div className="min-w-0">
            <p
              className={[
                "text-xl font-bold tabular-nums leading-tight",
                stat.accent ? "text-[var(--error)]" : "text-foreground",
              ].join(" ")}
            >
              {stat.value}
            </p>
            <p className="text-xs text-foreground-subtle truncate">{stat.label}</p>
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
}

// ─── Dashboard Page ───────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [decks, setDecks] = useState<DeckData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch decks on mount
  useEffect(() => {
    const fetchDecks = async () => {
      try {
        const res = await fetch("/api/decks");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { decks: DeckData[] };
        setDecks(data.decks ?? []);
      } catch (err) {
        setError((err as Error).message ?? "Failed to load decks.");
      } finally {
        setLoading(false);
      }
    };
    void fetchDecks();
  }, []);

  const handleDeleteDeck = async (id: string) => {
    if (!confirm("Are you sure you want to delete this deck? All flashcards in it will be lost forever.")) return;
    try {
      const res = await fetch(`/api/decks/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete deck");
      setDecks((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <PageWrapper>
      <div className="min-h-screen px-4 py-10 max-w-5xl mx-auto">

        {/* ── Top Header ── */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex items-center justify-between gap-4 mb-8"
        >
          <div>
            <h1 className="text-3xl font-bold text-foreground tracking-tight">
              My Decks
            </h1>
            <p className="text-foreground-muted text-sm mt-0.5">
              {loading
                ? "Loading your decks…"
                : decks.length === 0
                ? "No decks yet — upload a PDF to get started"
                : `${decks.length} deck${decks.length === 1 ? "" : "s"} · your study hub`}
            </p>
          </div>

          <Link
            href="/upload"
            className="flex-shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-light transition-colors shadow-glow"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <polyline points="16 16 12 12 8 16" />
              <line x1="12" y1="12" x2="12" y2="21" />
              <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
            </svg>
            <span className="hidden sm:inline">Upload New PDF</span>
            <span className="sm:hidden">Upload</span>
          </Link>
        </motion.div>

        {/* ── Stats bar — only when decks exist ── */}
        <AnimatePresence>
          {!loading && decks.length > 0 && (
            <div className="mb-8">
              <StatsBar decks={decks} />
            </div>
          )}
        </AnimatePresence>

        {/* ── Error state ── */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 flex items-center gap-3 px-4 py-3.5 rounded-xl bg-[var(--error-bg)] border border-[rgba(239,68,68,0.3)] text-[var(--error)] text-sm"
            >
              <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              Failed to load decks: {error}
              <button
                onClick={() => window.location.reload()}
                className="ml-auto underline underline-offset-2 hover:no-underline text-xs"
              >
                Retry
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Search Bar ── */}
        <AnimatePresence>
          {!loading && decks.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6"
            >
              <div className="relative max-w-md">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-foreground-muted">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder="Search your decks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-border rounded-xl leading-5 bg-background-raised text-foreground placeholder-foreground-muted focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent sm:text-sm transition-colors"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Deck grid ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Loading skeletons */}
          {loading &&
            Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          }

          {/* Empty state */}
          {!loading && decks.length === 0 && !error && <EmptyState />}

          {/* Deck cards */}
          {!loading &&
            decks
              .filter((deck) =>
                deck.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (deck.description && deck.description.toLowerCase().includes(searchQuery.toLowerCase()))
              )
              .map((deck, i) => (
              <DeckCard
                key={deck.id}
                id={deck.id}
                title={deck.title}
                description={deck.description}
                totalCards={deck.totalCards}
                masteredCards={deck.masteredCards}
                dueToday={deck.cardsDueToday}
                createdAt={deck.createdAt}
                index={i}
                onDelete={handleDeleteDeck}
              />
            ))
          }
        </div>

        {/* ── Footer nav ── */}
        {!loading && decks.length > 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="text-center text-xs text-foreground-subtle mt-12"
          >
            FlashCard Engine · Powered by Gemini AI + SM-2 spaced repetition
          </motion.p>
        )}
      </div>
    </PageWrapper>
  );
}
