import React, { useEffect, useMemo, useState } from 'react';
import { Heart, RotateCcw, Volume2 } from 'lucide-react';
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

const BALLOON_COLORS = ['#e26d6d', '#f5a623', '#52c48a', '#5aa3f0'];

export const BalloonPopGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [seed, setSeed] = useState(0);
  const queue = useMemo(() => shuffle(words).slice(0, Math.min(10, words.length)), [words, seed]);
  const [idx, setIdx] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [poppedId, setPoppedId] = useState<string | null>(null);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [ended, setEnded] = useState<'none' | 'win' | 'over'>('none');

  const cur = queue[idx];

  const balloons = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(allLevelWords.filter((w) => w.id !== cur.id)).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, allLevelWords]);

  useEffect(() => {
    if (cur && ended === 'none') {
      playAudio(cur.audio_word, cur.word);
    }
  }, [cur?.id, ended]);

  const handlePop = (b: VocabItem) => {
    if (!cur || poppedId || ended !== 'none') return;
    if (b.id === cur.id) {
      setPoppedId(b.id);
      const ns = score + 100;
      setScore(ns);
      onWordResult(cur.id, true);
      playUnlockChime();
      setTimeout(() => {
        if (idx + 1 >= queue.length) {
          const final = ns + hearts * 40;
          setScore(final);
          setEnded('win');
          playCompleteChime();
          onFinishGame(final, bestKey);
        } else {
          setIdx((i) => i + 1);
          setPoppedId(null);
          setWrongId(null);
        }
      }, 420);
    } else {
      setWrongId(b.id);
      playHintTick();
      onWordResult(cur.id, false);
      const nh = hearts - 1;
      setHearts(nh);
      setTimeout(() => setWrongId(null), 350);
      if (nh <= 0) {
        setEnded('over');
        onFinishGame(score, bestKey);
      }
    }
  };

  const restart = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setHearts(3);
    setScore(0);
    setPoppedId(null);
    setWrongId(null);
    setEnded('none');
  };

  if (ended !== 'none') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>{ended === 'win' ? '🎈🏆' : '💥'}</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>
          {ended === 'win' ? 'Bắn bóng siêu chuẩn!' : 'Hết tim rồi!'}
        </h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Tổng điểm: <strong style={{ color: 'var(--amber)', fontSize: 18 }}>{score}</strong>
        </p>
        <button className="btn btn-coral" style={{ marginTop: 18 }} onClick={restart}>
          <RotateCcw size={15} /> Chơi lại
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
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
          Bóng {idx + 1}/{queue.length} · <span style={{ color: 'var(--amber)' }}>{score} điểm</span>
        </div>
      </div>

      {cur && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>BẮN NỔ BÓNG CÓ NGHĨA:</div>
          <div style={{ fontSize: 21, fontWeight: 800, marginTop: 2 }}>{cur.meaning}</div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 8 }}
            onClick={() => playAudio(cur.audio_word, cur.word)}
          >
            <Volume2 size={14} /> Nghe lại
          </button>
        </div>
      )}

      <div className="balloon-sky">
        {balloons.map((b, i) => {
          const isPopped = poppedId === b.id;
          const isWrong = wrongId === b.id;
          return (
            <button
              key={b.id}
              className={`balloon-btn hanzi ${isPopped ? 'popped' : ''} ${isWrong ? 'chip-shake' : ''}`}
              style={{
                background: BALLOON_COLORS[i % BALLOON_COLORS.length],
                animationDelay: `${i * 0.35}s`,
              }}
              onClick={() => handlePop(b)}
            >
              <span>{b.word}</span>
              <span className="balloon-knot" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
