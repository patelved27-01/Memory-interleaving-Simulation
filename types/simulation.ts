export type SimulationStatus = "idle" | "running" | "paused";
export type AccessPattern = "sequential" | "random" | "strided" | "burst" | "custom";
export type InterleavingStrategy = "none" | "lowOrder" | "highOrder" | "roundRobin";
export type ConflictResolutionStrategy = "stall" | "queue" | "reorder" | "retry" | "parallel";
export type LayoutMode = "horizontal" | "circular" | "grid";
export type SystemEventCode =
  | "SYSTEM_SETUP_START"
  | "CPU_READY"
  | "CONTROLLER_READY"
  | "BUFFER_READY"
  | "BANKS_READY"
  | "SIMULATION_START"
  | "REQUEST_CREATED"
  | "REQUEST_TYPE_ASSIGNED"
  | "REQUEST_MAPPED"
  | "BANK_PROCESSING"
  | "DATA_STORED"
  | "DATA_RETURNED"
  | "CONFLICT_DETECTED"
  | "REQUEST_COMPLETED"
  | "SIMULATION_ENDING"
  | "SUMMARY_READY";

export type SetupPhase = "idle" | "running" | "complete";

export interface SetupState {
  phase: SetupPhase;
  cpuReady: boolean;
  cpuLabelVisible: boolean;
  cpuDone: boolean;
  controllerReady: boolean;
  controllerLabelVisible: boolean;
  memoryDone: boolean;
  bufferSlotsReady: number;
  bufferLabelVisible: boolean;
  queueDone: boolean;
  banksReadyCount: number;
  bankLabelsVisibleCount: number;
  banksDone: boolean;
  connectionsProgress: number;
}

export interface AutoModeSelection {
  accessPattern: AccessPattern;
  interleavingStrategy: InterleavingStrategy;
  conflictStrategy: ConflictResolutionStrategy;
  bankCount: number;
}

export interface SimulationConfig {
  bankCount: number;
  queueSize: number;
  requestRate: number;
  addressSpace: number;
  burstSize: number;
  stride: number;
  packetSpeed: number;
  accessPattern: AccessPattern;
  interleavingStrategy: InterleavingStrategy;
  conflictStrategy: ConflictResolutionStrategy;
  hbmMode: boolean;
  educationalOverlay: boolean;
  beginnerMode: boolean;
  layoutMode: LayoutMode;
  showLabels: boolean;
  showTrails: boolean;
  glowEffects: boolean;
  autoMode: boolean;
  cinematicMode: boolean;
  soundEffects: boolean;
  animationSpeed: 0.5 | 1 | 2;
}

export interface MemoryRequest {
  id: string;
  type: "read" | "write";
  dataValue: number;
  address: number;
  createdAtTick: number;
  createdAtMs: number;
  targetBank: number;
  status: "new" | "queued" | "active" | "conflict" | "completed" | "retry";
  retries: number;
  route: [number, number, number][];
  progress: number;
  phase:
    | "cpu-controller"
    | "controller-hold"
    | "controller-bank"
    | "bank-arrival"
    | "bank-processing"
    | "bank-complete"
    | "response-cpu"
    | "queued"
    | "done";
  phaseStartedAtMs: number;
  processingEndsAtMs?: number;
  activeCell: { row: number; col: number };
  returnProgress: number;
}

export interface BankRuntime {
  id: number;
  isBusy: boolean;
  busyUntil: number;
  processingTimeMs: number;
  processingProgress: number;
  queue: string[];
  activeRequestId?: string;
  activeRequestType?: "read" | "write";
  activeCell?: { row: number; col: number };
  activePhase?: "arrival" | "processing" | "completion" | "read-return" | "write-store";
  utilizationTicks: number;
  lastPulseTick?: number;
  lastCompletedType?: "read" | "write";
  state: "idle" | "active" | "conflict" | "queued";
}

export interface RuntimeMetrics {
  throughput: number;
  averageLatency: number;
  latencyMs: number;
  conflictRate: number;
  bankUtilization: number;
  queueLength: number;
  completedRequests: number;
  readCompleted: number;
  writeCompleted: number;
  stalledRequests: number;
  activeBanks: number;
}

export interface TickSnapshot {
  tick: number;
  throughput: number;
  conflicts: number;
  utilization: number;
}

export interface SimulationEvent {
  id: string;
  tick: number;
  kind: "request" | "mapping" | "conflict" | "queue" | "complete" | "mode" | "info";
  message: string;
  code?: SystemEventCode;
}

export interface HoverInfo {
  id: string;
  title: string;
  subtitle: string;
  status?: string;
  queue?: number;
}

export interface SelectedObjectInfo {
  id: string;
  title: string;
  details: string[];
}

export interface EngineState {
  tick: number;
  clockMs: number;
  nextRequestAtMs: number;
  simulationPhase: "setup" | "running" | "ending" | "ended";
  status: SimulationStatus;
  config: SimulationConfig;
  requests: MemoryRequest[];
  queuedRequestIds: string[];
  completedLatencies: number[];
  bankRuntimes: BankRuntime[];
  roundRobinPointer: number;
  burstCursor: number;
  lastAddress: number;
  retryBuffer: MemoryRequest[];
  metrics: RuntimeMetrics;
  history: TickSnapshot[];
  events: SimulationEvent[];
  explanation: string;
  summaryInsights: string[];
  setup: SetupState;
  autoModeSelection?: AutoModeSelection;
}
