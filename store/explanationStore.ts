"use client";

import { create } from "zustand";
import { AutoModeSelection, SystemEventCode } from "@/types/simulation";

interface ExplanationEntry {
  id: string;
  code?: SystemEventCode;
  text: string;
  tick?: number;
}

interface ExplanationStore {
  current: ExplanationEntry;
  currentCode?: SystemEventCode;
  queue: ExplanationEntry[];
  processing: boolean;
  speedMultiplier: number;
  entries: ExplanationEntry[];
  autoModeSelection?: AutoModeSelection;
  setAutoModeSelection: (selection?: AutoModeSelection) => void;
  setSpeedMultiplier: (multiplier: number) => void;
  publish: (text: string, code?: SystemEventCode, tick?: number) => void;
  reset: () => void;
}

const maxEntries = 40;
const displayMs = 4500;
let explanationRafId: number | undefined;
let lastFrameTime = 0;
let elapsedMs = 0;

const makeEntry = (text: string, code?: SystemEventCode, tick?: number): ExplanationEntry => ({
  id: `${Date.now()}-${Math.random()}`,
  text,
  code,
  tick
});

export const useExplanationStore = create<ExplanationStore>((set, get) => {
  const tick = (now: number) => {
    const state = get();
    if (!state.processing) {
      explanationRafId = undefined;
      lastFrameTime = 0;
      elapsedMs = 0;
      return;
    }

    if (lastFrameTime === 0) {
      lastFrameTime = now;
    }

    const delta = Math.max(0, now - lastFrameTime);
    lastFrameTime = now;
    elapsedMs += delta * Math.max(0.25, state.speedMultiplier);

    if (elapsedMs >= displayMs) {
      set({ processing: false });
      elapsedMs = 0;
      lastFrameTime = 0;
      runQueue();
      return;
    }

    explanationRafId = window.requestAnimationFrame(tick);
  };

  const runQueue = () => {
    const state = get();
    if (state.processing || state.queue.length === 0) {
      return;
    }

    const [next, ...rest] = state.queue;
    set({
      current: next,
      currentCode: next.code,
      processing: true,
      queue: rest,
      entries: [next, ...state.entries].slice(0, maxEntries)
    });

    if (explanationRafId) {
      window.cancelAnimationFrame(explanationRafId);
    }
    elapsedMs = 0;
    lastFrameTime = 0;
    explanationRafId = window.requestAnimationFrame(tick);
  };

  return {
  current: makeEntry("Ready to begin cinematic setup."),
  currentCode: undefined,
  queue: [],
  processing: false,
  speedMultiplier: 1,
  entries: [],
  autoModeSelection: undefined,

  setAutoModeSelection: (selection) => set({ autoModeSelection: selection }),

  setSpeedMultiplier: (multiplier) => set({ speedMultiplier: Math.max(0.25, multiplier) }),

  publish: (text, code, tick) => {
    set((state) => {
      const incoming = makeEntry(text, code, tick);
      const lastQueued = state.queue[state.queue.length - 1];
      if (state.current.text === text || lastQueued?.text === text) {
        return state;
      }

      return {
        queue: [...state.queue, incoming].slice(-maxEntries)
      };
    });

    runQueue();
  },

  reset: () =>
    {
      if (explanationRafId) {
        window.cancelAnimationFrame(explanationRafId);
      }
      explanationRafId = undefined;
      lastFrameTime = 0;
      elapsedMs = 0;

      set({
      current: makeEntry("Ready to begin cinematic setup."),
      currentCode: undefined,
      queue: [],
      processing: false,
      speedMultiplier: 1,
      entries: [],
      autoModeSelection: undefined
      });
    }
  };
});
