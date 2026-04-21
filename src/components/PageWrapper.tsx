"use client";

import { motion } from "framer-motion";
import { ReactNode } from "react";

/**
 * PageWrapper
 *
 * Wraps every page in a Framer Motion fade-in + subtle slide-up.
 * Use this as the outer wrapper for all page components.
 */
export default function PageWrapper({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
    >
      {children}
    </motion.div>
  );
}
