import type { Metadata } from "next";
import UploadZone from "@/components/UploadZone";
import PageWrapper from "@/components/PageWrapper";

export const metadata: Metadata = {
  title: "Upload PDF",
  description: "Turn any PDF into a smart flashcard deck powered by AI and spaced repetition.",
};

// ─── Feature bullets ──────────────────────────────────────────────────────────

const FEATURES = [
  {
    id: "ai-cards",
    icon: "✦",
    text: "AI-generated cards from your exact material",
  },
  {
    id: "spaced-rep",
    icon: "✦",
    text: "Spaced repetition schedules your review automatically",
  },
  {
    id: "track-mastery",
    icon: "✦",
    text: "Track mastery across all your decks",
  },
] as const;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UploadPage() {
  return (
    <PageWrapper>
      <div className="min-h-screen flex flex-col items-center justify-center px-4 py-16">
        {/* ── Header ── */}
        <div className="w-full max-w-2xl text-center mb-10 space-y-3">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-background-raised text-foreground-muted text-xs font-medium tracking-wider uppercase mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse-slow inline-block" />
            Powered by Gemini 1.5 Flash + SM-2
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-balance gradient-text">
            Turn any PDF into a<br />smart study deck
          </h1>

          <p className="text-foreground-muted text-lg leading-relaxed max-w-md mx-auto">
            Powered by spaced repetition —{" "}
            <span className="text-foreground">study smarter, not harder</span>
          </p>
        </div>

        {/* ── Upload zone ── */}
        <UploadZone />

        {/* ── Feature bullets ── */}
        <div className="mt-12 w-full max-w-2xl">
          <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent mb-8" />

          <ul className="flex flex-col sm:flex-row sm:items-center sm:justify-center gap-4 sm:gap-8">
            {FEATURES.map((f) => (
              <li
                key={f.id}
                className="flex items-start gap-2.5 text-sm text-foreground-muted"
              >
                <span className="text-accent-light font-bold mt-px flex-shrink-0">
                  {f.icon}
                </span>
                <span>{f.text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* ── Back link ── */}
        <a
          href="/dashboard"
          className="mt-10 text-xs text-foreground-subtle hover:text-foreground-muted transition-colors underline underline-offset-2"
        >
          ← Back to dashboard
        </a>
      </div>
    </PageWrapper>
  );
}
