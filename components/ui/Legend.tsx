const items = [
  { label: "CPU / Source", color: "bg-cyan-400" },
  { label: "READ Packet", color: "bg-blue-500" },
  { label: "WRITE Packet", color: "bg-violet-500" },
  { label: "Queued", color: "bg-amber-400" },
  { label: "Conflict", color: "bg-red-500" },
  { label: "Memory Bank", color: "bg-violet-400" }
];

export function Legend() {
  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-panel p-4 shadow-glass backdrop-blur">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">Legend</h3>
      <div className="grid grid-cols-1 gap-2 text-xs text-slate-200">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-2">
            <span className={`h-3 w-3 rounded-full ${item.color} shadow-neon`} />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
