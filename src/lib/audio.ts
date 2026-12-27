const PRIMARY_AUDIO_BASE = 'https://duyanhdao101020.github.io/hsk-rush-audio/';
const FALLBACK_AUDIO_BASE = (import.meta.env.VITE_FALLBACK_AUDIO_BASE as string | undefined) || '';

let currentAudio: HTMLAudioElement | null = null;

export function stopAudio(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function getFallbackUrl(url: string): string | null {
  if (!FALLBACK_AUDIO_BASE || !url.startsWith(PRIMARY_AUDIO_BASE)) return null;
  const base = FALLBACK_AUDIO_BASE.endsWith('/') ? FALLBACK_AUDIO_BASE : `${FALLBACK_AUDIO_BASE}/`;
  return base + url.slice(PRIMARY_AUDIO_BASE.length);
}

export function playAudio(
  url: string,
  fallbackText?: string,
  options?: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): void {
  stopAudio();
  const rate = options?.rate ?? 1;

  const tryUrl = (targetUrl: string, canTryMirror: boolean) => {
    const audio = new Audio(targetUrl);
    audio.playbackRate = rate;
    currentAudio = audio;
    audio.onplay = () => options?.onStart?.();
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      options?.onEnd?.();
    };
    const handleFailure = () => {
      if (currentAudio === audio) currentAudio = null;
      if (canTryMirror) {
        const mirror = getFallbackUrl(targetUrl);
        if (mirror) {
          tryUrl(mirror, false);
          return;
        }
      }
      if (fallbackText) {
        speakFallback(fallbackText, rate, options?.onStart, options?.onEnd);
      } else {
        options?.onError?.();
      }
    };
    audio.onerror = handleFailure;
    audio.play().catch(handleFailure);
  };

  if (url) {
    tryUrl(url, true);
    return;
  }

  if (fallbackText) {
    speakFallback(fallbackText, rate, options?.onStart, options?.onEnd);
  }
}

function speakFallback(
  text: string,
  rate: number,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'zh-CN';
  utter.rate = rate;
  utter.onstart = () => onStart?.();
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}
