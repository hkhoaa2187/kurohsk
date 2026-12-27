import React, { useEffect, useRef, useState } from 'react';
import { Heart, Play, RotateCcw, Volume2 } from 'lucide-react';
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

export const FallingCatchGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over' | 'win'>('ready');
  const [targets, setTargets] = useState<VocabItem[]>([]);
  const [tIdx, setTIdx] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState<VocabItem[]>([]);
  const [wIdx, setWIdx] = useState(0);
  const [progress, setProgress] = useState(0); // 0..100 vertical fall
  const [feedback, setFeedback] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);
  const startTsRef = useRef<number>(0);
  const FALL_MS = 3400;

  const curTarget = targets[tIdx];
  const curFalling = wave[wIdx];

  const buildWave = (target: VocabItem) => {
    const distractors = shuffle(allLevelWords.filter((w) => w.id !== target.id)).slice(0, 2);
    return shuffle([target, ...distractors]);
  };

  const startGame = () => {
    const picked = shuffle(words).slice(0, Math.min(10, words.length));
    if (picked.length === 0) return;
    setTargets(picked);
    setTIdx(0);
    setHearts(3);
    setScore(0);
    setWave(buildWave(picked[0]));
    setWIdx(0);
    setProgress(0);
    setFeedback(null);
    setPhase('playing');
    playAudio(picked[0].audio_word, picked[0].word);
  };

  const advanceTarget = (nextHearts: number, nextScore: number, nextTIdx: number) => {
    if (nextHearts <= 0) {
      setPhase('over');
      onFinishGame(nextScore, bestKey);
      return;
    }
    if (nextTIdx >= targets.length) {
      const bonus = nextScore + nextHearts * 50;
      setScore(bonus);
      setPhase('win');
      playCompleteChime();
      onFinishGame(bonus, bestKey);
      return;
    }
    setTIdx(nextTIdx);
    const nextT = targets[nextTIdx];
    setWave(buildWave(nextT));
    setWIdx(0);
    setProgress(0);
    playAudio(nextT.audio_word, nextT.word);
  };

  // Smooth falling loop via requestAnimationFrame
  useEffect(() => {
    if (phase !== 'playing' || !curTarget || !curFalling) return;
    startTsRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - startTsRef.current) / FALL_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        // Card fell off the bottom!
        if (curFalling.id === curTarget.id) {
          // Missed the right word!
          playHintTick();
          onWordResult(curTarget.id, false);
          const nh = hearts - 1;
          setHearts(nh);
          setFeedback(`Bỏ lỡ "${curTarget.word}" (-1 ❤️)`);
          advanceTarget(nh, score, tIdx + 1);
        } else {
          // Safely ignored a distractor -> drop next card in wave
          if (wIdx + 1 < wave.length) {
            setWIdx((i) => i + 1);
            setProgress(0);
          } else {
            // Re-shuffle wave if somehow reached end
            setWave(buildWave(curTarget));
            setWIdx(0);
            setProgress(0);
          }
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, tIdx, wIdx, curTarget?.id, curFalling?.id]);

  const handleCatch = () => {
    if (phase !== 'playing' || !curTarget || !curFalling) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    if (curFalling.id === curTarget.id) {
      const speedBonus = Math.max(20, Math.round(150 - progress * 1.2));
      const ns = score + speedBonus;
      setScore(ns);
      playUnlockChime();
      onWordResult(curTarget.id, true);
      setFeedback(`Bắt chuẩn "${curTarget.word}" (+${speedBonus} điểm)!`);
      advanceTarget(hearts, ns, tIdx + 1);
    } else {
      playHintTick();
      onWordResult(curTarget.id, false);
      const nh = hearts - 1;
      setHearts(nh);
      setFeedback(`Bắt nhầm "${curFalling.word}" (-1 ❤️)`);
      if (nh <= 0) {
        setPhase('over');
        onFinishGame(score, bestKey);
      } else if (wIdx + 1 < wave.length) {
        setWIdx((i) => i + 1);
        setProgress(0);
      } else {
        advanceTarget(nh, score, tIdx + 1);
      }
    }
  };

  if (phase === 'ready') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 44 }}>🍃</div>
        <h3 style={{ fontSize: 20, fontWeight: 800, marginTop: 8 }}>Bắt Chữ Rơi HSK</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
          Nhìn nghĩa tiếng Việt ở trên cùng. Từng chữ Hán sẽ rơi xuống — bấm <strong>Bắt ngay!</strong> đúng lúc chữ khớp rơi qua. Có 3 mạng (❤️), bắt càng nhanh điểm càng cao!
        </p>
        <button className="btn btn-coral" style={{ marginTop: 18 }} onClick={startGame}>
          <Play size={16} fill="currentColor" /> Bắt đầu chơi
        </button>
      </div>
    );
  }

  if (phase === 'over' || phase === 'win') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 44 }}>{phase === 'win' ? '🏆' : '💔'}</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>
          {phase === 'win' ? 'Chiến thắng xuất sắc!' : 'Hết mạng rồi!'}
        </h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Tổng điểm: <strong style={{ color: 'var(--amber)', fontSize: 18 }}>{score}</strong>
          {phase === 'win' && ` (đã cộng thưởng +${hearts * 50} điểm mạng còn lại)`}
        </p>
        <button className="btn btn-coral" style={{ marginTop: 18 }} onClick={startGame}>
          <RotateCcw size={15} /> Chơi lại, phá kỷ lục!
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 4 }}>
          {[0, 1, 2].map((i) => (
            <Heart
              key={i}
              size={18}
              fill={i < hearts ? 'var(--coral)' : 'none'}
              color={i < hearts ? 'var(--coral)' : 'var(--text-muted)'}
            />
          ))}
        </div>
        <div style={{ fontSize: 13, fontWeight: 700 }}>
          Từ {tIdx + 1}/{targets.length} · <span style={{ color: 'var(--amber)' }}>{score} điểm</span>
        </div>
      </div>

      {/* Target Meaning Banner */}
      {curTarget && (
        <div
          style={{
            textAlign: 'center',
            padding: '10px 14px',
            borderRadius: 12,
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>BẮT ĐÚNG CHỮ CÓ NGHĨA:</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{curTarget.meaning}</div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 6 }}
            onClick={() => playAudio(curTarget.audio_word, curTarget.word)}
          >
            <Volume2 size={13} /> Nghe gợi ý
          </button>
        </div>
      )}

      {/* Falling Arena */}
      <div className="falling-arena" onClick={handleCatch}>
        {curFalling && (
          <div
            className="falling-card hanzi"
            style={{ top: `${progress * 0.72}%` }}
          >
            {curFalling.word}
          </div>
        )}
      </div>

      {feedback && (
        <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 700, color: 'var(--amber)' }}>
          {feedback}
        </div>
      )}

      <button className="btn btn-coral" style={{ width: '100%', padding: '12px 16px', fontSize: 16 }} onClick={handleCatch}>
        🎯 Bắt ngay!
      </button>
    </div>
  );
};
