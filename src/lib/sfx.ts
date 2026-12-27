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
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Crisp soft chime when unlocking a matching Hanzi character/chunk */
export function playUnlockChime(): void {
  if (!getSfxEnabled()) return;
  playTone(659.25, 0, 0.11, 0.055, 'sine');
  playTone(880, 0.055, 0.14, 0.05, 'triangle');
}

/** Pleasant ascending triad when completing 100% of a sentence */
export function playCompleteChime(): void {
  if (!getSfxEnabled()) return;
  playTone(523.25, 0, 0.13, 0.06, 'sine');
  playTone(659.25, 0.08, 0.14, 0.06, 'sine');
  playTone(783.99, 0.16, 0.16, 0.065, 'sine');
  playTone(1046.5, 0.24, 0.28, 0.06, 'triangle');
}

/** Muted soft tick when revealing a hint */
export function playHintTick(): void {
  if (!getSfxEnabled()) return;
  playTone(330, 0, 0.08, 0.04, 'triangle');
}

/* ===== GAME JUICE ENGINE SFX ===== */

/** Soft tactile UI click */
export function playGameClick(): void {
  if (!getSfxEnabled()) return;
  playTone(520, 0, 0.045, 0.035, 'sine');
}

/** Ascending combo chime — pitch rises with streak combo! */
export function playComboCorrect(combo = 1): void {
  if (!getSfxEnabled()) return;
  const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
  const base = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, combo - 1))];
  playTone(base, 0, 0.11, 0.06, 'sine');
  playTone(base * 1.25, 0.06, 0.16, 0.055, 'triangle');
}

/** Short low buzz on wrong answer */
export function playGameWrong(): void {
  if (!getSfxEnabled()) return;
  playTone(175, 0, 0.13, 0.065, 'sawtooth');
  playTone(140, 0.08, 0.16, 0.055, 'sawtooth');
}

/** Joyful victory fanfare */
export function playVictoryFanfare(): void {
  if (!getSfxEnabled()) return;
  playTone(523.25, 0, 0.11, 0.065, 'triangle');
  playTone(659.25, 0.09, 0.11, 0.065, 'triangle');
  playTone(783.99, 0.18, 0.11, 0.065, 'triangle');
  playTone(1046.5, 0.27, 0.26, 0.075, 'triangle');
  playTone(1318.5, 0.39, 0.34, 0.065, 'sine');
}
