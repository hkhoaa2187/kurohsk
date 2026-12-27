import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  Brain,
  Fish,
  Flame,
  Gamepad2,
  Gauge,
  Layers,
  MessageCircle,
  Puzzle,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { VocabItem } from '../types';
import { SentenceBuilderGame } from './games/SentenceBuilderGame';
import { MemoryMatchGame } from './games/MemoryMatchGame';
import { FallingCatchGame } from './games/FallingCatchGame';
import { TurtleBossGame } from './games/TurtleBossGame';
import { BalloonPopGame } from './games/BalloonPopGame';
import { FishingGame } from './games/FishingGame';
import { SpeedRaceGame } from './games/SpeedRaceGame';
import { ContextFillGame } from './games/ContextFillGame';
import { ToneWaveGame } from './games/ToneWaveGame';

interface Props {
  level: number;
  bai: number;
  lessons: number[];
  lessonWords: VocabItem[];
  allLevelWords: VocabItem[];
  onChangeLesson: (bai: number) => void;
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onGameBonusXp: (xp: number) => void;
}

type HskGameId =
  | 'balloon-pop'
  | 'fishing'
  | 'speed-race'
  | 'turtle-boss'
  | 'context-fill'
  | 'tone-wave'
  | 'memory-match'
  | 'sentence-builder'
  | 'falling-catch';

type ScopeType = 'single' | 'cluster' | 'all-level';

const GAME_CATALOG: {
  id: HskGameId;
  title: string;
  tag: string;
  desc: string;
  color: string;
  bg: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'balloon-pop',
    title: 'Bắn Bóng Bay Bầu Trời',
    tag: 'Nhận mặt chữ',
    desc: 'Bắn nổ đúng bóng bay chữ Hán đang trôi trên bầu trời hoàng hôn. Hỗ trợ phím 1–4 & chuỗi Combo.',
    color: '#e25555',
    bg: 'rgba(226, 85, 85, 0.14)',
    icon: <Sparkles size={22} />,
  },
  {
    id: 'fishing',
    title: 'Câu Cá Đại Dương',
    tag: 'Nghe & Chọn từ',
    desc: 'Thả dây câu từ thuyền mèo Kuro để kéo đúng chú cá chữ Hán đang bơi dưới lòng biển sâu.',
    color: '#06b6d4',
    bg: 'rgba(6, 182, 212, 0.14)',
    icon: <Fish size={22} />,
  },
  {
    id: 'speed-race',
    title: 'Đường Đua Nitro HSK',
    tag: 'Đua xe vs Bot',
    desc: 'Trả lời nhanh dưới 2 giây để kích hoạt lửa Turbo Boost, lái xe mèo Kuro vượt Bot về đích!',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.14)',
    icon: <Gauge size={22} />,
  },
  {
    id: 'turtle-boss',
    title: 'Đại Chiến Boss Rùa Thần',
    tag: 'Đấu Boss RPG',
    desc: 'Chiến binh Kuro đấu phép cùng Boss Rùa Thần! Ra đòn chuẩn trước khi Boss tụ đầy thanh tấn công.',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.14)',
    icon: <Shield size={22} />,
  },
  {
    id: 'context-fill',
    title: 'Điền Khuyết Hội Thoại',
    tag: 'WeChat Style',
    desc: 'Khung chat đối thoại sinh động — nghe thử từng chip từ vựng 3D rồi ghép đúng vào chỗ trống.',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.14)',
    icon: <MessageCircle size={22} />,
  },
  {
    id: 'tone-wave',
    title: 'Bắt Sóng Thanh Điệu',
    tag: '2 chế độ · Pinyin',
    desc: 'Nghe sóng âm lan tỏa & đoán đúng 4 đường cong Thanh điệu SVG hoặc chọn nhanh Pinyin chuẩn.',
    color: '#8b5cf6',
    bg: 'rgba(139, 92, 246, 0.14)',
    icon: <AudioLines size={22} />,
  },
  {
    id: 'memory-match',
    title: 'Ghép Thẻ Trí Nhớ 3D',
    tag: 'Lật thẻ 3D',
    desc: 'Lật thẻ 3D mượt mà ghép cặp chữ Hán ↔ nghĩa Việt, tự đọc phát âm bản ngữ khi khớp cặp.',
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.14)',
    icon: <Brain size={22} />,
  },
  {
    id: 'sentence-builder',
    title: 'Ráp Câu Nghe HSK',
    tag: 'Ngữ pháp 3D',
    desc: 'Nghe câu ví dụ bản ngữ và chạm các viên gạch chữ Hán 3D kiểu Duolingo để ráp lại câu hoàn chỉnh.',
    color: '#ec4899',
    bg: 'rgba(236, 72, 153, 0.14)',
    icon: <Puzzle size={22} />,
  },
  {
    id: 'falling-catch',
    title: 'Bắt Chữ Rơi (4 Làn)',
    tag: 'Arcade Rhythm',
    desc: 'Chạm trực tiếp chữ Hán đúng đang rơi trên 4 làn sao đêm (hoặc phím 1–4) trước khi chạm vạch laser!',
    color: '#f97316',
    bg: 'rgba(249, 115, 22, 0.14)',
    icon: <Layers size={22} />,
  },
];

function getBestScore(key: string): number {
  try {
    return Number(localStorage.getItem(key) || '0') || 0;
  } catch {
    return 0;
  }
}

function saveBestScore(key: string, score: number): number {
  const prev = getBestScore(key);
  const best = Math.max(prev, score);
  try {
    localStorage.setItem(key, String(best));
  } catch {}
  return best;
}

export const GamesHub: React.FC<Props> = ({
  level,
  bai,
  lessons,
  lessonWords,
  allLevelWords,
  onChangeLesson,
  onWordResult,
  onGameBonusXp,
}) => {
  const [activeGame, setActiveGame] = useState<HskGameId | null>(null);
  const [scope, setScope] = useState<ScopeType>('single');
  const [bestTick, setBestTick] = useState(0);

  const activePool = useMemo(() => {
    if (scope === 'all-level') return allLevelWords;
    if (scope === 'cluster') {
      const start = Math.max(1, bai - 2);
      return allLevelWords.filter((w) => w.bai >= start && w.bai <= bai);
    }
    return lessonWords.length >= 4 ? lessonWords : allLevelWords.slice(0, 12);
  }, [scope, lessonWords, allLevelWords, bai]);

  const scopeLabel =
    scope === 'all-level'
      ? `Tổng HSK ${level}`
      : scope === 'cluster'
      ? `Bài ${Math.max(1, bai - 2)}–${bai}`
      : `Bài ${bai}`;

  const handleFinishGame = (score: number, bestKey: string) => {
    saveBestScore(bestKey, score);
    setBestTick((t) => t + 1);
    onGameBonusXp(20);
  };

  const activeMeta = GAME_CATALOG.find((g) => g.id === activeGame);
  const bestKeyFor = (id: HskGameId) => `kurohsk_best_${id}_hsk${level}`;

  return (
    <div style={{ maxWidth: 1020, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Bar: HSK Level, Lesson & Scope */}
      <div className="lesson-bar" style={{ marginBottom: 0 }}>
        <div className="breadcrumb" style={{ flexWrap: 'wrap', gap: 8 }}>
          {activeGame && (
            <button className="btn btn-ghost btn-sm" onClick={() => setActiveGame(null)}>
              <ArrowLeft size={14} /> Đấu trường
            </button>
          )}
          <span style={{ fontWeight: 700, color: 'var(--text)' }}>HSK {level}</span>
          <span>›</span>
          <select
            className="lesson-select"
            value={bai}
            onChange={(e) => onChangeLesson(Number(e.target.value))}
          >
            {lessons.map((b) => (
              <option key={b} value={b}>
                Bài {b}
              </option>
            ))}
          </select>
        </div>

        <div className="level-pills">
          <button
            className={`level-pill ${scope === 'single' ? 'active' : ''}`}
            onClick={() => setScope('single')}
          >
            Bài {bai}
          </button>
          <button
            className={`level-pill ${scope === 'cluster' ? 'active' : ''}`}
            onClick={() => setScope('cluster')}
          >
            Cụm 3 bài
          </button>
          <button
            className={`level-pill ${scope === 'all-level' ? 'active' : ''}`}
            onClick={() => setScope('all-level')}
          >
            Tổng HSK {level}
          </button>
        </div>
      </div>

      {activeGame && activeMeta ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                className="lobby-icon-badge"
                style={{ width: 34, height: 34, color: activeMeta.color, background: activeMeta.bg }}
              >
                {activeMeta.icon}
              </span>
              <div style={{ fontWeight: 800, fontSize: 18 }}>
                {activeMeta.title} ·{' '}
                <span style={{ color: 'var(--amber)' }}>HSK {level} ({scopeLabel})</span>
              </div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Trophy size={14} color="var(--amber)" />
              Kỷ lục HSK {level}:{' '}
              <strong style={{ color: 'var(--text)' }}>
                {getBestScore(bestKeyFor(activeGame))} điểm
              </strong>
            </div>
          </div>

          {activeGame === 'balloon-pop' && (
            <BalloonPopGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('balloon-pop')}
              prevBest={getBestScore(bestKeyFor('balloon-pop'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'fishing' && (
            <FishingGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('fishing')}
              prevBest={getBestScore(bestKeyFor('fishing'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'speed-race' && (
            <SpeedRaceGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('speed-race')}
              prevBest={getBestScore(bestKeyFor('speed-race'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'turtle-boss' && (
            <TurtleBossGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('turtle-boss')}
              prevBest={getBestScore(bestKeyFor('turtle-boss'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'context-fill' && (
            <ContextFillGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('context-fill')}
              prevBest={getBestScore(bestKeyFor('context-fill'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'tone-wave' && (
            <ToneWaveGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('tone-wave')}
              prevBest={getBestScore(bestKeyFor('tone-wave'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'memory-match' && (
            <MemoryMatchGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('memory-match')}
              prevBest={getBestScore(bestKeyFor('memory-match'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'sentence-builder' && (
            <SentenceBuilderGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('sentence-builder')}
              prevBest={getBestScore(bestKeyFor('sentence-builder'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'falling-catch' && (
            <FallingCatchGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={bestKeyFor('falling-catch')}
              prevBest={getBestScore(bestKeyFor('falling-catch'))}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Gamepad2 size={20} color="var(--coral)" />
                  <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                    Đấu Trường Game HSK {level} ({scopeLabel} · {activePool.length} từ)
                  </h2>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  9 trò chơi tương tác đồng bộ trực tiếp với kho 4,757 từ vựng &amp; 9,514 audio HSK 1–6 — hỗ trợ phím tắt 1–4, hiệu ứng SFX và tự cập nhật SRS.
                </p>
              </div>
              <span className="hud-round-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Flame size={13} color="var(--amber)" /> +20 XP / ván
              </span>
            </div>
          </div>

          <div className="lobby-games-grid" data-best-tick={bestTick}>
            {GAME_CATALOG.map((g) => {
              const best = getBestScore(bestKeyFor(g.id));
              return (
                <button
                  key={g.id}
                  type="button"
                  className="lobby-game-card"
                  onClick={() => setActiveGame(g.id)}
                >
                  <div className="lobby-card-top">
                    <span
                      className="lobby-icon-badge"
                      style={{ color: g.color, background: g.bg }}
                    >
                      {g.icon}
                    </span>
                    {best > 0 ? (
                      <span className="lobby-best-pill">
                        <Trophy size={12} /> {best}
                      </span>
                    ) : (
                      <span className="game-hub-tag">{g.tag}</span>
                    )}
                  </div>
                  <div className="lobby-card-title">{g.title}</div>
                  <div className="lobby-card-desc">{g.desc}</div>
                  <div className="lobby-card-footer">
                    <span className="game-hub-tag">{g.tag}</span>
                    <span className="lobby-play-cue" style={{ color: g.color }}>
                      Chơi ngay →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
