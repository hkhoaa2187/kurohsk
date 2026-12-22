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

  if (url) {
    const audio = new Audio(url);
    audio.playbackRate = rate;
    currentAudio = audio;
    audio.onplay = () => options?.onStart?.();
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      options?.onEnd?.();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      if (fallbackText) {
        speakFallback(fallbackText, rate, options?.onStart, options?.onEnd);
      } else {
        options?.onError?.();
      }
    };
    audio.play().catch(() => {
      if (fallbackText) {
        speakFallback(fallbackText, rate, options?.onStart, options?.onEnd);
      } else {
        options?.onEnd?.();
      }
    });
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
