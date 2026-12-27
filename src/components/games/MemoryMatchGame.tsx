import React, { useMemo, useState } from 'react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playComboCorrect, playGameClick, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';

interface Props {
  words: VocabItem[];
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onFinishGame: (score: number, bestKey: string) => void;
  bestKey: string;
  prevBest?: number;
  onBackToHub?: () => void;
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

const PawIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" width="28" height="28" fill="none" opacity="0.55">
    <ellipse cx="20" cy="25" rx="8" ry="6.5" fill="currentColor" />
    <circle cx="11" cy="16" r="3.4" fill="currentColor" />
    <circle cx="17" cy="11.5" r="3.4" fill="currentColor" />
    <circle cx="24" cy="11.5" r="3.4" fill="currentColor" />
    <circle cx="29.5" cy="16" r="3.4" fill="currentColor" />
  </svg>
);

export const MemoryMatchGame: React.FC<Props> = ({
  words,
  onWordResult,
  onFinishGame,
  bestKey,
  prevBest = 0,
  onBackToHub,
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
  const [justMatched, setJustMatched] = useState<string | null>(null);
  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [locked, setLocked] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);
  const [done, setDone] = useState(false);

  const totalPairs = deck.length / 2;

  const handleFlip = (card: CardTile) => {
    if (locked || matched.has(card.wordId) || flipped.includes(card.uid)) return;
    playGameClick();
    const next = [...flipped, card.uid];
    setFlipped(next);

    if (next.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = deck.find((c) => c.uid === next[0])!;
      if (first.wordId === card.wordId) {
        const nextMatched = new Set(matched);
        nextMatched.add(card.wordId);
        const nc = combo + 1;
        setCombo(nc);
        setMaxCombo((m) => Math.max(m, nc));
        const pts = 110 + Math.min(4, nc) * 20;
        const nextScore = score + pts;
        setScore(nextScore);
        setMatched(nextMatched);
        setJustMatched(card.wordId);
        setFlipped([]);
        setScorePop({ key: Date.now(), text: `+${pts}`, tone: 'jade' });
        onWordResult(card.wordId, true);
        playAudio(card.item.audio_word, card.item.word);
        setTimeout(() => setJustMatched(null), 500);

        if (nextMatched.size === totalPairs) {
          const bonus = Math.max(0, (totalPairs * 2 - nextMoves) * 20);
          const finalScore = nextScore + bonus;
          setScore(finalScore);
          setTimeout(() => {
            setDone(true);
            playVictoryFanfare();
            onFinishGame(finalScore, bestKey);
          }, 520);
        } else {
          playComboCorrect(nc);
        }
      } else {
        setLocked(true);
        setCombo(0);
        playGameWrong();
        setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 720);
      }
    }
  };

  const reset = () => {
    setFlipped([]);
    setMatched(new Set());
    setJustMatched(null);
    setMoves(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setLocked(false);
    setDone(false);
    setRoundSeed((s) => s + 1);
  };

  if (done) {
    const starsEarned: 1 | 2 | 3 =
      moves <= totalPairs + 3 ? 3 : moves <= totalPairs * 2 ? 2 : 1;
    return (
      <GameResultModal
        title="Siêu Trí Nhớ HSK!"
        subtitle={`Ghép xong ${totalPairs} cặp thẻ trong ${moves} lượt lật`}
        won
        score={score}
        prevBest={prevBest}
        maxCombo={maxCombo}
        stars={starsEarned}
        onReplay={reset}
        onBackToHub={onBackToHub}
      />
    );
  }

  return (
    <div className="card game-stage-card">
      <ScorePopOverlay pop={scorePop} />
      <GameHUD
        current={matched.size}
        total={totalPairs}
        score={score}
        combo={combo}
        extraLabel={`Ghép ${matched.size}/${totalPairs} · ${moves} lượt`}
      />

      <div className="memory-grid-3d">
        {deck.map((c) => {
          const isMatched = matched.has(c.wordId);
          const isOpen = isMatched || flipped.includes(c.uid);
          const isJust = justMatched === c.wordId;
          return (
            <button
              key={c.uid}
              type="button"
              className={`mem3d-slot ${isOpen ? 'flipped' : ''} ${isMatched ? 'matched' : ''} ${
                isJust ? 'just-matched' : ''
              }`}
              onClick={() => handleFlip(c)}
            >
              <div className="mem3d-inner">
                {/* Back face: minimal pattern + Kuro paw */}
                <div className="mem3d-face mem3d-back">
                  <PawIcon />
                </div>
                {/* Front face: subtle amber border for Hanzi, blue border for Vi */}
                <div className={`mem3d-face mem3d-front side-${c.side}`}>
                  <span className={c.side === 'hanzi' ? 'hanzi memory-hanzi' : 'memory-vi'}>
                    {c.label}
                  </span>
                  {isMatched && c.sub && <span className="memory-sub">{c.sub}</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
