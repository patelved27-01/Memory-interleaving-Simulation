"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useSimulationStore } from "@/store/simulationStore";

export function Tooltip() {
  const hovered = useSimulationStore((state) => state.hovered);

  return (
    <AnimatePresence>
      {hovered ? (
        <motion.div
          key={hovered.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          className="pointer-events-none absolute bottom-4 left-4 z-20 w-72 rounded-xl border border-cyan-300/30 bg-slate-950/85 p-3 shadow-neon backdrop-blur"
        >
          <h4 className="text-sm font-semibold text-cyan-200">{hovered.title}</h4>
          <p className="mt-1 text-xs text-slate-200">{hovered.subtitle}</p>
          {hovered.status ? <p className="mt-2 text-xs text-slate-300">Status: {hovered.status}</p> : null}
          {hovered.queue !== undefined ? <p className="text-xs text-slate-300">Current queue: {hovered.queue}</p> : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
