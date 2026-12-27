import React, { useEffect, useMemo, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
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

function detectFirstTone(pinyin: string): 1 | 2 | 3 | 4 | null {
  if (!pinyin) return null;
  const firstSyllable = pinyin.trim().split(/[\s,;/]+/)[0] || '';
  if (/[āēīōūǖ]/.test(firstSyllable)) return 1;
  if (/[áéíóúǘ]/.test(firstSyllable)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(firstSyllable)) return 3;
  if (/[àèìòùǜ]/.test(firstSyllable)) return 4;
  return null;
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
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);
  const [finished, setFinished] = useState(false);

  const queue = useMemo(() => {
    const base =
      mode === 'tones'
        ? words.filter((w) => detectFirstTone(w.word_pinyin) !== null)
        : words;
    return shuffle(base).slice(0, Math.min(12, base.length));
  }, [words, mode, seed]);

  const cur = queue[idx];
  const curTone = cur ? detectFirstTone(cur.word_pinyin) : null;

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
      playCurrent();
    }
  }, [cur?.id, finished, mode]);

  const switchMode = (m: WaveMode) => {
    if (m === mode) return;
    playGameClick();
    setMode(m);
    setIdx(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setMistakes(0);
    setPickedKey(null);
    setFinished(false);
  };

  const handleGrade = (ok: boolean, key: string) => {
    if (!cur || pickedKey || finished) return;
    setPickedKey(key);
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

    setTimeout(() => {
      if (idx + 1 >= queue.length) {
        setFinished(true);
        playVictoryFanfare();
        onFinishGame(nextScore, bestKey);
      } else {
        setIdx((i) => i + 1);
        setPickedKey(null);
      }
    }, 620);
  };

  useEffect(() => {
    if (finished || pickedKey) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) {
        e.preventDefault();
        if (mode === 'tones' && curTone) {
          handleGrade(n === curTone, String(n));
        } else if (mode === 'pinyin' && pinyinOptions[n - 1] && cur) {
          const opt = pinyinOptions[n - 1];
          handleGrade(opt.id === cur.id, opt.id);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        playCurrent();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, pickedKey, mode, curTone, pinyinOptions, cur?.id, combo, score, idx]);

  const restart = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setMistakes(0);
    setPickedKey(null);
    setFinished(false);
  };

  if (finished) {
    const starsEarned: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
    return (
      <GameResultModal
        title="Bắt Sóng Chuẩn Xác!"
        subtitle={`Chế độ ${mode === 'tones' ? '4 Thanh điệu' : 'Phản xạ Pinyin'} · Nhầm ${mistakes} câu`}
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

      {/* Center Circular Sound Wave Button */}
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
              <div className="hanzi" style={{ fontSize: 40, fontWeight: 800, marginTop: 10 }}>
                {cur.word}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{cur.meaning}</div>
            </>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>
              {pickedKey ? (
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
            const isAns = curTone === t.tone;
            const isPicked = pickedKey === String(t.tone);
            let toneClass = 'btn-3d-cockpit';
            if (pickedKey) {
              if (isAns) toneClass = 'btn-3d-jade';
              else if (isPicked) toneClass = 'btn-3d-coral';
            }
            return (
              <button
                key={t.tone}
                type="button"
                disabled={!!pickedKey}
                onClick={() => handleGrade(isAns, String(t.tone))}
                className={`btn-3d ${toneClass} tone-contour-card`}
              >
                <span className="kbd-corner-badge">{t.tone}</span>
                <svg viewBox="0 0 80 48" width="76" height="44" fill="none">
                  <line x1="6" y1="42" x2="74" y2="42" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path
                    d={t.path}
                    stroke={pickedKey ? 'currentColor' : t.color}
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
            const isPicked = pickedKey === opt.id;
            let toneClass = 'btn-3d-cockpit';
            if (pickedKey) {
              if (isAns) toneClass = 'btn-3d-jade';
              else if (isPicked) toneClass = 'btn-3d-coral';
            }
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!!pickedKey}
                onClick={() => handleGrade(Boolean(isAns), opt.id)}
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
