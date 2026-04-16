"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useSimulationStore } from "@/store/simulationStore";

export function SelectedInfoCard() {
  const selected = useSimulationStore((state) => state.selected);
  const selectObject = useSimulationStore((state) => state.selectObject);

  return (
    <AnimatePresence>
      {selected ? (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="rounded-2xl border border-emerald-300/25 bg-panel p-4 shadow-glass backdrop-blur"
        >
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-200">Pinned Object</h3>
            <button onClick={() => selectObject(undefined)} className="rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-200">
              Close
            </button>
          </div>
          <h4 className="text-base font-semibold text-emerald-100">{selected.title}</h4>
          <ul className="mt-2 space-y-1 text-xs text-slate-200">
            {selected.details.map((line, idx) => (
              <li key={`${selected.id}-${idx}`}>{line}</li>
            ))}
          </ul>
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}
