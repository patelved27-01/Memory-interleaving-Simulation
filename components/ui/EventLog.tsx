"use client";

import { useMemo } from "react";
import { useSimulationStore } from "@/store/simulationStore";
import { SimulationEvent } from "@/types/simulation";

const colorByKind: Record<string, string> = {
  request: "text-cyan-300",
  mapping: "text-blue-300",
  conflict: "text-red-300",
  queue: "text-yellow-300",
  complete: "text-emerald-300",
  mode: "text-violet-300",
  info: "text-slate-300"
};

export function EventLog() {
  const allEvents = useSimulationStore((state) => state.engine.events as SimulationEvent[]);
  const events = useMemo(() => allEvents.slice(0, 16), [allEvents]);
  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-panel p-4 shadow-glass backdrop-blur">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">Event Log</h3>
      <div className="max-h-64 space-y-2 overflow-auto pr-1 text-xs">
        {events.length === 0 ? <p className="text-slate-400">No events yet.</p> : null}
        {events.map((event: SimulationEvent) => (
          <div key={event.id} className="rounded-lg border border-white/10 bg-slate-900/40 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className={`font-medium uppercase ${colorByKind[event.kind] || "text-slate-300"}`}>{event.code ?? event.kind}</span>
              <span className="text-[11px] text-slate-400">t={event.tick}</span>
            </div>
            <p className="mt-1 text-slate-200">{event.message}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
