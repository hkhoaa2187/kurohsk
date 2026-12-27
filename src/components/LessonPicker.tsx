import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { playModalClose, playModalOpen } from '../lib/sfx';

interface Props {
  level: number;
  bai: number;
  lessons: number[];
  wordCount?: number;
  onChangeLesson: (bai: number) => void;
}

export const LessonPicker: React.FC<Props> = ({
  level,
  bai,
  lessons,
  wordCount,
  onChangeLesson,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const curIdx = lessons.indexOf(bai);
  const hasPrev = curIdx > 0;
  const hasNext = curIdx >= 0 && curIdx < lessons.length - 1;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playModalClose();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) playModalOpen();
      else playModalClose();
      return next;
    });
  };

  return (
    <div className="lesson-picker" ref={wrapRef}>
      <span className="lesson-picker-level">HSK {level}</span>

      <div className="lesson-picker-stepper">
        <button
          type="button"
          className="lesson-picker-step"
          data-sfx="prev"
          title="Bài trước"
          aria-label="Bài trước"
          disabled={!hasPrev}
          onClick={() => hasPrev && onChangeLesson(lessons[curIdx - 1])}
        >
          <ChevronLeft size={15} />
        </button>

        <button
          type="button"
          className={`lesson-picker-btn ${open ? 'open' : ''}`}
          data-sfx="none"
          onClick={toggleOpen}
          aria-expanded={open}
          aria-haspopup="listbox"
        >
          <BookOpen size={14} className="lesson-picker-icon" />
          <span className="lesson-picker-label">Bài {bai}</span>
          <ChevronDown size={14} className={`lesson-picker-caret ${open ? 'rotated' : ''}`} />
        </button>

        <button
          type="button"
          className="lesson-picker-step"
          data-sfx="next"
          title="Bài tiếp theo"
          aria-label="Bài tiếp theo"
          disabled={!hasNext}
          onClick={() => hasNext && onChangeLesson(lessons[curIdx + 1])}
        >
          <ChevronRight size={15} />
        </button>
      </div>

      {wordCount !== undefined && (
        <span className="lesson-picker-count">{wordCount} từ vựng</span>
      )}

      {open && (
        <div className="lesson-picker-popover" role="listbox" aria-label={`Danh sách bài HSK ${level}`}>
          <div className="lesson-picker-popover-head">
            <span>Chọn bài · HSK {level}</span>
            <span className="lesson-picker-popover-meta">{lessons.length} bài</span>
          </div>
          <div className="lesson-picker-grid">
            {lessons.map((b) => {
              const active = b === bai;
              return (
                <button
                  key={b}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`lesson-picker-tile ${active ? 'active' : ''}`}
                  onClick={() => {
                    onChangeLesson(b);
                    setOpen(false);
                  }}
                >
                  <span className="lesson-picker-tile-num">Bài {b}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
