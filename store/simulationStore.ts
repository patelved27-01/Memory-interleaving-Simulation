"use client";

import { create } from "zustand";
import { defaultConfig } from "@/lib/data/defaultConfig";
import { playConflictSfx, playProcessingHumSfx, playSetupSfx, playSuccessSfx, playWhooshSfx } from "@/lib/sound/sfx";
import { explainEvent } from "@/lib/simulation/eventNarration";
import { initializeEngineState, pushEvent, tickEngine } from "../lib/simulation/engine";
import { useExplanationStore } from "@/store/explanationStore";
import {
  AutoModeSelection,
  HoverInfo,
  InterleavingStrategy,
  SelectedObjectInfo,
  SimulationConfig,
  SystemEventCode
} from "@/types/simulation";

type SetupFocusTarget = "cpu" | "controller" | "buffer" | "banks" | "overview";

interface SimulationStore {
  engine: ReturnType<typeof initializeEngineState>;
  hovered?: HoverInfo;
  selected?: SelectedObjectInfo;
  timer?: number;
  setupFocus: SetupFocusTarget;
  lastNarratedEventId?: string;
  setConfig: <K extends keyof SimulationConfig>(key: K, value: SimulationConfig[K]) => void;
  patchConfig: (partial: Partial<SimulationConfig>) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  step: () => void;
  autoMode: () => void;
  setHover: (hover?: HoverInfo) => void;
  selectObject: (selected?: SelectedObjectInfo) => void;
  resetCameraSignal: number;
  triggerCameraReset: () => void;
  saveConfig: () => void;
  loadConfig: () => void;
}

const stopTimer = (timer?: number) => {
  if (timer) {
    window.cancelAnimationFrame(timer);
  }
};

const toFiniteNumber = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const safeAnimationSpeed = (value: unknown): SimulationConfig["animationSpeed"] => {
  const n = toFiniteNumber(value, 1);
  if (n <= 0.75) return 0.5;
  if (n <= 1.5) return 1;
  return 2;
};

const sanitizeConfig = (config: SimulationConfig): SimulationConfig => ({
  ...config,
  bankCount: Math.round(clamp(toFiniteNumber(config.bankCount, defaultConfig.bankCount), 4, 64)),
  queueSize: Math.round(clamp(toFiniteNumber(config.queueSize, defaultConfig.queueSize), 1, 256)),
  requestRate: Math.round(clamp(toFiniteNumber(config.requestRate, defaultConfig.requestRate), 1, 64)),
  addressSpace: Math.round(clamp(toFiniteNumber(config.addressSpace, defaultConfig.addressSpace), 8, 1_048_576)),
  burstSize: Math.round(clamp(toFiniteNumber(config.burstSize, defaultConfig.burstSize), 1, 128)),
  stride: Math.round(clamp(toFiniteNumber(config.stride, defaultConfig.stride), 1, 1024)),
  packetSpeed: clamp(toFiniteNumber(config.packetSpeed, defaultConfig.packetSpeed), 0.1, 12),
  animationSpeed: safeAnimationSpeed(config.animationSpeed)
});

const normalizeConfig = (config: SimulationConfig): SimulationConfig => {
  const safe = sanitizeConfig(config);
  const withHbm = safe.hbmMode ? Math.max(safe.bankCount, 16) : safe.bankCount;
  return {
    ...safe,
    bankCount: withHbm
  };
};

const randomOption = <T,>(options: T[]) => options[Math.floor(Math.random() * options.length)];
const delay = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const publishExplanation = (text: string, code?: SystemEventCode, tick?: number) => {
  useExplanationStore.getState().publish(text, code, tick);
};

const setAutoModeSelection = (selection?: AutoModeSelection) => {
  useExplanationStore.getState().setAutoModeSelection(selection);
};

const setExplanationSpeed = (multiplier: number) => {
  useExplanationStore.getState().setSpeedMultiplier(multiplier);
};

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  engine: initializeEngineState(defaultConfig),
  resetCameraSignal: 0,
  setupFocus: "overview",
  lastNarratedEventId: undefined,

  setConfig: (key, value) => {
    set((state) => {
      const config = normalizeConfig({ ...state.engine.config, [key]: value });
      if (key === "animationSpeed") {
        setExplanationSpeed(Number(value));
      }
      const nextEngine = {
        ...state.engine,
        config
      };
      if (key === "bankCount" || key === "hbmMode") {
        const resetEngine = initializeEngineState(config);
        resetEngine.status = state.engine.status;
        return { ...state, engine: resetEngine };
      }
      return { ...state, engine: nextEngine };
    });
  },

  patchConfig: (partial) => {
    set((state) => {
      const config = normalizeConfig({ ...state.engine.config, ...partial });
      setExplanationSpeed(config.animationSpeed);
      const resetEngine = initializeEngineState(config);
      resetEngine.status = state.engine.status;
      pushEvent(resetEngine, {
        tick: resetEngine.tick,
        kind: "info",
        message: "Configuration updated"
      });
      publishExplanation("Configuration changed. The simulator state has been rebuilt with the new parameters.");
      return { ...state, engine: resetEngine };
    });
  },

  start: () => {
    const current = get();
    stopTimer(current.timer);

    if (current.engine.setup.phase === "running") {
      return;
    }

    const simulationLoop = () => {
      let rafId = 0;
      let lastFrame = performance.now();
      let accumulatorMs = 0;
      const stepMs = 200;

      const frame = (now: number) => {
        const state = get();
        if (state.engine.status !== "running") {
          return;
        }

        const deltaMs = Math.min(100, Math.max(1, now - lastFrame));
        lastFrame = now;
        accumulatorMs += deltaMs;

        if (accumulatorMs < stepMs) {
          rafId = window.requestAnimationFrame(frame);
          set({ timer: rafId });
          return;
        }

        const consumeMs = accumulatorMs;
        accumulatorMs = 0;

        set((curr) => {
          const previousEventId = curr.engine.events[0]?.id;
          const engine = tickEngine(curr.engine, consumeMs);
          const newest = engine.events[0];

          if (newest && newest.id !== previousEventId) {
            if (engine.config.soundEffects && newest.code === "REQUEST_CREATED") {
              playWhooshSfx();
            }
            if (engine.config.soundEffects && newest.code === "CONFLICT_DETECTED") {
              playConflictSfx();
            }
            if (engine.config.soundEffects && newest.code === "BANK_PROCESSING") {
              playProcessingHumSfx();
            }
            if (engine.config.soundEffects && newest.code === "REQUEST_COMPLETED") {
              playSuccessSfx();
            }

            if (newest.code === "REQUEST_MAPPED") {
              const match = newest.message.match(/Bank\s+(\d+)/i);
              const mappedBank = match ? Number(match[1]) : undefined;
              publishExplanation(
                explainEvent("REQUEST_MAPPED", {
                  bankId: mappedBank,
                  strategy: engine.config.interleavingStrategy
                }),
                "REQUEST_MAPPED",
                engine.tick
              );
            } else if (newest.code === "CONFLICT_DETECTED") {
              publishExplanation(
                explainEvent("CONFLICT_DETECTED", {
                  conflictStrategy: engine.config.conflictStrategy
                }),
                "CONFLICT_DETECTED",
                engine.tick
              );
            } else if (newest.code === "DATA_STORED") {
              publishExplanation(explainEvent("DATA_STORED"), "DATA_STORED", engine.tick);
            } else if (newest.code === "DATA_RETURNED") {
              publishExplanation(explainEvent("DATA_RETURNED"), "DATA_RETURNED", engine.tick);
            } else if (newest.code) {
              publishExplanation(engine.explanation, newest.code, engine.tick);
            } else {
              publishExplanation(engine.explanation, undefined, engine.tick);
            }
          }

          return {
            ...curr,
            engine,
            lastNarratedEventId: newest?.id
          };
        });

        const refreshed = get();
        if (refreshed.engine.simulationPhase !== "ended" && refreshed.engine.status === "running") {
          rafId = window.requestAnimationFrame(frame);
          set({ timer: rafId });
        }
      };

      rafId = window.requestAnimationFrame(frame);
      set({ timer: rafId });
    };

    if (current.engine.setup.phase === "complete") {
      set((state) => ({ ...state, engine: { ...state.engine, status: "running" as const } }));
      simulationLoop();
      return;
    }

    if (!current.engine.config.cinematicMode) {
      set((state) => ({
        ...state,
        engine: {
          ...state.engine,
          status: "running" as const,
          simulationPhase: "running" as const,
          setup: {
            ...state.engine.setup,
            phase: "complete",
            cpuReady: true,
            cpuLabelVisible: true,
            cpuDone: true,
            controllerReady: true,
            controllerLabelVisible: true,
            memoryDone: true,
            bufferSlotsReady: 10,
            bufferLabelVisible: true,
            queueDone: true,
            banksReadyCount: state.engine.bankRuntimes.length,
            bankLabelsVisibleCount: state.engine.bankRuntimes.length,
            banksDone: true,
            connectionsProgress: 1
          }
        },
        setupFocus: "overview"
      }));
      simulationLoop();
      return;
    }

    const setupAnimation = async () => {
      const wait = (ms: number) => delay(ms);
      const waitMajor = (ms: number) => delay(ms);

      set((state) => {
        const engine = {
          ...state.engine,
          status: "paused" as const,
          simulationPhase: "setup" as const,
          setup: {
            phase: "running" as const,
            cpuReady: false,
            cpuLabelVisible: false,
            cpuDone: false,
            controllerReady: false,
            controllerLabelVisible: false,
            memoryDone: false,
            bufferSlotsReady: 0,
            bufferLabelVisible: false,
            queueDone: false,
            banksReadyCount: 0,
            bankLabelsVisibleCount: 0,
            banksDone: false,
            connectionsProgress: 0
          }
        };

        pushEvent(engine, {
          tick: engine.tick,
          kind: "mode",
          code: "SYSTEM_SETUP_START",
          message: "System setup sequence started"
        });

        engine.explanation = explainEvent("SYSTEM_SETUP_START");
        publishExplanation(engine.explanation, "SYSTEM_SETUP_START", engine.tick);
        if (engine.config.soundEffects) {
          playSetupSfx();
        }
        return { ...state, engine, setupFocus: "overview" };
      });

      // 1) CPU: reveal slowly, then label, then explicit pause before memory
      await waitMajor(800);
      set((state) => {
        const engine = {
          ...state.engine,
          setup: { ...state.engine.setup, cpuReady: true }
        };
        pushEvent(engine, {
          tick: engine.tick,
          kind: "info",
          code: "CPU_READY",
          message: "CPU Initialized"
        });
        engine.explanation = explainEvent("CPU_READY");
        publishExplanation(engine.explanation, "CPU_READY", engine.tick);
        if (engine.config.soundEffects) {
          playSetupSfx();
        }
        return { ...state, engine, setupFocus: "cpu" };
      });

      await waitMajor(2000);
      set((state) => ({
        ...state,
        engine: {
          ...state.engine,
          setup: { ...state.engine.setup, cpuLabelVisible: true, cpuDone: true }
        }
      }));

      await waitMajor(2000);

      // 2) Memory controller: reveal only after CPU step is fully done
      if (!get().engine.setup.cpuDone) {
        return;
      }
      set((state) => {
        const engine = {
          ...state.engine,
          setup: { ...state.engine.setup, controllerReady: true }
        };
        pushEvent(engine, {
          tick: engine.tick,
          kind: "info",
          code: "CONTROLLER_READY",
          message: "Memory Controller Ready"
        });
        engine.explanation = explainEvent("CONTROLLER_READY");
        publishExplanation(engine.explanation, "CONTROLLER_READY", engine.tick);
        if (engine.config.soundEffects) {
          playSetupSfx();
        }
        return { ...state, engine, setupFocus: "controller" };
      });

      await waitMajor(2000);
      set((state) => ({
        ...state,
        engine: {
          ...state.engine,
          setup: { ...state.engine.setup, controllerLabelVisible: true, memoryDone: true }
        }
      }));

      await waitMajor(1800);

      // 3) Queue: one focus trigger, then slow slot-by-slot fill
      if (!get().engine.setup.memoryDone) {
        return;
      }
      set((state) => ({ ...state, setupFocus: "buffer" }));

      for (let i = 1; i <= 10; i += 1) {
        await wait(200);
        set((state) => ({
          ...state,
          engine: {
            ...state.engine,
            setup: { ...state.engine.setup, bufferSlotsReady: i }
          }
        }));
      }

      set((state) => {
        const engine = { ...state.engine };
        pushEvent(engine, {
          tick: engine.tick,
          kind: "info",
          code: "BUFFER_READY",
          message: "Buffer Activated"
        });
        engine.explanation = explainEvent("BUFFER_READY");
        publishExplanation(engine.explanation, "BUFFER_READY", engine.tick);
        if (engine.config.soundEffects) {
          playSetupSfx();
        }
        return {
          ...state,
          engine: {
            ...engine,
            setup: { ...engine.setup, bufferLabelVisible: true, queueDone: true }
          },
          setupFocus: "buffer"
        };
      });

      await waitMajor(1200);

      // 4) Banks: start only after queue step is complete, stagger slowly
      if (!get().engine.setup.queueDone) {
        return;
      }
      const totalBanks = get().engine.bankRuntimes.length;
      for (let i = 1; i <= totalBanks; i += 1) {
        await wait(500);
        set((state) => ({
          ...state,
          engine: {
            ...state.engine,
            setup: { ...state.engine.setup, banksReadyCount: i }
          },
          setupFocus: "banks"
        }));

        await wait(180);
        set((state) => ({
          ...state,
          engine: {
            ...state.engine,
            setup: { ...state.engine.setup, bankLabelsVisibleCount: i }
          }
        }));
      }

      set((state) => {
        const engine = { ...state.engine };
        pushEvent(engine, {
          tick: engine.tick,
          kind: "info",
          code: "BANKS_READY",
          message: "All memory banks are online"
        });
        engine.explanation = explainEvent("BANKS_READY", { hbmMode: engine.config.hbmMode });
        publishExplanation(engine.explanation, "BANKS_READY", engine.tick);
        if (engine.config.soundEffects) {
          playSetupSfx();
        }
        return {
          ...state,
          engine: {
            ...engine,
            setup: { ...engine.setup, banksDone: true }
          },
          setupFocus: "banks"
        };
      });

      for (let progress = 0.2; progress <= 1.001; progress += 0.2) {
        await wait(170);
        set((state) => ({
          ...state,
          engine: {
            ...state.engine,
            setup: { ...state.engine.setup, connectionsProgress: Math.min(1, progress) }
          }
        }));
      }

      set((state) => {
        const engine = {
          ...state.engine,
          status: "running" as const,
          simulationPhase: "running" as const,
          setup: { ...state.engine.setup, phase: "complete" as const }
        };
        pushEvent(engine, {
          tick: engine.tick,
          kind: "mode",
          code: "SIMULATION_START",
          message: "Simulation started after setup sequence"
        });
        engine.explanation = explainEvent("SIMULATION_START");
        publishExplanation(engine.explanation, "SIMULATION_START", engine.tick);
        return { ...state, engine, setupFocus: "overview" };
      });

      simulationLoop();
    };

    void setupAnimation();
  },

  pause: () => {
    const current = get();
    stopTimer(current.timer);
    set((state) => {
      const engine = { ...state.engine, status: "paused" as const };
      pushEvent(engine, {
        tick: engine.tick,
        kind: "mode",
        message: "Simulation paused"
      });
      publishExplanation("Simulation paused. You can inspect queues, mapping, and bank states before resuming.", undefined, engine.tick);
      return { ...state, engine, timer: undefined };
    });
  },

  resume: () => {
    set((state) => ({ ...state, engine: { ...state.engine, status: "running" as const } }));
    get().start();
  },

  reset: () => {
    const current = get();
    stopTimer(current.timer);
    const engine = initializeEngineState(current.engine.config);
    pushEvent(engine, {
      tick: 0,
      kind: "mode",
      message: "Simulation reset"
    });
    useExplanationStore.getState().reset();
    setExplanationSpeed(current.engine.config.animationSpeed);
    setAutoModeSelection(undefined);
    set({ engine, timer: undefined, selected: undefined, hovered: undefined, setupFocus: "overview", lastNarratedEventId: undefined });
  },

  step: () => {
    set((state) => {
      const engine = tickEngine({ ...state.engine, status: "paused" as const }, 16);
      publishExplanation(engine.explanation, undefined, engine.tick);
      return { ...state, engine };
    });
  },

  autoMode: () => {
      const conflictStrategies: SimulationConfig["conflictStrategy"][] = ["stall", "queue", "reorder", "retry", "parallel"];
      const accessPatterns: SimulationConfig["accessPattern"][] = ["sequential", "random", "strided", "burst"];
      const mapping: InterleavingStrategy[] = ["none", "lowOrder", "highOrder", "roundRobin"];

      const currentCfg = get().engine.config;
      let config: SimulationConfig = currentCfg;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const candidate = normalizeConfig({
          ...defaultConfig,
          bankCount: randomOption([4, 5, 6, 7, 8]),
          queueSize: randomOption([8, 12, 16, 20, 24]),
          requestRate: randomOption([2, 3, 4, 5, 6, 7, 8]),
          packetSpeed: randomOption([1, 1.2, 1.5, 1.8, 2]),
          burstSize: randomOption([3, 4, 5, 6]),
          stride: randomOption([2, 3, 4, 6, 8]),
          accessPattern: randomOption(accessPatterns),
          interleavingStrategy: randomOption(mapping),
          conflictStrategy: randomOption(conflictStrategies),
          hbmMode: Math.random() > 0.78,
          layoutMode: currentCfg.layoutMode,
          showTrails: currentCfg.showTrails,
          glowEffects: currentCfg.glowEffects,
          soundEffects: currentCfg.soundEffects,
          autoMode: true,
          cinematicMode: currentCfg.cinematicMode,
          animationSpeed: randomOption([0.5, 1, 2])
        });

        if (
          candidate.bankCount !== currentCfg.bankCount ||
          candidate.accessPattern !== currentCfg.accessPattern ||
          candidate.interleavingStrategy !== currentCfg.interleavingStrategy ||
          candidate.conflictStrategy !== currentCfg.conflictStrategy ||
          candidate.animationSpeed !== currentCfg.animationSpeed
        ) {
          config = candidate;
          break;
        }
      }

    const engine = initializeEngineState(config);
    const autoSelection: AutoModeSelection = {
      accessPattern: config.accessPattern,
      interleavingStrategy: config.interleavingStrategy,
      conflictStrategy: config.conflictStrategy,
      bankCount: config.bankCount
    };

    pushEvent(engine, {
      tick: 0,
      kind: "mode",
      message: `Auto mode selected: ${config.accessPattern}, ${config.interleavingStrategy}, ${config.conflictStrategy}, banks ${config.bankCount}`
    });
    engine.explanation = "Auto mode picked a fresh random configuration and request stream for this run.";
    engine.autoModeSelection = autoSelection;

    setAutoModeSelection(autoSelection);
    setExplanationSpeed(config.animationSpeed);
    publishExplanation(engine.explanation, undefined, 0);
    set({ engine, selected: undefined, hovered: undefined, setupFocus: "overview", lastNarratedEventId: undefined });
    get().start();
  },

  setHover: (hovered) => set({ hovered }),

  selectObject: (selected) => set({ selected }),

  triggerCameraReset: () => set((state) => ({ resetCameraSignal: state.resetCameraSignal + 1 })),

  saveConfig: () => {
    const config = get().engine.config;
    window.localStorage.setItem("memory-sim-config", JSON.stringify(config));
    set((state) => {
      const engine = { ...state.engine };
      pushEvent(engine, {
        tick: engine.tick,
        kind: "info",
        message: "Configuration saved locally"
      });
      publishExplanation("Configuration saved to local storage.", undefined, engine.tick);
      return { ...state, engine };
    });
  },

  loadConfig: () => {
    const raw = window.localStorage.getItem("memory-sim-config");
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as SimulationConfig;
      const config = normalizeConfig({ ...defaultConfig, ...parsed });
      setExplanationSpeed(config.animationSpeed);
      const engine = initializeEngineState(config);
      pushEvent(engine, {
        tick: 0,
        kind: "info",
        message: "Configuration loaded from local storage"
      });
      publishExplanation("Configuration loaded from local storage.", undefined, 0);
      set({ engine, selected: undefined, hovered: undefined, setupFocus: "overview" });
    } catch {
      // Ignore parse errors and keep current config.
    }
  }
}));
