import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Headphones,
  List,
  Maximize2,
  Minimize2,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
  Youtube,
} from 'lucide-react';
import {
  DictationDifficulty,
  HskMeta,
  LessonProgress,
  LessonVideo,
  VideoTimelineEntry,
  VocabItem,
} from '../types';
import { playAudio, stopAudio } from '../lib/audio';
import {
  checkDictationMatch,
  extractHanzi,
  getHanziPinyinList,
  getSentencePinyin,
  stripToneMarks,
  tokenizeSentence,
} from '../lib/text';
import { formatTime, loadYouTubeAPI, parseSrt, VideoSegment } from '../lib/youtube';
import {
  getSfxEnabled,
  playCompleteChime,
  playHintTick,
  playUnlockChime,
  saveSfxEnabled,
} from '../lib/sfx';
import { KuroLogo } from './KuroLogo';
import { ShadowingRecorder } from './ShadowingRecorder';

interface Props {
  level: number;
  bai: number;
  lessons: number[];
  words: VocabItem[];
  meta: HskMeta | null;
  lessonVideo?: LessonVideo | null;
  videoTimeline?: VideoTimelineEntry | null;
  stars: Set<string>;
  lessonProgress: LessonProgress;
  onChangeLesson: (bai: number) => void;
  onToggleStar: (id: string) => void;
  onCompleteItem: (wordId: string, hadMistake: boolean) => void;
  onInspectHanzi?: (char: string) => void;
}

type StudyTab = 'transcript' | 'vocab' | 'notes';

const SRT_STORAGE_PREFIX = 'baohsk_srt_';

function loadSavedSrt(videoId: string): VideoSegment[] {
  try {
    const raw = localStorage.getItem(SRT_STORAGE_PREFIX + videoId);
    return raw ? (JSON.parse(raw) as VideoSegment[]) : [];
  } catch {
    return [];
  }
}

function saveSrt(videoId: string, segs: VideoSegment[]): void {
  try {
    if (segs.length) localStorage.setItem(SRT_STORAGE_PREFIX + videoId, JSON.stringify(segs));
    else localStorage.removeItem(SRT_STORAGE_PREFIX + videoId);
  } catch {
    // ignore
  }
}

export const ListeningStudio: React.FC<Props> = ({
  level,
  bai,
  lessons,
  words,
  meta,
  lessonVideo,
  videoTimeline,
  stars,
  lessonProgress,
  onChangeLesson,
  onToggleStar,
  onCompleteItem,
  onInspectHanzi,
}) => {
  const [difficulty, setDifficulty] = useState<DictationDifficulty>('hard');
  const [sourceMode, setSourceMode] = useState<'example' | 'word'>('example');
  const [mediaView, setMediaView] = useState<'video' | 'audio'>('video');
  const [idx, setIdx] = useState(0);
  const [inputsById, setInputsById] = useState<Record<string, string>>({});
  const [lockedMatchedById, setLockedMatchedById] = useState<Record<string, number[]>>({});
  const [revealedById, setRevealedById] = useState<Record<string, number[]>>({});
  const [showAllById, setShowAllById] = useState<Record<string, boolean>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [autoPlay, setAutoPlay] = useState(true);
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    () => new Set(lessonProgress.dictationCompletedIds || [])
  );
  const [mistakesCount, setMistakesCount] = useState(0);

  // Watch Page Right Study Panel, Theater Mode & Mobile Compact states
  const [theaterMode, setTheaterMode] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [mobileVideoCollapsed, setMobileVideoCollapsed] = useState(false);
  const [studyTab, setStudyTab] = useState<StudyTab>('transcript');
  const [vocabFilter, setVocabFilter] = useState('');
  const [lessonNote, setLessonNote] = useState('');
  const [noteSavedAt, setNoteSavedAt] = useState<string | null>(null);
  const activeTranscriptRef = useRef<HTMLDivElement>(null);

  // Tactile SFX & Micro-interaction states
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => getSfxEnabled());
  const [typingPulse, setTypingPulse] = useState(false);
  const typingTimerRef = useRef<number | null>(null);
  const [justUnlockedChunks, setJustUnlockedChunks] = useState<Set<number>>(new Set());
  const [justRevealedChunk, setJustRevealedChunk] = useState<number | null>(null);
  const [sentenceCompleteAnim, setSentenceCompleteAnim] = useState(false);
  const [xpPop, setXpPop] = useState<{ key: number; label: string } | null>(null);

  // YouTube IFrame Player API state
  const ytHostRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<any>(null);
  const [ytReady, setYtReady] = useState(false);
  const [ytPlaying, setYtPlaying] = useState(false);
  const [ytTime, setYtTime] = useState(0);
  const [ytDuration, setYtDuration] = useState(0);
  const [customSrtSegs, setCustomSrtSegs] = useState<VideoSegment[]>([]);
  const [showSrtModal, setShowSrtModal] = useState(false);
  const [srtDraft, setSrtDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isVideoMode = Boolean(lessonVideo && mediaView === 'video');
  const noteStorageKey = `kurohsk_notes_${level}_${bai}`;

  const toggleSfx = () => {
    setSfxEnabled((prev) => {
      const next = !prev;
      saveSfxEnabled(next);
      return next;
    });
  };

  // Load lesson notes when level/bai changes
  useEffect(() => {
    try {
      setLessonNote(localStorage.getItem(noteStorageKey) || '');
      setNoteSavedAt(null);
    } catch {
      setLessonNote('');
    }
  }, [noteStorageKey]);

  const handleChangeNote = (val: string) => {
    setLessonNote(val);
    try {
      localStorage.setItem(noteStorageKey, val);
      const now = new Date();
      setNoteSavedAt(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    } catch {
      // ignore
    }
  };

  // Build strict synced video segments whenever in Video mode
  const videoSegments: VideoSegment[] = useMemo(() => {
    if (!isVideoMode) return [];
    if (customSrtSegs.length > 0) return customSrtSegs;
    if (videoTimeline && videoTimeline.segments.length > 0) {
      return videoTimeline.segments.map((s) => {
        const hasHanzi = extractHanzi(s.text || '').length > 0;
        return {
          id: s.id,
          start: s.start,
          end: s.end,
          text: hasHanzi ? s.text : '',
          meaning: s.meaning || (hasHanzi ? '' : s.text),
        };
      });
    }
    const dur = ytDuration > 0 ? ytDuration : 90;
    const step = 6;
    const chunks: VideoSegment[] = [];
    for (let t = 0, n = 1; t < dur; t += step, n++) {
      chunks.push({
        id: `slice-${n}`,
        start: t,
        end: Math.min(dur, t + step),
        text: '',
        meaning: '',
      });
    }
    return chunks;
  }, [isVideoMode, customSrtSegs, videoTimeline, ytDuration]);

  const draftStorageKey = `kurohsk_drafts_${level}_${bai}_${mediaView}`;

  // Load saved drafts when lesson or media mode changes
  useEffect(() => {
    setIdx(0);
    setLockedMatchedById({});
    setRevealedById({});
    setShowAllById({});
    try {
      const saved = localStorage.getItem(draftStorageKey);
      setInputsById(saved ? (JSON.parse(saved) as Record<string, string>) : {});
    } catch {
      setInputsById({});
    }
    setCompletedIds(new Set(lessonProgress.dictationCompletedIds || []));
    stopAudio();
    setIsPlaying(false);
    if (lessonVideo?.videoId) {
      setCustomSrtSegs(loadSavedSrt(lessonVideo.videoId));
    } else {
      setCustomSrtSegs([]);
    }
  }, [level, bai, lessonVideo?.videoId, mediaView]);

  // Persist typed drafts automatically
  useEffect(() => {
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(inputsById));
    } catch {
      // ignore quota
    }
  }, [draftStorageKey, inputsById]);

  // Auto-scroll active transcript item into center of Study Panel
  useEffect(() => {
    if (studyTab === 'transcript' && activeTranscriptRef.current) {
      activeTranscriptRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [idx, studyTab, mobileDrawerOpen]);

  // Mount official YouTube IFrame Player API
  useEffect(() => {
    if (!isVideoMode || !lessonVideo?.videoId || !ytHostRef.current) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
        ytPlayerRef.current = null;
      }
      setYtReady(false);
      setYtPlaying(false);
      return;
    }

    let destroyed = false;
    setYtReady(false);
    setYtTime(0);
    setYtDuration(0);

    loadYouTubeAPI().then((YT) => {
      if (destroyed || !ytHostRef.current) return;
      ytHostRef.current.innerHTML = '';
      const mountEl = document.createElement('div');
      ytHostRef.current.appendChild(mountEl);

      const player = new YT.Player(mountEl, {
        videoId: lessonVideo.videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          cc_load_policy: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (ev: any) => {
            if (destroyed) return;
            ytPlayerRef.current = ev.target;
            try {
              const iframe = ev.target.getIframe?.();
              if (iframe) {
                iframe.setAttribute('playsinline', '1');
                iframe.setAttribute('webkit-playsinline', '1');
                iframe.removeAttribute('allowfullscreen');
              }
            } catch {}
            setYtReady(true);
            setYtDuration(ev.target.getDuration?.() || 0);
            try {
              ev.target.setPlaybackRate(speed);
            } catch {}
          },
          onStateChange: (ev: any) => {
            if (destroyed) return;
            const playing = ev.data === YT.PlayerState.PLAYING;
            setYtPlaying(playing);
            if (ev.target?.getDuration) {
              const d = ev.target.getDuration();
              if (d > 0) setYtDuration(d);
            }
          },
        },
      });
      ytPlayerRef.current = player;
    });

    return () => {
      destroyed = true;
      document.body.classList.remove('kb-open');
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
        ytPlayerRef.current = null;
      }
    };
  }, [isVideoMode, lessonVideo?.videoId]);

  // Sync playback rate to YouTube player
  useEffect(() => {
    if (ytReady && ytPlayerRef.current?.setPlaybackRate) {
      try {
        ytPlayerRef.current.setPlaybackRate(speed);
      } catch {}
    }
  }, [speed, ytReady]);

  const activeSeg: VideoSegment | null = isVideoMode
    ? videoSegments[idx] || videoSegments[0] || null
    : null;
  const currentWord: VocabItem | undefined = words[idx] || words[0];

  const activeStart = activeSeg ? activeSeg.start : 0;
  const activeEnd = activeSeg ? activeSeg.end : 0;

  // HIGH-PRECISION 100ms WATCHER: STRICTLY PAUSE VIDEO AT END OF CURRENT SENTENCE!
  useEffect(() => {
    if (!isVideoMode || !ytReady) return;
    const iv = setInterval(() => {
      const p = ytPlayerRef.current;
      if (!p || typeof p.getCurrentTime !== 'function') return;
      const cur = p.getCurrentTime() || 0;
      setYtTime(cur);
      if (ytPlaying && activeEnd > activeStart && cur >= activeEnd - 0.05) {
        p.pauseVideo();
        setYtPlaying(false);
      }
    }, 100);
    return () => clearInterval(iv);
  }, [isVideoMode, ytReady, ytPlaying, activeStart, activeEnd]);

  const totalItems = isVideoMode ? videoSegments.length : words.length;
  const activeId = isVideoMode ? activeSeg?.id || '' : currentWord?.id || '';

  const input = inputsById[activeId] || '';
  const setInput = (val: string) => {
    if (!activeId) return;
    setInputsById((prev) => ({ ...prev, [activeId]: val }));
    setTypingPulse(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setTypingPulse(false), 160);
  };

  const revealedChunks = useMemo(
    () => new Set(revealedById[activeId] || []),
    [revealedById, activeId]
  );
  const showAll = Boolean(showAllById[activeId]);

  const targetText = isVideoMode
    ? activeSeg?.text || ''
    : currentWord
    ? sourceMode === 'example'
      ? currentWord.example
      : currentWord.word
    : '';
  const targetPinyin = isVideoMode
    ? targetText
      ? getSentencePinyin(targetText)
      : ''
    : currentWord
    ? sourceMode === 'example'
      ? currentWord.pinyin
      : currentWord.word_pinyin
    : '';
  const targetMeaning = isVideoMode
    ? activeSeg?.meaning || ''
    : currentWord
    ? sourceMode === 'example'
      ? currentWord.meaning_ex
      : currentWord.meaning
    : '';
  const targetAudio = currentWord
    ? sourceMode === 'example'
      ? currentWord.audio_example
      : currentWord.audio_word
    : '';

  const chunks = useMemo(
    () => tokenizeSentence(targetText, isVideoMode ? undefined : currentWord?.word),
    [targetText, isVideoMode, currentWord?.word]
  );

  const chunkCharRanges = useMemo(() => {
    let cursor = 0;
    return chunks.map((ch) => {
      if (!ch.isWord) return { start: -1, end: -1 };
      const count = extractHanzi(ch.text).length;
      const range = { start: cursor, end: cursor + count };
      cursor += count;
      return range;
    });
  }, [chunks]);

  const targetHanzi = useMemo(() => extractHanzi(targetText), [targetText]);
  const targetCharPinyin = useMemo(() => getHanziPinyinList(targetText), [targetText]);

  const lockedKey = `${activeId}::${isVideoMode ? 'video' : sourceMode}`;
  const lockedMatched = useMemo(
    () => new Set(lockedMatchedById[lockedKey] || []),
    [lockedMatchedById, lockedKey]
  );

  const matchResult = useMemo(
    () =>
      checkDictationMatch(
        input,
        targetText,
        targetPinyin,
        difficulty !== 'hard',
        lockedMatched
      ),
    [input, targetText, targetPinyin, difficulty, lockedMatched]
  );

  useEffect(() => {
    setJustUnlockedChunks(new Set());
    setJustRevealedChunk(null);
    setSentenceCompleteAnim(false);
  }, [activeId, lockedKey]);

  // Lock newly matched character positions + trigger pop animation & chime
  useEffect(() => {
    if (!activeId || matchResult.matchedChars.size === 0) return;
    const newlyMatchedPos = new Set<number>();
    matchResult.matchedChars.forEach((k) => {
      if (!lockedMatched.has(k)) newlyMatchedPos.add(k);
    });
    if (newlyMatchedPos.size === 0) return;

    const newlyPopped = new Set<number>();
    chunkCharRanges.forEach((r, ci) => {
      if (r.start < 0) return;
      for (let k = r.start; k < r.end; k++) {
        if (newlyMatchedPos.has(k)) {
          newlyPopped.add(ci);
          break;
        }
      }
    });
    if (newlyPopped.size > 0) {
      setJustUnlockedChunks(newlyPopped);
      if (sfxEnabled && !matchResult.isExact) {
        playUnlockChime();
      }
      window.setTimeout(() => setJustUnlockedChunks(new Set()), 450);
    }

    setLockedMatchedById((prev) => {
      const existing = new Set(prev[lockedKey] || []);
      matchResult.matchedChars.forEach((k) => existing.add(k));
      return { ...prev, [lockedKey]: Array.from(existing) };
    });
  }, [activeId, lockedKey, matchResult.matchedChars, lockedMatched]);

  const effectiveMatchedChars = useMemo(() => {
    const merged = new Set(lockedMatched);
    matchResult.matchedChars.forEach((k) => merged.add(k));
    return merged;
  }, [lockedMatched, matchResult.matchedChars]);

  // Mark item completed when exact match achieved + trigger completion shimmer, +XP pop, and chime
  useEffect(() => {
    if (activeId && matchResult.isExact && !completedIds.has(activeId)) {
      const next = new Set(completedIds);
      next.add(activeId);
      setCompletedIds(next);
      const hadMistake = revealedChunks.size > 0 || showAll;
      if (!isVideoMode && currentWord) {
        onCompleteItem(currentWord.id, hadMistake);
      }
      setSentenceCompleteAnim(true);
      setXpPop({ key: Date.now(), label: hadMistake ? '+8 XP' : '+15 XP' });
      if (sfxEnabled) {
        playCompleteChime();
      }
      window.setTimeout(() => setSentenceCompleteAnim(false), 900);
      window.setTimeout(() => setXpPop(null), 1200);
    }
  }, [matchResult.isExact, activeId]);

  const seekAndPlayVideoSegment = (startSec: number) => {
    const p = ytPlayerRef.current;
    if (!p || typeof p.seekTo !== 'function') return;
    stopAudio();
    setIsPlaying(false);
    p.seekTo(Math.max(0, startSec), true);
    p.playVideo();
    setYtPlaying(true);
  };

  const handleReplay = () => {
    if (isVideoMode && ytReady) {
      seekAndPlayVideoSegment(activeStart);
      return;
    }
    if (!currentWord) return;
    playAudio(targetAudio, targetText, {
      rate: speed,
      onStart: () => setIsPlaying(true),
      onEnd: () => setIsPlaying(false),
    });
  };

  const handleStartOrPause = () => {
    if (isVideoMode && ytReady) {
      const p = ytPlayerRef.current;
      if (!p) return;
      if (ytPlaying) {
        p.pauseVideo();
        setYtPlaying(false);
      } else {
        const cur = p.getCurrentTime?.() || 0;
        const outsideSegment =
          cur < activeStart - 0.15 || (activeEnd > activeStart && cur >= activeEnd - 0.15);
        if (outsideSegment) {
          p.seekTo(activeStart, true);
        }
        stopAudio();
        setIsPlaying(false);
        p.playVideo();
        setYtPlaying(true);
      }
      return;
    }

    if (isPlaying) {
      stopAudio();
      setIsPlaying(false);
    } else {
      handleReplay();
    }
  };

  const goTo = (nextIdx: number, forcePlay = false) => {
    if (totalItems === 0) return;
    const bounded = Math.max(0, Math.min(totalItems - 1, nextIdx));
    setIdx(bounded);
    stopAudio();
    setIsPlaying(false);

    const shouldPlay = forcePlay || autoPlay;
    if (isVideoMode && ytReady) {
      const seg = videoSegments[bounded];
      if (seg) {
        if (shouldPlay) {
          setTimeout(() => seekAndPlayVideoSegment(seg.start), 60);
        } else {
          ytPlayerRef.current?.pauseVideo?.();
          ytPlayerRef.current?.seekTo?.(seg.start, true);
          setYtPlaying(false);
        }
      }
    } else if (!isVideoMode && shouldPlay && words[bounded]) {
      const w = words[bounded];
      const url = sourceMode === 'example' ? w.audio_example : w.audio_word;
      const txt = sourceMode === 'example' ? w.example : w.word;
      setTimeout(() => {
        playAudio(url, txt, {
          rate: speed,
          onStart: () => setIsPlaying(true),
          onEnd: () => setIsPlaying(false),
        });
      }, 80);
    }
    textareaRef.current?.focus();
  };

  const revealChunk = (chunkIndex: number) => {
    if (!activeId || revealedChunks.has(chunkIndex)) return;
    setRevealedById((prev) => ({
      ...prev,
      [activeId]: [...(prev[activeId] || []), chunkIndex],
    }));
    setMistakesCount((m) => m + 1);
    setJustRevealedChunk(chunkIndex);
    if (sfxEnabled) playHintTick();
    window.setTimeout(() => setJustRevealedChunk(null), 360);
  };

  const handleShowAll = () => {
    if (!activeId) return;
    setShowAllById((prev) => ({ ...prev, [activeId]: true }));
    setMistakesCount((m) => m + 1);
    if (sfxEnabled) playHintTick();
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.25];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
  };

  // Global keyboard shortcuts (Ctrl+Space/Arrows always; Space & R when not typing in input/textarea)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        handleReplay();
      } else if (e.ctrlKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(idx + 1);
      } else if (e.ctrlKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(idx - 1);
      } else if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'Space') {
          e.preventDefault();
          handleStartOrPause();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          handleReplay();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    idx,
    targetAudio,
    speed,
    words,
    sourceMode,
    autoPlay,
    isVideoMode,
    ytReady,
    ytPlaying,
    isPlaying,
    activeStart,
    activeEnd,
    videoSegments,
  ]);

  const progressPct = totalItems ? Math.round((completedIds.size / totalItems) * 100) : 0;

  const playlistUrl = useMemo(() => {
    if (!meta) return '';
    const pl = meta.playlists[String(level)];
    if (!pl) return '';
    if (typeof pl === 'string') return pl;
    const split = meta.volumeSplit[String(level)] || 999;
    return bai <= split ? pl.Thượng : pl.Hạ;
  }, [meta, level, bai]);

  const filteredLessonVocab = useMemo(() => {
    const q = vocabFilter.trim();
    if (!q) return words;
    const normQ = stripToneMarks(q);
    return words.filter(
      (w) =>
        (w.word || '').includes(q) ||
        stripToneMarks(w.word_pinyin).includes(normQ) ||
        stripToneMarks(w.meaning).includes(normQ) ||
        stripToneMarks(w.am_han_viet).includes(normQ)
    );
  }, [words, vocabFilter]);

  const activePlaying = isVideoMode ? ytPlaying : isPlaying;

  const handleImportSrt = () => {
    if (!lessonVideo?.videoId) return;
    const parsed = parseSrt(srtDraft);
    if (parsed.length === 0) return;
    saveSrt(lessonVideo.videoId, parsed);
    setCustomSrtSegs(parsed);
    setIdx(0);
    setShowSrtModal(false);
    setSrtDraft('');
  };

  if (!currentWord && !activeSeg) {
    return <div className="card">Chưa có dữ liệu bài học.</div>;
  }

  // Reusable 3-tab Study Panel body (used in Desktop sticky right column AND Mobile/Tablet slide-over drawer)
  const renderStudyPanelContent = (closeOnPick: boolean) => (
    <>
      <div className="study-panel-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={studyTab === 'transcript'}
          className={`study-tab-btn ${studyTab === 'transcript' ? 'active' : ''}`}
          onClick={() => setStudyTab('transcript')}
        >
          <List size={14} /> Transcript ({totalItems})
        </button>
        <button
          role="tab"
          aria-selected={studyTab === 'vocab'}
          className={`study-tab-btn ${studyTab === 'vocab' ? 'active' : ''}`}
          onClick={() => setStudyTab('vocab')}
        >
          <BookOpen size={14} /> Từ vựng ({words.length})
        </button>
        <button
          role="tab"
          aria-selected={studyTab === 'notes'}
          className={`study-tab-btn ${studyTab === 'notes' ? 'active' : ''}`}
          onClick={() => setStudyTab('notes')}
        >
          <NotebookPen size={14} /> Ghi chú
        </button>
      </div>

      {/* TAB 1: TRANSCRIPT */}
      {studyTab === 'transcript' && (
        <div className="study-panel-scroll">
          <div className="transcript-list" style={{ padding: '6px 10px 14px' }}>
            {isVideoMode
              ? videoSegments.map((seg, i) => {
                  const isActive = i === idx;
                  const isDone = completedIds.has(seg.id);
                  const hasZh = Boolean(seg.text && extractHanzi(seg.text).length > 0);
                  const segPinyin = isDone && hasZh ? getSentencePinyin(seg.text) : '';
                  return (
                    <div
                      key={seg.id}
                      ref={isActive ? activeTranscriptRef : undefined}
                      className={`transcript-card ${isActive ? 'active' : ''} ${
                        isDone ? 'done' : ''
                      }`}
                      onClick={() => {
                        goTo(i, true);
                        if (closeOnPick) setMobileDrawerOpen(false);
                      }}
                    >
                      <div className="transcript-row-top">
                        <span
                          className="transcript-row-label"
                          style={{
                            color: isActive
                              ? 'var(--coral)'
                              : isDone
                              ? 'var(--jade)'
                              : 'var(--text-secondary)',
                          }}
                        >
                          Câu #{i + 1} · {formatTime(seg.start)}–{formatTime(seg.end)}
                          {isDone && (
                            <CheckCircle2
                              size={13}
                              color="var(--jade)"
                              style={{ display: 'inline', marginLeft: 5, verticalAlign: '-2px' }}
                            />
                          )}
                        </span>
                        <button
                          className="eye-btn"
                          title="Phát đúng đoạn này"
                          onClick={(e) => {
                            e.stopPropagation();
                            goTo(i, true);
                          }}
                        >
                          <Play size={12} />
                        </button>
                      </div>

                      {isDone ? (
                        <div className="transcript-unlocked-body">
                          {hasZh && (
                            <div className="hanzi transcript-hanzi-text">
                              {seg.text}
                            </div>
                          )}
                          {segPinyin && (
                            <div className="transcript-pinyin-text">
                              {segPinyin}
                            </div>
                          )}
                          {seg.meaning && (
                            <div className="transcript-meaning-text">
                              {seg.meaning}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="transcript-locked-label">
                          {inputsById[seg.id]
                            ? `Nháp: ${inputsById[seg.id]}`
                            : 'Chưa mở khóa · Bấm để nghe & chép'}
                        </div>
                      )}
                    </div>
                  );
                })
              : words.map((w, i) => {
                  const isActive = i === idx;
                  const isDone = completedIds.has(w.id);
                  const sentence = sourceMode === 'example' ? w.example : w.word;
                  const py = sourceMode === 'example' ? w.pinyin : w.word_pinyin;
                  const mean = sourceMode === 'example' ? w.meaning_ex : w.meaning;

                  return (
                    <div
                      key={w.id}
                      ref={isActive ? activeTranscriptRef : undefined}
                      className={`transcript-card ${isActive ? 'active' : ''} ${
                        isDone ? 'done' : ''
                      }`}
                      onClick={() => {
                        goTo(i, true);
                        if (closeOnPick) setMobileDrawerOpen(false);
                      }}
                    >
                      <div className="transcript-row-top">
                        <span
                          className="transcript-row-label"
                          style={{
                            color: isActive
                              ? 'var(--coral)'
                              : isDone
                              ? 'var(--jade)'
                              : 'var(--text-secondary)',
                          }}
                        >
                          Câu #{i + 1}
                          {isDone && (
                            <CheckCircle2
                              size={13}
                              color="var(--jade)"
                              style={{ display: 'inline', marginLeft: 5, verticalAlign: '-2px' }}
                            />
                          )}
                        </span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            className="eye-btn"
                            title="Nghe câu này"
                            onClick={(e) => {
                              e.stopPropagation();
                              playAudio(
                                sourceMode === 'example' ? w.audio_example : w.audio_word,
                                sentence,
                                { rate: speed }
                              );
                            }}
                          >
                            <Volume2 size={13} />
                          </button>
                          <button
                            className="eye-btn"
                            title="Lưu sao"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleStar(w.id);
                            }}
                          >
                            <Star
                              size={13}
                              fill={stars.has(w.id) ? 'var(--amber)' : 'none'}
                              color={stars.has(w.id) ? 'var(--amber)' : 'currentColor'}
                            />
                          </button>
                        </div>
                      </div>

                      {isDone ? (
                        <div className="transcript-unlocked-body">
                          <div className="hanzi transcript-hanzi-text">
                            {sentence}
                          </div>
                          {py && (
                            <div className="transcript-pinyin-text">
                              {py}
                            </div>
                          )}
                          {mean && (
                            <div className="transcript-meaning-text">
                              {mean}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="transcript-locked-label">
                          {inputsById[w.id]
                            ? `Nháp: ${inputsById[w.id]}`
                            : 'Chưa mở khóa · Bấm để nghe & chép'}
                        </div>
                      )}
                    </div>
                  );
                })}
          </div>
        </div>
      )}

      {/* TAB 2: LESSON VOCABULARY */}
      {studyTab === 'vocab' && (
        <div className="study-panel-scroll">
          <div className="study-vocab-search">
            <Search size={14} color="var(--text-muted)" />
            <input
              type="text"
              placeholder="Lọc nhanh từ trong bài..."
              value={vocabFilter}
              onChange={(e) => setVocabFilter(e.target.value)}
            />
            {vocabFilter && (
              <button onClick={() => setVocabFilter('')} aria-label="Xóa lọc">
                <X size={13} />
              </button>
            )}
          </div>

          {filteredLessonVocab.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              {words.length === 0
                ? 'Bài tự do này chưa gắn danh sách từ vựng HSK.'
                : `Không tìm thấy từ nào khớp "${vocabFilter}".`}
            </div>
          ) : (
            <div className="study-vocab-list">
              {filteredLessonVocab.map((w) => (
                <div key={w.id} className="study-vocab-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, flexWrap: 'wrap' }}>
                      <span className="hanzi study-vocab-hanzi">
                        {w.word.split('').map((ch, ci) =>
                          onInspectHanzi && /[\u4e00-\u9fff]/.test(ch) ? (
                            <button
                              key={ci}
                              title={`Xem mạng lưới Hán-Việt chữ ${ch}`}
                              onClick={() => onInspectHanzi(ch)}
                              style={{ fontSize: 'inherit', fontWeight: 'inherit', color: 'inherit' }}
                            >
                              {ch}
                            </button>
                          ) : (
                            <span key={ci}>{ch}</span>
                          )
                        )}
                      </span>
                      <span className="study-vocab-pinyin">
                        {w.word_pinyin}
                      </span>
                    </div>
                    <div className="study-vocab-meaning">
                      {w.meaning}
                      {w.am_han_viet && (
                        <span style={{ color: 'var(--text-muted)' }}> · {w.am_han_viet}</span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button
                      className="eye-btn"
                      title="Nghe từ"
                      onClick={() => playAudio(w.audio_word, w.word, { rate: speed })}
                    >
                      <Volume2 size={14} />
                    </button>
                    <button
                      className="eye-btn"
                      title="Lưu vào sổ từ khó"
                      onClick={() => onToggleStar(w.id)}
                    >
                      <Star
                        size={14}
                        fill={stars.has(w.id) ? 'var(--amber)' : 'none'}
                        color={stars.has(w.id) ? 'var(--amber)' : 'currentColor'}
                      />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LESSON NOTES */}
      {studyTab === 'notes' && (
        <div className="study-notes-wrap">
          <div className="study-notes-header">
            <span>
              Ghi chú cho {level > 0 ? `HSK ${level} · Bài ${bai}` : 'bài nghe hiện tại'}
            </span>
            <span style={{ color: 'var(--jade)' }}>
              {noteSavedAt ? `Đã lưu ${noteSavedAt}` : 'Tự động lưu'}
            </span>
          </div>
          <textarea
            className="study-notes-textarea"
            placeholder="Ghi lại cấu trúc ngữ pháp, cụm từ hay, hoặc lỗi nghe hay nhầm trong bài này..."
            value={lessonNote}
            onChange={(e) => handleChangeNote(e.target.value)}
          />
        </div>
      )}
    </>
  );

  return (
    <div className={`watch-studio ${theaterMode ? 'theater-mode' : ''}`}>
      {/* LEFT COLUMN: MAIN STAGE */}
      <div className="watch-main-col">
        {/* 1A. MOBILE COMPACT 1-LINE HEADER (<= 768px only) */}
        <div className="mobile-studio-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
            {level > 0 && (
              <select
                className="lesson-select"
                style={{ padding: '4px 7px', fontSize: 12 }}
                value={bai}
                onChange={(e) => onChangeLesson(Number(e.target.value))}
                aria-label="Chọn bài học"
              >
                {lessons.map((b) => (
                  <option key={b} value={b}>
                    B{b}
                  </option>
                ))}
              </select>
            )}
            <span className="mobile-progress-tag">
              #{idx + 1}/{totalItems}
            </span>
            <button
              type="button"
              className="mobile-mini-chip"
              onClick={cycleSpeed}
              title="Đổi tốc độ"
            >
              {speed}x
            </button>
            <button
              type="button"
              className={`mobile-mini-chip diff-${difficulty}`}
              onClick={() =>
                setDifficulty((d) => (d === 'hard' ? 'easy' : d === 'easy' ? 'normal' : 'hard'))
              }
              title="Đổi độ khó"
            >
              {difficulty === 'easy' ? 'Easy' : difficulty === 'normal' ? 'Norm' : 'Hard'}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {isVideoMode && (
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30 }}
                onClick={() => setMobileVideoCollapsed((v) => !v)}
                title={mobileVideoCollapsed ? 'Hiện khung Video' : 'Thu gọn Video để gõ thoáng'}
                aria-label="Thu gọn hoặc hiện Video"
              >
                {mobileVideoCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30 }}
              onClick={() => setMobileSettingsOpen(true)}
              title="Cài đặt phòng nghe"
              aria-label="Cài đặt phòng nghe"
            >
              <SlidersHorizontal size={14} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '4px 8px', fontSize: 12 }}
              onClick={() => setMobileDrawerOpen(true)}
            >
              <List size={13} /> Bài
            </button>
          </div>
        </div>

        {/* 1B. DESKTOP/TABLET SINGLE-ROW TOP TOOLBAR (> 768px) */}
        <div className="watch-toolbar">
          <div className="watch-toolbar-left">
            {level > 0 && (
              <div className="breadcrumb" style={{ gap: 6 }}>
                <span style={{ fontWeight: 700, color: 'var(--text)' }}>HSK {level}</span>
                <select
                  className="lesson-select"
                  value={bai}
                  onChange={(e) => onChangeLesson(Number(e.target.value))}
                  aria-label="Chọn bài học"
                >
                  {lessons.map((b) => (
                    <option key={b} value={b}>
                      Bài {b}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {lessonVideo ? (
              <div className="level-pills" style={{ padding: 2 }}>
                <button
                  className={`level-pill ${mediaView === 'video' ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => {
                    stopAudio();
                    setIsPlaying(false);
                    setMediaView('video');
                  }}
                >
                  Video bài khóa
                </button>
                <button
                  className={`level-pill ${mediaView === 'audio' ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => {
                    ytPlayerRef.current?.pauseVideo?.();
                    setYtPlaying(false);
                    setMediaView('audio');
                  }}
                >
                  Audio MP3
                </button>
              </div>
            ) : (
              <div className="level-pills" style={{ padding: 2 }}>
                <button
                  className={`level-pill ${sourceMode === 'example' ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setSourceMode('example')}
                >
                  Câu ví dụ
                </button>
                <button
                  className={`level-pill ${sourceMode === 'word' ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setSourceMode('word')}
                >
                  Từ đơn
                </button>
              </div>
            )}

            {!isVideoMode && lessonVideo && (
              <div className="level-pills" style={{ padding: 2 }}>
                <button
                  className={`level-pill ${sourceMode === 'example' ? 'active' : ''}`}
                  style={{ padding: '4px 8px', fontSize: 11 }}
                  onClick={() => setSourceMode('example')}
                >
                  Ví dụ
                </button>
                <button
                  className={`level-pill ${sourceMode === 'word' ? 'active' : ''}`}
                  style={{ padding: '4px 8px', fontSize: 11 }}
                  onClick={() => setSourceMode('word')}
                >
                  Từ đơn
                </button>
              </div>
            )}

            <div className="cinema-progress-pill" title="Tiến độ hoàn thành bài nghe">
              <span className="cinema-progress-text">
                {completedIds.size}/{totalItems} · <strong>{progressPct}%</strong>
              </span>
              <div className="cinema-mini-bar">
                <div className="cinema-mini-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          </div>

          <div className="watch-toolbar-right">
            <div className="diff-tabs" style={{ margin: 0 }}>
              {(['easy', 'normal', 'hard'] as DictationDifficulty[]).map((d) => (
                <button
                  key={d}
                  className={`diff-tab ${difficulty === d ? `active ${d}` : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setDifficulty(d)}
                >
                  {d === 'easy' ? 'Easy' : d === 'normal' ? 'Normal' : 'Hard'}
                </button>
              ))}
            </div>

            <button
              className="btn btn-ghost btn-sm"
              onClick={cycleSpeed}
              title="Đổi tốc độ phát"
              style={{ minWidth: 44 }}
            >
              {speed}x
            </button>

            {isVideoMode && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowSrtModal(true)}
                title="Nạp phụ đề .SRT chữ Hán đồng bộ mốc giây"
              >
                <FileText size={13} /> .SRT
              </button>
            )}

            {playlistUrl && (
              <a
                href={playlistUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
                style={{ textDecoration: 'none' }}
                title={`Mở Playlist Bài Khóa HSK ${level}`}
              >
                <Youtube size={14} color="var(--coral)" /> Playlist
              </a>
            )}

            <button
              className="icon-btn"
              title={autoPlay ? 'Đang bật Tự phát câu tiếp' : 'Đang tắt Tự phát'}
              style={autoPlay ? { color: 'var(--amber)', borderColor: 'var(--amber)' } : undefined}
              onClick={() => setAutoPlay((v) => !v)}
              aria-label="Tự động phát"
            >
              <Headphones size={15} />
            </button>

            <button
              className="icon-btn"
              title={sfxEnabled ? 'Đang bật âm thanh phản hồi' : 'Đang tắt âm thanh phản hồi'}
              style={sfxEnabled ? { color: 'var(--jade)', borderColor: 'var(--jade)' } : undefined}
              onClick={toggleSfx}
              aria-label="Âm thanh phản hồi"
            >
              {sfxEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>

            {/* Desktop Theater Mode toggle */}
            <button
              className="icon-btn desktop-theater-btn"
              title={theaterMode ? 'Hiện cột Study Panel bên phải' : 'Chế độ Rạp phim (Ẩn cột phải)'}
              style={theaterMode ? { color: 'var(--coral)', borderColor: 'var(--coral)' } : undefined}
              onClick={() => setTheaterMode((v) => !v)}
              aria-label="Chế độ Rạp phim"
            >
              {theaterMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>

            {/* Mobile/Tablet Study Panel Drawer toggle */}
            <button
              className="btn btn-ghost btn-sm mobile-study-drawer-btn"
              onClick={() => setMobileDrawerOpen(true)}
            >
              <List size={14} /> Transcript &amp; Từ vựng
            </button>
          </div>
        </div>

        {/* 2. HERO MEDIA STAGE + ATTACHED CONTROL DOCK */}
        <section className="cinema-media-shell">
          {isVideoMode && lessonVideo ? (
            <div className={`cinema-video-frame ${mobileVideoCollapsed ? 'mobile-collapsed' : ''}`}>
              {!ytReady && <div className="video-shimmer-skeleton" aria-label="Đang tải video..." />}
              <div ref={ytHostRef} className="cinema-video-host" />
              <div
                onClick={handleStartOrPause}
                className="cinema-video-overlay"
                title={ytPlaying ? 'Bấm để tạm dừng' : 'Bấm để phát câu hiện tại'}
              />
            </div>
          ) : (
            <div className="cinema-audio-stage">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <KuroLogo size={54} withHeadphones mood={matchResult.isExact ? 'happy' : 'normal'} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>
                    {level > 0 ? `HSK ${level} · Bài ${bai}` : 'Phòng Nghe Audio'}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {sourceMode === 'example'
                      ? 'Nghe câu ví dụ bản ngữ & gõ lại chính xác'
                      : 'Nghe phát âm từ vựng & gõ lại chính xác'}
                  </div>
                </div>
              </div>
              <div className={`wave-bars ${isPlaying ? 'playing' : ''}`} style={{ marginTop: 0 }}>
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="wave-bar" />
                ))}
              </div>
            </div>
          )}

          {/* Integrated Control Dock */}
          <div className="cinema-control-dock">
            <div className="cinema-dock-info">
              <div className="cinema-dock-title">
                {isVideoMode && lessonVideo
                  ? lessonVideo.title
                  : `Câu #${idx + 1} / ${totalItems}`}
              </div>
              <div className="cinema-dock-meta">
                <Clock size={12} color="var(--amber)" />
                {isVideoMode && activeSeg ? (
                  <>
                    <span>
                      Câu <strong>#{idx + 1}</strong>/{totalItems} · {formatTime(activeStart)}–{formatTime(activeEnd)}
                    </span>
                    <span style={{ color: 'var(--jade)', fontWeight: 700 }}>· Tự dừng</span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      ({formatTime(ytTime)}/{formatTime(ytDuration)})
                    </span>
                  </>
                ) : (
                  <span>
                    {speed}x · {autoPlay ? 'Tự phát câu tiếp' : 'Thủ công'}
                  </span>
                )}
              </div>
            </div>

            <div className="cinema-dock-transport">
              <button
                className="icon-btn"
                onClick={() => goTo(idx - 1)}
                disabled={idx <= 0}
                title="Câu trước (Ctrl + ←)"
                aria-label="Câu trước"
              >
                <ChevronLeft size={17} />
              </button>

              <button className="btn btn-coral btn-sm cinema-play-btn" onClick={handleStartOrPause}>
                {activePlaying ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
                <span className="dock-label-full">{activePlaying ? 'Tạm dừng' : 'Phát câu'}</span>
                <span className="dock-label-short">{activePlaying ? 'Dừng' : 'Phát'}</span>
              </button>

              <button
                className="btn btn-amber btn-sm cinema-replay-btn"
                onClick={handleReplay}
                title="Nghe lại câu này (Ctrl + Space)"
              >
                <RotateCcw size={14} />
                <span>Nghe lại</span>
              </button>

              <button
                className="icon-btn"
                onClick={() => goTo(idx + 1)}
                disabled={idx >= totalItems - 1}
                title="Câu tiếp (Ctrl + →)"
                aria-label="Câu tiếp"
              >
                <ChevronRight size={17} />
              </button>
            </div>

            <div className="cinema-dock-shadowing">
              <ShadowingRecorder targetText={targetText} compact />
            </div>
          </div>
        </section>

        {/* 3. INTERACTIVE DICTATION CARD */}
        <section
          className={`cinema-dictation-card ${sentenceCompleteAnim ? 'complete-shimmer' : ''} ${
            matchResult.isExact ? 'is-exact' : ''
          }`}
        >
          {xpPop && (
            <div key={xpPop.key} className="xp-float-badge" aria-live="polite">
              {xpPop.label}
            </div>
          )}

          {/* Word Chips directly above input */}
          {chunks.length > 0 ? (
            <div className="cinema-chips-wrap">
              {chunks.map((ch, cIdx) => {
                if (!ch.isWord) {
                  return (
                    <span key={cIdx} className="punct-chip">
                      {ch.text}
                    </span>
                  );
                }
                const range = chunkCharRanges[cIdx];
                const isRevealed = showAll || revealedChunks.has(cIdx);
                const isJustUnlocked = justUnlockedChunks.has(cIdx);
                const isJustRevealed = justRevealedChunk === cIdx;

                const charStates: {
                  display: string;
                  cls: string;
                  pinyin: string;
                  showPinyin: boolean;
                }[] = [];
                let allCorrect = range.end > range.start;

                for (let k = range.start; k < range.end; k++) {
                  const expected = targetHanzi[k] || '';
                  const charPy = targetCharPinyin[k] || '';
                  const isMatched = matchResult.isExact || effectiveMatchedChars.has(k);
                  if (isMatched) {
                    charStates.push({
                      display: expected,
                      cls: 'char-ok',
                      pinyin: charPy,
                      showPinyin: true,
                    });
                  } else {
                    allCorrect = false;
                    if (isRevealed) {
                      charStates.push({
                        display: expected,
                        cls: 'char-hint',
                        pinyin: charPy,
                        showPinyin: true,
                      });
                    } else {
                      charStates.push({
                        display: '•',
                        cls: 'char-dot',
                        pinyin: charPy,
                        showPinyin: false,
                      });
                    }
                  }
                }

                const anyPinyinVisible = charStates.some((cs) => cs.showPinyin && cs.pinyin);
                const chipStatus = allCorrect ? 'matched' : isRevealed ? 'revealed' : 'masked';

                return (
                  <div key={cIdx} className="cinema-chip-col">
                    <button
                      className="cinema-chip-eye"
                      title="Hiện cụm từ này (tính 1 gợi ý)"
                      onClick={() => revealChunk(cIdx)}
                      aria-label="Hiện gợi ý cụm từ"
                    >
                      <Eye size={13} />
                    </button>
                    <div
                      className={`word-chip hanzi ${chipStatus} ${
                        isJustUnlocked ? 'chip-pop' : ''
                      } ${isJustRevealed ? 'chip-shake' : ''}`}
                    >
                      {charStates.map((cs, ci) => (
                        <span key={ci} className="word-char-unit">
                          <span className={`word-char-glyph ${cs.cls}`}>{cs.display}</span>
                          {anyPinyinVisible && (
                            <span
                              className={`word-char-py ${cs.cls} ${
                                cs.showPinyin ? 'py-fade-up' : ''
                              }`}
                            >
                              {cs.showPinyin ? cs.pinyin : '\u00A0'}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="cinema-subtle-note">
              Đoạn video này hiện chỉ có bản dịch tiếng Việt — hãy nghe và gõ chép tự do, hoặc bấm{' '}
              <strong>.SRT</strong> để nạp phụ đề chữ Hán chấm tự động.
            </div>
          )}

          {/* Subtle clean hint note (Easy / Normal mode — replaces harsh amber bar) */}
          {difficulty !== 'hard' && (targetPinyin || targetMeaning) && (
            <div className="cinema-subtle-note">
              {difficulty === 'easy' && targetPinyin && (
                <span style={{ marginRight: 10 }}>
                  Pinyin: <strong style={{ color: 'var(--text)' }}>{targetPinyin}</strong>
                </span>
              )}
              {targetMeaning && (
                <span>
                  Nghĩa: <strong style={{ color: 'var(--text)' }}>{targetMeaning}</strong>
                </span>
              )}
            </div>
          )}

          {/* Elevated Input Textarea */}
          <div className="cinema-input-wrap">
            <div className="cinema-input-header">
              <label htmlFor="dictation-input">
                GÕ LẠI CÂU #{idx + 1}
                {targetHanzi.length > 0 && (
                  <span className="cinema-char-counter">
                    {effectiveMatchedChars.size}/{targetHanzi.length} chữ
                  </span>
                )}
              </label>
              {matchResult.isExact && (
                <span className="cinema-exact-badge">
                  <CheckCircle2 size={14} /> Chính xác!
                </span>
              )}
            </div>
            <textarea
              id="dictation-input"
              ref={textareaRef}
              className={`cinema-textarea hanzi ${typingPulse ? 'typing-pulse' : ''} ${
                matchResult.isExact ? 'correct' : ''
              }`}
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={
                difficulty === 'hard'
                  ? 'Gõ chữ Hán bạn nghe được trong câu này...'
                  : 'Gõ chữ Hán hoặc Pinyin bạn nghe được...'
              }
              value={input}
              onFocus={() => {
                document.body.classList.add('kb-open');
                if (window.innerWidth <= 768) {
                  setTimeout(() => {
                    textareaRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                  }, 180);
                }
              }}
              onBlur={() => document.body.classList.remove('kb-open')}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && matchResult.isExact) {
                  e.preventDefault();
                  goTo(idx + 1);
                }
              }}
            />
          </div>

          {/* Full Answer Breakdown (shown when exact match or Show All) */}
          {(showAll || matchResult.isExact) && (targetText || targetMeaning) && (
            <div className={`cinema-answer-reveal ${matchResult.isExact ? 'exact' : 'hint'}`}>
              {targetText && (
                <div className="hanzi" style={{ fontSize: 19, fontWeight: 700 }}>
                  {targetText}
                </div>
              )}
              {targetPinyin && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {targetPinyin}
                </div>
              )}
              {targetMeaning && <div style={{ fontSize: 14, marginTop: 4 }}>{targetMeaning}</div>}

              {!isVideoMode && currentWord && (
                <div className="cinema-focus-word">
                  <span>
                    Từ trọng tâm:{' '}
                    <strong className="hanzi" style={{ color: 'var(--text)', fontSize: 15 }}>
                      {currentWord.word.split('').map((ch, ci) =>
                        onInspectHanzi && /[\u4e00-\u9fff]/.test(ch) ? (
                          <button
                            key={ci}
                            title={`Xem mạng lưới Hán-Việt chữ ${ch}`}
                            onClick={() => onInspectHanzi(ch)}
                            style={{
                              fontSize: 'inherit',
                              fontWeight: 'inherit',
                              color: 'inherit',
                              textDecoration: 'underline dotted',
                            }}
                          >
                            {ch}
                          </button>
                        ) : (
                          <span key={ci}>{ch}</span>
                        )
                      )}
                    </strong>{' '}
                    ({currentWord.word_pinyin})
                    {currentWord.am_han_viet ? (
                      <>
                        {' '}
                        · Hán-Việt: <em>{currentWord.am_han_viet}</em>
                      </>
                    ) : null}{' '}
                    — {currentWord.meaning}
                  </span>
                  <button
                    className="icon-btn"
                    title="Lưu vào sổ từ khó"
                    onClick={() => onToggleStar(currentWord.id)}
                  >
                    <Star
                      size={14}
                      fill={stars.has(currentWord.id) ? 'var(--amber)' : 'none'}
                      color={stars.has(currentWord.id) ? 'var(--amber)' : 'currentColor'}
                    />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Balanced Footer Action Row */}
          <div className="cinema-action-row">
            <div className="cinema-action-stats desktop-only-stats">
              <span>
                Số lần mở gợi ý:{' '}
                <strong style={{ color: mistakesCount ? 'var(--amber)' : 'var(--text)' }}>
                  {mistakesCount}
                </strong>
              </span>
            </div>

            <div className="cinema-action-buttons">
              {chunks.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm mobile-only-hint"
                  onClick={() => {
                    const nextIdx = chunks.findIndex(
                      (c, ci) => c.isWord && !revealedChunks.has(ci)
                    );
                    if (nextIdx >= 0) revealChunk(nextIdx);
                  }}
                >
                  <Eye size={13} /> Gợi ý
                </button>
              )}
              <button type="button" className="btn btn-ghost cinema-showall-btn" onClick={handleShowAll}>
                <Eye size={15} />
                <span className="dock-label-full">Hiện đáp án</span>
                <span className="dock-label-short">Hiện hết</span>
              </button>
              <button
                type="button"
                className={`btn ${matchResult.isExact ? 'btn-jade' : 'btn-coral'}`}
                onClick={() => goTo(idx + 1)}
                disabled={idx >= totalItems - 1}
              >
                <span className="dock-label-full">
                  {matchResult.isExact ? 'Câu tiếp theo' : 'Bỏ qua / Tiếp'}
                </span>
                <span className="dock-label-short">Tiếp</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Ultra-compact Shortcut Hint Footer */}
          <div className="cinema-kbd-footer">
            <span>
              <kbd>Space</kbd> Phát/Dừng
            </span>
            <span>
              <kbd>R</kbd> hoặc <kbd>Ctrl+Space</kbd> Nghe lại
            </span>
            <span>
              <kbd>Enter</kbd> Câu tiếp
            </span>
            <span>
              <kbd>Ctrl+←/→</kbd> Đổi câu
            </span>
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: STICKY 3-TAB STUDY PANEL (Desktop >= 1200px, hidden in Theater Mode) */}
      {!theaterMode && (
        <aside className="watch-study-panel" aria-label="Bảng học tập Transcript, Từ vựng và Ghi chú">
          {renderStudyPanelContent(false)}
        </aside>
      )}

      {/* RESPONSIVE SLIDE-OVER DRAWER / BOTTOM SHEET (< 1200px) */}
      {mobileDrawerOpen && (
        <div
          className="transcript-drawer-backdrop"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="transcript-drawer"
            onClick={(e) => e.stopPropagation()}
            aria-label="Bảng học tập"
          >
            <div className="transcript-drawer-header" style={{ paddingBottom: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>
                Bảng học tập · HSK {level > 0 ? `${level} Bài ${bai}` : 'Tự do'}
              </div>
              <button
                className="icon-btn"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>
            {renderStudyPanelContent(true)}
          </aside>
        </div>
      )}

      {/* MOBILE SETTINGS BOTTOM SHEET (<= 768px) */}
      {mobileSettingsOpen && (
        <div
          className="transcript-drawer-backdrop"
          onClick={() => setMobileSettingsOpen(false)}
        >
          <div
            className="transcript-drawer"
            style={{ height: 'auto', maxHeight: '78vh', padding: 18, gap: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>Cài đặt phòng Nghe Chép</div>
              <button
                className="icon-btn"
                onClick={() => setMobileSettingsOpen(false)}
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>

            {lessonVideo && (
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>Nguồn nghe</div>
                <div className="level-pills" style={{ width: '100%' }}>
                  <button
                    className={`level-pill ${mediaView === 'video' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => {
                      stopAudio();
                      setIsPlaying(false);
                      setMediaView('video');
                    }}
                  >
                    Video bài khóa
                  </button>
                  <button
                    className={`level-pill ${mediaView === 'audio' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => {
                      ytPlayerRef.current?.pauseVideo?.();
                      setYtPlaying(false);
                      setMediaView('audio');
                    }}
                  >
                    Audio MP3
                  </button>
                </div>
              </div>
            )}

            {!isVideoMode && (
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>Chế độ Audio</div>
                <div className="level-pills" style={{ width: '100%' }}>
                  <button
                    className={`level-pill ${sourceMode === 'example' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => setSourceMode('example')}
                  >
                    Câu ví dụ
                  </button>
                  <button
                    className={`level-pill ${sourceMode === 'word' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => setSourceMode('word')}
                  >
                    Từ vựng đơn
                  </button>
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>Độ khó</div>
              <div className="diff-tabs" style={{ width: '100%', display: 'flex' }}>
                {(['easy', 'normal', 'hard'] as DictationDifficulty[]).map((d) => (
                  <button
                    key={d}
                    className={`diff-tab ${difficulty === d ? `active ${d}` : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => setDifficulty(d)}
                  >
                    {d === 'easy' ? 'Easy' : d === 'normal' ? 'Normal' : 'Hard'}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-ghost btn-sm" onClick={cycleSpeed}>
                Tốc độ: <strong>{speed}x</strong>
              </button>
              <button
                className={`btn btn-sm ${autoPlay ? 'btn-amber' : 'btn-ghost'}`}
                onClick={() => setAutoPlay((v) => !v)}
              >
                <Headphones size={14} /> {autoPlay ? 'Tự phát: BẬT' : 'Tự phát: TẮT'}
              </button>
              <button
                className={`btn btn-sm ${sfxEnabled ? 'btn-jade' : 'btn-ghost'}`}
                onClick={toggleSfx}
              >
                {sfxEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />} Âm gõ
              </button>
              {isVideoMode && (
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setMobileSettingsOpen(false);
                    setShowSrtModal(true);
                  }}
                >
                  <FileText size={14} /> Nạp .SRT
                </button>
              )}
              {playlistUrl && (
                <a
                  href={playlistUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <Youtube size={14} color="var(--coral)" /> Playlist
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Import Timestamped .SRT */}
      {showSrtModal && (
        <div
          onClick={() => setShowSrtModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.68)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 120,
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card"
            style={{ width: '100%', maxWidth: 520, padding: 20 }}
          >
            <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>
              Nạp phụ đề .SRT đồng bộ từng câu với Video
            </h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
              Dán nội dung file .SRT chữ Hán của video này vào đây. Mỗi câu sẽ tự gắn mốc giây chính xác — bấm Phát/Nghe lại sẽ phát đúng câu đó và tự dừng khi hết câu!
            </p>
            <textarea
              className="cinema-textarea"
              style={{ minHeight: 170, fontSize: 12, fontFamily: 'monospace' }}
              placeholder={`1\n00:00:06,000 --> 00:00:12,000\n周末你有什么打算？\nCuối tuần bạn có dự định gì?`}
              value={srtDraft}
              onChange={(e) => setSrtDraft(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowSrtModal(false)}>
                Hủy
              </button>
              <button className="btn btn-coral btn-sm" onClick={handleImportSrt}>
                Áp dụng &amp; Đồng bộ Video
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
