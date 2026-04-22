"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import PageWrapper from "@/components/PageWrapper";
import { CardStatus } from "@prisma/client";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import ReactMarkdown from "react-markdown";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CardData {
  id: string;
  question: string;
  answer: string;
  status: CardStatus;
  nextReviewDate: string;
  lastReviewedAt: string | null;
  interval: number;
  repetitions: number;
  easinessFactor: number;
  createdAt: string;
}

type FilterTab = "ALL" | CardStatus;
const TABS: { key: FilterTab; label: string }[] = [
  { key: "ALL",                    label: "All"      },
  { key: CardStatus.NEW,           label: "New"      },
  { key: CardStatus.LEARNING,      label: "Learning" },
  { key: CardStatus.REVIEW,        label: "Review"   },
  { key: CardStatus.MASTERED,      label: "Mastered" },
];

const PAGE_SIZE = 20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<CardStatus, { bg: string; text: string; dot: string }> = {
  NEW:      { bg: "bg-[rgba(99,102,241,0.12)]", text: "text-[#818cf8]", dot: "bg-[#818cf8]" },
  LEARNING: { bg: "bg-[rgba(245,158,11,0.12)]", text: "text-[#f59e0b]", dot: "bg-[#f59e0b]" },
  REVIEW:   { bg: "bg-[rgba(59,130,246,0.12)]", text: "text-[#60a5fa]", dot: "bg-[#60a5fa]" },
  MASTERED: { bg: "bg-[rgba(34,197,94,0.12)]",  text: "text-[#22c55e]", dot: "bg-[#22c55e]" },
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  const now = new Date();
  const diff = Math.ceil((d.getTime() - now.getTime()) / 86400000);
  if (diff < 0)  return `${Math.abs(diff)}d overdue`;
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `In ${diff}d`;
}

function truncate(text: string, n = 80) {
  return text.length <= n ? text : text.slice(0, n) + "…";
}

// ─── Mastery ring SVG ─────────────────────────────────────────────────────────

function MasteryRing({ pct, total, mastered }: { pct: number; total: number; mastered: number }) {
  const r = 52, circ = 2 * Math.PI * r;
  const dash = circ * (pct / 100);
  const color = pct >= 70 ? "#22c55e" : pct >= 30 ? "#f59e0b" : "#6366f1";
  return (
    <div className="flex items-center gap-6">
      <div className="relative w-32 h-32 flex-shrink-0">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} fill="none" stroke="var(--border)" strokeWidth="8" />
          <motion.circle
            cx="60" cy="60" r={r} fill="none"
            stroke={color} strokeWidth="8" strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: circ - dash }}
            transition={{ duration: 1.2, delay: 0.2, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-foreground">{pct}%</span>
          <span className="text-[10px] text-foreground-subtle uppercase tracking-wider">mastery</span>
        </div>
      </div>
      <div className="space-y-1.5 text-sm">
        <p className="text-foreground font-semibold">{total} cards total</p>
        <p className="text-[#22c55e]">✓ {mastered} mastered</p>
        <p className="text-foreground-muted">{total - mastered} in progress</p>
      </div>
    </div>
  );
}

// ─── Stacked status bar ───────────────────────────────────────────────────────

function StatusBar({ cards }: { cards: CardData[] }) {
  const counts = useMemo(() => {
    const m: Record<CardStatus, number> = { NEW: 0, LEARNING: 0, REVIEW: 0, MASTERED: 0 };
    cards.forEach(c => m[c.status]++);
    return m;
  }, [cards]);
  const total = cards.length || 1;
  const segments = [
    { status: CardStatus.NEW,      color: "#6366f1", label: "New"      },
    { status: CardStatus.LEARNING, color: "#f59e0b", label: "Learning" },
    { status: CardStatus.REVIEW,   color: "#60a5fa", label: "Review"   },
    { status: CardStatus.MASTERED, color: "#22c55e", label: "Mastered" },
  ];
  return (
    <div className="space-y-2">
      <div className="flex h-2.5 rounded-full overflow-hidden gap-0.5">
        {segments.map(s => (
          <motion.div
            key={s.status}
            initial={{ width: 0 }}
            animate={{ width: `${(counts[s.status] / total) * 100}%` }}
            transition={{ duration: 0.9, ease: "easeOut", delay: 0.3 }}
            style={{ background: s.color }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground-muted">
        {segments.map(s => (
          <span key={s.status} className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: s.color }} />
            {counts[s.status]} {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── Inline edit row ──────────────────────────────────────────────────────────

function CardRow({
  card,
  onSave,
  onDelete,
}: {
  card: CardData;
  onSave: (id: string, q: string, a: string) => Promise<void>;
  onDelete: (id: string, q: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [q, setQ] = useState(card.question);
  const [a, setA] = useState(card.answer);
  const [saving, setSaving] = useState(false);
  const s = STATUS_STYLES[card.status];

  const save = async () => {
    if (!q.trim() || !a.trim()) return;
    setSaving(true);
    await onSave(card.id, q, a);
    setSaving(false);
    setEditing(false);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className={`glass-card p-4 space-y-3 ${editing ? "ring-1 ring-accent" : ""}`}
    >
      {editing ? (
        <>
          <div className="space-y-2">
            <label className="text-xs text-foreground-subtle uppercase tracking-wider">Question</label>
            <textarea
              value={q}
              onChange={e => setQ(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-sm rounded-lg bg-background-raised border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-accent resize-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-foreground-subtle uppercase tracking-wider">Answer</label>
            <textarea
              value={a}
              onChange={e => setA(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-lg bg-background-raised border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-accent resize-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving || !q.trim() || !a.trim()}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-accent text-white hover:bg-accent-light disabled:opacity-50 transition-colors"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => { setEditing(false); setQ(card.question); setA(card.answer); }}
              className="px-4 py-1.5 text-xs rounded-lg border border-border text-foreground-muted hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-3">
          {/* Status dot */}
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${s.dot}`} />

          {/* Question */}
          <p className="flex-1 text-sm text-foreground min-w-0 truncate">
            {truncate(card.question)}
          </p>

          {/* Status badge */}
          <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.bg} ${s.text}`}>
            {card.status}
          </span>

          {/* Next review */}
          <span className="hidden md:block text-xs text-foreground-subtle min-w-[80px] text-right tabular-nums">
            {formatDate(card.nextReviewDate)}
          </span>

          {/* Edit button */}
          <button
            onClick={() => setEditing(true)}
            className="p-1.5 rounded-lg text-foreground-subtle hover:text-foreground hover:bg-background-raised transition-colors flex-shrink-0"
            title="Edit card"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>

          {/* Delete button */}
          <button
            onClick={() => onDelete(card.id, card.question)}
            className="p-1.5 rounded-lg text-foreground-subtle hover:text-[var(--error)] hover:bg-[var(--error-bg)] transition-colors flex-shrink-0"
            title="Delete card"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
            </svg>
          </button>
        </div>
      )}
    </motion.div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DeckPage() {
  const params = useParams();
  const deckId = params.id as string;

  const [cards, setCards] = useState<CardData[]>([]);
  const [deckTitle, setDeckTitle] = useState("Deck");
  const [studyGuide, setStudyGuide] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // View mode
  const [viewMode, setViewMode] = useState<"cards" | "guide">("cards");

  // filters
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [page, setPage] = useState(1);

  // delete dialog
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; question: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // add card dialog
  const [addOpen, setAddOpen] = useState(false);
  const [newQ, setNewQ] = useState("");
  const [newA, setNewA] = useState("");
  const [adding, setAdding] = useState(false);

  // ── Fetch ────────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cardsRes, deckRes] = await Promise.all([
        fetch(`/api/cards?deckId=${deckId}`),
        fetch(`/api/decks/${deckId}`)
      ]);
      
      if (!cardsRes.ok) throw new Error(`Cards HTTP ${cardsRes.status}`);
      if (!deckRes.ok) throw new Error(`Deck HTTP ${deckRes.status}`);
      
      const cardsData = await cardsRes.json() as { cards: CardData[]; deckTitle: string };
      const deckData = await deckRes.json() as { deck: { studyGuide: string | null } };
      
      setCards(cardsData.cards ?? []);
      setDeckTitle(cardsData.deckTitle ?? "Deck");
      setStudyGuide(deckData.deck?.studyGuide ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [deckId]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  // ── Derived ──────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = cards;
    if (tab !== "ALL") list = list.filter(c => c.status === tab);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(c => c.question.toLowerCase().includes(q) || c.answer.toLowerCase().includes(q));
    }
    return list;
  }, [cards, tab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const masteredCount = useMemo(() => cards.filter(c => c.status === CardStatus.MASTERED).length, [cards]);
  const masteryPct    = cards.length > 0 ? Math.round((masteredCount / cards.length) * 100) : 0;

  // Reset page on filter change
  useEffect(() => setPage(1), [search, tab]);

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleSave = async (id: string, q: string, a: string) => {
    const res = await fetch(`/api/cards/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q, answer: a }),
    });
    if (res.ok) {
      setCards(prev => prev.map(c => c.id === id ? { ...c, question: q, answer: a } : c));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await fetch(`/api/cards/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) setCards(prev => prev.filter(c => c.id !== deleteTarget.id));
    setDeleting(false);
    setDeleteTarget(null);
  };

  const handleAddCard = async () => {
    if (!newQ.trim() || !newA.trim()) return;
    setAdding(true);
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deckId, question: newQ.trim(), answer: newA.trim() }),
    });
    if (res.ok) {
      const data = await res.json() as { card: CardData };
      setCards(prev => [...prev, data.card]);
      setNewQ(""); setNewA("");
      setAddOpen(false);
    }
    setAdding(false);
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <PageWrapper>
      <div className="min-h-screen max-w-4xl mx-auto px-4 py-10 space-y-8">

        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/dashboard" className="text-foreground-subtle hover:text-foreground transition-colors p-1 -ml-1 flex-shrink-0">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><polyline points="15 18 9 12 15 6" /></svg>
            </Link>
            <h1 className="text-2xl font-bold text-foreground truncate">{deckTitle}</h1>
          </div>
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <button
              onClick={() => setAddOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm text-foreground-muted hover:text-foreground hover:border-foreground-subtle transition-colors"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add Card
            </button>
            <Link
              href={`/study/${deckId}`}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent text-white text-sm font-semibold hover:bg-accent-light transition-colors shadow-glow"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><polygon points="5 3 19 12 5 21 5 3" /></svg>
              Study
            </Link>
          </div>
        </div>

        {/* ── Stats section ── */}
        {!loading && cards.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row gap-6">
              <MasteryRing pct={masteryPct} total={cards.length} mastered={masteredCount} />
              <div className="flex-1 space-y-3 justify-center flex flex-col">
                <p className="text-sm font-medium text-foreground-muted">Status breakdown</p>
                <StatusBar cards={cards} />
              </div>
            </div>
          </motion.div>
        )}

        {/* ── View Toggle ── */}
        {!loading && !error && (
          <div className="flex bg-background-raised rounded-lg p-1 w-fit border border-border">
            <button
              onClick={() => setViewMode("cards")}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                viewMode === "cards" ? "bg-background-card text-foreground shadow-sm" : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Flashcards
            </button>
            <button
              onClick={() => setViewMode("guide")}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                viewMode === "guide" ? "bg-background-card text-foreground shadow-sm" : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Study Guide
            </button>
          </div>
        )}

        {viewMode === "cards" && (
          <>
            {/* ── Search + filter ── */}
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Search cards…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-background-card border border-border text-sm text-foreground placeholder:text-foreground-subtle focus:outline-none focus:ring-2 focus:ring-accent transition-shadow"
              />
              <div className="flex gap-1.5 flex-wrap">
                {TABS.map(t => (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={[
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                      tab === t.key
                        ? "bg-accent text-white shadow-glow"
                        : "bg-background-raised text-foreground-muted border border-border hover:text-foreground",
                    ].join(" ")}
                  >
                    {t.label}
                    <span className="ml-1.5 opacity-60 font-mono">
                      {t.key === "ALL" ? cards.length : cards.filter(c => c.status === t.key).length}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ── Content ── */}
        {viewMode === "cards" ? (
          <>
            {loading && (
              <div className="space-y-2.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="glass-card h-12 animate-pulse" />
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="text-center py-16 text-[var(--error)] text-sm">{error}</div>
            )}

            {!loading && !error && filtered.length === 0 && (
              <div className="text-center py-20 text-foreground-subtle">
                {cards.length === 0 ? "No cards in this deck yet." : "No cards match your search."}
              </div>
            )}

            {!loading && !error && paginated.length > 0 && (
              <div className="space-y-2">
                <AnimatePresence>
                  {paginated.map(card => (
                    <CardRow
                      key={card.id}
                      card={card}
                      onSave={handleSave}
                      onDelete={(id, q) => setDeleteTarget({ id, question: q })}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}

            {/* ── Pagination ── */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}
                  className="px-3 py-1.5 rounded-lg border border-border text-xs text-foreground-muted hover:text-foreground disabled:opacity-40 transition-colors"
                >← Prev</button>
                <span className="text-xs text-foreground-subtle">
                  Page {page} of {totalPages}
                </span>
                <button
                  disabled={page === totalPages}
                  onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-border text-xs text-foreground-muted hover:text-foreground disabled:opacity-40 transition-colors"
                >Next →</button>
              </div>
            )}
          </>
        ) : (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-6 md:p-10"
          >
            {studyGuide ? (
              <article className="prose prose-invert max-w-none prose-headings:text-foreground prose-p:text-foreground-muted prose-a:text-accent hover:prose-a:text-accent-light prose-strong:text-foreground prose-ul:text-foreground-muted prose-ol:text-foreground-muted">
                <ReactMarkdown>{studyGuide}</ReactMarkdown>
              </article>
            ) : (
              <div className="text-center py-20 text-foreground-subtle">
                No study guide was generated for this deck.
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* ── Delete confirm dialog ── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-background-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Delete this card?</AlertDialogTitle>
            <AlertDialogDescription className="text-foreground-muted">
              <span className="font-medium text-foreground">&quot;{truncate(deleteTarget?.question ?? "", 60)}&quot;</span>
              <br />This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border text-foreground-muted hover:text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={handleDeleteConfirm}
              className="bg-[var(--error)] text-white hover:bg-red-600"
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Add card dialog ── */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-background-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Add a Card</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground-muted uppercase tracking-wider">Question</label>
              <textarea
                value={newQ}
                onChange={e => setNewQ(e.target.value)}
                placeholder="What is the question?"
                rows={3}
                className="w-full px-3 py-2 text-sm rounded-lg bg-background-raised border border-border text-foreground placeholder:text-foreground-subtle focus:outline-none focus:ring-2 focus:ring-accent resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground-muted uppercase tracking-wider">Answer</label>
              <textarea
                value={newA}
                onChange={e => setNewA(e.target.value)}
                placeholder="What is the answer?"
                rows={3}
                className="w-full px-3 py-2 text-sm rounded-lg bg-background-raised border border-border text-foreground placeholder:text-foreground-subtle focus:outline-none focus:ring-2 focus:ring-accent resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-lg border border-border text-sm text-foreground-muted hover:text-foreground transition-colors"
            >Cancel</button>
            <button
              onClick={handleAddCard}
              disabled={adding || !newQ.trim() || !newA.trim()}
              className="px-4 py-2 rounded-lg bg-accent text-white text-sm font-semibold hover:bg-accent-light disabled:opacity-50 transition-colors"
            >
              {adding ? "Adding…" : "Add Card"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageWrapper>
  );
}
