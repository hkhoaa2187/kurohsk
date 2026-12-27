import React, { useEffect, useMemo, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playComboCorrect, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';
import { BalloonSvg } from './GameSprites';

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

const BALLOON_COLORS = ['#e25555', '#f59e0b', '#10b981', '#3b82f6'];

export const BalloonPopGame: React.FC<Props> = ({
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
  const [hearts, setHearts] = useState(3);
  const [lostHeartTick, setLostHeartTick] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [poppedId, setPoppedId] = useState<string | null>(null);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);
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
      const nc = combo + 1;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const pts = 100 + Math.min(5, nc - 1) * 20;
      const ns = score + pts;
      setScore(ns);
      setScorePop({ key: Date.now(), text: `+${pts}`, tone: 'jade' });
      onWordResult(cur.id, true);
      playComboCorrect(nc);
      setTimeout(() => {
        if (idx + 1 >= queue.length) {
          const final = ns + hearts * 50;
          setScore(final);
          setEnded('win');
          playVictoryFanfare();
          onFinishGame(final, bestKey);
        } else {
          setIdx((i) => i + 1);
          setPoppedId(null);
          setWrongId(null);
        }
      }, 420);
    } else {
      setWrongId(b.id);
      setCombo(0);
      setScreenShake(true);
      playGameWrong();
      onWordResult(cur.id, false);
      const nh = hearts - 1;
      setHearts(nh);
      setLostHeartTick((t) => t + 1);
      setScorePop({ key: Date.now(), text: 'Sai rồi! -1 ❤️', tone: 'coral' });
      setTimeout(() => {
        setWrongId(null);
        setScreenShake(false);
      }, 320);
      if (nh <= 0) {
        setEnded('over');
        onFinishGame(score, bestKey);
      }
    }
  };

  // Keyboard shortcuts 1-4
  useEffect(() => {
    if (ended !== 'none') return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && balloons[n - 1]) {
        e.preventDefault();
        handlePop(balloons[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [balloons, ended, poppedId, cur?.id, combo, score, hearts, idx]);

  const restart = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setHearts(3);
    setLostHeartTick(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setPoppedId(null);
    setWrongId(null);
    setEnded('none');
  };

  if (ended !== 'none') {
    const starsEarned: 1 | 2 | 3 = hearts === 3 ? 3 : hearts === 2 ? 2 : 1;
    return (
      <GameResultModal
        title={ended === 'win' ? 'Xạ Thủ Bóng Bay!' : 'Hết mạng rồi!'}
        subtitle={
          ended === 'win'
            ? `Hoàn thành ${queue.length} bóng bay · Thưởng +${hearts * 50} điểm tim còn lại`
            : `Bạn đã bắn trúng ${idx}/${queue.length} bóng bay`
        }
        won={ended === 'win'}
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
      <GameHUD
        current={idx}
        total={queue.length}
        score={score}
        combo={combo}
        hearts={hearts}
        lostHeartTick={lostHeartTick}
      />

      {cur && (
        <div className="game-prompt-banner">
          <div className="game-prompt-sub">BẮN NỔ QUẢ BÓNG CÓ NGHĨA</div>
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

      {/* Twilight Sky Arena with drifting clouds & twinkling stars */}
      <div className="sky-arena">
        <div className="sky-stars" aria-hidden="true">
          <span style={{ top: '12%', left: '10%' }} />
          <span style={{ top: '20%', left: '82%', animationDelay: '0.7s' }} />
          <span style={{ top: '8%', left: '52%', animationDelay: '1.2s' }} />
          <span style={{ top: '28%', left: '26%', animationDelay: '0.4s' }} />
          <span style={{ top: '16%', left: '68%', animationDelay: '1.6s' }} />
        </div>
        <div className="sky-cloud cloud-1" aria-hidden="true" />
        <div className="sky-cloud cloud-2" aria-hidden="true" />

        <div className="sky-balloons-grid">
          {balloons.map((b, i) => {
            const isPopped = poppedId === b.id;
            const isWrong = wrongId === b.id;
            return (
              <button
                key={b.id}
                type="button"
                className={`sky-balloon-slot ${isPopped ? 'balloon-popped' : ''} ${
                  isWrong ? 'balloon-deflate' : ''
                }`}
                style={{ animationDelay: `${i * 0.45}s` }}
                onClick={() => handlePop(b)}
              >
                <BalloonSvg
                  color={BALLOON_COLORS[i % BALLOON_COLORS.length]}
                  label={b.word}
                  keyNum={i + 1}
                />
                {isPopped && (
                  <span className="pop-burst-ring" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
