import React, { useMemo, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playCompleteChime, playHintTick, playUnlockChime } from '../../lib/sfx';

interface Props {
  words: VocabItem[];
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onFinishGame: (score: number, bestKey: string) => void;
  bestKey: string;
}

interface CardTile {
  uid: string;
  wordId: string;
  side: 'hanzi' | 'vi';
  label: string;
  sub?: string;
  item: VocabItem;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const MemoryMatchGame: React.FC<Props> = ({
  words,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [roundSeed, setRoundSeed] = useState(0);
  const deck: CardTile[] = useMemo(() => {
    const picked = shuffle(words).slice(0, Math.min(8, words.length));
    const pairs: CardTile[] = [];
    picked.forEach((w) => {
      pairs.push({
        uid: `${w.id}-h`,
        wordId: w.id,
        side: 'hanzi',
        label: w.word,
        sub: w.word_pinyin,
        item: w,
      });
      pairs.push({
        uid: `${w.id}-v`,
        wordId: w.id,
        side: 'vi',
        label: w.meaning,
        sub: w.am_han_viet || undefined,
        item: w,
      });
    });
    return shuffle(pairs);
  }, [words, roundSeed]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const totalPairs = deck.length / 2;
  const done = totalPairs > 0 && matched.size === totalPairs;

  const handleFlip = (card: CardTile) => {
    if (locked || matched.has(card.wordId) || flipped.includes(card.uid)) return;
    const next = [...flipped, card.uid];
    setFlipped(next);

    if (next.length === 2) {
      setMoves((m) => m + 1);
      const first = deck.find((c) => c.uid === next[0])!;
      if (first.wordId === card.wordId) {
        const nextMatched = new Set(matched);
        nextMatched.add(card.wordId);
        setMatched(nextMatched);
        setFlipped([]);
        onWordResult(card.wordId, true);
        playAudio(card.item.audio_word, card.item.word);
        if (nextMatched.size === totalPairs) {
          playCompleteChime();
          const finalScore = Math.max(200, totalPairs * 120 - moves * 10);
          onFinishGame(finalScore, bestKey);
        } else {
          playUnlockChime();
        }
      } else {
        setLocked(true);
        playHintTick();
        setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 700);
      }
    }
  };

  const reset = () => {
    setFlipped([]);
    setMatched(new Set());
    setMoves(0);
    setLocked(false);
    setRoundSeed((s) => s + 1);
  };

  return (
    <div className="card" style={{ padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Đã ghép: <strong style={{ color: 'var(--jade)' }}>{matched.size}/{totalPairs}</strong> cặp · Số lượt lật: <strong>{moves}</strong>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={reset}>
          <RotateCcw size={14} /> Xáo bài mới
        </button>
      </div>

      {done && (
        <div
          className="cinema-answer-reveal exact"
          style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}
        >
          <span style={{ fontWeight: 700, color: 'var(--jade)' }}>
            <Sparkles size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> Tuyệt vời! Bạn đã ghép xong {totalPairs} cặp trong {moves} lượt!
          </span>
          <button className="btn btn-jade btn-sm" onClick={reset}>
            Chơi ván mới
          </button>
        </div>
      )}

      <div className="memory-grid">
        {deck.map((c) => {
          const isMatched = matched.has(c.wordId);
          const isOpen = isMatched || flipped.includes(c.uid);
          return (
            <button
              key={c.uid}
              className={`memory-card ${isOpen ? 'open' : ''} ${isMatched ? 'matched' : ''}`}
              onClick={() => handleFlip(c)}
            >
              {isOpen ? (
                <>
                  <span className={c.side === 'hanzi' ? 'hanzi memory-hanzi' : 'memory-vi'}>
                    {c.label}
                  </span>
                  {isMatched && c.sub && (
                    <span className="memory-sub">{c.sub}</span>
                  )}
                </>
              ) : (
                <span className="memory-back">?</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
