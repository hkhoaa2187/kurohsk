import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Link2,
  List,
  Network,
  RotateCw,
  Shuffle,
  Star,
  Volume2,
} from 'lucide-react';
import { CollocationsMap, VocabItem } from '../types';
import { playAudio } from '../lib/audio';
import { playCardFlip, playKnownSuccess, playStarSparkle, playStepNext, playStepPrev } from '../lib/sfx';
import { LessonPicker } from './LessonPicker';

interface Props {
  level: number;
  bai: number;
  lessons: number[];
  words: VocabItem[];
  stars: Set<string>;
  known: Set<string>;
  collocationsMap?: CollocationsMap;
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
  collocationsMap = {},
  onChangeLesson,
  onToggleStar,
  onMarkKnown,
  onInspectHanzi,
}) => {
  const [viewMode, setViewMode] = useState<'flashcard' | 'list'>('flashcard');
  const [deckOrder, setDeckOrder] = useState<number[]>([]);
  const [isShuffled, setIsShuffled] = useState(false);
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
    setIsShuffled(false);
    setDeckOrder(words.map((_, i) => i));
  }, [level, bai, words.length]);

  const orderedWords = useMemo(() => {
    if (deckOrder.length !== words.length) return words;
    return deckOrder.map((i) => words[i]).filter(Boolean);
  }, [words, deckOrder]);

  const current = orderedWords[idx] || orderedWords[0];

  const knownInLesson = useMemo(
    () => words.reduce((acc, w) => acc + (known.has(w.id) ? 1 : 0), 0),
    [words, known]
  );

  const go = (next: number) => {
    const bounded = Math.max(0, Math.min(orderedWords.length - 1, next));
    setIdx(bounded);
    setFlipped(false);
  };

  const handleToggleShuffle = () => {
    if (isShuffled) {
      setDeckOrder(words.map((_, i) => i));
      setIsShuffled(false);
    } else {
      const indices = words.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      setDeckOrder(indices);
      setIsShuffled(true);
    }
    setIdx(0);
    setFlipped(false);
  };

  // Keyboard shortcuts for desktop flashcard speed
  useEffect(() => {
    if (viewMode !== 'flashcard' || !current) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        playCardFlip();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        if (idx < orderedWords.length - 1) {
          e.preventDefault();
          playStepNext();
          go(idx + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (idx > 0) {
          e.preventDefault();
          playStepPrev();
          go(idx - 1);
        }
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        playAudio(current.audio_word, current.word);
      } else if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        playKnownSuccess();
        const nextKnown = !known.has(current.id);
        onMarkKnown(current.id, nextKnown);
        if (nextKnown && idx < orderedWords.length - 1) {
          setTimeout(() => go(idx + 1), 220);
        }
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        playStarSparkle();
        onToggleStar(current.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, current, idx, orderedWords.length, known]);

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
      playKnownSuccess();
      onMarkKnown(current.id, true);
      setSwipeFeedback('✓ Đã đánh dấu thuộc!');
      setTimeout(() => setSwipeFeedback(null), 1100);
      if (idx < orderedWords.length - 1) setTimeout(() => go(idx + 1), 160);
    } else if (swipeDx < -70) {
      playStarSparkle();
      if (!stars.has(current.id)) onToggleStar(current.id);
      setSwipeFeedback('★ Đã lưu vào sổ từ khó!');
      setTimeout(() => setSwipeFeedback(null), 1100);
      if (idx < orderedWords.length - 1) setTimeout(() => go(idx + 1), 160);
    }
    setTouchStartX(null);
    setSwipeDx(0);
  };

  const progressPct = orderedWords.length
    ? Math.round(((idx + 1) / orderedWords.length) * 100)
    : 0;
  const isCurrentKnown = current ? known.has(current.id) : false;
  const isCurrentStar = current ? stars.has(current.id) : false;

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto' }}>
      <div className="lesson-bar">
        <LessonPicker
          level={level}
          bai={bai}
          lessons={lessons}
          wordCount={words.length}
          onChangeLesson={onChangeLesson}
        />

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
        <div className="flashcard-stage">
          {/* Progress + Quick Controls Bar */}
          <div className="flashcard-toolbar">
            <div className="flashcard-progress-wrap">
              <div className="flashcard-progress-meta">
                <span>
                  Thẻ <strong style={{ color: 'var(--text)' }}>{idx + 1}</strong> / {orderedWords.length}
                </span>
                <span className="flashcard-known-pill">
                  <CheckCircle2 size={12} />
                  Đã thuộc {knownInLesson}/{words.length}
                </span>
              </div>
              <div className="flashcard-progress-track">
                <div
                  className="flashcard-progress-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="flashcard-tool-btns">
              <button
                className={`btn btn-ghost btn-sm ${isShuffled ? 'active-pill' : ''}`}
                data-sfx="shuffle"
                title={isShuffled ? 'Đang xáo trộn — bấm để về thứ tự gốc' : 'Xáo trộn thứ tự thẻ'}
                onClick={handleToggleShuffle}
              >
                <Shuffle size={13} />
                {isShuffled ? 'Đang trộn' : 'Xáo trộn'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                title="Nguyên lý Độ khó cần thiết: ẩn Pinyin mặt trước để não tập trung nhận mặt chữ Hán"
                onClick={() => setHideFrontPinyin((v) => !v)}
              >
                {hideFrontPinyin ? <EyeOff size={13} /> : <Eye size={13} />}
                {hideFrontPinyin ? 'Ẩn Pinyin' : 'Hiện Pinyin'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                data-sfx="star"
                onClick={() => onToggleStar(current.id)}
                style={
                  isCurrentStar
                    ? { borderColor: 'rgba(245, 166, 35, 0.5)', color: 'var(--amber)' }
                    : undefined
                }
              >
                <Star
                  size={13}
                  fill={isCurrentStar ? 'var(--amber)' : 'none'}
                  color={isCurrentStar ? 'var(--amber)' : 'currentColor'}
                />
                {isCurrentStar ? 'Đã lưu' : 'Từ khó'}
              </button>
            </div>
          </div>

          {swipeFeedback && (
            <div
              style={{
                maxWidth: 640,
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

          {/* Elevated Flashcard */}
          <div
            className={`flashcard flashcard-pro ${flipped ? 'is-flipped' : ''} ${
              isCurrentKnown ? 'is-known' : ''
            }`}
            data-sfx="flip"
            onClick={() => {
              if (Math.abs(swipeDx) < 10) setFlipped((f) => !f);
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              transform: swipeDx
                ? `translateX(${Math.max(-90, Math.min(90, swipeDx * 0.5))}px) rotate(${swipeDx * 0.02}deg)`
                : undefined,
              borderColor:
                swipeDx > 55 ? 'var(--jade)' : swipeDx < -55 ? 'var(--amber)' : undefined,
              transition:
                touchStartX === null ? 'transform 0.2s ease, border-color 0.2s, box-shadow 0.2s' : 'none',
            }}
          >
            <div className="flashcard-card-head">
              <span className="flashcard-side-badge">
                <RotateCw size={11} />
                {flipped ? 'MẶT SAU' : 'MẶT TRƯỚC · Chạm để lật'}
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {isCurrentKnown && (
                  <span className="flashcard-status-chip jade">✓ Đã thuộc</span>
                )}
                {isCurrentStar && (
                  <span className="flashcard-status-chip amber">★ Từ khó</span>
                )}
              </div>
            </div>

            <div className="hanzi flashcard-hanzi-word">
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
              <div style={{ fontSize: 21, color: 'var(--amber)', fontWeight: 600, marginTop: 6 }}>
                {current.word_pinyin}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 10,
                marginTop: 18,
                flexWrap: 'wrap',
              }}
            >
              <button
                className="btn btn-coral"
                style={{ minHeight: 40, padding: '8px 16px' }}
                onClick={(e) => {
                  e.stopPropagation();
                  playAudio(current.audio_word, current.word);
                }}
              >
                <Volume2 size={16} /> Nghe từ
              </button>
              <button
                className="btn btn-amber"
                style={{ minHeight: 40, padding: '8px 16px' }}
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
                  style={{ minHeight: 40, padding: '8px 14px' }}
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
              <div className="flashcard-back-body">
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
                <div style={{ fontSize: 19, fontWeight: 700, marginBottom: 12 }}>
                  {current.meaning}
                </div>

                {collocationsMap[current.word] && collocationsMap[current.word].length > 0 && (
                  <div className="colloc-section">
                    <div className="colloc-title">
                      <Link2 size={12} />
                      <span>词语搭配 · Cụm hay đi kèm</span>
                    </div>
                    <div className="colloc-grid">
                      {collocationsMap[current.word].map((c, ci) => (
                        <button
                          key={ci}
                          type="button"
                          className="colloc-chip"
                          title={`Bấm để nghe "${c.phrase}"`}
                          onClick={(e) => {
                            e.stopPropagation();
                            playAudio('', c.phrase);
                          }}
                        >
                          <div className="colloc-chip-top">
                            <span className="hanzi colloc-chip-phrase">{c.phrase}</span>
                            <Volume2 size={12} className="colloc-chip-audio" />
                          </div>
                          <div className="colloc-chip-py">{c.pinyin}</div>
                          {c.meaning && <div className="colloc-chip-mean">{c.meaning}</div>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flashcard-example-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div className="hanzi" style={{ fontSize: 16, fontWeight: 600 }}>
                      {current.example}
                    </div>
                    <button
                      className="icon-btn"
                      title="Nghe câu ví dụ"
                      onClick={(e) => {
                        e.stopPropagation();
                        playAudio(current.audio_example, current.example);
                      }}
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {current.pinyin}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                    {current.meaning_ex}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Dock */}
          <div className="flashcard-actions">
            <button
              className="btn btn-ghost"
              data-sfx="prev"
              onClick={() => go(idx - 1)}
              disabled={idx === 0}
            >
              <ChevronLeft size={16} /> Trước
            </button>

            <button
              className={`btn ${isCurrentKnown ? 'btn-jade' : 'btn-ghost'}`}
              data-sfx="known"
              style={{ whiteSpace: 'nowrap', minWidth: 136 }}
              onClick={() => {
                onMarkKnown(current.id, !isCurrentKnown);
                if (!isCurrentKnown && idx < orderedWords.length - 1) {
                  setTimeout(() => go(idx + 1), 220);
                }
              }}
            >
              <CheckCircle2 size={16} />
              {isCurrentKnown ? 'Đã thuộc' : 'Thuộc rồi'}
            </button>

            <button
              className="btn btn-coral"
              data-sfx="next"
              onClick={() => go(idx + 1)}
              disabled={idx >= orderedWords.length - 1}
            >
              Tiếp <ChevronRight size={16} />
            </button>
          </div>

          <div className="flashcard-kbd-bar">
            <span><kbd>Space</kbd> Lật thẻ</span>
            <span><kbd>←</kbd> <kbd>→</kbd> Chuyển thẻ</span>
            <span><kbd>A</kbd> Nghe từ</span>
            <span><kbd>K</kbd> Thuộc rồi</span>
            <span><kbd>S</kbd> Từ khó</span>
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
                      data-sfx="star"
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

                {collocationsMap[w.word] && collocationsMap[w.word].length > 0 && (
                  <div className="colloc-list-row">
                    <span className="colloc-list-label">搭配</span>
                    {collocationsMap[w.word].slice(0, 3).map((c, ci) => (
                      <button
                        key={ci}
                        type="button"
                        className="colloc-mini-chip"
                        title={`${c.pinyin} — ${c.meaning} (Bấm để nghe)`}
                        onClick={() => playAudio('', c.phrase)}
                      >
                        <span className="hanzi">{c.phrase}</span>
                        {c.meaning && <span className="colloc-mini-mean">· {c.meaning}</span>}
                      </button>
                    ))}
                  </div>
                )}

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
