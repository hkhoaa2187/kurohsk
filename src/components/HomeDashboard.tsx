import React from 'react';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  Flame,
  Headphones,
  Play,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { HskMeta, LessonProgress, NavSection, StudyPath, UserStats } from '../types';
import { KuroLogo, KuroMood } from './KuroLogo';
import { ActivityHeatmap } from './ActivityHeatmap';

interface Props {
  level: number;
  bai: number;
  meta: HskMeta | null;
  stats: UserStats;
  knownCount: number;
  dueSrsCount: number;
  lessonProgressMap: Record<string, LessonProgress>;
  activityLog: Record<string, number>;
  onSelectLevel: (lv: number) => void;
  onSelectLessonAndGo: (bai: number, section: NavSection) => void;
  onNavigate: (section: NavSection) => void;
  onSelectStudyPath: (path: StudyPath) => void;
  onOpenDailyMix: () => void;
  onBuyFreeze: () => { ok: boolean; msg: string };
}

export const HomeDashboard: React.FC<Props> = ({
  level,
  bai,
  meta,
  stats,
  knownCount,
  dueSrsCount,
  lessonProgressMap,
  activityLog,
  onSelectLevel,
  onSelectLessonAndGo,
  onNavigate,
  onSelectStudyPath,
  onOpenDailyMix,
  onBuyFreeze,
}) => {
  const lvInfo = meta?.levels[String(level)];
  const lessons = lvInfo?.lessons || [];
  const goalPct = Math.min(100, Math.round((stats.todayCount / stats.dailyGoal) * 100));

  const curLessonCount = lvInfo?.lessonCounts[String(bai)] || 0;
  const curLessonDone = lessonProgressMap[`${level}-${bai}`]?.dictationCompletedIds?.length || 0;
  const kuroMood: KuroMood =
    curLessonCount > 0 && curLessonDone >= curLessonCount
      ? 'graduate'
      : goalPct >= 100
      ? 'happy'
      : stats.todayCount === 0 && stats.streak > 0
      ? 'sleepy'
      : 'normal';

  const kuroStatusText =
    kuroMood === 'graduate'
      ? `🎓 Kuro chúc mừng bạn đã hoàn thành 100% Bài ${bai}!`
      : kuroMood === 'happy'
      ? '😺 Kuro đang rất vui vì bạn đã đạt mục tiêu hôm nay!'
      : kuroMood === 'sleepy'
      ? '😴 Kuro hơi buồn ngủ — học 5 phút để giữ chuỗi Streak nhé!'
      : '🎧 Kuro sẵn sàng đồng hành luyện Nghe Chép cùng bạn!';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 1180, margin: '0 auto' }}>
      {/* Hero Banner */}
      <div
        className="card"
        style={{
          background:
            'linear-gradient(135deg, rgba(226,109,109,0.16), rgba(245,166,35,0.12) 60%, var(--bg-surface))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <KuroLogo size={64} withHeadphones mood={kuroMood} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--amber)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              KuroHSK · Lộ trình 5 bước · 4,757 từ &amp; 9,514 audio bản ngữ
            </div>
            <h1 style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
              Tiếp tục HSK {level} · Bài {bai}
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, maxWidth: 580 }}>
              {kuroStatusText}
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <button className="btn btn-jade" onClick={onOpenDailyMix}>
                <Zap size={16} /> Phiên học hôm nay (5 phút)
              </button>
              <button
                className="btn btn-coral"
                onClick={() => onSelectLessonAndGo(bai, 'listening')}
              >
                <Headphones size={16} /> Vào phòng Nghe Chép (Bài {bai})
              </button>
              <button
                className="btn btn-amber"
                onClick={() => onSelectLessonAndGo(bai, 'vocabulary')}
              >
                <BookOpen size={16} /> Học Flashcard Bài {bai}
              </button>
              {dueSrsCount > 0 && (
                <button className="btn btn-ghost" onClick={() => onNavigate('review')}>
                  <Brain size={16} /> Ôn SRS ({dueSrsCount} từ)
                </button>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 96, textAlign: 'center', padding: '6px 10px' }}>
            <Flame size={22} color="var(--amber)" style={{ margin: '0 auto 4px' }} />
            <div style={{ fontSize: 22, fontWeight: 800 }}>{stats.streak}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Ngày Streak</div>
          </div>
          <div style={{ minWidth: 96, textAlign: 'center', padding: '6px 10px', borderLeft: '1px solid var(--border)' }}>
            <Target size={22} color="var(--coral)" style={{ margin: '0 auto 4px' }} />
            <div style={{ fontSize: 22, fontWeight: 800 }}>{goalPct}%</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {stats.todayCount}/{stats.dailyGoal} hôm nay
            </div>
          </div>
          <div style={{ minWidth: 96, textAlign: 'center', padding: '6px 10px', borderLeft: '1px solid var(--border)' }}>
            <Sparkles size={22} color="var(--jade)" style={{ margin: '0 auto 4px' }} />
            <div style={{ fontSize: 22, fontWeight: 800 }}>{knownCount}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Từ đã thuộc</div>
          </div>
        </div>
      </div>

      {/* Activity Heatmap, Shareable Card & Streak Freeze */}
      <ActivityHeatmap
        activityLog={activityLog}
        stats={stats}
        knownCount={knownCount}
        lessonProgressMap={lessonProgressMap}
        onBuyFreeze={onBuyFreeze}
      />

      {/* Self-Regulated Stratified Study Paths (Busy vs Deep Learner) */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              🧭 Chọn lộ trình phù hợp với quỹ thời gian của bạn
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Lựa chọn được lưu lại để tự điều chỉnh mục tiêu hằng ngày và hỗ trợ giáo viên theo dõi.
            </div>
          </div>
          {stats.studyPath && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: 99,
                background: stats.studyPath === 'busy' ? 'var(--amber-soft)' : 'var(--jade-soft)',
                color: stats.studyPath === 'busy' ? 'var(--amber)' : 'var(--jade)',
              }}
            >
              Đang chọn: {stats.studyPath === 'busy' ? '⚡ Tiết kiệm sức (10 từ/ngày)' : '🎯 Học chắc đi xa (25 từ/ngày)'}
            </span>
          )}
        </div>
        <div className="grid-2">
          <button
            onClick={() => onSelectStudyPath('busy')}
            style={{
              background: stats.studyPath === 'busy' ? 'var(--amber-soft)' : 'var(--bg-card)',
              border: `1.5px solid ${stats.studyPath === 'busy' ? 'var(--amber)' : 'var(--border)'}`,
              borderRadius: 12,
              padding: 14,
              textAlign: 'left',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--amber)' }}>
              ⚡ Lộ trình Tiết kiệm sức · Người bận rộn (省力)
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
              Dành cho người đi làm, mẹ bỉm chỉ có vài phút rảnh: mục tiêu nhẹ <strong>10 từ/ngày</strong>, ưu tiên nghe &amp; nhại theo Video bài khóa + Ôn SRS ngắn để duy trì lặp lại ngắt quãng.
            </div>
          </button>
          <button
            onClick={() => onSelectStudyPath('deep')}
            style={{
              background: stats.studyPath === 'deep' ? 'var(--jade-soft)' : 'var(--bg-card)',
              border: `1.5px solid ${stats.studyPath === 'deep' ? 'var(--jade)' : 'var(--border)'}`,
              borderRadius: 12,
              padding: 14,
              textAlign: 'left',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--jade)' }}>
              🎯 Lộ trình Học chắc · Thi HSK &amp; Đi xa (扎实)
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
              Dành cho người muốn nắm vững ngữ pháp, đi thi HSK: mục tiêu <strong>25 từ/ngày</strong>, học đủ Flashcard ẩn Pinyin → Nghe chép Hard → Gõ chữ Hán mở khóa ví dụ → Ôn tổng hợp nhiều bài.
            </div>
          </button>
        </div>
      </div>

      {/* 5-Step Recommended Study Method per Lesson */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>
          🎯 Phương pháp học 1 bài hiệu quả (5 bước)
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          {[
            {
              step: 'Bước 1',
              title: 'Nạp từ & Hán-Việt',
              desc: 'Lướt Flashcard, nghe audio từ + ví dụ, nhớ âm Hán-Việt để đoán nghĩa nhanh.',
              action: () => onNavigate('vocabulary'),
              color: 'var(--blue)',
            },
            {
              step: 'Bước 2',
              title: 'Nghe chép Easy → Hard',
              desc: 'Chép chính tả toàn bộ câu ví dụ trong bài theo 3 mức: Easy (có Pinyin) → Hard (ẩn hết).',
              action: () => onNavigate('listening'),
              color: 'var(--coral)',
            },
            {
              step: 'Bước 3',
              title: 'Phản xạ Quiz & Gõ chữ',
              desc: 'Trộn câu hỏi Hán↔Việt & Nghe chọn đáp án để kiểm tra độ nhớ tức thì.',
              action: () => onNavigate('practice'),
              color: 'var(--amber)',
            },
            {
              step: 'Bước 4',
              title: 'Xem bài khóa YouTube',
              desc: 'Nghe ngữ cảnh hội thoại thật của giáo trình HSK 3–5 để luyện nối âm.',
              action: () => onNavigate('playlists'),
              color: 'var(--coral)',
            },
            {
              step: 'Bước 5',
              title: 'SRS ngắt quãng',
              desc: 'Ôn lại đúng lúc sắp quên theo chu kỳ 1 → 2 → 4 → 8 → 16 ngày.',
              action: () => onNavigate('review'),
              color: 'var(--jade)',
            },
          ].map((s) => (
            <button
              key={s.step}
              onClick={s.action}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 12,
                textAlign: 'left',
                transition: 'border-color 0.15s',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, color: s.color }}>{s.step}</div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>{s.title}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                {s.desc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Level Overview + Lesson Grid (flat section container to avoid nested cards) */}
      <section style={{ paddingTop: 4 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>
              Danh sách bài học · HSK {level} ({lvInfo?.totalWords || 0} từ · {lessons.length} bài)
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Chọn một bài để bắt đầu học từ vựng hoặc luyện nghe chép chính tả ngay
            </div>
          </div>

          <div className="level-pills">
            {[1, 2, 3, 4, 5, 6].map((lv) => (
              <button
                key={lv}
                className={`level-pill ${level === lv ? 'active' : ''}`}
                onClick={() => onSelectLevel(lv)}
              >
                HSK {lv}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: 10,
          }}
        >
          {lessons.map((b) => {
            const count = lvInfo?.lessonCounts[String(b)] || 0;
            const prog = lessonProgressMap[`${level}-${b}`];
            const dictCount = prog?.dictationCompletedIds?.length || 0;
            const pct = count ? Math.round((dictCount / count) * 100) : 0;
            const isCurrent = b === bai;

            return (
              <div
                key={b}
                style={{
                  background: 'var(--bg-card)',
                  border: `1.5px solid ${
                    isCurrent ? 'var(--coral)' : pct === 100 ? 'var(--jade)' : 'var(--border)'
                  }`,
                  borderRadius: 12,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>Bài {b}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{count} từ</span>
                </div>
                <div className="streak-bar">
                  <div className="streak-fill" style={{ width: `${pct}%` }} />
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                  <button
                    className="btn btn-coral btn-sm"
                    style={{ flex: 1, padding: '6px 8px' }}
                    onClick={() => onSelectLessonAndGo(b, 'listening')}
                  >
                    <Headphones size={12} /> Nghe
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ flex: 1, padding: '6px 8px' }}
                    onClick={() => onSelectLessonAndGo(b, 'vocabulary')}
                  >
                    <BookOpen size={12} /> Từ vựng
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
