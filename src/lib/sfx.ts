// Zero-dependency Web Audio API tactile sound effects (no MP3 files needed)
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

const SFX_KEY = 'kurohsk_sfx_v1';

export function getSfxEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SFX_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSfxEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SFX_KEY, String(enabled));
  } catch {
    // ignore
  }
}

function playTone(
  freq: number,
  startOffset: number,
  duration: number,
  volume = 0.06,
  type: OscillatorType = 'sine'
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Crisp soft chime when unlocking a matching Hanzi character/chunk */
export function playUnlockChime(): void {
  playTone(659.25, 0, 0.11, 0.055, 'sine'); // E5
  playTone(880, 0.055, 0.14, 0.05, 'triangle'); // A5
}

/** Pleasant ascending triad when completing 100% of a sentence */
export function playCompleteChime(): void {
  playTone(523.25, 0, 0.13, 0.06, 'sine'); // C5
  playTone(659.25, 0.08, 0.14, 0.06, 'sine'); // E5
  playTone(783.99, 0.16, 0.16, 0.065, 'sine'); // G5
  playTone(1046.5, 0.24, 0.28, 0.06, 'triangle'); // C6
}

/** Muted soft tick when revealing a hint */
export function playHintTick(): void {
  playTone(330, 0, 0.08, 0.04, 'triangle');
}
