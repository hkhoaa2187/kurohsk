import React, { useMemo, useState } from 'react';
import { ArrowLeft, Gamepad2, Trophy } from 'lucide-react';
import { VocabItem } from '../types';
import { SentenceBuilderGame } from './games/SentenceBuilderGame';
import { MemoryMatchGame } from './games/MemoryMatchGame';
import { FallingCatchGame } from './games/FallingCatchGame';
import { TurtleBossGame } from './games/TurtleBossGame';
import { PinyinBlitzGame } from './games/PinyinBlitzGame';
import { BalloonPopGame } from './games/BalloonPopGame';
import { FishingGame } from './games/FishingGame';
import { SpeedRaceGame } from './games/SpeedRaceGame';
import { ContextFillGame } from './games/ContextFillGame';
import { ToneSortGame } from './games/ToneSortGame';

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
  | 'sentence-builder'
  | 'memory-match'
  | 'falling-catch'
  | 'turtle-boss'
  | 'pinyin-blitz'
  | 'balloon-pop'
  | 'fishing'
  | 'speed-race'
  | 'context-fill'
  | 'tone-sort';
type ScopeType = 'single' | 'cluster' | 'all-level';

const GAME_CATALOG: {
  id: HskGameId;
  icon: string;
  title: string;
  tag: string;
  desc: string;
  accent: string;
}[] = [
  {
    id: 'sentence-builder',
    icon: '🧩',
    title: 'Ráp Câu Nghe HSK',
    tag: 'Nghe & Ngữ pháp',
    desc: 'Nghe câu ví dụ bản ngữ và chạm đúng thứ tự các mảnh chữ Hán (kèm mảnh gây nhiễu). Sai 2 lần tự gợi ý Pinyin.',
    accent: 'var(--blue)',
  },
  {
    id: 'memory-match',
    icon: '🧠',
    title: 'Ghép Thẻ Trí Nhớ',
    tag: 'Nhớ mặt chữ',
    desc: 'Lật từng cặp thẻ chữ Hán ↔ nghĩa Việt. Ghép khớp tự phát audio bản ngữ và ghi nhớ vào SRS.',
    accent: 'var(--jade)',
  },
  {
    id: 'falling-catch',
    icon: '🍃',
    title: 'Bắt Chữ Rơi (3 Mạng)',
    tag: 'Phản xạ tốc độ',
    desc: 'Từng thẻ chữ Hán rơi từ trên xuống — bấm "Bắt ngay!" đúng lúc khớp nghĩa Việt. Bắt càng nhanh điểm càng cao!',
    accent: 'var(--amber)',
  },
  {
    id: 'turtle-boss',
    icon: '🐢',
    title: 'Đại Chiến Rùa Thần',
    tag: 'Đấu Boss Bot',
    desc: 'Đấu tốc độ 10 vòng với Rùa Thần HSK! Trả lời nhanh trước khi thanh suy nghĩ của Rùa Thần chạy hết.',
    accent: 'var(--coral)',
  },
  {
    id: 'pinyin-blitz',
    icon: '⚡',
    title: 'Phản Xạ Thanh Điệu Pinyin',
    tag: 'Nghe & Pinyin',
    desc: 'Nghe phát âm bản ngữ và chọn chuẩn xác Pinyin + thanh điệu để nhân điểm Combo x2, x3, x4.',
    accent: 'var(--amber)',
  },
  {
    id: 'balloon-pop',
    icon: '🎈',
    title: 'Bắn Bóng Bay Từ Vựng',
    tag: 'Nhận mặt chữ',
    desc: '4 quả bóng bay chữ Hán bay lơ lửng — bắn nổ đúng quả khớp nghĩa Việt (3 tim, thưởng điểm theo tim còn lại).',
    accent: 'var(--coral)',
  },
  {
    id: 'fishing',
    icon: '🎣',
    title: 'Câu Cá Từ Vựng',
    tag: 'Nghe & Chọn từ',
    desc: 'Thả cần câu trúng chú cá mang chữ Hán khớp với nghĩa Việt đang bơi qua lại dưới hồ, tích chuỗi điểm thưởng.',
    accent: 'var(--blue)',
  },
  {
    id: 'speed-race',
    icon: '🏎️',
    title: 'Đường Đua Tốc Độ HSK',
    tag: 'Đua xe vs Bot',
    desc: 'Trả lời đúng 10 câu từ vựng để lái xe mèo Kuro vượt Xe Đối Thủ về đích đầu tiên!',
    accent: 'var(--jade)',
  },
  {
    id: 'context-fill',
    icon: '💬',
    title: 'Điền Khuyết Ngữ Cảnh',
    tag: 'Đọc & Nghe câu',
    desc: 'Nghe câu ví dụ HSK bị khuyết 1 từ, bấm loa nhỏ nghe thử từng đáp án rồi chọn từ điền chính xác.',
    accent: 'var(--blue)',
  },
  {
    id: 'tone-sort',
    icon: '🐔',
    title: 'Phân Loại 4 Thanh Điệu',
    tag: 'Nghe thanh điệu',
    desc: 'Nghe phát âm từ HSK và đưa âm tiết đầu tiên vào đúng chuồng Thanh 1, Thanh 2, Thanh 3 hoặc Thanh 4.',
    accent: 'var(--amber)',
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
      ? `Ôn tổng HSK ${level}`
      : scope === 'cluster'
      ? `Cụm Bài ${Math.max(1, bai - 2)}–${bai}`
      : `Bài ${bai}`;

  const handleFinishGame = (score: number, bestKey: string) => {
    saveBestScore(bestKey, score);
    setBestTick((t) => t + 1);
    onGameBonusXp(20);
  };

  const activeMeta = GAME_CATALOG.find((g) => g.id === activeGame);

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Bar: HSK Level, Lesson & Scope */}
      <div className="lesson-bar" style={{ marginBottom: 0 }}>
        <div className="breadcrumb" style={{ flexWrap: 'wrap', gap: 8 }}>
          {activeGame && (
            <button className="btn btn-ghost btn-sm" onClick={() => setActiveGame(null)}>
              <ArrowLeft size={14} /> Chọn Game khác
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
            Riêng Bài {bai}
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
            <div style={{ fontWeight: 800, fontSize: 18 }}>
              {activeMeta.icon} {activeMeta.title} ·{' '}
              <span style={{ color: 'var(--amber)' }}>HSK {level} ({scopeLabel})</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Trophy size={14} color="var(--amber)" />
              Kỷ lục HSK {level}:{' '}
              <strong style={{ color: 'var(--text)' }}>
                {getBestScore(`kurohsk_best_${activeGame}_hsk${level}`)} điểm
              </strong>
            </div>
          </div>

          {activeGame === 'sentence-builder' && (
            <SentenceBuilderGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={`kurohsk_best_sentence-builder_hsk${level}`}
            />
          )}
          {activeGame === 'memory-match' && (
            <MemoryMatchGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={`kurohsk_best_memory-match_hsk${level}`}
            />
          )}
          {activeGame === 'falling-catch' && (
            <FallingCatchGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={`kurohsk_best_falling-catch_hsk${level}`}
            />
          )}
          {activeGame === 'turtle-boss' && (
            <TurtleBossGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={`kurohsk_best_turtle-boss_hsk${level}`}
              prevBest={getBestScore(`kurohsk_best_turtle-boss_hsk${level}`)}
              onBackToHub={() => setActiveGame(null)}
            />
          )}
          {activeGame === 'pinyin-blitz' && (
            <PinyinBlitzGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={`kurohsk_best_pinyin-blitz_hsk${level}`}
            />
          )}
          {activeGame === 'balloon-pop' && (
            <BalloonPopGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              allLevelWords={allLevelWords}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={`kurohsk_best_balloon-pop_hsk${level}`}
              prevBest={getBestScore(`kurohsk_best_balloon-pop_hsk${level}`)}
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
              bestKey={`kurohsk_best_fishing_hsk${level}`}
              prevBest={getBestScore(`kurohsk_best_fishing_hsk${level}`)}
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
              bestKey={`kurohsk_best_speed-race_hsk${level}`}
              prevBest={getBestScore(`kurohsk_best_speed-race_hsk${level}`)}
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
              bestKey={`kurohsk_best_context-fill_hsk${level}`}
            />
          )}
          {activeGame === 'tone-sort' && (
            <ToneSortGame
              key={`${level}-${bai}-${scope}`}
              words={activePool}
              onWordResult={onWordResult}
              onFinishGame={handleFinishGame}
              bestKey={`kurohsk_best_tone-sort_hsk${level}`}
            />
          )}
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Gamepad2 size={20} color="var(--coral)" />
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                Đấu Trường Game HSK {level} (10 Trò Chơi · {scopeLabel} · {activePool.length} từ)
              </h2>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              10 chế độ trò chơi tương tác thiết kế riêng cho kho 4,757 từ vựng &amp; 9,514 audio HSK 1–6. Chơi xong tự cộng XP, giữ Streak và cập nhật lịch ôn SRS!
            </p>
          </div>

          <div className="games-grid" data-best-tick={bestTick}>
            {GAME_CATALOG.map((g) => {
              const best = getBestScore(`kurohsk_best_${g.id}_hsk${level}`);
              return (
                <button
                  key={g.id}
                  className="game-hub-card"
                  onClick={() => setActiveGame(g.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span className="game-hub-icon">{g.icon}</span>
                    {best > 0 && (
                      <span className="game-hub-mode">
                        <Trophy size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> {best}
                      </span>
                    )}
                  </div>
                  <div className="game-hub-title" style={{ fontSize: 16, marginTop: 4 }}>
                    {g.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {g.desc}
                  </div>
                  <div className="game-hub-tags">
                    <span className="game-hub-tag">{g.tag}</span>
                    <span className="game-hub-mode">HSK {level}</span>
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
