import React, { useEffect, useRef, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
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

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const LANE_OFFSETS = [0, -14, -7, -20]; // Staggered rhythm drop across 4 lanes
const FALL_DURATION_MS = 5200;

export const FallingCatchGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
  prevBest = 0,
  onBackToHub,
}) => {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over' | 'win'>('ready');
  const [targets, setTargets] = useState<VocabItem[]>([]);
  const [tIdx, setTIdx] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [lostHeartTick, setLostHeartTick] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [laneWords, setLaneWords] = useState<VocabItem[]>([]);
  const [progress, setProgress] = useState(0); // 0..100
  const [burstLane, setBurstLane] = useState<{ lane: number; y: number; key: number } | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);

  const rafRef = useRef<number | null>(null);
  const startTsRef = useRef<number>(0);

  const curTarget = targets[tIdx];

  const buildFourLanes = (target: VocabItem) => {
    const dist = shuffle(allLevelWords.filter((w) => w.id !== target.id)).slice(0, 3);
    return shuffle([target, ...dist]);
  };

  const startGame = () => {
    playGameClick();
    const picked = shuffle(words).slice(0, Math.min(10, words.length));
    if (picked.length === 0) return;
    setTargets(picked);
    setTIdx(0);
    setHearts(3);
    setLostHeartTick(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setLaneWords(buildFourLanes(picked[0]));
    setProgress(0);
    setBurstLane(null);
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
      playVictoryFanfare();
      onFinishGame(bonus, bestKey);
      return;
    }
    setTIdx(nextTIdx);
    const nextT = targets[nextTIdx];
    setLaneWords(buildFourLanes(nextT));
    setProgress(0);
    playAudio(nextT.audio_word, nextT.word);
  };

  // Smooth 60fps 4-lane falling animation
  useEffect(() => {
    if (phase !== 'playing' || !curTarget || laneWords.length === 0) return;
    startTsRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - startTsRef.current) / FALL_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        // Missed the target word!
        playGameWrong();
        setCombo(0);
        setScreenShake(true);
        onWordResult(curTarget.id, false);
        const nh = hearts - 1;
        setHearts(nh);
        setLostHeartTick((t) => t + 1);
        setScorePop({ key: Date.now(), text: `Lỡ "${curTarget.word}" -1 ❤️`, tone: 'coral' });
        setTimeout(() => setScreenShake(false), 280);
        advanceTarget(nh, score, tIdx + 1);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, tIdx, curTarget?.id]);

  const handleCatchLane = (laneIdx: number) => {
    if (phase !== 'playing' || !curTarget) return;
    const item = laneWords[laneIdx];
    if (!item) return;

    if (item.id === curTarget.id) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const yPos = Math.max(4, Math.min(78, progress * 0.8 + LANE_OFFSETS[laneIdx]));
      setBurstLane({ lane: laneIdx, y: yPos, key: Date.now() });
      const nc = combo + 1;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const speedBonus = Math.max(50, Math.round(160 - progress * 1.1));
      const ns = score + speedBonus;
      setScore(ns);
      setScorePop({ key: Date.now(), text: `+${speedBonus}`, tone: 'jade' });
      playComboCorrect(nc);
      onWordResult(curTarget.id, true);
      setTimeout(() => {
        setBurstLane(null);
        advanceTarget(hearts, ns, tIdx + 1);
      }, 260);
    } else {
      playGameWrong();
      setCombo(0);
      setScreenShake(true);
      onWordResult(curTarget.id, false);
      const nh = hearts - 1;
      setHearts(nh);
      setLostHeartTick((t) => t + 1);
      setScorePop({ key: Date.now(), text: `Nhầm "${item.word}" -1 ❤️`, tone: 'coral' });
      setTimeout(() => setScreenShake(false), 280);
      if (nh <= 0) {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        setPhase('over');
        onFinishGame(score, bestKey);
      }
    }
  };

  // Keyboard shortcuts 1-4 for the 4 lanes!
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) {
        e.preventDefault();
        handleCatchLane(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, laneWords, curTarget?.id, progress, hearts, score, combo, tIdx]);

  if (phase === 'ready') {
    return (
      <div className="card game-stage-card" style={{ textAlign: 'center', padding: 34 }}>
        <h3 style={{ fontSize: 22, fontWeight: 800 }}>Bắt Chữ Rơi (4 Làn Arcade)</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
          Các thẻ chữ Hán rơi theo <strong>4 làn sao đêm</strong>. Chạm trực tiếp vào chữ đúng đang rơi (hoặc bấm phím <strong>1–4</strong>) trước khi chạm vạch laser đỏ ở đáy!
        </p>
        <div style={{ marginTop: 18 }}>
          <button type="button" className="btn-3d btn-3d-coral" onClick={startGame}>
            <Play size={16} fill="currentColor" /> Bắt đầu ngay!
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'over' || phase === 'win') {
    const starsEarned: 1 | 2 | 3 = phase === 'over' ? 1 : hearts === 3 ? 3 : hearts === 2 ? 2 : 1;
    return (
      <GameResultModal
        title={phase === 'win' ? 'Bắt Sao Chuẩn Đỉnh!' : 'Chạm Vạch Nguy Hiểm!'}
        subtitle={
          phase === 'win'
            ? `Hoàn thành ${targets.length} đợt rơi · Thưởng +${hearts * 50} điểm mạng còn lại`
            : `Bạn bắt trúng ${tIdx}/${targets.length} từ`
        }
        won={phase === 'win'}
        score={score}
        prevBest={prevBest}
        maxCombo={maxCombo}
        stars={starsEarned}
        onReplay={startGame}
        onBackToHub={onBackToHub}
      />
    );
  }

  return (
    <div className={`card game-stage-card ${screenShake ? 'game-screen-shake' : ''}`}>
      <ScorePopOverlay pop={scorePop} />
      <GameHUD
        current={tIdx}
        total={targets.length}
        score={score}
        combo={combo}
        hearts={hearts}
        lostHeartTick={lostHeartTick}
      />

      {curTarget && (
        <div className="game-prompt-banner">
          <div className="game-prompt-sub">CHẠM TRỰC TIẾP CHỮ ĐÚNG HOẶC BẤM PHÍM 1–4</div>
          <div className="game-prompt-main">{curTarget.meaning}</div>
          <button
            type="button"
            className="btn-3d btn-3d-amber btn-3d-sm"
            style={{ marginTop: 6 }}
            onClick={() => playAudio(curTarget.audio_word, curTarget.word)}
          >
            <Volume2 size={14} /> Nghe gợi ý
          </button>
        </div>
      )}

      {/* 4-Lane Night-Sky Rhythm Arena */}
      <div className="rhythm-4lane-arena">
        {[0, 1, 2, 3].map((laneIdx) => {
          const item = laneWords[laneIdx];
          const topPct = Math.max(0, Math.min(82, progress * 0.86 + LANE_OFFSETS[laneIdx]));
          const isBurst = burstLane && burstLane.lane === laneIdx;
          return (
            <div key={laneIdx} className="rhythm-lane" onClick={() => handleCatchLane(laneIdx)}>
              {item && (
                <button
                  type="button"
                  className={`rhythm-falling-tile hanzi ${isBurst ? 'tile-caught' : ''}`}
                  style={{ top: `${topPct}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCatchLane(laneIdx);
                  }}
                >
                  {item.word}
                </button>
              )}
              {isBurst && (
                <span
                  key={burstLane.key}
                  className="rhythm-catch-burst"
                  style={{ top: `${burstLane.y}%` }}
                  aria-hidden="true"
                />
              )}
              <span className="rhythm-lane-key">{laneIdx + 1}</span>
            </div>
          );
        })}

        {/* Glowing red danger line at bottom */}
        <div className="rhythm-danger-laser" aria-hidden="true" />
      </div>
    </div>
  );
};
