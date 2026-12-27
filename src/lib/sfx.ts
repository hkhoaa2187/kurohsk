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
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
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
  playTone(330, 0, 0.08, 0.045, 'triangle', 260);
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

/* ===== GLOBAL UI ICON & INTERACTION SFX SUITE ===== */

/** 1. Warm marimba two-note step for sidebar / bottom-nav tab switches */
export function playNavSwitch(): void {
  if (!getSfxEnabled()) return;
  playTone(392.0, 0, 0.065, 0.045, 'triangle', 440);
  playTone(587.33, 0.035, 0.085, 0.04, 'sine');
}

/** 2. Ascending pentatonic bubble pop for HSK level pills (HSK 1..6) */
export function playLevelPop(index = 0): void {
  if (!getSfxEnabled()) return;
  const scale = [440, 493.88, 554.37, 659.25, 739.99, 880];
  const f = scale[Math.abs(index) % scale.length];
  playTone(f * 0.85, 0, 0.075, 0.048, 'sine', f * 1.15);
}

/** 3. Smooth wooden slide/click for sidebar hamburger toggle */
export function playMenuToggle(): void {
  if (!getSfxEnabled()) return;
  playTone(320, 0, 0.05, 0.045, 'triangle', 480);
  playTone(540, 0.03, 0.055, 0.03, 'sine', 420);
}

/** 4. Bright sun chime / soft moon pluck for Dark/Light theme toggle */
export function playThemeSwitch(toLight = false): void {
  if (!getSfxEnabled()) return;
  if (toLight) {
    playTone(587.33, 0, 0.08, 0.045, 'sine');
    playTone(880, 0.05, 0.12, 0.045, 'triangle');
  } else {
    playTone(659.25, 0, 0.08, 0.045, 'sine');
    playTone(440, 0.05, 0.13, 0.045, 'triangle');
  }
}

/** 5. Twinkling crystal sparkle for Star / favorite / bookmark icons */
export function playStarSparkle(): void {
  if (!getSfxEnabled()) return;
  playTone(987.77, 0, 0.07, 0.04, 'sine');
  playTone(1318.5, 0.04, 0.1, 0.045, 'triangle');
  playTone(1567.98, 0.08, 0.12, 0.035, 'sine');
}

/** 6. Crisp airy flip for Flashcard flip */
export function playCardFlip(): void {
  if (!getSfxEnabled()) return;
  playTone(280, 0, 0.065, 0.04, 'triangle', 620);
  playTone(720, 0.04, 0.06, 0.03, 'sine', 520);
}

/** 7. Upbeat jade double-chime for "Thuộc rồi" / checkmarks */
export function playKnownSuccess(): void {
  if (!getSfxEnabled()) return;
  playTone(523.25, 0, 0.09, 0.05, 'sine');
  playTone(783.99, 0.055, 0.14, 0.055, 'triangle');
}

/** 8. Crisp glass tick for tabs, lesson picker, difficulty switches */
export function playTabTick(): void {
  if (!getSfxEnabled()) return;
  playTone(740, 0, 0.045, 0.038, 'sine', 860);
}

/** 9. Directional wooden ticks for Prev (<) and Next (>) */
export function playStepPrev(): void {
  if (!getSfxEnabled()) return;
  playTone(500, 0, 0.055, 0.042, 'triangle', 370);
}

export function playStepNext(): void {
  if (!getSfxEnabled()) return;
  playTone(420, 0, 0.055, 0.042, 'triangle', 580);
}

/** 10. Soft airy pop for opening modals/popovers & downward close for X/Cancel */
export function playModalOpen(): void {
  if (!getSfxEnabled()) return;
  playTone(360, 0, 0.06, 0.04, 'sine', 560);
  playTone(680, 0.035, 0.08, 0.035, 'triangle');
}

export function playModalClose(): void {
  if (!getSfxEnabled()) return;
  playTone(520, 0, 0.06, 0.04, 'sine', 300);
}

/** 11. Subtle shuffle cascade for Shuffle / Randomize */
export function playShuffleCascade(): void {
  if (!getSfxEnabled()) return;
  playTone(440, 0, 0.05, 0.038, 'triangle');
  playTone(554.37, 0.035, 0.05, 0.038, 'triangle');
  playTone(659.25, 0.07, 0.07, 0.04, 'sine');
}

/** 12. Muted low double-tap for delete / clear / logout */
export function playDangerTap(): void {
  if (!getSfxEnabled()) return;
  playTone(240, 0, 0.065, 0.045, 'triangle', 170);
}

/** 13. Warm punchy pop for primary CTA buttons (Coral/Amber) */
export function playPrimaryTap(): void {
  if (!getSfxEnabled()) return;
  playTone(460, 0, 0.055, 0.048, 'triangle', 640);
  playTone(640, 0.025, 0.06, 0.03, 'sine');
}

/** 14. Rotating harmonic water-drop / kalimba tap for all remaining icons & buttons */
let softStep = 0;
const SOFT_NOTES = [523.25, 587.33, 659.25, 783.99];
export function playSoftIconTap(): void {
  if (!getSfxEnabled()) return;
  const f = SOFT_NOTES[softStep % SOFT_NOTES.length];
  softStep = (softStep + 1) % SOFT_NOTES.length;
  playTone(f, 0, 0.055, 0.038, 'sine', f * 1.08);
}

/**
 * Installs a single global delegated click/pointer listener so EVERY clickable icon,
 * button, tab, pill, or interactive card across the entire app plays a crisp,
 * context-appropriate sound effect automatically.
 */
let globalSfxInstalled = false;
let lastGlobalSfxTs = 0;

export function initGlobalUiSfx(): () => void {
  if (typeof document === 'undefined' || globalSfxInstalled) {
    return () => {};
  }
  globalSfxInstalled = true;

  const handler = (ev: MouseEvent) => {
    if (!getSfxEnabled()) return;
    const now = performance.now();
    // Deduplicate rapid bubbling or double triggers within 35ms
    if (now - lastGlobalSfxTs < 35) return;

    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const clickable = target.closest(
      'button, a.btn, [role="button"], .flashcard, .flashcard-pro, .transcript-card, .lesson-picker-tile, .home-lesson-card, .game-lobby-card'
    ) as HTMLElement | null;

    if (!clickable) return;
    if ((clickable as HTMLButtonElement).disabled) return;

    const explicit = clickable.getAttribute('data-sfx');
    if (explicit === 'none') return;

    lastGlobalSfxTs = now;

    // 1. Explicit data-sfx overrides
    if (explicit === 'flip') return playCardFlip();
    if (explicit === 'star') return playStarSparkle();
    if (explicit === 'known') return playKnownSuccess();
    if (explicit === 'menu') return playMenuToggle();
    if (explicit === 'theme') {
      const isCurrentlyLight = document.documentElement.classList.contains('light');
      return playThemeSwitch(!isCurrentlyLight);
    }
    if (explicit === 'prev') return playStepPrev();
    if (explicit === 'next') return playStepNext();
    if (explicit === 'shuffle') return playShuffleCascade();
    if (explicit === 'open') return playModalOpen();
    if (explicit === 'close') return playModalClose();
    if (explicit === 'danger') return playDangerTap();
    if (explicit === 'nav') return playNavSwitch();
    if (explicit === 'tab') return playTabTick();

    // 2. Smart heuristic classification by class, title, aria-label, or text
    const cls = clickable.className || '';
    const hint = (
      (clickable.getAttribute('title') || '') +
      ' ' +
      (clickable.getAttribute('aria-label') || '') +
      ' ' +
      (clickable.textContent || '').slice(0, 40)
    ).toLowerCase();

    if (cls.includes('flashcard')) return playCardFlip();
    if (cls.includes('nav-item') || cls.includes('mobile-nav-item')) return playNavSwitch();

    if (cls.includes('level-pill')) {
      const parent = clickable.parentElement;
      const siblings = parent ? Array.from(parent.children) : [];
      const idx = siblings.indexOf(clickable);
      return playLevelPop(idx >= 0 ? idx : 0);
    }

    if (cls.includes('lesson-picker-btn') || cls.includes('lesson-picker-tile') || cls.includes('diff-tab')) {
      return playTabTick();
    }

    if (cls.includes('eye-btn')) return playHintTick();

    if (hint.includes('sao') || hint.includes('đánh dấu khó') || hint.includes('từ khó')) {
      return playStarSparkle();
    }
    if (hint.includes('thuộc') || cls.includes('btn-jade')) {
      return playKnownSuccess();
    }
    if (hint.includes('giao diện sáng') || hint.includes('giao diện tối')) {
      const isCurrentlyLight = document.documentElement.classList.contains('light');
      return playThemeSwitch(!isCurrentlyLight);
    }
    if (hint.includes('thanh bên')) {
      return playMenuToggle();
    }
    if (hint.includes('xóa') || hint.includes('đăng xuất')) {
      return playDangerTap();
    }
    if (hint.includes('đóng') || hint.includes('hủy')) {
      return playModalClose();
    }
    if (hint.includes('trước') || hint.includes('quay lại')) {
      return playStepPrev();
    }
    if (hint.includes('tiếp') || hint.includes('skip') || hint.includes('next')) {
      return playStepNext();
    }
    if (hint.includes('xáo trộn') || hint.includes('ngẫu nhiên')) {
      return playShuffleCascade();
    }
    if (cls.includes('btn-coral') || cls.includes('btn-amber')) {
      return playPrimaryTap();
    }

    // 3. Default for every other icon/button on the website
    playSoftIconTap();
  };

  document.addEventListener('click', handler, true);
  return () => {
    document.removeEventListener('click', handler, true);
    globalSfxInstalled = false;
  };
}
