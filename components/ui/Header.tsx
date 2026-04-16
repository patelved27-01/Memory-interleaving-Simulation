"use client";

import { motion } from "framer-motion";
import { useSimulationStore } from "@/store/simulationStore";

const statusStyle: Record<string, string> = {
  idle: "bg-slate-500/20 text-slate-200",
  running: "bg-emerald-500/20 text-emerald-300",
  paused: "bg-yellow-500/20 text-yellow-300"
};

export function Header() {
  const { engine, start, pause, resume, reset, autoMode, saveConfig, loadConfig } = useSimulationStore();

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="sticky top-2 z-20 mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-panel px-4 py-3 shadow-glass backdrop-blur"
    >
      <div>
        <h1 className="text-lg font-bold tracking-[0.1em] text-cyan-100">Interactive 3D Memory Interleaving Simulator</h1>
        <p className="text-xs text-slate-300">Mode: {engine.config.hbmMode ? "HBM Parallel Memory" : "Standard Memory Banks"}</p>
        <p className="text-[11px] text-slate-400">Cinematic: {engine.config.cinematicMode ? "ON" : "OFF"} | Sound: {engine.config.soundEffects ? "ON" : "OFF"}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle[engine.status]}`}>{engine.status}</span>
        <button onClick={start} className="btn-primary" suppressHydrationWarning>Run</button>
        <button onClick={pause} className="btn-secondary" suppressHydrationWarning>Pause</button>
        <button onClick={resume} className="btn-secondary" suppressHydrationWarning>Resume</button>
        <button onClick={reset} className="btn-secondary" suppressHydrationWarning>Reset</button>
        <button onClick={autoMode} className="btn-primary" suppressHydrationWarning>Auto Mode</button>
        <button onClick={saveConfig} className="btn-secondary" suppressHydrationWarning>Save Config</button>
        <button onClick={loadConfig} className="btn-secondary" suppressHydrationWarning>Load Config</button>
      </div>
    </motion.header>
  );
}
