"use client";

import { useCallback, useState } from "react";
import { useDropzone, FileRejection } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

// ─── Icons (inline SVG — no extra deps) ──────────────────────────────────────

function IconUploadCloud({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 16 12 12 8 16" />
      <line x1="12" y1="12" x2="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </svg>
  );
}

function IconFile({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

function IconCheck({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconAlertCircle({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function IconSparkles({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z" />
      <path d="M19 13l.75 2.25L22 16l-2.25.75L19 19l-.75-2.25L16 16l2.25-.75z" />
      <path d="M5 17l.5 1.5L7 19l-1.5.5L5 21l-.5-1.5L3 19l1.5-.5z" />
    </svg>
  );
}

// ─── Upload Steps ─────────────────────────────────────────────────────────────

const UPLOAD_STEPS = [
  { label: "Reading your PDF...",               icon: "📄" },
  { label: "Extracting key concepts...",        icon: "🔍" },
  { label: "Generating flashcards with AI...", icon: "✨" },
  { label: "Saving your deck...",              icon: "💾" },
];

// ─── State Types ──────────────────────────────────────────────────────────────

type UploadState =
  | { phase: "idle" }
  | { phase: "file-selected"; file: File }
  | { phase: "loading"; step: number }
  | { phase: "success"; deckId: string; cardCount: number; deckTitle: string }
  | { phase: "error"; message: string };

// ─── Helper ───────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── UploadZone Component ─────────────────────────────────────────────────────

export default function UploadZone() {
  const router = useRouter();
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const [title, setTitle] = useState("");
  const [targetCardCount, setTargetCardCount] = useState(20);
  const [rejectionMsg, setRejectionMsg] = useState<string | null>(null);

  // ── react-dropzone ─────────────────────────────────────────────────────────
  const onDrop = useCallback(
    (accepted: File[]) => {
      setRejectionMsg(null);
      if (accepted.length === 0) return;
      const file = accepted[0];
      setState({ phase: "file-selected", file });
      // Pre-fill title from filename (strip extension)
      const baseName = file.name.replace(/\.pdf$/i, "").replace(/[-_]/g, " ");
      setTitle(baseName.charAt(0).toUpperCase() + baseName.slice(1));
    },
    []
  );

  const onDropRejected = useCallback(
    (fileRejections: FileRejection[]) => {
      const code = fileRejections[0]?.errors[0]?.code;
      if (code === "file-too-large") setRejectionMsg("File exceeds 10 MB limit.");
      else if (code === "file-invalid-type") setRejectionMsg("Only PDF files are accepted.");
      else setRejectionMsg("Could not read this file. Please try another PDF.");
    },
    []
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    onDropRejected,
    accept: { "application/pdf": [".pdf"] },
    maxSize: 10 * 1024 * 1024, // 10 MB
    maxFiles: 1,
    disabled: state.phase === "loading" || state.phase === "success",
  });

  // ── Submit handler ─────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (state.phase !== "file-selected") return;
    if (!title.trim()) return;

    const file = state.file;

    // Animate through steps
    const advanceStep = (step: number) =>
      setState({ phase: "loading", step });

    advanceStep(0);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title.trim());
    formData.append("targetCardCount", targetCardCount.toString());

    // Simulate progress steps while waiting for the real response
    const stepTimings = [600, 1200, 1800]; // ms delays for steps 1–3
    let stepIdx = 1;
    const stepInterval = setInterval(() => {
      if (stepIdx < UPLOAD_STEPS.length - 1) {
        advanceStep(stepIdx);
        stepIdx++;
      }
    }, stepTimings[stepIdx - 1] ?? 1200);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      clearInterval(stepInterval);
      advanceStep(3); // "Saving your deck..."

      await new Promise((r) => setTimeout(r, 500)); // brief pause on last step

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setState({
          phase: "error",
          message:
            (data as { error?: string }).error ??
            `Upload failed (${res.status}). Please try again.`,
        });
        return;
      }

      const data = (await res.json()) as {
        deckId: string;
        estimatedCards: number;
        title: string;
      };

      setState({
        phase: "success",
        deckId: data.deckId,
        cardCount: data.estimatedCards,
        deckTitle: data.title,
      });

      // Redirect after 2.5s so user can read the success message
      setTimeout(() => router.push("/dashboard"), 2500);
    } catch {
      clearInterval(stepInterval);
      setState({
        phase: "error",
        message:
          "Network error — check your connection and try again.",
      });
    }
  };

  const reset = () => {
    setState({ phase: "idle" });
    setTitle("");
    setRejectionMsg(null);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="w-full max-w-2xl mx-auto space-y-5">

      {/* ── Drop Zone ── */}
      <AnimatePresence mode="wait">
        {(state.phase === "idle" || state.phase === "file-selected") && (
          <motion.div
            key="dropzone"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            whileHover={{ scale: state.phase === "idle" ? 1.008 : 1 }}
          >
            <div
              {...getRootProps()}
              className={[
                "relative cursor-pointer rounded-xl border-2 border-dashed px-8 py-12 text-center transition-all duration-200",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                isDragReject
                  ? "border-error bg-[var(--error-bg)]"
                  : isDragActive
                  ? "border-accent bg-[var(--accent-glow)] scale-[1.01]"
                  : state.phase === "file-selected"
                  ? "border-[var(--success)] bg-[var(--success-bg)]"
                  : "border-border bg-background-card hover:border-[var(--accent-light)] hover:bg-[var(--accent-glow)]",
              ].join(" ")}
            >
              <input {...getInputProps()} />

              <AnimatePresence mode="wait">
                {state.phase === "file-selected" ? (
                  // ── File selected state
                  <motion.div
                    key="file"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center gap-3"
                  >
                    <div className="relative">
                      <div className="w-14 h-14 rounded-xl bg-[var(--success-bg)] border border-[var(--success)] flex items-center justify-center">
                        <IconFile className="w-7 h-7 text-[var(--success)]" />
                      </div>
                      <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--success)] flex items-center justify-center shadow-sm">
                        <IconCheck className="w-3 h-3 text-white" />
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--success)] text-sm">
                        {state.file.name}
                      </p>
                      <p className="text-foreground-subtle text-xs mt-0.5">
                        {formatBytes(state.file.size)}
                      </p>
                    </div>
                    <p className="text-foreground-subtle text-xs">
                      Click or drop to change file
                    </p>
                  </motion.div>
                ) : (
                  // ── Idle / drag state
                  <motion.div
                    key="idle"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center gap-4"
                  >
                    <motion.div
                      animate={isDragActive ? { y: -4, scale: 1.1 } : { y: 0, scale: 1 }}
                      transition={{ type: "spring", stiffness: 300 }}
                      className={[
                        "w-16 h-16 rounded-2xl flex items-center justify-center border transition-colors",
                        isDragActive
                          ? "bg-[var(--accent-glow-hover)] border-accent text-accent"
                          : "bg-background-raised border-border text-foreground-muted",
                      ].join(" ")}
                    >
                      <IconUploadCloud className="w-8 h-8" />
                    </motion.div>

                    <div>
                      <p className="font-semibold text-foreground text-base">
                        {isDragActive
                          ? "Release to upload"
                          : "Drop your PDF here or click to browse"}
                      </p>
                      <p className="text-foreground-subtle text-sm mt-1">
                        PDF files only · max 10 MB
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Rejection message ── */}
      <AnimatePresence>
        {rejectionMsg && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[var(--error-bg)] border border-[var(--error)] text-[var(--error)] text-sm"
          >
            <IconAlertCircle className="w-4 h-4 flex-shrink-0" />
            {rejectionMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Title input + submit ── */}
      <AnimatePresence>
        {state.phase === "file-selected" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, delay: 0.05 }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="deck-title"
                className="block text-sm font-medium text-foreground-muted tracking-wide"
              >
                Deck Title
              </label>
              <input
                id="deck-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 5 — Cell Biology"
                maxLength={100}
                className={[
                  "w-full px-4 py-3 rounded-lg text-sm",
                  "bg-background-raised border border-border",
                  "text-foreground placeholder:text-foreground-subtle",
                  "focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent",
                  "transition-shadow duration-150",
                ].join(" ")}
              />
              <p className="text-right text-xs text-foreground-subtle">
                {title.length}/100
              </p>
            </div>

            <div className="space-y-3 pt-2 pb-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="target-card-count"
                  className="block text-sm font-medium text-foreground-muted tracking-wide"
                >
                  Number of Flashcards
                </label>
                <span className="text-sm font-semibold text-accent">
                  {targetCardCount} cards
                </span>
              </div>
              <input
                id="target-card-count"
                type="range"
                min={5}
                max={100}
                step={5}
                value={targetCardCount}
                onChange={(e) => setTargetCardCount(parseInt(e.target.value, 10))}
                className="w-full h-2 bg-background-raised rounded-lg appearance-none cursor-pointer accent-accent"
              />
              <div className="flex justify-between text-xs text-foreground-subtle font-medium">
                <span>5</span>
                <span>100</span>
              </div>
            </div>

            <motion.button
              id="generate-flashcards-btn"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleSubmit}
              disabled={!title.trim()}
              className={[
                "w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-lg",
                "font-semibold text-sm tracking-wide",
                "transition-all duration-200",
                !title.trim()
                  ? "bg-background-raised text-foreground-subtle border border-border cursor-not-allowed"
                  : "bg-accent text-white hover:bg-accent-light shadow-glow hover:shadow-[0_0_50px_rgba(99,102,241,0.35)] cursor-pointer",
              ].join(" ")}
            >
              <IconSparkles className="w-4 h-4" />
              Generate Flashcards
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Loading state ── */}
      <AnimatePresence>
        {state.phase === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="glass-card p-8 space-y-6"
          >
            {/* Animated spinner */}
            <div className="flex justify-center">
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 rounded-full border-2 border-border" />
                <div className="absolute inset-0 rounded-full border-2 border-t-accent animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center text-2xl">
                  {UPLOAD_STEPS[state.step]?.icon}
                </div>
              </div>
            </div>

            {/* Current step label */}
            <div className="text-center">
              <AnimatePresence mode="wait">
                <motion.p
                  key={state.step}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="font-semibold text-foreground"
                >
                  {UPLOAD_STEPS[state.step]?.label}
                </motion.p>
              </AnimatePresence>
              <p className="text-foreground-subtle text-sm mt-1">
                This usually takes 15–40 seconds
              </p>
            </div>

            {/* Step dots */}
            <div className="flex items-center justify-center gap-2">
              {UPLOAD_STEPS.map((_, i) => (
                <motion.div
                  key={i}
                  animate={{
                    width: i === state.step ? 24 : 6,
                    opacity: i <= state.step ? 1 : 0.25,
                    backgroundColor:
                      i < state.step ? "#22c55e" : i === state.step ? "#6366f1" : "#3f3f46",
                  }}
                  transition={{ duration: 0.3 }}
                  className="h-1.5 rounded-full"
                />
              ))}
            </div>

            {/* Step checklist */}
            <div className="space-y-2">
              {UPLOAD_STEPS.map((step, i) => (
                <div
                  key={i}
                  className={[
                    "flex items-center gap-3 text-sm transition-colors",
                    i < state.step
                      ? "text-[var(--success)]"
                      : i === state.step
                      ? "text-foreground"
                      : "text-foreground-subtle",
                  ].join(" ")}
                >
                  <div
                    className={[
                      "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all",
                      i < state.step
                        ? "bg-[var(--success-bg)] border border-[var(--success)]"
                        : i === state.step
                        ? "border-2 border-accent"
                        : "border border-border",
                    ].join(" ")}
                  >
                    {i < state.step && <IconCheck className="w-3 h-3" />}
                    {i === state.step && (
                      <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                    )}
                  </div>
                  {step.label}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Success state ── */}
      <AnimatePresence>
        {state.phase === "success" && (
          <motion.div
            key="success"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="glass-card p-8 text-center space-y-4"
          >
            {/* Checkmark burst */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.15, type: "spring", stiffness: 400, damping: 18 }}
              className="w-20 h-20 rounded-full bg-[var(--success-bg)] border border-[var(--success)] flex items-center justify-center mx-auto"
            >
              <IconCheck className="w-10 h-10 text-[var(--success)]" />
            </motion.div>

            <div>
              <h3 className="text-xl font-bold text-foreground">Deck Created!</h3>
              <p className="text-foreground-muted text-sm mt-1">
                <span className="text-foreground font-medium">&quot;{state.deckTitle}&quot;</span> is
                being generated with{" "}
                <span className="text-accent-light font-semibold">~{state.cardCount} cards</span>
              </p>
            </div>

            <div className="bg-background-raised border border-border rounded-lg px-4 py-3 text-sm text-foreground-subtle">
              ✨ AI is still generating your cards in the background.
              <br />
              Redirecting to your dashboard…
            </div>

            {/* Progress bar */}
            <div className="h-1 bg-border rounded-full overflow-hidden">
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 2.5, ease: "linear" }}
                className="h-full bg-accent rounded-full"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Error state ── */}
      <AnimatePresence>
        {state.phase === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--error-bg)] border border-[var(--error)] flex items-center justify-center flex-shrink-0">
                <IconAlertCircle className="w-5 h-5 text-[var(--error)]" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground text-sm">Upload failed</h3>
                <p className="text-foreground-muted text-sm mt-0.5">{state.message}</p>
              </div>
            </div>

            <button
              id="retry-upload-btn"
              onClick={reset}
              className="w-full py-2.5 rounded-lg border border-border text-sm text-foreground-muted hover:text-foreground hover:border-foreground-subtle transition-colors"
            >
              Try again
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
