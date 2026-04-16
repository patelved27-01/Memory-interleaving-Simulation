"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis
} from "recharts";
import { useSimulationStore } from "@/store/simulationStore";
import { EngineState } from "@/types/simulation";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/45 p-3">
      <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-100">{value}</p>
    </div>
  );
}

export function MetricsPanel() {
  const { metrics, history } = useSimulationStore((state) => state.engine as EngineState);
  return (
    <section className="space-y-3 rounded-2xl border border-cyan-400/20 bg-panel p-4 shadow-glass backdrop-blur">
      <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">Live Metrics</h3>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <Stat label="Throughput" value={`${metrics.throughput}/tick`} />
        <Stat label="Avg Latency" value={`${metrics.latencyMs.toFixed(0)} ms`} />
        <Stat label="Conflict Rate" value={`${(metrics.conflictRate * 100).toFixed(1)}%`} />
        <Stat label="Utilization" value={`${(metrics.bankUtilization * 100).toFixed(1)}%`} />
        <Stat label="Queue Length" value={metrics.queueLength} />
        <Stat label="Completed" value={metrics.completedRequests} />
        <Stat label="READ Done" value={metrics.readCompleted} />
        <Stat label="WRITE Done" value={metrics.writeCompleted} />
        <Stat label="Stalled" value={metrics.stalledRequests} />
        <Stat label="Active Banks" value={metrics.activeBanks} />
      </div>

      <div className="h-44 rounded-xl border border-white/10 bg-slate-950/50 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" />
            <XAxis dataKey="tick" stroke="#89a" fontSize={10} />
            <YAxis stroke="#89a" fontSize={10} />
            <RechartsTooltip contentStyle={{ background: "#061125", border: "1px solid #2dd4bf33" }} />
            <Line type="monotone" dataKey="throughput" stroke="#22d3ee" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="conflicts" stroke="#ef4444" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="utilization" stroke="#34d399" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
