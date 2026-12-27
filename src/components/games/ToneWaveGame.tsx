import React, { useEffect, useMemo, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { extractHanzi, getHanziPinyinList } from '../../lib/text';
import { playComboCorrect, playGameClick, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';

interface Props {
  words: VocabItem[];
  allLevelWords: VocabItem[];
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onFinishGame: (score: number, bestKey: string) => void;
  bestKey: string;
  prevBest?: number;
  onBackToHub?: () => void;
}

type WaveMode = 'tones' | 'pinyin';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function detectSyllableTone(syllable: string): 1 | 2 | 3 | 4 | 0 {
  if (/[āēīōūǖ]/.test(syllable)) return 1;
  if (/[áéíóúǘ]/.test(syllable)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(syllable)) return 3;
  if (/[àèìòùǜ]/.test(syllable)) return 4;
  return 0; // neutral tone (thanh nhẹ)
}

interface CharToneInfo {
  char: string;
  pinyin: string;
  tone: 1 | 2 | 3 | 4 | 0;
}

function analyzeWordTones(word: string): CharToneInfo[] {
  const chars = extractHanzi(word).split('');
  const pyList = getHanziPinyinList(word);
  return chars.map((ch, i) => {
    const py = pyList[i] || '';
    return { char: ch, pinyin: py, tone: detectSyllableTone(py) };
  });
}

const TONE_CARDS: {
  tone: 1 | 2 | 3 | 4;
  label: string;
  desc: string;
  color: string;
  path: string;
}[] = [
  { tone: 1, label: 'Thanh 1', desc: 'Cao bằng (55)', color: '#ef4444', path: 'M10 14 L70 14' },
  { tone: 2, label: 'Thanh 2', desc: 'Đi lên (35)', color: '#f59e0b', path: 'M12 36 L68 12' },
  { tone: 3, label: 'Thanh 3', desc: 'Võng xuống lên (214)', color: '#10b981', path: 'M10 24 Q34 44 68 16' },
  { tone: 4, label: 'Thanh 4', desc: 'Dốc mạnh (51)', color: '#3b82f6', path: 'M12 10 L68 38' },
];

export const ToneWaveGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
  prevBest = 0,
  onBackToHub,
}) => {
  const [mode, setMode] = useState<WaveMode>('tones');
  const [seed, setSeed] = useState(0);
  const [idx, setIdx] = useState(0);
  const [charStep, setCharStep] = useState(0); // index into tonedIndices of current word
  const [charHadError, setCharHadError] = useState(false);
  const [wordLocked, setWordLocked] = useState(false);
  const [wrongToneFlash, setWrongToneFlash] = useState<number | null>(null);
  const [pickedPinyinId, setPickedPinyinId] = useState<string | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);
  const [finished, setFinished] = useState(false);

  const queue = useMemo(() => {
    const base =
      mode === 'tones'
        ? words.filter((w) => analyzeWordTones(w.word).some((c) => c.tone !== 0))
        : words;
    return shuffle(base).slice(0, Math.min(10, base.length));
  }, [words, mode, seed]);

  const cur = queue[idx];

  const charInfos = useMemo(() => (cur ? analyzeWordTones(cur.word) : []), [cur?.word]);
  const tonedPositions = useMemo(
    () => charInfos.map((c, i) => (c.tone !== 0 ? i : -1)).filter((i) => i >= 0),
    [charInfos]
  );
  const activeCharPos = tonedPositions[charStep] ?? -1;
  const activeCharInfo = activeCharPos >= 0 ? charInfos[activeCharPos] : null;

  const pinyinOptions = useMemo(() => {
    if (!cur || mode !== 'pinyin') return [];
    const dist = shuffle(
      allLevelWords.filter((w) => w.id !== cur.id && w.word_pinyin !== cur.word_pinyin)
    ).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, mode, allLevelWords]);

  const playCurrent = () => {
    if (!cur) return;
    playAudio(cur.audio_word, cur.word, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  useEffect(() => {
    if (cur && !finished) {
      setCharStep(0);
      setCharHadError(false);
      setWordLocked(false);
      setWrongToneFlash(null);
      setPickedPinyinId(null);
      playCurrent();
    }
  }, [cur?.id, finished, mode]);

  const switchMode = (m: WaveMode) => {
    if (m === mode) return;
    playGameClick();
    setMode(m);
    setIdx(0);
    setCharStep(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setMistakes(0);
    setPickedPinyinId(null);
    setWordLocked(false);
    setFinished(false);
  };

  const advanceWord = (nextScore: number) => {
    setTimeout(() => {
      if (idx + 1 >= queue.length) {
        setFinished(true);
        playVictoryFanfare();
        onFinishGame(nextScore, bestKey);
      } else {
        setIdx((i) => i + 1);
      }
    }, 560);
  };

  // Step-by-step tone grading for EVERY toned character of the word!
  const handlePickTone = (tone: 1 | 2 | 3 | 4) => {
    if (!cur || !activeCharInfo || wordLocked || finished) return;
    if (tone === activeCharInfo.tone) {
      const nextStep = charStep + 1;
      if (nextStep >= tonedPositions.length) {
        // Finished ALL characters in this word!
        setWordLocked(true);
        setCharStep(nextStep);
        const clean = !charHadError;
        const nc = clean ? combo + 1 : 0;
        setCombo(nc);
        setMaxCombo((m) => Math.max(m, nc));
        const pts = (clean ? 80 : 40) + Math.min(4, nc) * 20;
        const ns = score + pts;
        setScore(ns);
        setScorePop({ key: Date.now(), text: `+${pts} · ${cur.word_pinyin}`, tone: 'jade' });
        onWordResult(cur.id, clean);
        playComboCorrect(Math.max(1, nc));
        advanceWord(ns);
      } else {
        // Advance highlight to next character in the same word!
        setCharStep(nextStep);
        playComboCorrect(charStep + 1);
      }
    } else {
      setCharHadError(true);
      setCombo(0);
      setMistakes((m) => m + 1);
      setWrongToneFlash(tone);
      setScreenShake(true);
      setScorePop({
        key: Date.now(),
        text: `Chữ "${activeCharInfo.char}" không phải Thanh ${tone}`,
        tone: 'coral',
      });
      playGameWrong();
      setTimeout(() => {
        setWrongToneFlash(null);
        setScreenShake(false);
      }, 320);
    }
  };

  const handlePickPinyin = (opt: VocabItem) => {
    if (!cur || pickedPinyinId || finished) return;
    setPickedPinyinId(opt.id);
    const ok = opt.id === cur.id;
    onWordResult(cur.id, ok);
    let nextScore = score;
    if (ok) {
      const nc = combo + 1;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const pts = 70 + Math.min(4, nc) * 20;
      nextScore = score + pts;
      setScore(nextScore);
      setScorePop({ key: Date.now(), text: `+${pts}`, tone: 'jade' });
      playComboCorrect(nc);
    } else {
      setCombo(0);
      setMistakes((m) => m + 1);
      setScreenShake(true);
      setScorePop({ key: Date.now(), text: cur.word_pinyin, tone: 'coral' });
      playGameWrong();
      setTimeout(() => setScreenShake(false), 280);
    }
    advanceWord(nextScore);
  };

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) {
        e.preventDefault();
        if (mode === 'tones' && !wordLocked) {
          handlePickTone(n as 1 | 2 | 3 | 4);
        } else if (mode === 'pinyin' && !pickedPinyinId && pinyinOptions[n - 1]) {
          handlePickPinyin(pinyinOptions[n - 1]);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        playCurrent();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, mode, wordLocked, pickedPinyinId, pinyinOptions, cur?.id, charStep, activeCharInfo, combo, score, idx]);

  const restart = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setCharStep(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setMistakes(0);
    setPickedPinyinId(null);
    setWordLocked(false);
    setFinished(false);
  };

  if (finished) {
    const starsEarned: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
    return (
      <GameResultModal
        title="Bắt Sóng Chuẩn Xác!"
        subtitle={`Chế độ ${mode === 'tones' ? '4 Thanh điệu từng chữ' : 'Phản xạ Pinyin'} · Nhầm ${mistakes} lần`}
        won
        score={score}
        prevBest={prevBest}
        maxCombo={maxCombo}
        stars={starsEarned}
        onReplay={restart}
        onBackToHub={onBackToHub}
      />
    );
  }

  return (
    <div className={`card game-stage-card ${screenShake ? 'game-screen-shake' : ''}`}>
      <ScorePopOverlay pop={scorePop} />
      <GameHUD current={idx} total={queue.length} score={score} combo={combo} />

      {/* 2-Mode Switch */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div className="level-pills">
          <button
            className={`level-pill ${mode === 'tones' ? 'active' : ''}`}
            onClick={() => switchMode('tones')}
          >
            Đoán Thanh (1–4)
          </button>
          <button
            className={`level-pill ${mode === 'pinyin' ? 'active' : ''}`}
            onClick={() => switchMode('pinyin')}
          >
            Đoán Pinyin
          </button>
        </div>
      </div>

      {/* Center Circular Sound Wave Button + Per-Character Highlight */}
      {cur && (
        <div className="tone-wave-center">
          <button
            type="button"
            className={`tone-ripple-btn ${isSpeaking ? 'speaking' : ''}`}
            onClick={playCurrent}
            aria-label="Nghe phát âm"
          >
            <span className="ripple-ring r1" aria-hidden="true" />
            <span className="ripple-ring r2" aria-hidden="true" />
            <Volume2 size={30} />
          </button>

          {mode === 'tones' ? (
            <>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
                {charInfos.map((ci, pos) => {
                  const isCurrent = pos === activeCharPos && !wordLocked;
                  const toneOrderIdx = tonedPositions.indexOf(pos);
                  const isDone = ci.tone === 0 || (toneOrderIdx >= 0 && toneOrderIdx < charStep);
                  return (
                    <div
                      key={pos}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        minWidth: 54,
                        padding: '6px 10px',
                        borderRadius: 12,
                        background: isCurrent
                          ? 'var(--coral-soft)'
                          : isDone
                          ? 'var(--jade-soft)'
                          : 'var(--bg-card)',
                        border: `2px solid ${
                          isCurrent ? 'var(--coral)' : isDone ? 'var(--jade)' : 'var(--border)'
                        }`,
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          minHeight: 16,
                          color: isDone ? 'var(--jade)' : isCurrent ? 'var(--coral)' : 'var(--text-muted)',
                        }}
                      >
                        {isDone ? ci.pinyin : isCurrent ? '?' : '·'}
                      </span>
                      <span className="hanzi" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.15 }}>
                        {ci.char}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>
                {cur.meaning}
                {activeCharInfo && !wordLocked && (
                  <span style={{ color: 'var(--coral)', fontWeight: 700, marginLeft: 8 }}>
                    · Chọn thanh của chữ "{activeCharInfo.char}" ({charStep + 1}/{tonedPositions.length})
                  </span>
                )}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>
              {pickedPinyinId ? (
                <span>
                  <strong className="hanzi" style={{ fontSize: 22, color: 'var(--text)' }}>
                    {cur.word}
                  </strong>{' '}
                  — {cur.meaning}
                </span>
              ) : (
                'Nghe âm thanh & chọn đúng Pinyin thanh điệu (Space để nghe lại)'
              )}
            </div>
          )}
        </div>
      )}

      {/* 4 Pitch-Contour Cards OR 4 Pinyin Cards */}
      {mode === 'tones' ? (
        <div className="grid-2">
          {TONE_CARDS.map((t) => {
            const isWrong = wrongToneFlash === t.tone;
            const toneClass = isWrong ? 'btn-3d-coral' : 'btn-3d-cockpit';
            return (
              <button
                key={t.tone}
                type="button"
                disabled={wordLocked}
                onClick={() => handlePickTone(t.tone)}
                className={`btn-3d ${toneClass} tone-contour-card`}
              >
                <span className="kbd-corner-badge">{t.tone}</span>
                <svg viewBox="0 0 80 48" width="76" height="44" fill="none">
                  <line x1="6" y1="42" x2="74" y2="42" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path
                    d={t.path}
                    stroke={isWrong ? '#ffffff' : t.color}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div style={{ fontWeight: 800, fontSize: 15 }}>{t.label}</div>
                <div style={{ fontSize: 11, opacity: 0.78 }}>{t.desc}</div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid-2">
          {pinyinOptions.map((opt, i) => {
            const isAns = cur && opt.id === cur.id;
            const isPicked = pickedPinyinId === opt.id;
            let toneClass = 'btn-3d-cockpit';
            if (pickedPinyinId) {
              if (isAns) toneClass = 'btn-3d-jade';
              else if (isPicked) toneClass = 'btn-3d-coral';
            }
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!!pickedPinyinId}
                onClick={() => handlePickPinyin(opt)}
                className={`btn-3d ${toneClass}`}
                style={{ padding: '18px 16px', fontSize: 20 }}
              >
                <span className="kbd-corner-badge">{i + 1}</span>
                <span>{opt.word_pinyin}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
