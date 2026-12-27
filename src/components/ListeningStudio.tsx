import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Headphones,
  Play,
  Pause,
  RotateCcw,
  Star,
  Volume2,
  CheckCircle2,
  Youtube,
  Keyboard,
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
import { checkDictationMatch, extractHanzi, getHanziPinyinList, getSentencePinyin, tokenizeSentence } from '../lib/text';
import { formatTime, loadYouTubeAPI, parseSrt, VideoSegment } from '../lib/youtube';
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
  const [hideMedia, setHideMedia] = useState(false);
  const [hideTranscript, setHideTranscript] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    () => new Set(lessonProgress.dictationCompletedIds || [])
  );
  const [mistakesCount, setMistakesCount] = useState(0);
  const [showShortcuts, setShowShortcuts] = useState(false);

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

  // Build strict synced video segments whenever in Video mode:
  // 1) Custom .SRT (Chinese + timestamps)
  // 2) Real YouTube timeline from video_segments.json (all 56 HSK 4 & 5 videos!)
  // 3) Auto 6-second chunks for videos without CC (HSK 3) so video ALWAYS stops at end of segment!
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
    // Auto-slice into 6s chunks so START always stops cleanly at segment end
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

  // Persist typed drafts automatically so returning to any sentence (or refreshing) keeps user input
  useEffect(() => {
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(inputsById));
    } catch {
      // ignore quota
    }
  }, [draftStorageKey, inputsById]);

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
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
        ytPlayerRef.current = null;
      }
    };
  }, [isVideoMode, lessonVideo?.videoId, hideMedia]);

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

  // Lock newly matched character positions so clearing/editing the input never erases already-correct answers
  useEffect(() => {
    if (!activeId || matchResult.matchedChars.size === 0) return;
    let hasNew = false;
    matchResult.matchedChars.forEach((k) => {
      if (!lockedMatched.has(k)) hasNew = true;
    });
    if (!hasNew) return;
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

  // Mark item completed when exact match achieved (does NOT auto-jump until user presses NEXT/Enter)
  useEffect(() => {
    if (activeId && matchResult.isExact && !completedIds.has(activeId)) {
      const next = new Set(completedIds);
      next.add(activeId);
      setCompletedIds(next);
      if (!isVideoMode && currentWord) {
        onCompleteItem(currentWord.id, revealedChunks.size > 0 || showAll);
      }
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

  // REPLAY strictly replays ONLY the current sentence [activeStart -> activeEnd]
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

  // START / PAUSE strictly plays ONLY the current sentence [activeStart -> activeEnd] and pauses at activeEnd!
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

  // Advance to next/prev sentence (ONLY when user clicks NEXT/SKIP or clicks a transcript card)
  const goTo = (nextIdx: number, markCurrentDone = false) => {
    if (totalItems === 0) return;
    if (markCurrentDone && activeId && !completedIds.has(activeId)) {
      const nextSet = new Set(completedIds);
      nextSet.add(activeId);
      setCompletedIds(nextSet);
    }
    const bounded = Math.max(0, Math.min(totalItems - 1, nextIdx));
    setIdx(bounded);
    stopAudio();
    setIsPlaying(false);

    if (isVideoMode && ytReady) {
      const seg = videoSegments[bounded];
      if (seg) {
        if (autoPlay) {
          setTimeout(() => seekAndPlayVideoSegment(seg.start), 80);
        } else {
          ytPlayerRef.current?.pauseVideo?.();
          ytPlayerRef.current?.seekTo?.(seg.start, true);
          setYtPlaying(false);
        }
      }
    } else if (!isVideoMode && autoPlay && words[bounded]) {
      const w = words[bounded];
      const url = sourceMode === 'example' ? w.audio_example : w.audio_word;
      const txt = sourceMode === 'example' ? w.example : w.word;
      setTimeout(() => {
        playAudio(url, txt, {
          rate: speed,
          onStart: () => setIsPlaying(true),
          onEnd: () => setIsPlaying(false),
        });
      }, 100);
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
  };

  const handleShowAll = () => {
    if (!activeId) return;
    setShowAllById((prev) => ({ ...prev, [activeId]: true }));
    setMistakesCount((m) => m + 1);
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.25];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        handleReplay();
      } else if (e.ctrlKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(idx + 1);
      } else if (e.ctrlKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(idx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, targetAudio, speed, words, sourceMode, autoPlay, isVideoMode, ytReady, activeStart, activeEnd, videoSegments]);

  const progressPct = totalItems
    ? Math.round((completedIds.size / totalItems) * 100)
    : 0;

  const playlistUrl = useMemo(() => {
    if (!meta) return '';
    const pl = meta.playlists[String(level)];
    if (!pl) return '';
    if (typeof pl === 'string') return pl;
    const split = meta.volumeSplit[String(level)] || 999;
    return bai <= split ? pl.Thượng : pl.Hạ;
  }, [meta, level, bai]);

  const layoutClass =
    hideMedia && hideTranscript
      ? 'dictation-layout hide-both'
      : hideMedia
      ? 'dictation-layout hide-media'
      : hideTranscript
      ? 'dictation-layout hide-transcript'
      : 'dictation-layout';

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

  return (
    <div>
      {/* Top Breadcrumb + Mode Switchers */}
      <div className="lesson-bar">
        <div className="breadcrumb">
          <span>HSK {level}</span>
          <span>›</span>
          <select
            className="lesson-select"
            value={bai}
            onChange={(e) => onChangeLesson(Number(e.target.value))}
          >
            {lessons.map((b) => (
              <option key={b} value={b}>
                Bài {b}
              </option>
            ))}
          </select>
          <span>›</span>
          <span style={{ color: 'var(--text)', fontWeight: 600 }}>
            {isVideoMode
              ? `Video bài khóa (${totalItems} đoạn đồng bộ)`
              : `Nghe & Chép Audio (${words.length} câu)`}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {!isVideoMode && (
            <div className="level-pills">
              <button
                className={`level-pill ${sourceMode === 'example' ? 'active' : ''}`}
                onClick={() => setSourceMode('example')}
              >
                Câu ví dụ
              </button>
              <button
                className={`level-pill ${sourceMode === 'word' ? 'active' : ''}`}
                onClick={() => setSourceMode('word')}
              >
                Từ vựng đơn
              </button>
            </div>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setHideMedia((v) => !v)}
          >
            {hideMedia ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideMedia ? 'Show Media' : 'Hide Media'}
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setHideTranscript((v) => !v)}
          >
            {hideTranscript ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideTranscript ? 'Show Transcript' : 'Hide Transcript'}
          </button>
        </div>
      </div>

      {/* 3-Column Studio */}
      <div className={layoutClass}>
        {/* LEFT PANEL: Media & Strict Segment Controls */}
        {!hideMedia && (
          <div className="studio-panel" style={{ overflowY: 'auto' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 10,
                fontSize: 12,
                color: 'var(--text-secondary)',
                gap: 6,
              }}
            >
              <span
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  padding: '4px 10px',
                  borderRadius: 99,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Clock size={12} color="var(--amber)" />
                {isVideoMode
                  ? `${formatTime(ytTime)} / ${formatTime(ytDuration)}`
                  : `Câu #${idx + 1} / ${words.length}`}
              </span>
              {lessonVideo ? (
                <div className="level-pills" style={{ padding: 2 }}>
                  <button
                    className={`level-pill ${mediaView === 'video' ? 'active' : ''}`}
                    style={{ padding: '3px 8px', fontSize: 11 }}
                    onClick={() => {
                      stopAudio();
                      setIsPlaying(false);
                      setMediaView('video');
                    }}
                  >
                    Video bài
                  </button>
                  <button
                    className={`level-pill ${mediaView === 'audio' ? 'active' : ''}`}
                    style={{ padding: '3px 8px', fontSize: 11 }}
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
                <span style={{ color: 'var(--amber)', fontWeight: 600 }}>
                  {speed}x · {autoPlay ? 'Auto-play' : 'Manual'}
                </span>
              )}
            </div>

            {isVideoMode && lessonVideo ? (
              <div style={{ marginBottom: 4 }}>
                <div
                  style={{
                    position: 'relative',
                    paddingBottom: '56.25%',
                    height: 0,
                    borderRadius: 12,
                    overflow: 'hidden',
                    background: '#000',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div
                    ref={ytHostRef}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                    }}
                  />
                  <div
                    onClick={handleStartOrPause}
                    title={ytPlaying ? 'Bấm để tạm dừng' : 'Bấm để phát câu hiện tại'}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      zIndex: 2,
                      cursor: 'pointer',
                    }}
                  />
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    marginTop: 8,
                    lineHeight: 1.4,
                    fontWeight: 500,
                  }}
                >
                  {lessonVideo.title}
                </div>
              </div>
            ) : (
              <div className="media-stage">
                <div style={{ marginBottom: 10 }}>
                  <KuroLogo size={78} withHeadphones />
                </div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  HSK {level} · Bài {bai}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {sourceMode === 'example'
                    ? 'Nghe câu ví dụ bản ngữ & gõ lại chính xác'
                    : 'Nghe phát âm từ vựng & gõ lại chính xác'}
                </div>

                <div className={`wave-bars ${isPlaying ? 'playing' : ''}`}>
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="wave-bar" />
                  ))}
                </div>
              </div>
            )}

            {/* CONTROLS: Strictly synced to current sentence #k! */}
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.07em',
                color: 'var(--text-muted)',
                margin: '12px 0 6px',
                textTransform: 'uppercase',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>Controls · Câu #{idx + 1}</span>
              {isVideoMode && activeSeg && (
                <span style={{ color: 'var(--jade)', fontWeight: 700 }}>
                  {formatTime(activeStart)} → {formatTime(activeEnd)} (tự dừng)
                </span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button className="btn btn-coral" onClick={handleStartOrPause}>
                {activePlaying ? <Pause size={16} /> : <Play size={16} />}
                {activePlaying ? 'PAUSE' : 'START'}
              </button>
              <button className="btn btn-amber" onClick={handleReplay}>
                <RotateCcw size={16} />
                REPLAY
              </button>
            </div>

            {/* Progress & Playlist link */}
            <div
              style={{
                marginTop: 'auto',
                paddingTop: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 10,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <span>Tiến độ bài nghe</span>
                  <strong style={{ color: 'var(--jade)' }}>
                    {completedIds.size}/{totalItems} ({progressPct}%)
                  </strong>
                </div>
                <div className="streak-bar">
                  <div className="streak-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: 6,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>Số lần mở gợi ý:</span>
                  <strong style={{ color: mistakesCount ? 'var(--amber)' : 'var(--text)' }}>
                    {mistakesCount}
                  </strong>
                </div>
              </div>

              {playlistUrl && (
                <a
                  href={playlistUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost btn-sm"
                  style={{ textDecoration: 'none', width: '100%' }}
                >
                  <Youtube size={15} color="#ff4e45" />
                  Mở Playlist Bài Khóa HSK {level}
                </a>
              )}
            </div>
          </div>
        )}

        {/* CENTER PANEL: Dictation Arena */}
        <div className="studio-panel" style={{ overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div className="diff-tabs">
              {(['easy', 'normal', 'hard'] as DictationDifficulty[]).map((d) => (
                <button
                  key={d}
                  className={`diff-tab ${difficulty === d ? `active ${d}` : ''}`}
                  onClick={() => setDifficulty(d)}
                >
                  {d === 'easy' ? 'Easy' : d === 'normal' ? 'Normal' : 'Hard'}
                </button>
              ))}
            </div>
          </div>

          <div className="transport-bar">
            <div className="transport-group">
              <button
                className="icon-btn"
                title="Câu trước (Ctrl + ←)"
                onClick={() => goTo(idx - 1)}
                disabled={idx === 0}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="icon-btn"
                title="Nghe lại câu hiện tại (Ctrl + Space)"
                onClick={handleReplay}
              >
                <RotateCcw size={15} />
              </button>
              <button
                className="icon-btn"
                style={{
                  background: 'var(--coral)',
                  borderColor: 'var(--coral)',
                  color: '#fff',
                }}
                title="Phát / Tạm dừng câu hiện tại"
                onClick={handleStartOrPause}
              >
                {activePlaying ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button
                className="icon-btn"
                title="Bỏ qua sang câu tiếp (Ctrl + →)"
                onClick={() => goTo(idx + 1)}
                disabled={idx >= totalItems - 1}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="transport-group">
              <button
                className="btn btn-ghost btn-sm"
                onClick={cycleSpeed}
                title="Tốc độ phát"
              >
                ⚡ {speed}x
              </button>
              <button
                className="icon-btn"
                title={autoPlay ? 'Tự động phát khi sang câu mới' : 'Không tự phát khi sang câu mới'}
                style={
                  autoPlay
                    ? { color: 'var(--amber)', borderColor: 'rgba(245,166,35,0.4)' }
                    : undefined
                }
                onClick={() => setAutoPlay((v) => !v)}
              >
                <Headphones size={15} />
              </button>
              <button
                className="icon-btn"
                title="Phím tắt"
                onClick={() => setShowShortcuts((v) => !v)}
              >
                <Keyboard size={15} />
              </button>
            </div>
          </div>

          {showShortcuts && (
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: '8px 12px',
                fontSize: 12,
                color: 'var(--text-secondary)',
                marginBottom: 12,
                display: 'flex',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              <span><strong>Ctrl + Space</strong>: Nghe lại câu hiện tại</span>
              <span><strong>Ctrl + ← / →</strong>: Câu trước / sang câu tiếp</span>
              <span><strong>Enter</strong> (khi đúng): Sang câu tiếp</span>
            </div>
          )}

          {difficulty !== 'hard' && (targetPinyin || targetMeaning) && (
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: '10px 14px',
                marginBottom: 12,
                fontSize: 13,
              }}
            >
              {difficulty === 'easy' && targetPinyin && (
                <div style={{ color: 'var(--amber)', fontWeight: 600, marginBottom: 4 }}>
                  Pinyin: {targetPinyin}
                </div>
              )}
              {targetMeaning && (
                <div style={{ color: 'var(--text-secondary)' }}>
                  Nghĩa câu #{idx + 1}:{' '}
                  <strong style={{ color: 'var(--text)' }}>{targetMeaning}</strong>
                </div>
              )}
            </div>
          )}

          <div className="dictation-box">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <label htmlFor="dictation-input">
                TYPE WHAT YOU HEAR · CÂU #{idx + 1}
                {isVideoMode && activeSeg
                  ? ` (${formatTime(activeStart)} – ${formatTime(activeEnd)})`
                  : ''}
                :
              </label>
              {matchResult.isExact && (
                <span
                  style={{
                    color: 'var(--jade)',
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <CheckCircle2 size={14} /> Chính xác!
                </span>
              )}
            </div>
            <textarea
              id="dictation-input"
              ref={textareaRef}
              className={`dictation-textarea hanzi ${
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
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && matchResult.isExact) {
                  e.preventDefault();
                  goTo(idx + 1);
                }
              }}
            />
            {/* Mobile thumb-friendly quick action bar */}
            <div className="mobile-dictation-bar">
              <button
                type="button"
                className="btn btn-amber btn-sm"
                onClick={() => handleReplay()}
              >
                <RotateCcw size={13} /> Nghe lại
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSpeed((s) => (s === 1 ? 0.75 : 1))}
              >
                {speed}x
              </button>
              {chunks.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const nextIdx = chunks.findIndex(
                      (c, ci) => c.isWord && !revealedChunks.has(ci)
                    );
                    if (nextIdx >= 0) revealChunk(nextIdx);
                  }}
                >
                  <Eye size={13} /> Gợi ý 1 từ
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setHideTranscript((v) => !v)}
              >
                {hideTranscript ? 'Hiện Transcript' : 'Ẩn Transcript'}
              </button>
            </div>
          </div>

          {chunks.length > 0 ? (
            <div className="word-chips-wrap">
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

              const chipStatus = allCorrect
                ? 'matched'
                : isRevealed
                ? 'revealed'
                : 'masked';

              return (
                <div key={cIdx} className="word-chip-col">
                  <button
                    className="eye-btn"
                    title="Hiện từ này (tính là 1 gợi ý)"
                    onClick={() => revealChunk(cIdx)}
                  >
                    <Eye size={13} />
                  </button>
                  <div className={`word-chip hanzi ${chipStatus}`}>
                    {charStates.map((cs, ci) => (
                      <span key={ci} className="word-char-unit">
                        <span className={`word-char-glyph ${cs.cls}`}>{cs.display}</span>
                        {anyPinyinVisible && (
                          <span className={`word-char-py ${cs.cls}`}>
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
            <div
              style={{
                fontSize: 12,
                color: 'var(--text-secondary)',
                background: 'var(--bg-card)',
                border: '1px dashed var(--border)',
                borderRadius: 10,
                padding: '10px 12px',
                marginBottom: 10,
              }}
            >
              Đoạn video này hiện chỉ có bản dịch tiếng Việt — bạn hãy nghe và gõ chép tự do, hoặc bấm{' '}
              <strong>Nạp .SRT</strong> chữ Hán để chấm tự động từng chữ.
            </div>
          )}
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
            Revealed words will be counted as mistakes and will affect your score.
          </div>

          <ShadowingRecorder targetText={targetText} />

          {(showAll || matchResult.isExact) && (targetText || targetMeaning) && (
            <div
              style={{
                background: matchResult.isExact
                  ? 'var(--jade-soft)'
                  : 'var(--amber-soft)',
                border: `1px solid ${
                  matchResult.isExact ? 'var(--jade)' : 'var(--amber)'
                }`,
                borderRadius: 12,
                padding: '12px 14px',
                marginBottom: 14,
              }}
            >
              {targetText && (
                <div className="hanzi" style={{ fontSize: 18, fontWeight: 700 }}>
                  {targetText}
                </div>
              )}
              {targetPinyin && (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {targetPinyin}
                </div>
              )}
              {targetMeaning && (
                <div style={{ fontSize: 13, marginTop: 4 }}>{targetMeaning}</div>
              )}
              {!isVideoMode && currentWord && (
                <div
                  style={{
                    marginTop: 8,
                    paddingTop: 8,
                    borderTop: '1px solid var(--border-subtle)',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>
                    Từ trọng tâm:{' '}
                    <strong className="hanzi" style={{ color: 'var(--text)', fontSize: 14 }}>
                      {currentWord.word.split('').map((ch, ci) =>
                        onInspectHanzi && /[\u4e00-\u9fff]/.test(ch) ? (
                          <button
                            key={ci}
                            title={`Xem mạng lưới Hán-Việt chữ ${ch}`}
                            onClick={() => onInspectHanzi(ch)}
                            style={{ fontSize: 'inherit', fontWeight: 'inherit', color: 'inherit', textDecoration: 'underline dotted' }}
                          >
                            {ch}
                          </button>
                        ) : (
                          <span key={ci}>{ch}</span>
                        )
                      )}
                    </strong>{' '}
                    ({currentWord.word_pinyin}) · Hán-Việt: <em>{currentWord.am_han_viet}</em> — {currentWord.meaning}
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto' }}>
            <button
              className="btn btn-coral"
              style={{ width: '100%' }}
              onClick={handleShowAll}
            >
              SHOW ALL WORDS
            </button>
            <button
              className="btn btn-coral"
              style={{
                width: '100%',
                background: matchResult.isExact ? 'var(--jade)' : undefined,
                color: matchResult.isExact ? '#10251a' : undefined,
              }}
              onClick={() => goTo(idx + 1)}
              disabled={idx >= totalItems - 1}
            >
              {matchResult.isExact ? 'NEXT' : 'SKIP / NEXT'}{' '}
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* RIGHT PANEL: TRANSCRIPT (100% synced 1-to-1 with Video segments OR Audio MP3 sentences!) */}
        {!hideTranscript && (
          <div className="studio-panel">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                }}
              >
                TRANSCRIPT
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  padding: '2px 8px',
                  borderRadius: 99,
                }}
              >
                {progressPct}%
              </span>
            </div>

            <div className="streak-bar" style={{ marginBottom: 12 }}>
              <div className="streak-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="transcript-list">
              {isVideoMode
                ? videoSegments.map((seg, i) => {
                    const isActive = i === idx;
                    const isDone = completedIds.has(seg.id);
                    const hasZh = Boolean(seg.text && extractHanzi(seg.text).length > 0);
                    const sChunks = hasZh ? tokenizeSentence(seg.text) : [];
                    return (
                      <div
                        key={seg.id}
                        className={`transcript-card ${isActive ? 'active' : ''} ${
                          isDone ? 'done' : ''
                        }`}
                        onClick={() => goTo(i)}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: 6,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: isActive
                                ? 'var(--coral)'
                                : isDone
                                ? 'var(--jade)'
                                : 'var(--text-muted)',
                            }}
                          >
                            #{i + 1} · {formatTime(seg.start)}–{formatTime(seg.end)}{' '}
                            {isDone ? '✓' : ''}
                          </span>
                          <button
                            className="eye-btn"
                            title="Phát đúng đoạn này và tự dừng"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIdx(i);
                              setTimeout(() => seekAndPlayVideoSegment(seg.start), 40);
                            }}
                          >
                            <Play size={12} />
                          </button>
                        </div>

                        {hasZh ? (
                          isDone ? (
                            <div className="hanzi" style={{ fontSize: 15, fontWeight: 600 }}>
                              {seg.text}
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                              {sChunks.map((c, ci) =>
                                c.isWord ? (
                                  <span key={ci} className="mini-dot-pill">
                                    {'•'.repeat(c.charCount)}
                                  </span>
                                ) : (
                                  <span key={ci} style={{ color: 'var(--text-muted)' }}>
                                    {c.text}
                                  </span>
                                )
                              )}
                            </div>
                          )
                        ) : (
                          <div
                            className="hanzi"
                            style={{
                              fontSize: 13,
                              color: inputsById[seg.id]
                                ? 'var(--text)'
                                : isDone
                                ? 'var(--text)'
                                : 'var(--text-muted)',
                            }}
                          >
                            {inputsById[seg.id]
                              ? inputsById[seg.id]
                              : isDone && seg.meaning
                              ? seg.meaning
                              : difficulty === 'easy' && seg.meaning
                              ? seg.meaning
                              : '• • • • • (Nghe đoạn video này)'}
                          </div>
                        )}
                      </div>
                    );
                  })
                : words.map((w, i) => {
                    const isActive = i === idx;
                    const isDone = completedIds.has(w.id);
                    const sentence = sourceMode === 'example' ? w.example : w.word;
                    const sChunks = tokenizeSentence(sentence, w.word);

                    return (
                      <div
                        key={w.id}
                        className={`transcript-card ${isActive ? 'active' : ''} ${
                          isDone ? 'done' : ''
                        }`}
                        onClick={() => goTo(i)}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: 8,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: isActive
                                ? 'var(--coral)'
                                : isDone
                                ? 'var(--jade)'
                                : 'var(--text-muted)',
                            }}
                          >
                            #{i + 1} {isDone ? '✓' : ''}
                          </span>
                          <div style={{ display: 'flex', gap: 6 }}>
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
                              title="Đánh dấu sao"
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
                          <div>
                            <div className="hanzi" style={{ fontSize: 15, fontWeight: 600 }}>
                              {sentence}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                              {sourceMode === 'example' ? w.meaning_ex : w.meaning}
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                            {sChunks.map((c, ci) =>
                              c.isWord ? (
                                <span key={ci} className="mini-dot-pill">
                                  {'•'.repeat(c.charCount)}
                                </span>
                              ) : (
                                <span key={ci} style={{ color: 'var(--text-muted)' }}>
                                  {c.text}
                                </span>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
            </div>
          </div>
        )}
      </div>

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
            zIndex: 100,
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
              Dán nội dung file .SRT chữ Hán của video này vào đây. Mỗi câu sẽ tự gắn mốc giây chính xác — bấm START/REPLAY sẽ phát đúng câu đó và tự dừng khi hết câu!
            </p>
            <textarea
              className="dictation-textarea"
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
