"use client";

import { ConfigSection } from "@/components/ui/ConfigSection";
import { useSimulationStore } from "@/store/simulationStore";

function SliderField({
  label,
  min,
  max,
  step,
  value,
  onChange
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-xs text-slate-200">
        <span>{label}</span>
        <span className="font-semibold text-cyan-200">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step ?? 1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-cyan-400"
        suppressHydrationWarning
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-xs text-slate-200">
      <span className="mb-1 block">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-white/20 bg-slate-900/70 p-2 text-slate-100"
        suppressHydrationWarning
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-slate-900/45 px-3 py-2 text-xs text-slate-100">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-cyan-400" suppressHydrationWarning />
    </label>
  );
}

export function ControlPanel() {
  const { engine, setConfig, start, pause, resume, reset, step, autoMode, triggerCameraReset } = useSimulationStore();
  const config = engine.config;

  return (
    <aside className="space-y-3">
      <ConfigSection title="Simulation Control" subtitle="Run the engine cycle-by-cycle or continuously.">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button onClick={start} className="btn-primary" suppressHydrationWarning>Start</button>
          <button onClick={pause} className="btn-secondary" suppressHydrationWarning>Pause</button>
          <button onClick={resume} className="btn-secondary" suppressHydrationWarning>Resume</button>
          <button onClick={reset} className="btn-secondary" suppressHydrationWarning>Reset</button>
          <button onClick={step} className="btn-secondary" suppressHydrationWarning>Step Forward</button>
          <button onClick={autoMode} className="btn-primary" suppressHydrationWarning>Auto Mode</button>
        </div>
        <SliderField label="Simulation Speed" min={1} max={6} step={0.2} value={config.packetSpeed} onChange={(v) => setConfig("packetSpeed", v)} />
        <SelectField
          label="Animation Speed"
          value={String(config.animationSpeed)}
          options={[
            { label: "0.5x Slow", value: "0.5" },
            { label: "1x Normal", value: "1" },
            { label: "2x Fast", value: "2" }
          ]}
          onChange={(v) => setConfig("animationSpeed", Number(v) as 0.5 | 1 | 2)}
        />
      </ConfigSection>

      <ConfigSection title="Memory Configuration">
        <SliderField label="Memory Banks" min={4} max={6} value={config.bankCount} onChange={(v) => setConfig("bankCount", v)} />
        <SliderField label="Queue Size" min={4} max={48} value={config.queueSize} onChange={(v) => setConfig("queueSize", v)} />
        <SliderField label="Request Rate" min={1} max={8} value={config.requestRate} onChange={(v) => setConfig("requestRate", v)} />
        <SliderField label="Address Space" min={64} max={4096} step={64} value={config.addressSpace} onChange={(v) => setConfig("addressSpace", v)} />
        <SliderField label="Burst Size" min={2} max={10} value={config.burstSize} onChange={(v) => setConfig("burstSize", v)} />
      </ConfigSection>

      <ConfigSection title="Access Pattern">
        <SelectField
          label="Pattern"
          value={config.accessPattern}
          options={[
            { label: "Sequential", value: "sequential" },
            { label: "Random", value: "random" },
            { label: "Strided", value: "strided" },
            { label: "Burst", value: "burst" },
            { label: "Custom (Scaffold)", value: "custom" }
          ]}
          onChange={(v) => setConfig("accessPattern", v as typeof config.accessPattern)}
        />
        <SliderField label="Stride" min={1} max={16} value={config.stride} onChange={(v) => setConfig("stride", v)} />
      </ConfigSection>

      <ConfigSection title="Interleaving Strategy">
        <SelectField
          label="Mapping"
          value={config.interleavingStrategy}
          options={[
            { label: "No Interleaving", value: "none" },
            { label: "Low-order", value: "lowOrder" },
            { label: "High-order", value: "highOrder" },
            { label: "Round-robin", value: "roundRobin" }
          ]}
          onChange={(v) => setConfig("interleavingStrategy", v as typeof config.interleavingStrategy)}
        />
      </ConfigSection>

      <ConfigSection title="Conflict Resolution Strategy">
        <SelectField
          label="Resolver"
          value={config.conflictStrategy}
          options={[
            { label: "Stall", value: "stall" },
            { label: "Queue Buffering", value: "queue" },
            { label: "Reorder Requests", value: "reorder" },
            { label: "Retry Later", value: "retry" },
            { label: "Parallel Issue", value: "parallel" }
          ]}
          onChange={(v) => setConfig("conflictStrategy", v as typeof config.conflictStrategy)}
        />
      </ConfigSection>

      <ConfigSection title="Layout / View">
        <SelectField
          label="Bank Layout"
          value={config.layoutMode}
          options={[
            { label: "Horizontal", value: "horizontal" },
            { label: "Circular", value: "circular" },
            { label: "Grid", value: "grid" }
          ]}
          onChange={(v) => setConfig("layoutMode", v as typeof config.layoutMode)}
        />
        <Toggle label="Show Labels" checked={config.showLabels} onChange={(v) => setConfig("showLabels", v)} />
        <Toggle label="Packet Trails" checked={config.showTrails} onChange={(v) => setConfig("showTrails", v)} />
        <Toggle label="Glow Effects" checked={config.glowEffects} onChange={(v) => setConfig("glowEffects", v)} />
        <Toggle label="Cinematic Mode" checked={config.cinematicMode} onChange={(v) => setConfig("cinematicMode", v)} />
        <Toggle label="Sound Effects" checked={config.soundEffects} onChange={(v) => setConfig("soundEffects", v)} />
        <button onClick={triggerCameraReset} className="btn-secondary w-full" suppressHydrationWarning>Reset Camera</button>
      </ConfigSection>
    </aside>
  );
}
