import React, { useEffect, useMemo, useState } from 'react';
import { Flame, RotateCcw, Volume2 } from 'lucide-react';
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

const FISH_EMOJIS = ['🐟', '🐠', '🐡', '🦈'];

export const FishingGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [seed, setSeed] = useState(0);
  const queue = useMemo(() => shuffle(words).slice(0, Math.min(10, words.length)), [words, seed]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [caughtId, setCaughtId] = useState<string | null>(null);
  const [splashMsg, setSplashMsg] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const cur = queue[idx];

  const fishes = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(allLevelWords.filter((w) => w.id !== cur.id)).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, allLevelWords]);

  useEffect(() => {
    if (cur && !finished) {
      playAudio(cur.audio_word, cur.word);
    }
  }, [cur?.id, finished]);

  const handleCast = (fish: VocabItem) => {
    if (!cur || caughtId || finished) return;
    if (fish.id === cur.id) {
      setCaughtId(fish.id);
      const nc = combo + 1;
      setCombo(nc);
      const pts = 80 + Math.min(4, nc) * 20;
      const ns = score + pts;
      setScore(ns);
      setSplashMsg(`🎣 Câu trúng "${fish.word}" (${fish.word_pinyin}) +${pts} điểm!`);
      onWordResult(cur.id, true);
      playUnlockChime();
      setTimeout(() => {
        if (idx + 1 >= queue.length) {
          setFinished(true);
          playCompleteChime();
          onFinishGame(ns, bestKey);
        } else {
          setIdx((i) => i + 1);
          setCaughtId(null);
        }
      }, 550);
    } else {
      setCombo(0);
      setSplashMsg(`💦 Hụt rồi! "${fish.word}" nghĩa là "${fish.meaning}"`);
      onWordResult(cur.id, false);
      playHintTick();
    }
  };

  if (finished) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>🎣🏆</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>Đầy giỏ cá từ vựng!</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Tổng điểm: <strong style={{ color: 'var(--amber)', fontSize: 18 }}>{score}</strong>
        </p>
        <button
          className="btn btn-coral"
          style={{ marginTop: 18 }}
          onClick={() => {
            setSeed((s) => s + 1);
            setIdx(0);
            setScore(0);
            setCombo(0);
            setCaughtId(null);
            setSplashMsg(null);
            setFinished(false);
          }}
        >
          <RotateCcw size={15} /> Câu lượt mới
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
        <span style={{ color: 'var(--text-muted)' }}>
          Con cá <strong>{idx + 1}</strong> / {queue.length}
        </span>
        <span style={{ display: 'inline-flex', gap: 12, fontWeight: 700 }}>
          {combo >= 2 && (
            <span style={{ color: 'var(--amber)' }}>
              <Flame size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Chuỗi x{combo}
            </span>
          )}
          <span style={{ color: 'var(--jade)' }}>{score} điểm</span>
        </span>
      </div>

      {cur && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>THẢ CẦN CÂU ĐÚNG CON CÁ:</div>
          <div style={{ fontSize: 21, fontWeight: 800, marginTop: 2 }}>{cur.meaning}</div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 6 }}
            onClick={() => playAudio(cur.audio_word, cur.word)}
          >
            <Volume2 size={14} /> Nghe phát âm
          </button>
        </div>
      )}

      <div className="fishing-pond">
        {fishes.map((f, i) => {
          const caught = caughtId === f.id;
          return (
            <button
              key={f.id}
              className={`fish-swim-btn ${i % 2 === 0 ? 'swim-a' : 'swim-b'} ${caught ? 'caught' : ''}`}
              style={{ animationDelay: `${i * 0.6}s` }}
              onClick={() => handleCast(f)}
            >
              <span style={{ fontSize: 24 }}>{FISH_EMOJIS[i % FISH_EMOJIS.length]}</span>
              <span className="hanzi" style={{ fontSize: 22, fontWeight: 800 }}>
                {f.word}
              </span>
            </button>
          );
        })}
      </div>

      {splashMsg && (
        <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 600, color: 'var(--amber)' }}>
          {splashMsg}
        </div>
      )}
    </div>
  );
};
