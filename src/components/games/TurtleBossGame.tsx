import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Play, RotateCcw, Volume2 } from 'lucide-react';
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

const BOT_THINK_MS = 8500;

export const TurtleBossGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [queue, setQueue] = useState<VocabItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [playerScore, setPlayerScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [botPct, setBotPct] = useState(0);
  const [roundState, setRoundState] = useState<'open' | 'player-won' | 'bot-won'>('open');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [earlyDefeat, setEarlyDefeat] = useState(false);

  const rafRef = useRef<number | null>(null);
  const roundStartRef = useRef<number>(0);

  const cur = queue[idx];

  const options = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(allLevelWords.filter((w) => w.id !== cur.id)).slice(0, 3);
    return shuffle([cur, ...dist]);
  }, [cur?.id, allLevelWords]);

  const startDuel = () => {
    const picked = shuffle(words).slice(0, Math.min(10, words.length));
    if (picked.length === 0) return;
    setQueue(picked);
    setIdx(0);
    setPlayerScore(0);
    setBotScore(0);
    setBotPct(0);
    setRoundState('open');
    setPickedId(null);
    setEarlyDefeat(false);
    setPhase('playing');
    playAudio(picked[0].audio_word, picked[0].word);
  };

  // Bot thinking countdown bar
  useEffect(() => {
    if (phase !== 'playing' || roundState !== 'open' || !cur) return;
    roundStartRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - roundStartRef.current) / BOT_THINK_MS) * 100);
      setBotPct(pct);
      if (pct >= 100) {
        // Turtle Boss answers first!
        playHintTick();
        onWordResult(cur.id, false);
        const nb = botScore + 60;
        setBotScore(nb);
        setRoundState('bot-won');
        if (nb - playerScore >= 150) {
          setEarlyDefeat(true);
        }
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
      const speedPts = Math.max(40, Math.round(100 - botPct * 0.6));
      setPlayerScore((s) => s + speedPts);
      setRoundState('player-won');
      onWordResult(cur.id, true);
      playUnlockChime();
    } else {
      playHintTick();
      onWordResult(cur.id, false);
      const nb = botScore + 60;
      setBotScore(nb);
      setRoundState('bot-won');
      if (nb - playerScore >= 150) {
        setEarlyDefeat(true);
      }
    }
  };

  const handleNext = () => {
    if (earlyDefeat || idx + 1 >= queue.length) {
      setPhase('ended');
      if (playerScore >= botScore) playCompleteChime();
      onFinishGame(playerScore, bestKey);
    } else {
      const next = idx + 1;
      setIdx(next);
      setBotPct(0);
      setPickedId(null);
      setRoundState('open');
      playAudio(queue[next].audio_word, queue[next].word);
    }
  };

  if (phase === 'ready') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>🐢⚔️</div>
        <h3 style={{ fontSize: 21, fontWeight: 800, marginTop: 8 }}>Đại Chiến Rùa Thần HSK</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
          Đấu tốc độ 10 vòng với <strong>Rùa Thần</strong>! Chọn đúng chữ Hán trước khi thanh suy nghĩ của Rùa Thần chạy hết để ăn tối đa 100 điểm/vòng. Nếu bị dẫn trước 150 điểm sẽ thua sớm!
        </p>
        <button className="btn btn-coral" style={{ marginTop: 18 }} onClick={startDuel}>
          <Play size={16} fill="currentColor" /> Khiêu chiến ngay!
        </button>
      </div>
    );
  }

  if (phase === 'ended') {
    const won = !earlyDefeat && playerScore > botScore;
    const draw = !earlyDefeat && playerScore === botScore;
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>{won ? '🏆' : draw ? '🤝' : '🐢'}</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>
          {won ? 'Bạn đã hạ gục Rùa Thần!' : draw ? 'Bất phân thắng bại!' : 'Rùa Thần đã thắng trận này!'}
        </h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Bạn: <strong style={{ color: 'var(--jade)' }}>{playerScore}</strong> — Rùa Thần:{' '}
          <strong style={{ color: 'var(--coral)' }}>{botScore}</strong>
        </p>
        <button className="btn btn-coral" style={{ marginTop: 18 }} onClick={startDuel}>
          <RotateCcw size={15} /> {won ? 'Đấu trận mới' : 'Báo thù ngay!'}
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Scoreboard */}
      <div className="boss-scoreboard">
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>BẠN</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--jade)' }}>{playerScore}</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 700 }}>Vòng {idx + 1} / {queue.length}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>VS</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>🐢 RÙA THẦN</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--coral)' }}>{botScore}</div>
        </div>
      </div>

      {/* Bot thinking bar */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
          <span>🐢 Rùa Thần đang suy nghĩ...</span>
          <span>{Math.round(botPct)}%</span>
        </div>
        <div className="streak-bar">
          <div
            style={{
              height: '100%',
              width: `${botPct}%`,
              background: botPct > 70 ? 'var(--coral)' : 'var(--amber)',
              transition: 'width 60ms linear',
            }}
          />
        </div>
      </div>

      {cur && (
        <div style={{ textAlign: 'center', padding: '8px 0' }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{cur.meaning}</div>
          {cur.am_han_viet && (
            <div style={{ fontSize: 12, color: 'var(--amber)', marginTop: 2 }}>
              Hán-Việt: {cur.am_han_viet}
            </div>
          )}
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 8 }}
            onClick={() => playAudio(cur.audio_word, cur.word)}
          >
            <Volume2 size={14} /> Nghe phát âm
          </button>
        </div>
      )}

      <div className="grid-2">
        {options.map((opt) => {
          const isAns = cur && opt.id === cur.id;
          const isPicked = pickedId === opt.id;
          let border = 'var(--border)';
          let bg = 'var(--bg-card)';
          if (roundState !== 'open') {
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
              disabled={roundState !== 'open'}
              style={{
                background: bg,
                border: `1.5px solid ${border}`,
                borderRadius: 12,
                padding: '14px 16px',
                textAlign: 'center',
              }}
            >
              <div className="hanzi" style={{ fontSize: 26, fontWeight: 700 }}>{opt.word}</div>
              {roundState !== 'open' && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {opt.word_pinyin}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {roundState !== 'open' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 6 }}>
          <span
            style={{
              fontWeight: 700,
              fontSize: 13,
              color: roundState === 'player-won' ? 'var(--jade)' : 'var(--coral)',
            }}
          >
            {roundState === 'player-won'
              ? '⚡ Bạn nhanh hơn Rùa Thần!'
              : earlyDefeat
              ? '🐢 Rùa Thần đã bỏ xa 150 điểm!'
              : '🐢 Rùa Thần ghi +60 điểm vòng này!'}
          </span>
          <button className="btn btn-coral" onClick={handleNext}>
            Tiếp tục / 继续 <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
};
