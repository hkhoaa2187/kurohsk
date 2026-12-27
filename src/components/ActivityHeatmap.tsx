import React, { useMemo, useState } from 'react';
import { Download, Shield, Sparkles } from 'lucide-react';
import { addDays, todayStr } from '../lib/storage';
import { LessonProgress, UserStats } from '../types';

interface Props {
  activityLog: Record<string, number>;
  stats: UserStats;
  knownCount: number;
  lessonProgressMap: Record<string, LessonProgress>;
  onBuyFreeze: () => { ok: boolean; msg: string };
}

export const ActivityHeatmap: React.FC<Props> = ({
  activityLog,
  stats,
  knownCount,
  lessonProgressMap,
  onBuyFreeze,
}) => {
  const [toast, setToast] = useState<string | null>(null);
  const today = todayStr();

  // Build 12 weeks (84 days) ending today
  const days = useMemo(() => {
    const arr: { date: string; count: number }[] = [];
    for (let i = 83; i >= 0; i--) {
      const d = addDays(today, -i);
      arr.push({ date: d, count: activityLog[d] || 0 });
    }
    return arr;
  }, [activityLog, today]);

  const totalDictated = useMemo(() => {
    return Object.values(lessonProgressMap).reduce(
      (sum, p) => sum + (p.dictationCompletedIds?.length || 0),
      0
    );
  }, [lessonProgressMap]);

  const activeDaysLast30 = useMemo(() => {
    let cnt = 0;
    for (let i = 0; i < 30; i++) {
      if ((activityLog[addDays(today, -i)] || 0) > 0) cnt++;
    }
    return cnt;
  }, [activityLog, today]);

  const getCellColor = (count: number) => {
    if (count <= 0) return 'var(--bg-input)';
    if (count < 5) return 'rgba(82, 196, 138, 0.3)';
    if (count < 15) return 'rgba(82, 196, 138, 0.58)';
    if (count < 30) return 'rgba(82, 196, 138, 0.82)';
    return '#52c48a';
  };

  const handleBuyFreeze = () => {
    const res = onBuyFreeze();
    setToast(res.msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleDownloadShareCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 500;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 960, 500);
    bg.addColorStop(0, '#1e1918');
    bg.addColorStop(0.55, '#2a1f1e');
    bg.addColorStop(1, '#1a1514');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 500);

    // Accent glow circle
    const glow = ctx.createRadialGradient(820, 90, 20, 820, 90, 240);
    glow.addColorStop(0, 'rgba(226,109,109,0.28)');
    glow.addColorStop(1, 'rgba(226,109,109,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 960, 500);

    // Border frame
    ctx.strokeStyle = 'rgba(245, 166, 35, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 912, 452);

    // Title & Brand
    ctx.fillStyle = '#F5A623';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('KUROHSK · HỌC TIẾNG TRUNG HSK 1–6 & NGHE CHÉP CHÍNH TẢ', 56, 76);

    ctx.fillStyle = '#F3ECE9';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText('Báo Cáo Tiến Độ Học Tập', 56, 126);

    ctx.fillStyle = '#A89F9D';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Ngày ${today} · kurohsk.vercel.app`, 56, 158);

    // 4 Stat Boxes
    const boxes = [
      { label: 'CHUỖI STREAK', value: `${stats.streak} ngày`, color: '#F5A623' },
      { label: 'TỪ ĐÃ THUỘC', value: `${knownCount} từ`, color: '#52C48A' },
      { label: 'CÂU ĐÃ CHÉP', value: `${totalDictated} câu`, color: '#E26D6D' },
      { label: 'TỔNG ĐIỂM XP', value: `${stats.totalXP} XP`, color: '#60A5FA' },
    ];
    boxes.forEach((b, idx) => {
      const x = 56 + idx * 216;
      const y = 194;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x, y, 200, 108);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, 200, 108);

      ctx.fillStyle = '#A89F9D';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(b.label, x + 18, y + 34);

      ctx.fillStyle = b.color;
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(b.value, x + 18, y + 78);
    });

    // Mini 12-week heatmap
    ctx.fillStyle = '#A89F9D';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`LỊCH NHIỆT 12 TUẦN GẦN NHẤT (${activeDaysLast30}/30 ngày hoạt động tháng này)`, 56, 344);

    const cols = 28;
    const cell = 24;
    const gap = 6;
    days.forEach((d, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 56 + col * (cell + gap);
      const y = 362 + row * (cell + gap);
      if (d.count <= 0) ctx.fillStyle = 'rgba(255,255,255,0.08)';
      else if (d.count < 5) ctx.fillStyle = 'rgba(82,196,138,0.35)';
      else if (d.count < 15) ctx.fillStyle = 'rgba(82,196,138,0.65)';
      else ctx.fillStyle = '#52C48A';
      ctx.fillRect(x, y, cell, cell);
    });

    const link = document.createElement('a');
    link.download = `kurohsk-progress-${today}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 12,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={16} color="var(--jade)" /> Lịch nhiệt 12 tuần &amp; Bảo vệ Streak
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            Hoạt động <strong>{activeDaysLast30}/30 ngày</strong> gần nhất · Đã chép{' '}
            <strong>{totalDictated}</strong> câu · Khiên Streak:{' '}
            <strong style={{ color: 'var(--blue)' }}>{stats.streakFreezes || 0}/2</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleBuyFreeze}
            title="Tự động bảo vệ chuỗi Streak nếu bạn lỡ quên học 1 ngày (tối đa 2 khiên)"
          >
            <Shield size={14} color="var(--blue)" /> Đổi Khiên (100 XP)
          </button>
          <button className="btn btn-jade btn-sm" onClick={handleDownloadShareCard}>
            <Download size={14} /> Tải ảnh khoe thành tích
          </button>
        </div>
      </div>

      {toast && (
        <div
          style={{
            marginBottom: 10,
            padding: '7px 12px',
            borderRadius: 8,
            background: 'var(--blue-soft)',
            color: 'var(--blue)',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {toast}
        </div>
      )}

      <div className="heatmap-grid" aria-label="Biểu đồ nhiệt hoạt động 84 ngày">
        {days.map((d) => (
          <div
            key={d.date}
            className="heatmap-cell"
            title={`${d.date}: ${d.count} lượt học`}
            style={{
              background: getCellColor(d.count),
              outline: d.date === today ? '1.5px solid var(--amber)' : undefined,
            }}
          />
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 11,
          color: 'var(--text-muted)',
          marginTop: 8,
        }}
      >
        <span>12 tuần trước</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span>Ít</span>
          {[0, 3, 10, 20, 35].map((v) => (
            <span
              key={v}
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: getCellColor(v),
                display: 'inline-block',
              }}
            />
          ))}
          <span>Nhiều</span>
        </div>
        <span>Hôm nay</span>
      </div>
    </div>
  );
};
