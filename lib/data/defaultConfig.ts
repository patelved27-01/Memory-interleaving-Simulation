import { SimulationConfig } from "@/types/simulation";

export const defaultConfig: SimulationConfig = {
  bankCount: 4,
  queueSize: 16,
  requestRate: 6,
  addressSpace: 1024,
  burstSize: 4,
  stride: 4,
  packetSpeed: 1.4,
  accessPattern: "sequential",
  interleavingStrategy: "none",
  conflictStrategy: "queue",
  hbmMode: false,
  educationalOverlay: true,
  beginnerMode: true,
  layoutMode: "horizontal",
  showLabels: true,
  showTrails: true,
  glowEffects: true,
  autoMode: false,
  cinematicMode: true,
  soundEffects: true,
  animationSpeed: 0.5
};

export const chartHistoryLimit = 80;
export const maxEvents = 120;
