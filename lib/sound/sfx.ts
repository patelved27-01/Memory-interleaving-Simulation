let audioCtx: AudioContext | undefined;
let masterGain: GainNode | undefined;

const lastPlayed: Record<string, number> = {
  whoosh: 0,
  conflict: 0,
  setup: 0,
  processing: 0,
  success: 0
};

const ensureAudio = () => {
  if (typeof window === "undefined") return undefined;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return undefined;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.05;
    masterGain.connect(audioCtx.destination);
  }
  return audioCtx;
};

const canPlay = (key: keyof typeof lastPlayed, gapMs: number) => {
  const now = performance.now();
  if (now - lastPlayed[key] < gapMs) {
    return false;
  }
  lastPlayed[key] = now;
  return true;
};

const tone = (freq: number, duration: number, type: OscillatorType, gain = 0.04) => {
  const ctx = ensureAudio();
  if (!ctx || !masterGain) return;

  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;

  env.gain.setValueAtTime(0.0001, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

  osc.connect(env);
  env.connect(masterGain);

  osc.start();
  osc.stop(ctx.currentTime + duration + 0.04);
};

export const playSetupSfx = () => {
  if (!canPlay("setup", 280)) return;
  tone(340, 0.16, "triangle", 0.03);
};

export const playWhooshSfx = () => {
  if (!canPlay("whoosh", 160)) return;
  tone(220, 0.12, "sine", 0.018);
};

export const playConflictSfx = () => {
  if (!canPlay("conflict", 300)) return;
  tone(180, 0.1, "square", 0.028);
};

export const playProcessingHumSfx = () => {
  if (!canPlay("processing", 420)) return;
  tone(110, 0.22, "triangle", 0.014);
};

export const playSuccessSfx = () => {
  if (!canPlay("success", 260)) return;
  tone(420, 0.08, "sine", 0.018);
  tone(520, 0.12, "sine", 0.013);
};
