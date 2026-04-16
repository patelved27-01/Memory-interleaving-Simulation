"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo } from "react";
import { useExplanationStore } from "@/store/explanationStore";

const prettyLabel: Record<string, string> = {
  sequential: "Sequential",
  random: "Random",
  strided: "Strided",
  burst: "Burst",
  none: "None",
  lowOrder: "Low-order",
  highOrder: "High-order",
  roundRobin: "Round-robin",
  stall: "Stall",
  queue: "Queue",
  reorder: "Reorder",
  retry: "Retry",
  parallel: "Parallel"
};

export function ExplanationPanel() {
  const current = useExplanationStore((state) => state.current);
  const allEntries = useExplanationStore((state) => state.entries);
  const entries = useMemo(() => allEntries.slice(0, 6), [allEntries]);
  const autoModeSelection = useExplanationStore((state) => state.autoModeSelection);

  return (
    <section className="rounded-2xl border border-blue-400/25 bg-panel p-4 shadow-glass backdrop-blur">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-blue-200">Live Explanation</h3>
      <div className="min-h-16">
        <AnimatePresence mode="wait">
          <motion.p
            key={current.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.5 }}
            className="text-sm leading-relaxed text-slate-200"
            style={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden"
            }}
          >
            {current.text}
          </motion.p>
        </AnimatePresence>
      </div>

      {autoModeSelection ? (
        <div className="mt-3 rounded-xl border border-cyan-400/20 bg-slate-900/50 p-3 text-xs text-cyan-100">
          <p className="mb-2 font-semibold uppercase tracking-[0.18em] text-cyan-200">Auto Mode Config</p>
          <p>Access Pattern: {prettyLabel[autoModeSelection.accessPattern] ?? autoModeSelection.accessPattern}</p>
          <p>Interleaving: {prettyLabel[autoModeSelection.interleavingStrategy] ?? autoModeSelection.interleavingStrategy}</p>
          <p>Conflict Strategy: {prettyLabel[autoModeSelection.conflictStrategy] ?? autoModeSelection.conflictStrategy}</p>
          <p>Banks: {autoModeSelection.bankCount}</p>
        </div>
      ) : null}

      <div className="mt-3 max-h-40 space-y-2 overflow-auto pr-1">
        {entries.map((entry) => (
          <div key={entry.id} className="rounded-lg border border-white/10 bg-slate-900/40 px-2 py-1.5 text-xs text-slate-200">
            <p
              style={{
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden"
              }}
            >
              {entry.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
