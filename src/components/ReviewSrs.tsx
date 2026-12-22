import React, { useMemo, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Clock,
  Download,
  Star,
  Upload,
  Volume2,
  XCircle,
} from 'lucide-react';
import { SrsEntry, VocabItem } from '../types';
import { playAudio } from '../lib/audio';
import {
  exportBackupPayload,
  getQuizHistory,
  importBackupPayload,
  SRS_INTERVALS,
  todayStr,
} from '../lib/storage';

interface Props {
  allWords: VocabItem[];
  stars: Set<string>;
  srsMap: Record<string, SrsEntry>;
  onRecordSrs: (id: string, isCorrect: boolean) => void;
  onToggleStar: (id: string) => void;
  onImportedBackup: () => void;
}

const SRS_SESSION_MAX = 20;

export const ReviewSrs: React.FC<Props> = ({
  allWords,
  stars,
  srsMap,
  onRecordSrs,
  onToggleStar,
  onImportedBackup,
}) => {
  const [tab, setTab] = useState<'srs' | 'starred' | 'history'>('srs');
  const [revealed, setRevealed] = useState(false);
  const [doneInSession, setDoneInSession] = useState(0);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const today = todayStr();

  const allDueWords = useMemo(() => {
    return allWords.filter((w) => {
      const entry = srsMap[w.id];
      return entry && entry.nextDue <= today;
    });
  }, [allWords, srsMap, today]);

  const remainingCap = Math.max(0, SRS_SESSION_MAX - doneInSession);
  const dueWords = allDueWords.slice(0, remainingCap);

  const starredWords = useMemo(
    () => allWords.filter((w) => stars.has(w.id)),
    [allWords, stars]
  );

  const quizHistory = useMemo(() => getQuizHistory(), [tab]);

  const boxCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    Object.values(srsMap).forEach((e) => {
      const b = Math.max(1, Math.min(5, e.box)) - 1;
      counts[b] += 1;
    });
    return counts;
  }, [srsMap]);

  const currentDue = dueWords[0];

  const handleGrade = (ok: boolean) => {
    if (!currentDue) return;
    onRecordSrs(currentDue.id, ok);
    setRevealed(false);
    setDoneInSession((n) => n + 1);
  };

  const handleExportBackup = () => {
    const payload = exportBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kurohsk-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (importBackupPayload(parsed)) {
          setImportMsg('Khôi phục dữ liệu thành công!');
          onImportedBackup();
        } else {
          setImportMsg('File backup không đúng định dạng.');
        }
      } catch {
        setImportMsg('Không đọc được file JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="lesson-bar">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Ôn tập ngắt quãng (SRS) &amp; Dữ liệu học</h2>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Leitner 5 hộp ({SRS_INTERVALS.join(' → ')} ngày) · Tối đa {SRS_SESSION_MAX} từ/phiên · Xuất file báo cáo cho giáo viên
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost btn-sm" onClick={handleExportBackup}>
            <Download size={14} /> Xuất Backup / Báo cáo GV
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} /> Nhập Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
        </div>
      </div>

      {importMsg && (
        <div
          style={{
            background: 'var(--jade-soft)',
            border: '1px solid var(--jade)',
            color: 'var(--jade)',
            borderRadius: 10,
            padding: '8px 12px',
            fontSize: 13,
          }}
        >
          {importMsg}
        </div>
      )}

      <div className="level-pills" style={{ alignSelf: 'flex-start' }}>
        <button
          className={`level-pill ${tab === 'srs' ? 'active' : ''}`}
          onClick={() => setTab('srs')}
        >
          Ôn hôm nay ({allDueWords.length})
        </button>
        <button
          className={`level-pill ${tab === 'starred' ? 'active' : ''}`}
          onClick={() => setTab('starred')}
        >
          Sổ từ khó ({starredWords.length})
        </button>
        <button
          className={`level-pill ${tab === 'history' ? 'active' : ''}`}
          onClick={() => setTab('history')}
        >
          Lịch sử Quiz ({quizHistory.length})
        </button>
      </div>

      {/* Leitner 5 Boxes Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
        {boxCounts.map((cnt, i) => (
          <div key={i} className="card" style={{ padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              Hộp {i + 1} ({SRS_INTERVALS[i]}d)
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--amber)', marginTop: 4 }}>
              {cnt}
            </div>
          </div>
        ))}
      </div>

      {tab === 'srs' ? (
        currentDue ? (
          <div className="flashcard" onClick={() => setRevealed(true)}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
              Phiên hôm nay: {doneInSession + 1}/{Math.min(SRS_SESSION_MAX, doneInSession + allDueWords.length)} · HSK {currentDue.level} Bài {currentDue.bai}
            </div>
            <div className="hanzi" style={{ fontSize: 56, fontWeight: 700 }}>
              {currentDue.word}
            </div>
            <button
              className="btn btn-ghost btn-sm"
              style={{ margin: '12px auto 0' }}
              onClick={(e) => {
                e.stopPropagation();
                playAudio(currentDue.audio_word, currentDue.word);
              }}
            >
              <Volume2 size={14} /> Nghe phát âm
            </button>

            {revealed ? (
              <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
                <div style={{ color: 'var(--amber)', fontSize: 18, fontWeight: 600 }}>
                  {currentDue.word_pinyin} · {currentDue.am_han_viet}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, marginTop: 6 }}>
                  {currentDue.meaning}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>
                  <span className="hanzi">{currentDue.example}</span> ({currentDue.pinyin}) — {currentDue.meaning_ex}
                </div>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 20 }}>
                  <button
                    className="btn btn-coral"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleGrade(false);
                    }}
                  >
                    <XCircle size={16} /> Quên rồi (Về hộp 1)
                  </button>
                  <button
                    className="btn btn-jade"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleGrade(true);
                    }}
                  >
                    <CheckCircle2 size={16} /> Đã nhớ (Lên hộp)
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 18, fontSize: 13, color: 'var(--text-muted)' }}>
                Bấm vào thẻ để hiện đáp án
              </div>
            )}
          </div>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: 36 }}>
            <Brain size={40} color="var(--jade)" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ fontSize: 18, fontWeight: 700 }}>
              {doneInSession >= SRS_SESSION_MAX && allDueWords.length > 0
                ? `Bạn đã hoàn thành phiên ${SRS_SESSION_MAX} từ hôm nay!`
                : 'Không còn từ nào đến hạn hôm nay!'}
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
              {doneInSession >= SRS_SESSION_MAX && allDueWords.length > 0
                ? `Còn ${allDueWords.length} từ nữa, bạn có thể bấm để ôn tiếp thêm 20 từ hoặc nghỉ ngơi.`
                : 'Hãy học thêm từ mới trong mục Nghe Chép hoặc Luyện tập Quiz để hệ thống tự động đưa vào lịch ôn SRS.'}
            </p>
            {doneInSession >= SRS_SESSION_MAX && allDueWords.length > 0 && (
              <button
                className="btn btn-amber"
                style={{ marginTop: 14 }}
                onClick={() => setDoneInSession(0)}
              >
                Ôn thêm 20 từ nữa
              </button>
            )}
          </div>
        )
      ) : tab === 'starred' ? (
        starredWords.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 36 }}>
            <Star size={36} color="var(--amber)" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ fontSize: 17, fontWeight: 700 }}>Sổ từ khó đang trống</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
              Bấm biểu tượng ★ ở bất kỳ từ nào khi học Flashcard, Nghe Chép hoặc tra từ điển để lưu vào đây.
            </p>
          </div>
        ) : (
          <div className="vocab-grid">
            {starredWords.map((w) => (
              <div key={w.id} className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <span style={{ fontSize: 11, color: 'var(--coral)', fontWeight: 700 }}>
                      HSK {w.level} · Bài {w.bai}
                    </span>
                    <div className="hanzi" style={{ fontSize: 24, fontWeight: 700 }}>
                      {w.word}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--amber)' }}>{w.word_pinyin}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="icon-btn" onClick={() => playAudio(w.audio_word, w.word)}>
                      <Volume2 size={14} />
                    </button>
                    <button className="icon-btn" onClick={() => onToggleStar(w.id)}>
                      <Star size={14} fill="var(--amber)" color="var(--amber)" />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>{w.meaning}</div>
              </div>
            ))}
          </div>
        )
      ) : quizHistory.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <Clock size={36} color="var(--amber)" style={{ margin: '0 auto 10px' }} />
          <h3 style={{ fontSize: 17, fontWeight: 700 }}>Chưa có lịch sử làm Quiz</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
            Hoàn thành một bài trong tab Luyện tập để xem điểm số, tổng thời gian và tốc độ trung bình giây/câu tại đây.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {quizHistory.map((h) => {
            const pct = h.total ? Math.round((h.correct / h.total) * 100) : 0;
            return (
              <div
                key={h.id}
                className="card"
                style={{
                  padding: '12px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    HSK {h.level} · {h.baiLabel} — {h.mode}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    {new Date(h.ts).toLocaleString('vi-VN')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 14, alignItems: 'center', fontSize: 13 }}>
                  <strong style={{ color: pct >= 80 ? 'var(--jade)' : 'var(--amber)' }}>
                    {h.correct}/{h.total} ({pct}%)
                  </strong>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    ⏱ {(h.totalMs / 1000).toFixed(0)}s · ⚡ {(h.avgMs / 1000).toFixed(1)}s/câu
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
