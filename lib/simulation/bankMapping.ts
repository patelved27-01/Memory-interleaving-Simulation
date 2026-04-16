import { EngineState } from "@/types/simulation";

const toFiniteInt = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.floor(n);
};

export const mapAddressToBank = (address: number, state: EngineState): number => {
  const bankCount = Math.max(toFiniteInt(state.config.bankCount, 1), 1);
  const safeAddress = toFiniteInt(address, 0);
  switch (state.config.interleavingStrategy) {
    case "none":
      return 0;
    case "highOrder": {
      const safeAddressSpace = Math.max(toFiniteInt(state.config.addressSpace, bankCount), bankCount);
      const group = Math.max(Math.floor(safeAddressSpace / bankCount), 1);
      return Math.abs(Math.floor(safeAddress / group) % bankCount);
    }
    case "roundRobin": {
      const bank = state.roundRobinPointer % bankCount;
      state.roundRobinPointer = (state.roundRobinPointer + 1) % bankCount;
      return bank;
    }
    case "lowOrder":
    default:
      return Math.abs(safeAddress % bankCount);
  }
};
