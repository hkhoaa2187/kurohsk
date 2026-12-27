import React, { useEffect, useState } from 'react';
import { ArrowLeft, Flame, RotateCcw, Sparkles, Star, Trophy } from 'lucide-react';

interface Props {
  title: string;
  won: boolean;
  score: number;
  prevBest: number;
  maxCombo: number;
  stars: 1 | 2 | 3;
  xpEarned?: number;
  subtitle?: string;
  onReplay: () => void;
  onBackToHub?: () => void;
}

export const GameResultModal: React.FC<Props> = ({
  title,
  won,
  score,
  prevBest,
  maxCombo,
  stars,
  xpEarned = 20,
  subtitle,
  onReplay,
  onBackToHub,
}) => {
  const [displayScore, setDisplayScore] = useState(0);
  const isNewBest = score > 0 && score > prevBest;

  useEffect(() => {
    const start = performance.now();
    const dur = 680;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(score * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  return (
    <div className="card game-result-card">
      {/* Confetti burst on win */}
      {won && (
        <div className="confetti-layer" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              className="confetti-dot"
              style={{
                left: `${8 + i * 7.8}%`,
                animationDelay: `${(i % 4) * 0.08}s`,
                background: ['#e26d6d', '#f5a623', '#52c48a', '#5aa3f0'][i % 4],
              }}
            />
          ))}
        </div>
      )}

      {/* 1–3 Animated Stars */}
      <div className="result-stars-row">
        {[1, 2, 3].map((n) => {
          const lit = won ? n <= stars : n === 1 && score > 0;
          return (
            <Star
              key={n}
              size={n === 2 ? 44 : 34}
              fill={lit ? '#f5a623' : 'none'}
              color={lit ? '#f5a623' : 'var(--border)'}
              className={lit ? 'result-star-pop' : ''}
              style={{ animationDelay: `${n * 0.12}s` }}
            />
          );
        })}
      </div>

      {isNewBest && (
        <div className="new-best-badge">
          <Trophy size={13} /> NEW BEST!
        </div>
      )}

      <h3 style={{ fontSize: 23, fontWeight: 800, marginTop: 8 }}>{title}</h3>
      {subtitle && (
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>{subtitle}</p>
      )}

      <div className="result-score-big">{displayScore}</div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: -4 }}>TỔNG ĐIỂM</div>

      <div className="result-stats-strip">
        <div className="result-stat-chip">
          <Flame size={15} color="var(--amber)" />
          <span>
            Combo max: <strong>x{maxCombo}</strong>
          </span>
        </div>
        <div className="result-stat-chip">
          <Sparkles size={15} color="var(--jade)" />
          <span>
            Nhận thưởng: <strong style={{ color: 'var(--jade)' }}>+{xpEarned} XP</strong>
          </span>
        </div>
      </div>

      <div className="result-actions-row">
        {onBackToHub && (
          <button type="button" className="btn-3d btn-3d-ghost" onClick={onBackToHub}>
            <ArrowLeft size={16} /> Đổi Game khác
          </button>
        )}
        <button type="button" className="btn-3d btn-3d-coral" onClick={onReplay}>
          <RotateCcw size={16} /> Chơi lại
        </button>
      </div>
    </div>
  );
};

/** Reusable floating "+100" score pop + mini confetti burst */
export const ScorePopOverlay: React.FC<{ pop: { key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null }> = ({ pop }) => {
  if (!pop) return null;
  return (
    <div key={pop.key} className={`game-score-float tone-${pop.tone || 'jade'}`} aria-live="polite">
      {pop.text}
    </div>
  );
};
