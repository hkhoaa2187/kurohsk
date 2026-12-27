import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  List,
  Network,
  Star,
  Volume2,
} from 'lucide-react';
import { VocabItem } from '../types';
import { playAudio } from '../lib/audio';

interface Props {
  level: number;
  bai: number;
  lessons: number[];
  words: VocabItem[];
  stars: Set<string>;
  known: Set<string>;
  onChangeLesson: (bai: number) => void;
  onToggleStar: (id: string) => void;
  onMarkKnown: (id: string, isKnown: boolean) => void;
  onInspectHanzi?: (char: string) => void;
}

const CJK_RE = /[\u4e00-\u9fff]/;

export const VocabView: React.FC<Props> = ({
  level,
  bai,
  lessons,
  words,
  stars,
  known,
  onChangeLesson,
  onToggleStar,
  onMarkKnown,
  onInspectHanzi,
}) => {
  const [viewMode, setViewMode] = useState<'flashcard' | 'list'>('flashcard');
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  // Desirable Difficulty (Bjork & Bjork 2011; Stickler & Shi 2015): hide standalone Pinyin on front by default
  const [hideFrontPinyin, setHideFrontPinyin] = useState(true);
  // Touch swipe state for mobile Flashcard
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [swipeDx, setSwipeDx] = useState(0);
  const [swipeFeedback, setSwipeFeedback] = useState<string | null>(null);

  useEffect(() => {
    setIdx(0);
    setFlipped(false);
  }, [level, bai]);

  const current = words[idx] || words[0];

  const go = (next: number) => {
    const bounded = Math.max(0, Math.min(words.length - 1, next));
    setIdx(bounded);
    setFlipped(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
    setSwipeDx(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    setSwipeDx(e.touches[0].clientX - touchStartX);
  };

  const handleTouchEnd = () => {
    if (touchStartX === null || !current) return;
    if (swipeDx > 70) {
      onMarkKnown(current.id, true);
      setSwipeFeedback('✓ Đã đánh dấu thuộc!');
      setTimeout(() => setSwipeFeedback(null), 1100);
      if (idx < words.length - 1) setTimeout(() => go(idx + 1), 160);
    } else if (swipeDx < -70) {
      if (!stars.has(current.id)) onToggleStar(current.id);
      setSwipeFeedback('★ Đã lưu vào sổ từ khó!');
      setTimeout(() => setSwipeFeedback(null), 1100);
      if (idx < words.length - 1) setTimeout(() => go(idx + 1), 160);
    }
    setTouchStartX(null);
    setSwipeDx(0);
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div className="lesson-bar">
        <div className="breadcrumb">
          <span>HSK {level}</span>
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
          <span>›</span>
          <span style={{ color: 'var(--text)', fontWeight: 600 }}>
            {words.length} từ vựng
          </span>
        </div>

        <div className="level-pills">
          <button
            className={`level-pill ${viewMode === 'flashcard' ? 'active' : ''}`}
            onClick={() => setViewMode('flashcard')}
          >
            <Layers size={13} style={{ display: 'inline', marginRight: 4 }} />
            Flashcard
          </button>
          <button
            className={`level-pill ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            <List size={13} style={{ display: 'inline', marginRight: 4 }} />
            Danh sách
          </button>
        </div>
      </div>

      {viewMode === 'flashcard' && current ? (
        <div style={{ paddingTop: 12 }}>
          <div
            style={{
              maxWidth: 560,
              margin: '0 auto 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            <span>
              Thẻ <strong>{idx + 1}</strong> / {words.length}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-ghost btn-sm"
                title="Nguyên lý Độ khó cần thiết: ẩn Pinyin mặt trước để não tập trung nhận mặt chữ Hán và đọc cả câu ví dụ"
                onClick={() => setHideFrontPinyin((v) => !v)}
              >
                {hideFrontPinyin ? <EyeOff size={14} /> : <Eye size={14} />}
                {hideFrontPinyin ? 'Ẩn Pinyin mặt trước' : 'Hiện Pinyin mặt trước'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => onToggleStar(current.id)}
              >
                <Star
                  size={14}
                  fill={stars.has(current.id) ? 'var(--amber)' : 'none'}
                  color={stars.has(current.id) ? 'var(--amber)' : 'currentColor'}
                />
                {stars.has(current.id) ? 'Đã lưu sao' : 'Đánh dấu khó'}
              </button>
            </div>
          </div>

          {swipeFeedback && (
            <div
              style={{
                maxWidth: 560,
                margin: '0 auto 10px',
                textAlign: 'center',
                fontSize: 13,
                fontWeight: 700,
                color: swipeFeedback.startsWith('✓') ? 'var(--jade)' : 'var(--amber)',
              }}
            >
              {swipeFeedback}
            </div>
          )}

          <div
            className="flashcard"
            onClick={() => {
              if (Math.abs(swipeDx) < 10) setFlipped((f) => !f);
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              transform: swipeDx ? `translateX(${Math.max(-90, Math.min(90, swipeDx * 0.5))}px) rotate(${swipeDx * 0.02}deg)` : undefined,
              borderColor:
                swipeDx > 55 ? 'var(--jade)' : swipeDx < -55 ? 'var(--amber)' : undefined,
              transition: touchStartX === null ? 'transform 0.2s ease, border-color 0.2s' : 'none',
            }}
          >
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
              {flipped
                ? 'MẶT SAU · Đọc cả câu ví dụ · Vuốt phải = Thuộc, vuốt trái = Lưu sao'
                : 'MẶT TRƯỚC · Chạm để lật · Vuốt phải = Thuộc · Vuốt trái = Lưu sao'}
            </div>

            <div className="hanzi" style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.15 }}>
              {current.word.split('').map((ch, ci) =>
                onInspectHanzi && CJK_RE.test(ch) ? (
                  <button
                    key={ci}
                    title={`Bấm để xem mạng lưới Hán-Việt của chữ "${ch}"`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectHanzi(ch);
                    }}
                    style={{
                      fontSize: 'inherit',
                      fontWeight: 'inherit',
                      color: 'inherit',
                      padding: '0 1px',
                    }}
                  >
                    {ch}
                  </button>
                ) : (
                  <span key={ci}>{ch}</span>
                )
              )}
            </div>

            {(!hideFrontPinyin || flipped) && (
              <div style={{ fontSize: 20, color: 'var(--amber)', fontWeight: 600, marginTop: 8 }}>
                {current.word_pinyin}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <button
                className="btn btn-coral"
                style={{ minHeight: 42, padding: '8px 16px' }}
                onClick={(e) => {
                  e.stopPropagation();
                  playAudio(current.audio_word, current.word);
                }}
              >
                <Volume2 size={16} /> Nghe từ
              </button>
              <button
                className="btn btn-amber"
                style={{ minHeight: 42, padding: '8px 16px' }}
                onClick={(e) => {
                  e.stopPropagation();
                  playAudio(current.audio_example, current.example);
                }}
              >
                <Volume2 size={16} /> Nghe ví dụ
              </button>
              {onInspectHanzi && (
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ minHeight: 42 }}
                  title="Xem tất cả các từ HSK 1–6 cùng gốc chữ Hán"
                  onClick={(e) => {
                    e.stopPropagation();
                    const firstCjk = current.word.split('').find((c) => CJK_RE.test(c));
                    if (firstCjk) onInspectHanzi(firstCjk);
                  }}
                >
                  <Network size={15} /> Gốc Hán-Việt
                </button>
              )}
            </div>

            {flipped && (
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 18,
                  borderTop: '1px solid var(--border)',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  {current.pos && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 6,
                        background: 'var(--blue-soft)',
                        color: 'var(--blue)',
                        fontWeight: 600,
                      }}
                    >
                      {current.pos}
                    </span>
                  )}
                  {current.am_han_viet && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 6,
                        background: 'var(--amber-soft)',
                        color: 'var(--amber)',
                        fontWeight: 600,
                      }}
                    >
                      Hán-Việt: {current.am_han_viet}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>
                  {current.meaning}
                </div>
                <div
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div className="hanzi" style={{ fontSize: 16, fontWeight: 600 }}>
                    {current.example}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {current.pinyin}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                    {current.meaning_ex}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              maxWidth: 560,
              margin: '16px auto 0',
              display: 'flex',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <button
              className="btn btn-ghost"
              onClick={() => go(idx - 1)}
              disabled={idx === 0}
            >
              <ChevronLeft size={16} /> Trước
            </button>

            <button
              className={`btn ${known.has(current.id) ? 'btn-jade' : 'btn-ghost'}`}
              onClick={() => {
                onMarkKnown(current.id, !known.has(current.id));
                if (!known.has(current.id) && idx < words.length - 1) {
                  setTimeout(() => go(idx + 1), 220);
                }
              }}
            >
              <CheckCircle2 size={16} />
              {known.has(current.id) ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}
            </button>

            <button
              className="btn btn-coral"
              onClick={() => go(idx + 1)}
              disabled={idx >= words.length - 1}
            >
              Tiếp <ChevronRight size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="vocab-grid">
          {words.map((w) => {
            const isKnown = known.has(w.id);
            const isStar = stars.has(w.id);
            return (
              <div
                key={w.id}
                className="card"
                style={{
                  padding: 14,
                  borderColor: isKnown ? 'rgba(82,196,138,0.45)' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div className="hanzi" style={{ fontSize: 26, fontWeight: 700 }}>
                      {w.word}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--amber)', fontWeight: 600 }}>
                      {w.word_pinyin}
                      {w.am_han_viet ? ` · ${w.am_han_viet}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="icon-btn"
                      title="Nghe từ"
                      onClick={() => playAudio(w.audio_word, w.word)}
                    >
                      <Volume2 size={14} />
                    </button>
                    {onInspectHanzi && (
                      <button
                        className="icon-btn"
                        title="Mạng lưới gốc Hán-Việt"
                        onClick={() => {
                          const firstCjk = w.word.split('').find((c) => CJK_RE.test(c));
                          if (firstCjk) onInspectHanzi(firstCjk);
                        }}
                      >
                        <Network size={14} />
                      </button>
                    )}
                    <button
                      className="icon-btn"
                      title="Lưu sao"
                      onClick={() => onToggleStar(w.id)}
                    >
                      <Star
                        size={14}
                        fill={isStar ? 'var(--amber)' : 'none'}
                        color={isStar ? 'var(--amber)' : 'currentColor'}
                      />
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 8 }}>
                  {w.meaning}
                </div>

                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-subtle)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className="hanzi" style={{ fontSize: 13, fontWeight: 500 }}>
                      {w.example}
                    </span>
                    <button
                      className="eye-btn"
                      title="Nghe câu ví dụ"
                      onClick={() => playAudio(w.audio_example, w.example)}
                    >
                      <Volume2 size={13} />
                    </button>
                  </div>
                  <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>{w.meaning_ex}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
