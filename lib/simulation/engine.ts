import { chartHistoryLimit, maxEvents } from "@/lib/data/defaultConfig";
import { mapAddressToBank } from "@/lib/simulation/bankMapping";
import { explainEvent } from "@/lib/simulation/eventNarration";
import { computeMetrics } from "@/lib/simulation/metrics";
import { generateRequestsForTick } from "@/lib/simulation/requestGenerator";
import { BankRuntime, EngineState, MemoryRequest, SimulationConfig, SimulationEvent, SystemEventCode } from "@/types/simulation";

const COMPLETE_TARGET = 22;

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

export const createBanks = (count: number): BankRuntime[] =>
  Array.from({ length: count }, (_, id) => ({
    id,
    isBusy: false,
    busyUntil: 0,
    processingTimeMs: 0,
    processingProgress: 0,
    queue: [],
    utilizationTicks: 0,
    state: "idle"
  }));

export const pushEvent = (state: EngineState, event: Omit<SimulationEvent, "id">) => {
  state.events.unshift({ ...event, id: `${event.tick}-${Math.random()}` });
  state.events = state.events.slice(0, maxEvents);
};

const createSetupState = (): EngineState["setup"] => ({
  phase: "idle",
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
});

const requestIntervalMs = (speed: number) => randomBetween(200, 300) / Math.max(speed, 0.25);

const stageDuration = (phase: MemoryRequest["phase"]): number => {
  const map: Record<MemoryRequest["phase"], number> = {
    "cpu-controller": 1100,
    "controller-hold": 500,
    "controller-bank": 1100,
    "bank-arrival": 420,
    "bank-processing": 1900,
    "bank-complete": 520,
    "response-cpu": 1400,
    queued: 1000,
    done: 1000
  };

  return map[phase] ?? 800;
};

const setRequestPhase = (state: EngineState, request: MemoryRequest, phase: MemoryRequest["phase"], eventCode?: SystemEventCode) => {
  request.phase = phase;
  request.phaseStartedAtMs = state.clockMs;
  request.progress = 0;

  if (!eventCode) return;

  pushEvent(state, {
    tick: state.tick,
    kind: eventCode === "CONFLICT_DETECTED" ? "conflict" : "info",
    code: eventCode,
    message:
      eventCode === "BANK_PROCESSING"
        ? `${request.id} started processing in Bank ${request.targetBank}`
        : eventCode === "DATA_STORED"
          ? `${request.id} stored in Bank ${request.targetBank}`
          : eventCode === "DATA_RETURNED"
            ? `${request.id} data leaving Bank ${request.targetBank}`
            : `${request.id} waiting for busy Bank ${request.targetBank}`
  });
};

const acquireBank = (state: EngineState, request: MemoryRequest) => {
  const bank = state.bankRuntimes[request.targetBank];
  if (!bank) return;

  bank.isBusy = true;
  bank.processingTimeMs = randomBetween(1500, 2500);
  bank.processingProgress = 0;
  bank.busyUntil = state.clockMs + bank.processingTimeMs;
  bank.activeRequestId = request.id;
  bank.activeRequestType = request.type;
  bank.activeCell = request.activeCell;
  bank.activePhase = "processing";
  bank.state = "active";

  request.status = "active";
  request.processingEndsAtMs = bank.busyUntil;
  setRequestPhase(state, request, "bank-processing", "BANK_PROCESSING");
};

const enqueueForBank = (state: EngineState, request: MemoryRequest) => {
  const bank = state.bankRuntimes[request.targetBank];
  if (!bank) return;

  request.status = "queued";
  setRequestPhase(state, request, "queued", "CONFLICT_DETECTED");

  if (!bank.queue.includes(request.id)) {
    bank.queue.push(request.id);
  }

  if (!bank.isBusy) {
    bank.state = "queued";
  }

  pushEvent(state, {
    tick: state.tick,
    kind: "queue",
    message: `${request.id} queued at Bank ${request.targetBank} (${bank.queue.length})`
  });
};

const completeBankRequest = (state: EngineState, bank: BankRuntime, request: MemoryRequest) => {
  bank.lastPulseTick = state.tick;
  bank.lastCompletedType = request.type;

  if (request.type === "write") {
    setRequestPhase(state, request, "bank-complete", "DATA_STORED");
    request.status = "completed";
    request.phase = "done";
    state.completedLatencies.push(state.tick - request.createdAtTick);
    pushEvent(state, {
      tick: state.tick,
      kind: "complete",
      code: "REQUEST_COMPLETED",
      message: `${request.id} WRITE completed at Bank ${bank.id}`
    });
  } else {
    setRequestPhase(state, request, "response-cpu", "DATA_RETURNED");
    request.status = "active";
  }

  const nextId = bank.queue.shift();
  if (nextId) {
    const nextReq = state.requests.find((candidate) => candidate.id === nextId);
    if (nextReq) {
      nextReq.status = "active";
      setRequestPhase(state, nextReq, "bank-arrival");
      acquireBank(state, nextReq);
      return;
    }
  }

  bank.isBusy = false;
  bank.busyUntil = 0;
  bank.processingTimeMs = 0;
  bank.processingProgress = 0;
  bank.activeRequestId = undefined;
  bank.activeRequestType = undefined;
  bank.activeCell = undefined;
  bank.activePhase = undefined;
  bank.state = bank.queue.length > 0 ? "queued" : "idle";
};

const queueLengthAcrossBanks = (state: EngineState) => state.bankRuntimes.reduce((sum, bank) => sum + bank.queue.length, 0);

const processRoutingPhases = (state: EngineState, effectiveDeltaMs: number) => {
  for (const request of state.requests) {
    if (request.status === "completed" || request.phase === "queued" || request.phase === "done") {
      continue;
    }

    if (request.phase === "bank-processing") {
      continue;
    }

    const elapsed = state.clockMs - request.phaseStartedAtMs;
    const duration = stageDuration(request.phase);
    request.progress = Math.min(1, elapsed / Math.max(duration, 1));

    if (request.progress < 1) {
      continue;
    }

    if (request.phase === "cpu-controller") {
      setRequestPhase(state, request, "controller-hold");
      continue;
    }

    if (request.phase === "controller-hold") {
      setRequestPhase(state, request, "controller-bank");
      continue;
    }

    if (request.phase === "controller-bank") {
      setRequestPhase(state, request, "bank-arrival");
      continue;
    }

    if (request.phase === "bank-arrival") {
      const bank = state.bankRuntimes[request.targetBank];
      if (!bank) continue;

      if (!bank.isBusy) {
        acquireBank(state, request);
      } else {
        enqueueForBank(state, request);
      }
      continue;
    }

    if (request.phase === "response-cpu") {
      request.returnProgress = Math.min(1, request.returnProgress + effectiveDeltaMs / stageDuration("response-cpu"));
      if (request.returnProgress >= 1) {
        request.status = "completed";
        request.phase = "done";
        state.completedLatencies.push(state.tick - request.createdAtTick);
        pushEvent(state, {
          tick: state.tick,
          kind: "complete",
          code: "REQUEST_COMPLETED",
          message: `${request.id} READ completed and returned to CPU`
        });
      }
    }
  }
};

const updateBusyBanks = (state: EngineState, effectiveDeltaMs: number) => {
  for (const bank of state.bankRuntimes) {
    if (!bank.isBusy || !bank.activeRequestId) {
      continue;
    }

    bank.state = "active";
    bank.utilizationTicks += 1;
    const request = state.requests.find((candidate) => candidate.id === bank.activeRequestId);
    if (!request) {
      bank.isBusy = false;
      bank.activeRequestId = undefined;
      bank.processingProgress = 0;
      bank.state = bank.queue.length > 0 ? "queued" : "idle";
      continue;
    }

    bank.processingProgress = Math.min(1, bank.processingProgress + effectiveDeltaMs / Math.max(bank.processingTimeMs, 1));
    request.progress = bank.processingProgress;

    if (bank.processingProgress >= 1) {
      completeBankRequest(state, bank, request);
    }
  }
};

const explanationForTick = (state: EngineState, conflicts: number): string => {
  if (state.simulationPhase === "ending") {
    return "Run complete. Finalizing summary screen.";
  }
  if (conflicts > 0) {
    return "The active bank is busy, so new requests are queued.";
  }
  if (state.metrics.queueLength > 0) {
    return "The queue is draining as the bank processes requests one by one.";
  }
  return "Requests are moving CPU -> controller -> bank in sequence.";
};

const computeInsights = (state: EngineState): string[] => {
  const insights: string[] = [];
  insights.push(`Completed requests: ${state.metrics.completedRequests}`);
  insights.push(`Average latency: ${state.metrics.latencyMs.toFixed(0)} ms`);
  insights.push(`Queue peak: ${Math.max(0, ...state.bankRuntimes.map((bank) => bank.queue.length))}`);
  if (state.metrics.conflictRate > 0.3) {
    insights.push("Heavy contention observed. More balanced mapping can reduce waiting.");
  } else {
    insights.push("Contention remained moderate for this run.");
  }
  return insights;
};

export const initializeEngineState = (config: SimulationConfig): EngineState => {
  const actualBankCount = config.hbmMode ? Math.max(config.bankCount, 16) : config.bankCount;
  return {
    tick: 0,
    clockMs: 0,
    nextRequestAtMs: 240,
    simulationPhase: "setup",
    status: "idle",
    config: { ...config, bankCount: actualBankCount },
    requests: [],
    queuedRequestIds: [],
    completedLatencies: [],
    bankRuntimes: createBanks(actualBankCount),
    roundRobinPointer: 0,
    burstCursor: 0,
    lastAddress: 0,
    retryBuffer: [],
    metrics: {
      throughput: 0,
      averageLatency: 0,
      latencyMs: 0,
      conflictRate: 0,
      bankUtilization: 0,
      queueLength: 0,
      completedRequests: 0,
      readCompleted: 0,
      writeCompleted: 0,
      stalledRequests: 0,
      activeBanks: 0
    },
    history: [],
    events: [],
    explanation: "Ready to simulate memory behavior.",
    summaryInsights: [],
    setup: createSetupState(),
    autoModeSelection: undefined
  };
};

export const tickEngine = (state: EngineState, deltaMs: number): EngineState => {
  const speed = Math.max(state.config.animationSpeed, 0.25);
  const effectiveDeltaMs = Math.max(1, deltaMs * speed);

  const next: EngineState = {
    ...state,
    tick: state.tick + 1,
    clockMs: state.clockMs + effectiveDeltaMs,
    requests: [...state.requests],
    queuedRequestIds: [],
    retryBuffer: [],
    bankRuntimes: state.bankRuntimes.map((bank) => ({ ...bank, queue: [...bank.queue], state: bank.isBusy ? "active" : bank.queue.length > 0 ? "queued" : "idle" })),
    events: [...state.events],
    history: [...state.history],
    completedLatencies: [...state.completedLatencies],
    summaryInsights: [...state.summaryInsights]
  };

  const shouldGenerate = next.status === "running" && next.setup.phase === "complete" && next.simulationPhase === "running";
  if (shouldGenerate && next.clockMs >= next.nextRequestAtMs) {
    next.nextRequestAtMs = next.clockMs + requestIntervalMs(speed);

    const generated = generateRequestsForTick(next, 1, (address, engineState) => mapAddressToBank(address, engineState));
    for (const request of generated) {
      request.status = "active";
      request.phase = "cpu-controller";
      request.phaseStartedAtMs = next.clockMs;
      request.progress = 0;
      request.returnProgress = 0;
      next.requests.push(request);

      pushEvent(next, { tick: next.tick, kind: "request", code: "REQUEST_CREATED", message: `${request.id} created at address ${request.address}` });
      pushEvent(next, { tick: next.tick, kind: "info", code: "REQUEST_TYPE_ASSIGNED", message: `${request.id} is a ${request.type.toUpperCase()} request` });
      pushEvent(next, { tick: next.tick, kind: "mapping", code: "REQUEST_MAPPED", message: `Address ${request.address} mapped to Bank ${request.targetBank}` });
    }
  }

  processRoutingPhases(next, effectiveDeltaMs);
  updateBusyBanks(next, effectiveDeltaMs);

  const queueLength = queueLengthAcrossBanks(next);
  const activeBanks = next.bankRuntimes.filter((bank) => bank.isBusy).length;
  const completedThisTick = next.events.filter((event) => event.tick === next.tick && event.code === "REQUEST_COMPLETED").length;
  const readCompleted = next.events.filter((event) => event.tick === next.tick && event.code === "REQUEST_COMPLETED" && /READ/.test(event.message)).length;
  const writeCompleted = next.events.filter((event) => event.tick === next.tick && event.code === "REQUEST_COMPLETED" && /WRITE/.test(event.message)).length;
  const conflictsThisTick = next.events.filter((event) => event.tick === next.tick && event.code === "CONFLICT_DETECTED").length;

  const bankUtilizationTicks = next.bankRuntimes.reduce((sum, bank) => sum + bank.utilizationTicks, 0);
  const maxUtilizationTicks = Math.max(next.bankRuntimes.length * next.tick, 1);

  next.metrics = computeMetrics({
    completedThisTick,
    conflictsThisTick,
    totalRequests: Math.max(1, next.requests.length),
    completedLatencies: next.completedLatencies,
    tickDurationMs: Math.max(1, effectiveDeltaMs),
    bankUtilizationTicks,
    maxUtilizationTicks,
    queueLength,
    stalledRequests: conflictsThisTick,
    activeBanks,
    readCompleted: next.metrics.readCompleted + readCompleted,
    writeCompleted: next.metrics.writeCompleted + writeCompleted
  });

  next.queuedRequestIds = next.bankRuntimes.flatMap((bank) => bank.queue);

  next.history.push({
    tick: next.tick,
    throughput: next.metrics.throughput,
    conflicts: conflictsThisTick,
    utilization: next.metrics.bankUtilization
  });
  next.history = next.history.slice(-chartHistoryLimit);

  if (next.simulationPhase === "running" && next.metrics.completedRequests >= COMPLETE_TARGET) {
    next.simulationPhase = "ending";
    pushEvent(next, { tick: next.tick, kind: "mode", code: "SIMULATION_ENDING", message: "Simulation reached cinematic ending sequence" });
    next.explanation = explainEvent("SIMULATION_ENDING");
  }

  const pending = next.requests.some((request) => request.status !== "completed") || queueLength > 0;
  if (next.simulationPhase === "ending" && !pending) {
    next.simulationPhase = "ended";
    next.status = "paused";
    next.summaryInsights = computeInsights(next);
    pushEvent(next, { tick: next.tick, kind: "mode", code: "SUMMARY_READY", message: "Final summary is ready" });
    next.explanation = explainEvent("SUMMARY_READY");
  }

  if (next.simulationPhase !== "ended") {
    const latestSystemEvent = next.events.find((event) => event.code);
    if (latestSystemEvent?.code === "REQUEST_MAPPED") {
      const mapped = next.requests[next.requests.length - 1];
      next.explanation = explainEvent("REQUEST_MAPPED", { bankId: mapped?.targetBank, strategy: next.config.interleavingStrategy });
    } else if (latestSystemEvent?.code === "BANK_PROCESSING") {
      next.explanation = explainEvent("BANK_PROCESSING");
    } else if (latestSystemEvent?.code === "CONFLICT_DETECTED") {
      next.explanation = explainEvent("CONFLICT_DETECTED", { conflictStrategy: next.config.conflictStrategy });
    } else if (latestSystemEvent?.code === "DATA_STORED") {
      next.explanation = explainEvent("DATA_STORED");
    } else if (latestSystemEvent?.code === "DATA_RETURNED") {
      next.explanation = explainEvent("DATA_RETURNED");
    } else {
      next.explanation = explanationForTick(next, conflictsThisTick);
    }
  }

  next.requests = next.requests.filter((request) => request.status !== "completed" || next.tick - request.createdAtTick < 35);

  return next;
};