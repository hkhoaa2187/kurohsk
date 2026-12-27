import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Volume2, Zap } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playComboCorrect, playGameClick, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';
import { RaceCarSvg } from './GameSprites';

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

const FINISH_STEPS = 10;

export const SpeedRaceGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
  prevBest = 0,
  onBackToHub,
}) => {
  const [phase, setPhase] = useState<'ready' | 'racing' | 'win' | 'lose'>('ready');
  const [queue, setQueue] = useState<VocabItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [playerStep, setPlayerStep] = useState(0);
  const [rivalStep, setRivalStep] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [nitroOn, setNitroOn] = useState(false);
  const [turboBanner, setTurboBanner] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);

  const qStartRef = useRef<number>(performance.now());
  const cur = queue[idx % Math.max(1, queue.length)];

  const options = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(allLevelWords.filter((w) => w.id !== cur.id)).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, idx, allLevelWords]);

  const startRace = () => {
    playGameClick();
    const pool = shuffle(words.length >= 8 ? words : allLevelWords).slice(0, 24);
    setQueue(pool);
    setIdx(0);
    setPlayerStep(0);
    setRivalStep(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setPicked(null);
    setNitroOn(false);
    setTurboBanner(false);
    setPhase('racing');
    qStartRef.current = performance.now();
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
          playGameWrong();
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
    const elapsed = performance.now() - qStartRef.current;
    onWordResult(cur.id, ok);

    if (ok) {
      const isTurbo = elapsed < 2000;
      const nc = combo + 1;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const pts = isTurbo ? 150 : 100;
      const nextStep = playerStep + 1;
      const nextScore = score + pts;
      setPlayerStep(nextStep);
      setScore(nextScore);
      setNitroOn(true);
      if (isTurbo) setTurboBanner(true);
      setScorePop({
        key: Date.now(),
        text: isTurbo ? `⚡ TURBO +${pts}!` : `+${pts} NITRO`,
        tone: isTurbo ? 'amber' : 'jade',
      });
      playComboCorrect(nc);
      setTimeout(() => {
        setNitroOn(false);
        setTurboBanner(false);
      }, 600);

      if (nextStep >= FINISH_STEPS) {
        const bonus = nextScore + (FINISH_STEPS - rivalStep) * 40;
        setScore(bonus);
        setPhase('win');
        playVictoryFanfare();
        onFinishGame(bonus, bestKey);
        return;
      }
    } else {
      setCombo(0);
      setScreenShake(true);
      setScorePop({ key: Date.now(), text: 'Trượt ga!', tone: 'coral' });
      playGameWrong();
      setTimeout(() => setScreenShake(false), 280);
    }

    setTimeout(() => {
      const nextIdx = idx + 1;
      setIdx(nextIdx);
      setPicked(null);
      qStartRef.current = performance.now();
      const nextWord = queue[nextIdx % queue.length];
      if (nextWord) playAudio(nextWord.audio_word, nextWord.word);
    }, 420);
  };

  // Keyboard shortcuts 1-4
  useEffect(() => {
    if (phase !== 'racing') return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && options[n - 1]) {
        e.preventDefault();
        handleAnswer(options[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, options, picked, cur?.id, combo, score, playerStep, rivalStep, idx]);

  if (phase === 'ready') {
    return (
      <div className="card game-stage-card" style={{ textAlign: 'center', padding: 34 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
          <RaceCarSvg variant="kuro" nitro />
        </div>
        <h3 style={{ fontSize: 22, fontWeight: 800 }}>Đường Đua Nitro HSK</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
          Trả lời đúng <strong>{FINISH_STEPS} câu từ vựng</strong> để kích hoạt lửa Nitro đưa xe mèo Kuro về đích trước Bot! Trả lời dưới <strong>2 giây</strong> sẽ nổ <strong>⚡ TURBO BOOST</strong>!
        </p>
        <div style={{ marginTop: 20 }}>
          <button type="button" className="btn-3d btn-3d-coral" onClick={startRace}>
            <Play size={16} fill="currentColor" /> Xuất phát ngay!
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'win' || phase === 'lose') {
    const starsEarned: 1 | 2 | 3 =
      phase === 'lose' ? 1 : rivalStep <= 4 ? 3 : rivalStep <= 7 ? 2 : 1;
    return (
      <GameResultModal
        title={phase === 'win' ? 'Mèo Kuro Về Đích Số 1!' : 'Bot Đã Về Đích Trước!'}
        subtitle={
          phase === 'win'
            ? `Bỏ xa Bot ${FINISH_STEPS - rivalStep} chặng · Thưởng tốc độ +${(FINISH_STEPS - rivalStep) * 40} điểm`
            : `Bạn đạt ${playerStep}/${FINISH_STEPS} chặng — bấm Chơi lại để phục thù!`
        }
        won={phase === 'win'}
        score={score}
        prevBest={prevBest}
        maxCombo={maxCombo}
        stars={starsEarned}
        onReplay={startRace}
        onBackToHub={onBackToHub}
      />
    );
  }

  return (
    <div className={`card game-stage-card ${screenShake ? 'game-screen-shake' : ''}`}>
      <ScorePopOverlay pop={scorePop} />
      <GameHUD
        current={playerStep}
        total={FINISH_STEPS}
        score={score}
        combo={combo}
        extraLabel={`Chặng ${playerStep}/${FINISH_STEPS}`}
      />

      {/* Asphalt Nitro Racetrack */}
      <div className={`nitro-track ${turboBanner ? 'turbo-flash' : ''}`}>
        {turboBanner && (
          <div className="turbo-pill">
            <Zap size={13} fill="currentColor" /> TURBO BOOST!
          </div>
        )}
        <div className="nitro-checkered-finish" aria-hidden="true" />

        {/* Lane 1: Kuro */}
        <div className="nitro-lane">
          <div className="nitro-road-dashes" aria-hidden="true" />
          <span className="nitro-lane-tag kuro">KURO</span>
          <div
            className="nitro-car-wrap"
            style={{ left: `calc(8px + ${(playerStep / FINISH_STEPS) * 76}%)` }}
          >
            <RaceCarSvg variant="kuro" nitro={nitroOn} />
          </div>
        </div>

        {/* Lane 2: Bot */}
        <div className="nitro-lane">
          <div className="nitro-road-dashes slow" aria-hidden="true" />
          <span className="nitro-lane-tag bot">BOT</span>
          <div
            className="nitro-car-wrap"
            style={{ left: `calc(8px + ${(rivalStep / FINISH_STEPS) * 76}%)` }}
          >
            <RaceCarSvg variant="bot" />
          </div>
        </div>
      </div>

      {/* Prompt */}
      {cur && (
        <div className="game-prompt-banner">
          <div className="hanzi" style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1 }}>
            {cur.word}
          </div>
          <button
            type="button"
            className="btn-3d btn-3d-amber btn-3d-sm"
            style={{ marginTop: 8 }}
            onClick={() => playAudio(cur.audio_word, cur.word)}
          >
            <Volume2 size={14} /> Nghe phát âm
          </button>
        </div>
      )}

      {/* Cockpit 3D Tactile Answer Buttons (1-4 shortcuts) */}
      <div className="grid-2">
        {options.map((opt, i) => {
          const isAns = cur && opt.id === cur.id;
          const isPicked = picked === opt.id;
          let toneClass = 'btn-3d-cockpit';
          if (picked) {
            if (isAns) toneClass = 'btn-3d-jade';
            else if (isPicked) toneClass = 'btn-3d-coral';
          }
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleAnswer(opt)}
              disabled={!!picked}
              className={`btn-3d ${toneClass} cockpit-opt-btn`}
            >
              <span className="kbd-corner-badge">{i + 1}</span>
              <span>{opt.meaning}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
