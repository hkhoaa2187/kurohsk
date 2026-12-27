import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Play, ShieldAlert, Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playComboCorrect, playGameClick, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';
import { KuroWarriorSvg, TurtleBossSvg } from './GameSprites';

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

const BOT_CHARGE_MS = 8500;

export const TurtleBossGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
  prevBest = 0,
  onBackToHub,
}) => {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [queue, setQueue] = useState<VocabItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [kuroHp, setKuroHp] = useState(100);
  const [bossHp, setBossHp] = useState(100);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [chargePct, setChargePct] = useState(0);
  const [roundState, setRoundState] = useState<'open' | 'player-hit' | 'boss-hit'>('open');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [beamDir, setBeamDir] = useState<'none' | 'to-boss' | 'to-kuro'>('none');
  const [dmgBoss, setDmgBoss] = useState<{ key: number; text: string } | null>(null);
  const [dmgKuro, setDmgKuro] = useState<{ key: number; text: string } | null>(null);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);

  const rafRef = useRef<number | null>(null);
  const roundStartRef = useRef<number>(0);

  const cur = queue[idx];

  const options = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(allLevelWords.filter((w) => w.id !== cur.id)).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, allLevelWords]);

  const startDuel = () => {
    playGameClick();
    const picked = shuffle(words).slice(0, Math.min(10, words.length));
    if (picked.length === 0) return;
    setQueue(picked);
    setIdx(0);
    setKuroHp(100);
    setBossHp(100);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setChargePct(0);
    setRoundState('open');
    setPickedId(null);
    setBeamDir('none');
    setPhase('playing');
    playAudio(picked[0].audio_word, picked[0].word);
  };

  const triggerBossCounter = () => {
    if (!cur) return;
    playGameWrong();
    onWordResult(cur.id, false);
    setCombo(0);
    setRoundState('boss-hit');
    setBeamDir('to-kuro');
    setScreenShake(true);
    setKuroHp((hp) => Math.max(0, hp - 25));
    setDmgKuro({ key: Date.now(), text: '-25 HP' });
    setTimeout(() => {
      setBeamDir('none');
      setScreenShake(false);
    }, 450);
  };

  // Dangerous Boss attack charge bar
  useEffect(() => {
    if (phase !== 'playing' || roundState !== 'open' || !cur) return;
    roundStartRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - roundStartRef.current) / BOT_CHARGE_MS) * 100);
      setChargePct(pct);
      if (pct >= 100) {
        triggerBossCounter();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, roundState, idx, cur?.id]);

  const handleChoose = (opt: VocabItem) => {
    if (roundState !== 'open' || !cur) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPickedId(opt.id);

    if (opt.id === cur.id) {
      const fastCrit = chargePct < 30;
      const dmg = fastCrit ? 20 : 15;
      const nc = combo + 1;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const pts = fastCrit ? 120 : 90;
      setScore((s) => s + pts);
      setBossHp((hp) => Math.max(0, hp - dmg));
      setRoundState('player-hit');
      setBeamDir('to-boss');
      setDmgBoss({ key: Date.now(), text: fastCrit ? `CRIT -${dmg} HP!` : `-${dmg} HP` });
      setScorePop({ key: Date.now(), text: `+${pts}`, tone: fastCrit ? 'amber' : 'jade' });
      onWordResult(cur.id, true);
      playComboCorrect(nc);
      setTimeout(() => setBeamDir('none'), 450);
    } else {
      triggerBossCounter();
    }
  };

  const handleNext = () => {
    playGameClick();
    if (bossHp <= 0 || kuroHp <= 0 || idx + 1 >= queue.length) {
      setPhase('ended');
      const won = bossHp <= 0 || (kuroHp > 0 && kuroHp >= bossHp);
      const finalScore = won ? score + kuroHp * 2 : score;
      setScore(finalScore);
      if (won) playVictoryFanfare();
      onFinishGame(finalScore, bestKey);
    } else {
      const next = idx + 1;
      setIdx(next);
      setChargePct(0);
      setPickedId(null);
      setRoundState('open');
      playAudio(queue[next].audio_word, queue[next].word);
    }
  };

  // Keyboard shortcuts: 1-4 to attack, Enter/Space to advance when round done
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (roundState === 'open') {
        const n = Number(e.key);
        if (n >= 1 && n <= 4 && options[n - 1]) {
          e.preventDefault();
          handleChoose(options[n - 1]);
        }
      } else if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, roundState, options, cur?.id, bossHp, kuroHp, idx, score, combo]);

  if (phase === 'ready') {
    return (
      <div className="card game-stage-card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22, marginBottom: 8 }}>
          <KuroWarriorSvg />
          <span style={{ fontWeight: 900, fontSize: 22, color: 'var(--coral)' }}>VS</span>
          <TurtleBossSvg />
        </div>
        <h3 style={{ fontSize: 22, fontWeight: 800 }}>Đại Chiến Boss Rùa Thần</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
          Chiến binh Mèo Kuro đấu phép với <strong>Boss Rùa Thần</strong>! Chọn đúng chữ Hán trước khi Boss tụ đầy thanh tấn công để bắn tia năng lượng trừ máu Boss (đánh nhanh gây <strong>CRIT -20 HP</strong>).
        </p>
        <div style={{ marginTop: 20 }}>
          <button type="button" className="btn-3d btn-3d-coral" onClick={startDuel}>
            <Play size={16} fill="currentColor" /> Khiêu chiến Boss!
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'ended') {
    const won = bossHp <= 0 || (kuroHp > 0 && kuroHp >= bossHp);
    const starsEarned: 1 | 2 | 3 = !won ? 1 : kuroHp >= 75 ? 3 : kuroHp >= 50 ? 2 : 1;
    return (
      <GameResultModal
        title={won ? 'Hạ Gục Boss Rùa Thần!' : 'Chiến Binh Kuro Bị Đánh Bại!'}
        subtitle={`Máu còn lại — Kuro: ${kuroHp} HP · Boss Rùa Thần: ${bossHp} HP`}
        won={won}
        score={score}
        prevBest={prevBest}
        maxCombo={maxCombo}
        stars={starsEarned}
        onReplay={startDuel}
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
        extraLabel={`Hiệp ${idx + 1}/${queue.length}`}
      />

      {/* RPG Boss Battle Arena */}
      <div className="rpg-arena">
        {/* Left Fighter: Kuro */}
        <div className="rpg-fighter">
          <div className="rpg-hp-header">
            <span>Kuro</span>
            <strong style={{ color: 'var(--jade)' }}>{kuroHp}/100</strong>
          </div>
          <div className="rpg-hp-track">
            <div className="rpg-hp-fill kuro" style={{ width: `${kuroHp}%` }} />
          </div>
          <div className="rpg-sprite-wrap">
            {dmgKuro && (
              <span key={dmgKuro.key} className="rpg-dmg-float coral">
                {dmgKuro.text}
              </span>
            )}
            <KuroWarriorSvg attacking={beamDir === 'to-boss'} hurt={beamDir === 'to-kuro'} />
          </div>
        </div>

        {/* Center: Beam & Boss Attack Charge Bar */}
        <div className="rpg-center">
          {beamDir !== 'none' && (
            <div className={`rpg-energy-beam ${beamDir}`} aria-hidden="true" />
          )}
          <div className="rpg-charge-box">
            <div className="rpg-charge-label">
              <ShieldAlert size={13} color={chargePct > 65 ? 'var(--coral)' : 'var(--amber)'} />
              <span>Boss tụ lực</span>
            </div>
            <div className="rpg-charge-track">
              <div
                className={`rpg-charge-fill ${chargePct > 65 ? 'danger' : ''}`}
                style={{ width: `${chargePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Fighter: Boss Rùa Thần */}
        <div className="rpg-fighter">
          <div className="rpg-hp-header">
            <span>Rùa Thần</span>
            <strong style={{ color: 'var(--coral)' }}>{bossHp}/100</strong>
          </div>
          <div className="rpg-hp-track">
            <div className="rpg-hp-fill boss" style={{ width: `${bossHp}%` }} />
          </div>
          <div className="rpg-sprite-wrap">
            {dmgBoss && (
              <span key={dmgBoss.key} className="rpg-dmg-float amber">
                {dmgBoss.text}
              </span>
            )}
            <TurtleBossSvg attacking={beamDir === 'to-kuro'} hurt={beamDir === 'to-boss'} />
          </div>
        </div>
      </div>

      {/* Question Prompt */}
      {cur && (
        <div className="game-prompt-banner">
          <div className="game-prompt-main">{cur.meaning}</div>
          {cur.am_han_viet && (
            <div style={{ fontSize: 12, color: 'var(--amber)', fontWeight: 600, marginTop: 2 }}>
              Hán-Việt: {cur.am_han_viet}
            </div>
          )}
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

      {/* 3D Tactile Hanzi Attack Choices */}
      <div className="grid-2">
        {options.map((opt, i) => {
          const isAns = cur && opt.id === cur.id;
          const isPicked = pickedId === opt.id;
          let toneClass = 'btn-3d-cockpit';
          if (roundState !== 'open') {
            if (isAns) toneClass = 'btn-3d-jade';
            else if (isPicked) toneClass = 'btn-3d-coral';
          }
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleChoose(opt)}
              disabled={roundState !== 'open'}
              className={`btn-3d ${toneClass} boss-opt-btn`}
            >
              <span className="kbd-corner-badge">{i + 1}</span>
              <span className="hanzi" style={{ fontSize: 26, fontWeight: 800 }}>
                {opt.word}
              </span>
              {roundState !== 'open' && (
                <span style={{ fontSize: 12, opacity: 0.85 }}>{opt.word_pinyin}</span>
              )}
            </button>
          );
        })}
      </div>

      {roundState !== 'open' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 4 }}>
          <span
            style={{
              fontWeight: 700,
              fontSize: 13,
              color: roundState === 'player-hit' ? 'var(--jade)' : 'var(--coral)',
            }}
          >
            {roundState === 'player-hit'
              ? '⚡ Đòn đánh trúng đích!'
              : '💥 Boss Rùa Thần đã phản công!'}
          </span>
          <button type="button" className="btn-3d btn-3d-coral btn-3d-sm" onClick={handleNext}>
            Tiếp tục / 继续 <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
};
