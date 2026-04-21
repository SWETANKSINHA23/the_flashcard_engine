"use client";

import { motion, useInView } from "framer-motion";
import { useRef } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProgressBarProps {
  /** Value between 0 and 100 */
  percent: number;
  /** Show the percentage label next to the bar */
  showLabel?: boolean;
  /** Extra Tailwind classes for the wrapper */
  className?: string;
  /** Height in pixels (default: 6) */
  height?: number;
}

// ─── Color bands ──────────────────────────────────────────────────────────────

function getGradient(percent: number): string {
  if (percent >= 70) {
    // Green
    return "linear-gradient(90deg, #16a34a, #22c55e)";
  }
  if (percent >= 30) {
    // Amber
    return "linear-gradient(90deg, #d97706, #f59e0b)";
  }
  // Red
  return "linear-gradient(90deg, #dc2626, #ef4444)";
}

function getLabelColor(percent: number): string {
  if (percent >= 70) return "text-[#22c55e]";
  if (percent >= 30) return "text-[#f59e0b]";
  return "text-[#ef4444]";
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ProgressBar({
  percent,
  showLabel = true,
  className = "",
  height = 6,
}: ProgressBarProps) {
  const clampedPct = Math.min(100, Math.max(0, Math.round(percent)));
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "0px 0px -20px 0px" });

  return (
    <div ref={ref} className={`flex items-center gap-2.5 ${className}`}>
      {/* Track */}
      <div
        className="flex-1 rounded-full overflow-hidden"
        style={{
          height,
          background: "var(--border)",
        }}
      >
        {/* Fill */}
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: isInView ? `${clampedPct}%` : 0 }}
          transition={{ duration: 0.9, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 }}
          style={{
            height: "100%",
            background: getGradient(clampedPct),
            borderRadius: 9999,
          }}
        />
      </div>

      {/* Label */}
      {showLabel && (
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: isInView ? 1 : 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className={`text-xs font-semibold tabular-nums min-w-[36px] text-right ${getLabelColor(clampedPct)}`}
        >
          {clampedPct}%
        </motion.span>
      )}
    </div>
  );
}
