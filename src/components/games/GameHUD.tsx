import React, { useState } from 'react';
import { Flame, Heart, Volume2, VolumeX, Zap } from 'lucide-react';
import { getSfxEnabled, saveSfxEnabled } from '../../lib/sfx';

interface Props {
  current: number;
  total: number;
  score: number;
  combo: number;
  hearts?: number;
  maxHearts?: number;
  lostHeartTick?: number;
  extraLabel?: string;
}

export const GameHUD: React.FC<Props> = ({
  current,
  total,
  score,
  combo,
  hearts,
  maxHearts = 3,
  lostHeartTick = 0,
  extraLabel,
}) => {
  const [sfxOn, setSfxOn] = useState<boolean>(() => getSfxEnabled());
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;

  const toggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    saveSfxEnabled(next);
  };

  return (
    <div className="game-hud">
      <div className="game-hud-top">
        <div className="game-hud-left">
          {hearts !== undefined && (
            <div key={lostHeartTick} className={`hud-hearts ${lostHeartTick > 0 ? 'heart-shake' : ''}`}>
              {Array.from({ length: maxHearts }).map((_, i) => (
                <Heart
                  key={i}
                  size={18}
                  fill={i < hearts ? 'var(--coral)' : 'none'}
                  color={i < hearts ? 'var(--coral)' : 'var(--text-muted)'}
                />
              ))}
            </div>
          )}
          <span className="hud-round-pill">
            {extraLabel || `Câu ${Math.min(current + 1, total)} / ${total}`}
          </span>
        </div>

        <div className="game-hud-right">
          {combo >= 2 && (
            <span
              key={combo}
              className={`hud-combo-badge ${combo >= 5 ? 'fever' : ''}`}
            >
              {combo >= 5 ? (
                <>
                  <Zap size={13} fill="currentColor" /> FEVER x{combo}!
                </>
              ) : (
                <>
                  <Flame size={13} fill="currentColor" /> x{combo}
                </>
              )}
            </span>
          )}

          <div className="hud-score-pill">
            <strong>{score}</strong> <span>điểm</span>
          </div>

          <button
            type="button"
            className="icon-btn"
            style={{ width: 32, height: 32 }}
            onClick={toggleSfx}
            title={sfxOn ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
            aria-label="Bật tắt âm thanh game"
          >
            {sfxOn ? <Volume2 size={15} color="var(--jade)" /> : <VolumeX size={15} />}
          </button>
        </div>
      </div>

      {/* Glowing Energy Progress Bar */}
      <div className="hud-energy-track">
        <div className="hud-energy-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};
