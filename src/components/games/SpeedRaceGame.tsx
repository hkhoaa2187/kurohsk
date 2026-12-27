import React, { useEffect, useMemo, useState } from 'react';
import { Flag, Play, RotateCcw, Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playCompleteChime, playHintTick, playUnlockChime } from '../../lib/sfx';

interface Props {
  words: VocabItem[];
  allLevelWords: VocabItem[];
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onFinishGame: (score: number, bestKey: string) => void;
  bestKey: string;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const FINISH_STEPS = 10;

export const SpeedRaceGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [phase, setPhase] = useState<'ready' | 'racing' | 'win' | 'lose'>('ready');
  const [queue, setQueue] = useState<VocabItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [playerStep, setPlayerStep] = useState(0);
  const [rivalStep, setRivalStep] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const cur = queue[idx % Math.max(1, queue.length)];

  const options = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(allLevelWords.filter((w) => w.id !== cur.id)).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, idx, allLevelWords]);

  const startRace = () => {
    const pool = shuffle(words.length >= 8 ? words : allLevelWords).slice(0, 20);
    setQueue(pool);
    setIdx(0);
    setPlayerStep(0);
    setRivalStep(0);
    setScore(0);
    setPicked(null);
    setPhase('racing');
    if (pool[0]) playAudio(pool[0].audio_word, pool[0].word);
  };

  // Rival car advances steadily every 4.2s
  useEffect(() => {
    if (phase !== 'racing') return;
    const iv = setInterval(() => {
      setRivalStep((r) => {
        const next = r + 1;
        if (next >= FINISH_STEPS) {
          setPhase('lose');
          playHintTick();
          onFinishGame(score, bestKey);
        }
        return next;
      });
    }, 4200);
    return () => clearInterval(iv);
  }, [phase, score]);

  const handleAnswer = (opt: VocabItem) => {
    if (phase !== 'racing' || picked || !cur) return;
    setPicked(opt.id);
    const ok = opt.id === cur.id;
    onWordResult(cur.id, ok);

    if (ok) {
      const nextStep = playerStep + 1;
      const nextScore = score + 100;
      setPlayerStep(nextStep);
      setScore(nextScore);
      playUnlockChime();
      if (nextStep >= FINISH_STEPS) {
        const bonus = nextScore + (FINISH_STEPS - rivalStep) * 30;
        setScore(bonus);
        setPhase('win');
        playCompleteChime();
        onFinishGame(bonus, bestKey);
        return;
      }
    } else {
      playHintTick();
    }

    setTimeout(() => {
      const nextIdx = idx + 1;
      setIdx(nextIdx);
      setPicked(null);
      const nextWord = queue[nextIdx % queue.length];
      if (nextWord) playAudio(nextWord.audio_word, nextWord.word);
    }, 450);
  };

  if (phase === 'ready') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>🏎️🏁</div>
        <h3 style={{ fontSize: 21, fontWeight: 800, marginTop: 8 }}>Đường Đua Tốc Độ HSK</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
          Trả lời đúng <strong>{FINISH_STEPS} câu từ vựng</strong> để lái xe mèo Kuro về đích trước Xe Đối Thủ!
        </p>
        <button className="btn btn-coral" style={{ marginTop: 18 }} onClick={startRace}>
          <Play size={16} fill="currentColor" /> Xuất phát ngay!
        </button>
      </div>
    );
  }

  if (phase === 'win' || phase === 'lose') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>{phase === 'win' ? '🏆🏎️' : '🤖💨'}</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>
          {phase === 'win' ? 'Mèo Kuro về đích ĐẦU TIÊN!' : 'Xe Đối Thủ đã về đích trước!'}
        </h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Điểm số: <strong style={{ color: 'var(--amber)', fontSize: 18 }}>{score}</strong>
        </p>
        <button className="btn btn-coral" style={{ marginTop: 18 }} onClick={startRace}>
          <RotateCcw size={15} /> Đua lại chặng mới
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 2-Lane Racetrack */}
      <div className="racetrack">
        <div className="race-lane">
          <span className="race-label">🐱 Kuro ({playerStep}/{FINISH_STEPS})</span>
          <div className="race-track-bar">
            <div
              className="race-car"
              style={{ left: `calc(${(playerStep / FINISH_STEPS) * 90}%)` }}
            >
              🏎️
            </div>
            <Flag size={14} className="race-flag" />
          </div>
        </div>
        <div className="race-lane">
          <span className="race-label">🤖 Bot ({rivalStep}/{FINISH_STEPS})</span>
          <div className="race-track-bar">
            <div
              className="race-car"
              style={{ left: `calc(${(rivalStep / FINISH_STEPS) * 90}%)` }}
            >
              🚙
            </div>
            <Flag size={14} className="race-flag" />
          </div>
        </div>
      </div>

      {cur && (
        <div style={{ textAlign: 'center', padding: '6px 0' }}>
          <div className="hanzi" style={{ fontSize: 44, fontWeight: 800 }}>
            {cur.word}
          </div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 6 }}
            onClick={() => playAudio(cur.audio_word, cur.word)}
          >
            <Volume2 size={14} /> Nghe phát âm
          </button>
        </div>
      )}

      <div className="grid-2">
        {options.map((opt) => {
          const isAns = cur && opt.id === cur.id;
          const isPicked = picked === opt.id;
          let border = 'var(--border)';
          let bg = 'var(--bg-card)';
          if (picked) {
            if (isAns) {
              border = 'var(--jade)';
              bg = 'var(--jade-soft)';
            } else if (isPicked) {
              border = 'var(--coral)';
              bg = 'var(--coral-soft)';
            }
          }
          return (
            <button
              key={opt.id}
              onClick={() => handleAnswer(opt)}
              disabled={!!picked}
              style={{
                background: bg,
                border: `1.5px solid ${border}`,
                borderRadius: 12,
                padding: '14px 16px',
                fontSize: 15,
                fontWeight: 600,
                textAlign: 'left',
              }}
            >
              {opt.meaning}
            </button>
          );
        })}
      </div>
    </div>
  );
};
