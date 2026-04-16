# Interactive 3D Simulator for Memory Interleaving and Bank Conflicts

A premium educational Next.js dashboard that visualizes memory interleaving, bank conflicts, conflict resolution, and HBM-like scaling in an interactive 3D scene.

## 1) Installation

1. Open terminal in the project folder.
2. Install dependencies:

```bash
npm install
```

3. Run in development mode:

```bash
npm run dev
```

4. Open `http://localhost:3000`.

## 2) Build and run production

```bash
npm run build
npm run start
```

## 3) Main dependencies

- Next.js (App Router)
- React and React DOM
- Tailwind CSS
- React Three Fiber + Three.js + Drei
- Zustand
- Framer Motion
- Recharts

## 4) Project structure and file roles

- `app/layout.tsx`: Root layout and metadata.
- `app/page.tsx`: Main three-panel dashboard composition.
- `app/globals.css`: Global futuristic style, gradient background, grid effect, utility button classes.
- `store/simulationStore.ts`: Zustand global state, timer control, simulation actions, auto mode, save/load config.
- `types/simulation.ts`: Simulation types, config models, runtime entities.
- `lib/data/defaultConfig.ts`: Default configuration and limits.
- `lib/simulation/requestGenerator.ts`: Access pattern address generation.
- `lib/simulation/bankMapping.ts`: Interleaving and bank mapping strategies.
- `lib/simulation/conflictResolver.ts`: Conflict strategy behavior.
- `lib/simulation/metrics.ts`: Runtime metric calculations.
- `lib/simulation/engine.ts`: Tick-based simulation orchestrator.
- `components/ui/*`: Header, controls, metrics, events, explanations, legends, hover UI.
- `components/scene/*`: 3D scene primitives and visual hardware blocks.

## 5) Extension points

- Add new access patterns in `lib/simulation/requestGenerator.ts`.
- Add new interleaving algorithms in `lib/simulation/bankMapping.ts`.
- Add new conflict strategies in `lib/simulation/conflictResolver.ts`.
- Extend metrics in `lib/simulation/metrics.ts` and `components/ui/MetricsPanel.tsx`.
- Add extra 3D hardware blocks in `components/scene/*` and include in `components/scene/MemoryScene.tsx`.
- Add configuration controls in `components/ui/ControlPanel.tsx` and bind to store in `store/simulationStore.ts`.

## 6) Educational behavior already implemented

- Sequential, random, strided, burst access patterns.
- No interleaving, low-order, high-order, round-robin mapping.
- Stall, queue, reorder, retry, parallel conflict handling.
- HBM mode expands effective bank count and parallel issue capacity.
- Beginner explanation mode for non-technical audience.
- Hover tooltips and click-to-pin object info cards.

## 7) Notes

This is a strong initial production-style baseline focused on modularity and extensibility. You can now layer advanced queue models, richer packet trajectories, additional scheduling algorithms, and deeper statistical analysis without rewriting the architecture.
