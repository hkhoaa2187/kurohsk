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

export const PinyinBlitzGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [seed, setSeed] = useState(0);
  const queue = useMemo(() => shuffle(words).slice(0, Math.min(12, words.length)), [words, seed]);
  const [idx, setIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const cur = queue[idx];

  const options = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(
      allLevelWords.filter((w) => w.id !== cur.id && w.word_pinyin !== cur.word_pinyin)
    ).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, allLevelWords]);

  useEffect(() => {
    if (cur && !finished) {
      playAudio(cur.audio_word, cur.word);
    }
  }, [cur?.id, finished]);

  const handleChoose = (opt: VocabItem) => {
    if (picked || !cur) return;
    setPicked(opt.id);
    const ok = opt.id === cur.id;
    onWordResult(cur.id, ok);
    if (ok) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const pts = 50 * Math.min(4, Math.max(1, Math.floor(nextCombo / 2) + 1));
      setScore((s) => s + pts);
      playUnlockChime();
    } else {
      setCombo(0);
      playHintTick();
    }
    setTimeout(() => {
      if (idx + 1 >= queue.length) {
        setFinished(true);
        playCompleteChime();
        onFinishGame(score + (ok ? 50 : 0), bestKey);
      } else {
        setIdx((i) => i + 1);
        setPicked(null);
      }
    }, 650);
  };

  if (finished) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 46 }}>⚡</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>Hoàn thành Phản Xạ Pinyin!</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Tổng điểm: <strong style={{ color: 'var(--amber)', fontSize: 18 }}>{score}</strong>
        </p>
        <button
          className="btn btn-coral"
          style={{ marginTop: 18 }}
          onClick={() => {
            setSeed((s) => s + 1);
            setIdx(0);
            setCombo(0);
            setScore(0);
            setPicked(null);
            setFinished(false);
          }}
        >
          <RotateCcw size={15} /> Chơi lượt mới
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
        <span style={{ color: 'var(--text-muted)' }}>
          Câu <strong>{idx + 1}</strong> / {queue.length}
        </span>
        <span style={{ display: 'inline-flex', gap: 12, fontWeight: 700 }}>
          {combo >= 2 && (
            <span style={{ color: 'var(--amber)' }}>
              <Flame size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Combo x{combo}
            </span>
          )}
          <span style={{ color: 'var(--jade)' }}>{score} điểm</span>
        </span>
      </div>

      {cur && (
        <div style={{ textAlign: 'center', padding: '8px 0' }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 10 }}>
            Nghe phát âm &amp; chọn đúng Pinyin thanh điệu
          </div>
          <button
            className="btn btn-amber"
            style={{ padding: '12px 24px', fontSize: 16 }}
            onClick={() => playAudio(cur.audio_word, cur.word)}
          >
            <Volume2 size={20} /> Nghe phát âm
          </button>
          {picked && (
            <div style={{ marginTop: 10, fontSize: 15 }}>
              <strong className="hanzi" style={{ fontSize: 22 }}>{cur.word}</strong> — {cur.meaning}
            </div>
          )}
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
              onClick={() => handleChoose(opt)}
              disabled={!!picked}
              style={{
                background: bg,
                border: `1.5px solid ${border}`,
                borderRadius: 12,
                padding: '16px',
                fontSize: 20,
                fontWeight: 700,
                color: 'var(--text)',
              }}
            >
              {opt.word_pinyin}
            </button>
          );
        })}
      </div>
    </div>
  );
};
