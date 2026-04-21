"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import Link from "next/link";

// ─── Reusable fade-up section wrapper ────────────────────────────────────────

function FadeUp({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -60px 0px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, delay, ease: [0.25, 0.1, 0.25, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── HOW IT WORKS steps ───────────────────────────────────────────────────────

const STEPS = [
  {
    num: "01",
    icon: (
      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    ),
    title: "Upload a PDF",
    desc: "Drop any study material — lecture notes, textbook chapters, research papers. Up to 10 MB.",
  },
  {
    num: "02",
    icon: (
      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
      </svg>
    ),
    title: "AI Generates Cards",
    desc: "Gemini 1.5 Flash reads your material and creates high-quality question–answer pairs with full coverage.",
  },
  {
    num: "03",
    icon: (
      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
    title: "Spaced Repetition",
    desc: "The SM-2 algorithm schedules each card at exactly the right moment — so you never over-study or forget.",
  },
];

// ─── FEATURES grid ────────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
    title: "Teacher-Quality Cards",
    desc: "Not shallow definitions. Comprehensive coverage — concepts, relationships, examples, edge cases.",
    color: "text-[#818cf8]",
    glow: "rgba(99,102,241,0.08)",
  },
  {
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
    title: "Gets Smarter Over Time",
    desc: "The SM-2 algorithm — the same one powering Anki — adapts intervals based on how well you know each card.",
    color: "text-[#22c55e]",
    glow: "rgba(34,197,94,0.08)",
  },
  {
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <path d="M18 20V10M12 20V4M6 20v-6" />
      </svg>
    ),
    title: "Track Your Mastery",
    desc: "Visual progress bars and per-card status. Know exactly what you've mastered and what still needs work.",
    color: "text-[#f59e0b]",
    glow: "rgba(245,158,11,0.08)",
  },
];

// ─── Landing Page ─────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">

      {/* ── Navbar ── */}
      <nav className="fixed top-0 inset-x-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-bold text-foreground tracking-tight">
            ⚡ FlashCard Engine
          </span>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-sm text-foreground-muted hover:text-foreground transition-colors">
              Dashboard
            </Link>
            <Link
              href="/upload"
              className="px-3.5 py-1.5 rounded-lg bg-accent text-white text-sm font-semibold hover:bg-accent-light transition-colors shadow-glow"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section className="relative pt-32 pb-24 px-4 flex flex-col items-center text-center overflow-hidden">

        {/* Animated gradient orbs */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden>
          <motion.div
            animate={{ scale: [1, 1.12, 1], opacity: [0.4, 0.6, 0.4] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full"
            style={{ background: "radial-gradient(ellipse, rgba(99,102,241,0.18) 0%, transparent 70%)" }}
          />
          <motion.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.3, 0.5, 0.3] }}
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
            className="absolute top-40 -left-32 w-[400px] h-[400px] rounded-full"
            style={{ background: "radial-gradient(ellipse, rgba(34,197,94,0.1) 0%, transparent 70%)" }}
          />
          <motion.div
            animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.45, 0.3] }}
            transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay: 4 }}
            className="absolute top-20 -right-24 w-[360px] h-[360px] rounded-full"
            style={{ background: "radial-gradient(ellipse, rgba(245,158,11,0.1) 0%, transparent 70%)" }}
          />
        </div>

        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-border bg-background-raised text-xs font-medium text-foreground-muted tracking-wider uppercase mb-8"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse-slow inline-block" />
          Powered by Gemini 1.5 Flash + SM-2
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight text-balance leading-[1.08] mb-6 max-w-3xl"
        >
          <span className="gradient-text">Study Smarter.</span>
          <br />
          Remember More.
        </motion.h1>

        {/* Sub-headline */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.2 }}
          className="text-lg sm:text-xl text-foreground-muted max-w-lg leading-relaxed mb-10 text-balance"
        >
          Upload any PDF. Get AI-generated flashcards.
          <br className="hidden sm:block" />
          Let spaced repetition do the rest.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center gap-3"
        >
          <Link
            href="/upload"
            className="group flex items-center gap-2 px-7 py-3.5 rounded-xl bg-accent text-white font-semibold text-sm hover:bg-accent-light transition-all shadow-glow hover:shadow-[0_0_50px_rgba(99,102,241,0.35)]"
          >
            <svg className="w-4 h-4 group-hover:translate-y-[-1px] transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <polyline points="16 16 12 12 8 16" />
              <line x1="12" y1="12" x2="12" y2="21" />
              <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
            </svg>
            Upload Your First PDF
          </Link>
          <Link
            href="/dashboard"
            className="flex items-center gap-2 px-6 py-3.5 rounded-xl border border-border text-sm font-medium text-foreground-muted hover:text-foreground hover:border-foreground-subtle transition-colors"
          >
            View Dashboard
            <svg className="w-3.5 h-3.5 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><polyline points="9 18 15 12 9 6" /></svg>
          </Link>
        </motion.div>

        {/* Hero bottom fade */}
        <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-background to-transparent pointer-events-none" />
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-24 px-4">
        <div className="max-w-5xl mx-auto">
          <FadeUp className="text-center mb-16">
            <p className="text-xs font-semibold text-accent-light uppercase tracking-[0.2em] mb-3">How it works</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Three steps to mastery</h2>
          </FadeUp>

          <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-6">
            {/* Connector line (desktop) */}
            <div className="hidden sm:block absolute top-10 left-[calc(16.6%+1rem)] right-[calc(16.6%+1rem)] h-px bg-gradient-to-r from-transparent via-border to-transparent" aria-hidden />

            {STEPS.map((step, i) => (
              <FadeUp key={step.num} delay={i * 0.1}>
                <div className="glass-card p-7 flex flex-col gap-4 h-full relative">
                  {/* Step number */}
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-xl bg-background-raised border border-border flex items-center justify-center text-accent-light">
                      {step.icon}
                    </div>
                    <span className="text-3xl font-black text-border tabular-nums select-none">{step.num}</span>
                  </div>
                  <h3 className="font-bold text-foreground text-lg">{step.title}</h3>
                  <p className="text-foreground-muted text-sm leading-relaxed">{step.desc}</p>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="py-24 px-4 relative">
        {/* Section glow */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden>
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-96"
            style={{ background: "radial-gradient(ellipse 60% 60% at 50% 50%, rgba(99,102,241,0.06) 0%, transparent 70%)" }} />
        </div>

        <div className="max-w-5xl mx-auto">
          <FadeUp className="text-center mb-16">
            <p className="text-xs font-semibold text-accent-light uppercase tracking-[0.2em] mb-3">Features</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">Everything you need to retain more</h2>
          </FadeUp>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {FEATURES.map((f, i) => (
              <FadeUp key={f.title} delay={i * 0.1}>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ type: "spring", stiffness: 320, damping: 26 }}
                  className="glass-card p-7 flex flex-col gap-4 h-full cursor-default"
                  style={{ boxShadow: `0 4px 24px ${f.glow}, 0 1px 0 rgba(255,255,255,0.03) inset` }}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${f.color} bg-background-raised border border-border`}>
                    {f.icon}
                  </div>
                  <h3 className="font-bold text-foreground">{f.title}</h3>
                  <p className="text-foreground-muted text-sm leading-relaxed">{f.desc}</p>
                </motion.div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="py-24 px-4">
        <FadeUp>
          <div className="max-w-2xl mx-auto text-center glass-card px-10 py-14 relative overflow-hidden">
            {/* Background glow */}
            <div className="absolute inset-0 pointer-events-none" aria-hidden
              style={{ background: "radial-gradient(ellipse 80% 80% at 50% 120%, rgba(99,102,241,0.12) 0%, transparent 60%)" }} />

            <p className="text-xs font-semibold text-accent-light uppercase tracking-[0.2em] mb-4">Ready?</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4 text-balance">
              Turn your next PDF into a smart study deck
            </h2>
            <p className="text-foreground-muted text-sm mb-8 leading-relaxed">
              It takes under a minute. Your AI-powered deck will be ready before your next study session.
            </p>
            <Link
              href="/upload"
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-accent text-white font-semibold hover:bg-accent-light transition-all shadow-glow hover:shadow-[0_0_50px_rgba(99,102,241,0.4)] text-sm"
            >
              Get Started — it&apos;s free
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><polyline points="9 18 15 12 9 6" /></svg>
            </Link>
          </div>
        </FadeUp>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border py-8 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-foreground-subtle">
          <span className="font-semibold text-foreground-muted">⚡ FlashCard Engine</span>
          <span>Built with Next.js · Gemini AI · SM-2 · Prisma · Framer Motion</span>
          <div className="flex items-center gap-4">
            <Link href="/upload" className="hover:text-foreground transition-colors">Upload</Link>
            <Link href="/dashboard" className="hover:text-foreground transition-colors">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
