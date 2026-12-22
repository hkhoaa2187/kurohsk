import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Lock, RotateCcw, Unlock, Volume2, XCircle } from 'lucide-react';
import { VocabItem } from '../types';
import { playAudio } from '../lib/audio';
import { extractHanzi } from '../lib/text';
import { addQuizHistory } from '../lib/storage';

interface Props {
  level: number;
  bai: number;
  lessons: number[];
  words: VocabItem[];
  allLevelWords: VocabItem[];
  onChangeLesson: (bai: number) => void;
  onAnswerResult: (wordId: string, isCorrect: boolean) => void;
}

type QuizType = 'hanzi-to-vi' | 'listen-to-hanzi' | 'type-hanzi';
type ScopeMode = 'single' | 'cumulative';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fmtSec(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}p ${String(r).padStart(2, '0')}s` : `${r}s`;
}

export const PracticeQuiz: React.FC<Props> = ({
  level,
  bai,
  lessons,
  words,
  allLevelWords,
  onChangeLesson,
  onAnswerResult,
}) => {
  const [quizType, setQuizType] = useState<QuizType>('hanzi-to-vi');
  const [scope, setScope] = useState<ScopeMode>('single');
  const [queue, setQueue] = useState<VocabItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [wrongAttempt, setWrongAttempt] = useState(false);
  const [score, setScore] = useState({ correct: 0, wrong: 0 });
  const [finished, setFinished] = useState(false);

  // Quiz Timer (requested by learners & documented in teacher's case study)
  const startTimeRef = useRef<number>(Date.now());
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const poolWords = useMemo(() => {
    if (scope === 'cumulative') {
      return allLevelWords.filter((w) => w.bai <= bai);
    }
    return words;
  }, [scope, allLevelWords, words, bai]);

  const startNew = () => {
    const picked = shuffle(poolWords).slice(0, 15);
    setQueue(picked);
    setIdx(0);
    setSelected(null);
    setTyped('');
    setWrongAttempt(false);
    setScore({ correct: 0, wrong: 0 });
    setFinished(false);
    startTimeRef.current = Date.now();
    setElapsedMs(0);
  };

  useEffect(() => {
    startNew();
  }, [level, bai, quizType, scope, poolWords.length]);

  useEffect(() => {
    if (finished || queue.length === 0) return;
    const iv = setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 500);
    return () => clearInterval(iv);
  }, [finished, queue.length]);

  const current = queue[idx];

  const options = useMemo(() => {
    if (!current) return [];
    const pool = allLevelWords.filter((w) => w.id !== current.id);
    const distractors = shuffle(pool).slice(0, 3);
    return shuffle([current, ...distractors]);
  }, [current?.id, allLevelWords.length]);

  useEffect(() => {
    if (current && quizType === 'listen-to-hanzi' && !finished) {
      playAudio(current.audio_word, current.word);
    }
  }, [idx, current?.id, quizType, finished]);

  const handleChoose = (opt: VocabItem) => {
    if (selected || !current) return;
    setSelected(opt.id);
    const ok = opt.id === current.id;
    setScore((s) => ({
      correct: s.correct + (ok ? 1 : 0),
      wrong: s.wrong + (ok ? 0 : 1),
    }));
    onAnswerResult(current.id, ok);
  };

  // Excel "Win the Example" mechanic: only unlock example sentence when user types Hanzi CORRECTLY!
  const handleTypeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || selected) return;
    const ok = extractHanzi(typed) === extractHanzi(current.word);
    if (ok) {
      setSelected(current.id);
      setWrongAttempt(false);
      setScore((s) => ({ ...s, correct: s.correct + 1 }));
      onAnswerResult(current.id, true);
      // Auto-play the unlocked example sentence!
      playAudio(current.audio_example, current.example);
    } else {
      setWrongAttempt(true);
    }
  };

  const handleGiveUpType = () => {
    if (!current || selected) return;
    setSelected('WRONG');
    setWrongAttempt(false);
    setScore((s) => ({ ...s, wrong: s.wrong + 1 }));
    onAnswerResult(current.id, false);
  };

  const handleNext = () => {
    if (idx + 1 >= queue.length) {
      const finalMs = Date.now() - startTimeRef.current;
      setElapsedMs(finalMs);
      setFinished(true);
      const modeNames: Record<QuizType, string> = {
        'hanzi-to-vi': 'Trắc nghiệm Hán → Việt',
        'listen-to-hanzi': 'Nghe → Chọn từ',
        'type-hanzi': 'Gõ chữ Hán (Mở khóa ví dụ)',
      };
      addQuizHistory({
        id: `${Date.now()}`,
        ts: Date.now(),
        level,
        baiLabel: scope === 'cumulative' ? `Tổng hợp Bài 1–${bai}` : `Bài ${bai}`,
        mode: modeNames[quizType],
        correct: score.correct,
        total: queue.length,
        totalMs: finalMs,
        avgMs: queue.length ? Math.round(finalMs / queue.length) : 0,
      });
    } else {
      setIdx((i) => i + 1);
      setSelected(null);
      setTyped('');
      setWrongAttempt(false);
    }
  };

  const avgSec = queue.length ? (elapsedMs / 1000 / queue.length).toFixed(1) : '0.0';

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <div className="lesson-bar">
        <div className="breadcrumb" style={{ flexWrap: 'wrap' }}>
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
          <div className="level-pills" style={{ marginLeft: 4 }}>
            <button
              className={`level-pill ${scope === 'single' ? 'active' : ''}`}
              onClick={() => setScope('single')}
            >
              Riêng Bài {bai}
            </button>
            <button
              className={`level-pill ${scope === 'cumulative' ? 'active' : ''}`}
              title="Ôn tổng hợp trộn toàn bộ các bài đã học từ Bài 1 đến bài hiện tại"
              onClick={() => setScope('cumulative')}
            >
              Tổng hợp Bài 1–{bai}
            </button>
          </div>
        </div>

        <div className="level-pills">
          <button
            className={`level-pill ${quizType === 'hanzi-to-vi' ? 'active' : ''}`}
            onClick={() => setQuizType('hanzi-to-vi')}
          >
            Hán → Việt
          </button>
          <button
            className={`level-pill ${quizType === 'listen-to-hanzi' ? 'active' : ''}`}
            onClick={() => setQuizType('listen-to-hanzi')}
          >
            Nghe → Chọn từ
          </button>
          <button
            className={`level-pill ${quizType === 'type-hanzi' ? 'active' : ''}`}
            onClick={() => setQuizType('type-hanzi')}
          >
            Gõ chữ Hán
          </button>
        </div>
      </div>

      {finished ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <div style={{ fontSize: 46 }}>🎉</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>
            Hoàn thành bài luyện tập!
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
            Đúng <strong style={{ color: 'var(--jade)' }}>{score.correct}</strong> / {queue.length} câu (
            {queue.length ? Math.round((score.correct / queue.length) * 100) : 0}%)
          </p>
          <div
            style={{
              display: 'inline-flex',
              gap: 18,
              marginTop: 14,
              padding: '10px 18px',
              borderRadius: 12,
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              fontSize: 13,
            }}
          >
            <span>
              ⏱ Tổng thời gian: <strong>{fmtSec(elapsedMs)}</strong>
            </span>
            <span>
              ⚡ Trung bình: <strong style={{ color: 'var(--amber)' }}>{avgSec} giây / câu</strong>
            </span>
          </div>
          <div>
            <button className="btn btn-coral" style={{ marginTop: 20 }} onClick={startNew}>
              <RotateCcw size={16} /> Làm lại lượt mới
            </button>
          </div>
        </div>
      ) : current ? (
        <div className="card" style={{ padding: 26 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              color: 'var(--text-muted)',
              marginBottom: 14,
            }}
          >
            <span>
              Câu {idx + 1} / {queue.length}
              {scope === 'cumulative' ? ` · Bài ${current.bai}` : ''}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--amber)', fontWeight: 600 }}>
                <Clock size={13} /> {fmtSec(elapsedMs)}
              </span>
              <span>
                ✓ <strong style={{ color: 'var(--jade)' }}>{score.correct}</strong> · ✗{' '}
                <strong style={{ color: 'var(--coral)' }}>{score.wrong}</strong>
              </span>
            </span>
          </div>

          <div className="streak-bar" style={{ marginBottom: 24 }}>
            <div
              className="streak-fill"
              style={{ width: `${Math.round(((idx + 1) / queue.length) * 100)}%` }}
            />
          </div>

          {/* Prompt */}
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            {quizType === 'hanzi-to-vi' && (
              <>
                <div className="hanzi" style={{ fontSize: 54, fontWeight: 700 }}>
                  {current.word}
                </div>
                {selected && (
                  <div style={{ color: 'var(--amber)', fontSize: 16, marginTop: 4 }}>
                    {current.word_pinyin}
                  </div>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: 10 }}
                  onClick={() => playAudio(current.audio_word, current.word)}
                >
                  <Volume2 size={14} /> Nghe phát âm
                </button>
              </>
            )}

            {quizType === 'listen-to-hanzi' && (
              <>
                <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
                  Nghe âm thanh và chọn chữ Hán đúng
                </div>
                <button
                  className="btn btn-amber"
                  style={{ padding: '14px 28px', fontSize: 16 }}
                  onClick={() => playAudio(current.audio_word, current.word)}
                >
                  <Volume2 size={20} /> Nghe lại từ này
                </button>
              </>
            )}

            {quizType === 'type-hanzi' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 8 }}>
                  {current.pos && (
                    <span
                      style={{
                        fontSize: 12,
                        padding: '2px 10px',
                        borderRadius: 99,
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
                        fontSize: 12,
                        padding: '2px 10px',
                        borderRadius: 99,
                        background: 'var(--amber-soft)',
                        color: 'var(--amber)',
                        fontWeight: 600,
                      }}
                    >
                      Hán-Việt: {current.am_han_viet}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{current.meaning}</div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    marginTop: 6,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  {selected === current.id ? (
                    <>
                      <Unlock size={13} color="var(--jade)" /> Đã mở khóa câu ví dụ!
                    </>
                  ) : (
                    <>
                      <Lock size={13} color="var(--amber)" /> Gõ đúng chữ Hán để mở khóa câu ví dụ (nguyên lý Excel gốc)
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Answer Area */}
          {quizType === 'type-hanzi' ? (
            <div>
              <form onSubmit={handleTypeSubmit} style={{ display: 'flex', gap: 10 }}>
                <input
                  className={`dictation-textarea hanzi ${
                    selected === current.id ? 'correct' : ''
                  }`}
                  style={{
                    minHeight: 48,
                    flex: 1,
                    borderColor: wrongAttempt ? 'var(--coral)' : undefined,
                  }}
                  placeholder="Gõ chữ Hán tương ứng..."
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setWrongAttempt(false);
                  }}
                  disabled={!!selected}
                  autoFocus
                />
                {!selected && (
                  <>
                    <button type="submit" className="btn btn-coral">
                      Kiểm tra
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={handleGiveUpType}
                    >
                      Xem đáp án
                    </button>
                  </>
                )}
              </form>
              {wrongAttempt && !selected && (
                <div style={{ color: 'var(--coral)', fontSize: 12, marginTop: 8 }}>
                  Chưa đúng chữ Hán — thử gõ lại nhé (hoặc bấm "Xem đáp án").
                </div>
              )}
            </div>
          ) : (
            <div className="grid-2">
              {options.map((opt) => {
                const isCorrect = opt.id === current.id;
                const isPicked = selected === opt.id;
                let borderColor = 'var(--border)';
                let bg = 'var(--bg-card)';
                if (selected) {
                  if (isCorrect) {
                    borderColor = 'var(--jade)';
                    bg = 'var(--jade-soft)';
                  } else if (isPicked) {
                    borderColor = 'var(--coral)';
                    bg = 'var(--coral-soft)';
                  }
                }
                return (
                  <button
                    key={opt.id}
                    onClick={() => handleChoose(opt)}
                    style={{
                      background: bg,
                      border: `1.5px solid ${borderColor}`,
                      borderRadius: 12,
                      padding: '14px 16px',
                      textAlign: 'left',
                      transition: 'all 0.15s',
                    }}
                  >
                    {quizType === 'hanzi-to-vi' ? (
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 600 }}>{opt.meaning}</div>
                        {/* Show full Hanzi + Pinyin for ALL 4 options after answering! */}
                        {selected && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                            <strong className="hanzi" style={{ color: 'var(--text)' }}>
                              {opt.word}
                            </strong>{' '}
                            ({opt.word_pinyin})
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <div className="hanzi" style={{ fontSize: 24, fontWeight: 700 }}>
                          {opt.word}
                        </div>
                        {selected && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {opt.word_pinyin} — {opt.meaning}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {selected && (
            <div
              style={{
                marginTop: 18,
                padding: 14,
                borderRadius: 12,
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                  {selected === current.id ? (
                    <>
                      <CheckCircle2 size={18} color="var(--jade)" /> Chính xác!{' '}
                      <span className="hanzi">{current.word}</span> ({current.word_pinyin})
                    </>
                  ) : (
                    <>
                      <XCircle size={18} color="var(--coral)" /> Đáp án đúng:{' '}
                      <span className="hanzi">{current.word}</span> ({current.word_pinyin})
                    </>
                  )}
                </div>
                {/* In type-hanzi mode, example sentence is unlocked ONLY when answered correctly! */}
                {quizType !== 'type-hanzi' || selected === current.id ? (
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
                    <div>
                      <strong className="hanzi" style={{ color: 'var(--text)' }}>
                        {current.example}
                      </strong>{' '}
                      <button
                        className="eye-btn"
                        style={{ display: 'inline-flex', verticalAlign: 'middle' }}
                        onClick={() => playAudio(current.audio_example, current.example)}
                      >
                        <Volume2 size={13} />
                      </button>
                    </div>
                    <div style={{ color: 'var(--amber)', fontSize: 12 }}>{current.pinyin}</div>
                    <div>{current.meaning_ex}</div>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    Hãy ghi nhớ chữ Hán <strong className="hanzi">{current.word}</strong> để lần sau gõ đúng và mở khóa câu ví dụ nhé!
                  </div>
                )}
              </div>
              <button className="btn btn-coral" onClick={handleNext}>
                Câu tiếp →
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
