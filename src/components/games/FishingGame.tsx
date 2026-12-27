import React, { useEffect, useMemo, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playComboCorrect, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';
import { FishSvg, OceanBoatSvg } from './GameSprites';

interface Props {
  words: VocabItem[];
  allLevelWords: VocabItem[];
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onFinishGame: (score: number, bestKey: string) => void;
  bestKey: string;
  prevBest?: number;
  onBackToHub?: () => void;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const FISH_PALETTES = [
  { color: '#f97316', accent: '#fde047' },
  { color: '#ec4899', accent: '#fbcfe8' },
  { color: '#06b6d4', accent: '#a5f3fc' },
  { color: '#a855f7', accent: '#e9d5ff' },
];

export const FishingGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
  prevBest = 0,
  onBackToHub,
}) => {
  const [seed, setSeed] = useState(0);
  const queue = useMemo(() => shuffle(words).slice(0, Math.min(10, words.length)), [words, seed]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [caughtId, setCaughtId] = useState<string | null>(null);
  const [caughtRow, setCaughtRow] = useState<number | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);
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

  const handleCast = (fish: VocabItem, rowIndex: number) => {
    if (!cur || caughtId || finished) return;
    if (fish.id === cur.id) {
      setCaughtId(fish.id);
      setCaughtRow(rowIndex);
      const nc = combo + 1;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const pts = 90 + Math.min(5, nc) * 20;
      const ns = score + pts;
      setScore(ns);
      setScorePop({ key: Date.now(), text: `+${pts} · ${fish.word_pinyin}`, tone: 'jade' });
      onWordResult(cur.id, true);
      playComboCorrect(nc);
      setTimeout(() => {
        if (idx + 1 >= queue.length) {
          setFinished(true);
          playVictoryFanfare();
          onFinishGame(ns, bestKey);
        } else {
          setIdx((i) => i + 1);
          setCaughtId(null);
          setCaughtRow(null);
        }
      }, 650);
    } else {
      setCombo(0);
      setMistakes((m) => m + 1);
      setScreenShake(true);
      setScorePop({ key: Date.now(), text: `Hụt! "${fish.word}" = ${fish.meaning}`, tone: 'coral' });
      onWordResult(cur.id, false);
      playGameWrong();
      setTimeout(() => setScreenShake(false), 280);
    }
  };

  // Keyboard shortcuts 1-4
  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && fishes[n - 1]) {
        e.preventDefault();
        handleCast(fishes[n - 1], n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fishes, finished, caughtId, cur?.id, combo, score, idx]);

  const restart = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setMistakes(0);
    setCaughtId(null);
    setCaughtRow(null);
    setFinished(false);
  };

  if (finished) {
    const starsEarned: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
    return (
      <GameResultModal
        title="Đầy Giỏ Cá Từ Vựng!"
        subtitle={`Câu thành công ${queue.length} chú cá · Nhầm ${mistakes} lần`}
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

      {cur && (
        <div className="game-prompt-banner">
          <div className="game-prompt-sub">THẢ CẦN CÂU ĐÚNG CHÚ CÁ</div>
          <div className="game-prompt-main">{cur.meaning}</div>
          <button
            type="button"
            className="btn-3d btn-3d-amber btn-3d-sm"
            style={{ marginTop: 8 }}
            onClick={() => playAudio(cur.audio_word, cur.word)}
          >
            <Volume2 size={15} /> Nghe phát âm
          </button>
        </div>
      )}

      {/* 2-Layer Ocean Stage */}
      <div className="ocean-stage">
        {/* Layer 1: Surface with smooth SVG wave & Kuro's boat + bobber */}
        <div className="ocean-surface">
          <div className={`ocean-boat-bob ${caughtRow !== null ? 'boat-pulling' : ''}`}>
            <OceanBoatSvg />
            {/* Short fishing line + floating red/white bobber right on the water surface */}
            <div className={`ocean-bobber-rig ${caughtRow !== null ? 'reeling' : ''}`} aria-hidden="true">
              <span className="ocean-bobber-line" />
              <span className="ocean-bobber-float" />
            </div>
          </div>

          {caughtRow !== null && (
            <div className="ocean-splash-burst" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          )}

          {/* Smooth SVG Wave Divider */}
          <svg
            className="ocean-wave-svg"
            viewBox="0 0 1200 44"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,22 C150,42 300,2 450,22 C600,42 750,2 900,22 C1050,42 1150,12 1200,22 L1200,44 L0,44 Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Layer 2: Deep Ocean with rising bubbles & 4 wide-swimming SVG fish */}
        <div className="ocean-deep">
          <div className="ocean-bubbles" aria-hidden="true">
            <span style={{ left: '10%', animationDelay: '0s' }} />
            <span style={{ left: '28%', animationDelay: '1.1s' }} />
            <span style={{ left: '54%', animationDelay: '0.7s' }} />
            <span style={{ left: '74%', animationDelay: '0.3s' }} />
            <span style={{ left: '89%', animationDelay: '1.7s' }} />
          </div>

          {fishes.map((f, i) => {
            const caught = caughtId === f.id;
            const pal = FISH_PALETTES[i % FISH_PALETTES.length];
            return (
              <div key={f.id} className="ocean-fish-lane">
                <button
                  type="button"
                  className={`ocean-fish-btn ${i % 2 === 0 ? 'fish-glide-wide-r' : 'fish-glide-wide-l'} ${
                    caught ? 'fish-reeled-up' : ''
                  }`}
                  style={{ animationDelay: `${i * 0.65}s` }}
                  onClick={() => handleCast(f, i)}
                >
                  <span className="fish-kbd-pill">{i + 1}</span>
                  <FishSvg color={pal.color} accent={pal.accent} flip={i % 2 === 1} />
                  <span className="hanzi ocean-fish-word">{f.word}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
