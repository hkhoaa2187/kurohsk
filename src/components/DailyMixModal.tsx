import React, { useMemo, useState } from 'react';
import { CheckCircle2, Flame, Headphones, Sparkles, Volume2, X, XCircle } from 'lucide-react';
import { SrsEntry, VocabItem } from '../types';
import { playAudio } from '../lib/audio';
import { checkDictationMatch } from '../lib/text';
import { todayStr } from '../lib/storage';
import { KuroLogo } from './KuroLogo';

interface Props {
  allWords: VocabItem[];
  lessonWords: VocabItem[];
  srsMap: Record<string, SrsEntry>;
  onRecordSrs: (id: string, isCorrect: boolean) => void;
  onCompleteDictation: (wordId: string, hadMistake: boolean) => void;
  onFinishBonus: () => void;
  onClose: () => void;
}

type MixStep =
  | { kind: 'srs'; word: VocabItem }
  | { kind: 'dictation'; word: VocabItem };

export const DailyMixModal: React.FC<Props> = ({
  allWords,
  lessonWords,
  srsMap,
  onRecordSrs,
  onCompleteDictation,
  onFinishBonus,
  onClose,
}) => {
  const steps: MixStep[] = useMemo(() => {
    const today = todayStr();
    const dueSrs = allWords
      .filter((w) => {
        const e = srsMap[w.id];
        return e && e.nextDue <= today;
      })
      .slice(0, 5);

    const srsList = dueSrs.length > 0 ? dueSrs : lessonWords.slice(0, 5);
    const dictList = lessonWords
      .filter((w) => w.example && w.example.trim().length > 0)
      .slice(0, 3);

    return [
      ...srsList.map((word) => ({ kind: 'srs' as const, word })),
      ...dictList.map((word) => ({ kind: 'dictation' as const, word })),
    ];
  }, [allWords, lessonWords, srsMap]);

  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [typed, setTyped] = useState('');
  const [finished, setFinished] = useState(false);

  const cur = steps[idx];
  const pct = steps.length ? Math.round(((finished ? steps.length : idx) / steps.length) * 100) : 100;

  const advance = () => {
    setRevealed(false);
    setTyped('');
    if (idx + 1 >= steps.length) {
      setFinished(true);
      onFinishBonus();
    } else {
      setIdx((i) => i + 1);
    }
  };

  const dictMatch = useMemo(() => {
    if (!cur || cur.kind !== 'dictation') return null;
    return checkDictationMatch(typed, cur.word.example, cur.word.pinyin || '', true);
  }, [cur, typed]);

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 120,
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card"
        style={{ width: '100%', maxWidth: 560, padding: 22, position: 'relative' }}
      >
        <button
          className="icon-btn"
          onClick={onClose}
          style={{ position: 'absolute', top: 14, right: 14 }}
          aria-label="Đóng"
        >
          <X size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <KuroLogo size={38} mood={finished ? 'happy' : 'normal'} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>
              ⚡ Phiên học hôm nay (Daily Mix 5 phút)
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {finished
                ? 'Hoàn thành xuất sắc!'
                : `Bước ${idx + 1}/${steps.length} · ${
                    cur?.kind === 'srs' ? 'Ôn nhanh SRS' : 'Nghe chép câu ngắn'
                  }`}
            </div>
          </div>
        </div>

        <div className="streak-bar" style={{ marginBottom: 18 }}>
          <div className="streak-fill" style={{ width: `${pct}%` }} />
        </div>

        {finished || !cur ? (
          <div style={{ textAlign: 'center', padding: '18px 8px' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              <KuroLogo size={72} mood="happy" />
            </div>
            <h3 style={{ fontSize: 21, fontWeight: 800 }}>
              Giữ vững Streak thành công!
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
              Bạn đã hoàn thành toàn bộ phiên Daily Mix 5 phút và nhận thưởng{' '}
              <strong style={{ color: 'var(--amber)' }}>+25 XP</strong>!
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 18 }}>
              <button className="btn btn-jade" onClick={onClose}>
                <Flame size={16} /> Tuyệt vời!
              </button>
            </div>
          </div>
        ) : cur.kind === 'srs' ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--amber)', fontWeight: 700, marginBottom: 6 }}>
              ÔN NHANH TỪ VỰNG · HSK {cur.word.level} BÀI {cur.word.bai}
            </div>
            <div className="hanzi" style={{ fontSize: 52, fontWeight: 700 }}>
              {cur.word.word}
            </div>
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 10 }}
              onClick={() => playAudio(cur.word.audio_word, cur.word.word)}
            >
              <Volume2 size={15} /> Nghe phát âm
            </button>

            {revealed ? (
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <div style={{ color: 'var(--amber)', fontWeight: 600, fontSize: 16 }}>
                  {cur.word.word_pinyin}
                  {cur.word.am_han_viet ? ` · ${cur.word.am_han_viet}` : ''}
                </div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4 }}>{cur.word.meaning}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
                  <span className="hanzi">{cur.word.example}</span> — {cur.word.meaning_ex}
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 16 }}>
                  <button
                    className="btn btn-coral"
                    onClick={() => {
                      onRecordSrs(cur.word.id, false);
                      advance();
                    }}
                  >
                    <XCircle size={15} /> Quên rồi
                  </button>
                  <button
                    className="btn btn-jade"
                    onClick={() => {
                      onRecordSrs(cur.word.id, true);
                      advance();
                    }}
                  >
                    <CheckCircle2 size={15} /> Đã nhớ
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 18 }}>
                <button className="btn btn-coral" onClick={() => setRevealed(true)}>
                  Xem đáp án
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--coral)', fontWeight: 700 }}>
                <Headphones size={13} style={{ display: 'inline', marginRight: 4 }} />
                NGHE CHÉP NHANH · Từ trọng tâm: <span className="hanzi">{cur.word.word}</span>
              </span>
              <button
                className="btn btn-amber btn-sm"
                onClick={() => playAudio(cur.word.audio_example, cur.word.example)}
              >
                <Volume2 size={14} /> Nghe câu
              </button>
            </div>

            <textarea
              className={`dictation-textarea hanzi ${dictMatch?.isExact ? 'correct' : ''}`}
              style={{ minHeight: 74 }}
              placeholder="Nghe câu ví dụ và gõ chữ Hán hoặc Pinyin..."
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />

            {dictMatch?.isExact && (
              <div
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--jade-soft)',
                  border: '1px solid var(--jade)',
                  fontSize: 13,
                }}
              >
                <strong style={{ color: 'var(--jade)' }}>
                  <Sparkles size={14} style={{ display: 'inline', marginRight: 4 }} />
                  Chính xác!
                </strong>{' '}
                <span className="hanzi">{cur.word.example}</span> — {cur.word.meaning_ex}
              </div>
            )}

            {revealed && !dictMatch?.isExact && (
              <div
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--amber-soft)',
                  border: '1px solid var(--amber)',
                  fontSize: 13,
                }}
              >
                <div className="hanzi" style={{ fontWeight: 700 }}>{cur.word.example}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{cur.word.pinyin}</div>
                <div style={{ fontSize: 12 }}>{cur.word.meaning_ex}</div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 14 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setRevealed(true)}>
                Hiện đáp án
              </button>
              <button
                className={`btn ${dictMatch?.isExact ? 'btn-jade' : 'btn-coral'}`}
                onClick={() => {
                  onCompleteDictation(cur.word.id, !dictMatch?.isExact || revealed);
                  advance();
                }}
              >
                {dictMatch?.isExact ? 'Tiếp tục →' : 'Bỏ qua / Tiếp →'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
