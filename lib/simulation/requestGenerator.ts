import { EngineState, MemoryRequest, SimulationConfig } from "@/types/simulation";

const toFiniteInt = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.floor(n);
};

const clampAddress = (value: number, space: number) => {
  const safeSpace = Math.max(1, toFiniteInt(space, 1));
  const safeValue = toFiniteInt(value, 0);
  return ((safeValue % safeSpace) + safeSpace) % safeSpace;
};

const randomInt = (maxExclusive: number) => Math.floor(Math.random() * Math.max(maxExclusive, 1));

export const nextAddress = (state: EngineState, config: SimulationConfig): number => {
  const safeAddressSpace = Math.max(1, toFiniteInt(config.addressSpace, 1));
  const safeLastAddress = toFiniteInt(state.lastAddress, 0);

  switch (config.accessPattern) {
    case "random":
      return randomInt(safeAddressSpace);
    case "strided":
      return clampAddress(safeLastAddress + toFiniteInt(config.stride, 1), safeAddressSpace);
    case "burst": {
      const safeBurstSize = Math.max(1, toFiniteInt(config.burstSize, 1));
      const safeStride = Math.max(1, toFiniteInt(config.stride, 1));
      const inBurst = toFiniteInt(state.burstCursor, 0) % safeBurstSize;
      if (inBurst === 0) {
        return clampAddress(safeLastAddress + randomInt(safeStride + safeBurstSize + 3), safeAddressSpace);
      }
      return clampAddress(safeLastAddress + 1, safeAddressSpace);
    }
    case "custom":
      return clampAddress(safeLastAddress + 1, safeAddressSpace);
    case "sequential":
    default:
      return clampAddress(safeLastAddress + 1, safeAddressSpace);
  }
};

export const generateRequestsForTick = (
  state: EngineState,
  amount: number,
  mapAddressToBank: (address: number, state: EngineState) => number
): MemoryRequest[] => {
  const created: MemoryRequest[] = [];
  for (let i = 0; i < amount; i += 1) {
    const address = nextAddress(state, state.config);
    const id = `req-${state.tick}-${i}-${Math.floor(Math.random() * 10_000)}`;
    const targetBank = mapAddressToBank(address, state);
    const type: MemoryRequest["type"] = Math.random() > 0.45 ? "read" : "write";
    const req: MemoryRequest = {
      id,
      type,
      dataValue: Math.floor(Math.random() * 4096),
      address,
      createdAtTick: state.tick,
      createdAtMs: state.clockMs,
      targetBank,
      status: "new",
      retries: 0,
      route: [
        [0, 0.8, 0],
        [0, 0.8, -2.2],
        [0, 0.8, -5.3]
      ],
      progress: 0,
      phase: "cpu-controller",
      phaseStartedAtMs: state.clockMs,
      processingEndsAtMs: undefined,
      activeCell: {
        row: address % 8,
        col: Math.floor(address / 8) % 8
      },
      returnProgress: 0
    };
    created.push(req);
    state.lastAddress = address;
    state.burstCursor += 1;
  }
  return created;
};
