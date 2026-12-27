import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playCompleteChime, playHintTick, playUnlockChime } from '../../lib/sfx';

interface Props {
  words: VocabItem[];
  allLevelWords: VocabItem[];
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onFinishGame: (score: number, bestKey: string) => void;
  bestKey: string;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const ContextFillGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [seed, setSeed] = useState(0);
  const queue = useMemo(() => {
    const valid = words.filter((w) => w.example && w.word && w.example.includes(w.word));
    return shuffle(valid.length >= 4 ? valid : words).slice(0, 10);
  }, [words, seed]);

  const [idx, setIdx] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [resolved, setResolved] = useState<'none' | 'win' | 'revealed'>('none');
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const cur = queue[idx];

  const options = useMemo(() => {
    if (!cur) return [];
    const dist = shuffle(allLevelWords.filter((w) => w.id !== cur.id)).slice(0, 2);
    return shuffle([cur, ...dist]);
  }, [cur?.id, allLevelWords]);

  useEffect(() => {
    if (cur && !finished) {
      playAudio(cur.audio_example, cur.example);
    }
  }, [cur?.id, finished]);

  const maskedSentence = useMemo(() => {
    if (!cur) return '';
    if (cur.example && cur.word && cur.example.includes(cur.word)) {
      return cur.example.replace(cur.word, ' ＿＿＿ ');
    }
    return cur.example || '';
  }, [cur]);

  const handleChoose = (opt: VocabItem) => {
    if (!cur || resolved !== 'none') return;
    if (opt.id === cur.id) {
      const pts = attempts === 0 ? 100 : 50;
      setScore((s) => s + pts);
      setResolved('win');
      onWordResult(cur.id, attempts === 0);
      playUnlockChime();
      playAudio(cur.audio_example, cur.example);
    } else {
      const na = attempts + 1;
      setAttempts(na);
      playHintTick();
      if (na >= 2) {
        setResolved('revealed');
        onWordResult(cur.id, false);
        playAudio(cur.audio_example, cur.example);
      }
    }
  };

  const handleNext = () => {
    if (idx + 1 >= queue.length) {
      setFinished(true);
      playCompleteChime();
      onFinishGame(score, bestKey);
    } else {
      setIdx((i) => i + 1);
      setAttempts(0);
      setResolved('none');
    }
  };

  if (finished) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>💬🏆</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>Hoàn thành Điền Khuyết Ngữ Cảnh!</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Tổng điểm: <strong style={{ color: 'var(--jade)', fontSize: 18 }}>{score}</strong>
        </p>
        <button
          className="btn btn-coral"
          style={{ marginTop: 18 }}
          onClick={() => {
            setSeed((s) => s + 1);
            setIdx(0);
            setAttempts(0);
            setResolved('none');
            setScore(0);
            setFinished(false);
          }}
        >
          <RotateCcw size={15} /> Chơi lại
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
        <span style={{ color: 'var(--text-muted)' }}>
          Tình huống <strong>{idx + 1}</strong> / {queue.length}
        </span>
        <strong style={{ color: 'var(--jade)' }}>{score} điểm</strong>
      </div>

      {cur && (
        <div
          style={{
            padding: 16,
            borderRadius: 12,
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            textAlign: 'center',
          }}
        >
          <div className="hanzi" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.5 }}>
            {resolved === 'none' ? maskedSentence : cur.example}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            {cur.meaning_ex}
          </div>
          <button
            className="btn btn-amber btn-sm"
            style={{ marginTop: 10 }}
            onClick={() => playAudio(cur.audio_example, cur.example)}
          >
            <Volume2 size={15} /> Nghe cả câu
          </button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {options.map((opt) => {
          const isAns = cur && opt.id === cur.id;
          let border = 'var(--border)';
          let bg = 'var(--bg-card)';
          if (resolved !== 'none' && isAns) {
            border = 'var(--jade)';
            bg = 'var(--jade-soft)';
          }
          return (
            <div
              key={opt.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                background: bg,
                border: `1.5px solid ${border}`,
              }}
            >
              {/* Independent preview audio button (does NOT count as answer!) */}
              <button
                type="button"
                className="icon-btn"
                title="Nghe thử từ này (không tính chọn)"
                onClick={() => playAudio(opt.audio_word, opt.word)}
              >
                <Volume2 size={15} />
              </button>
              <button
                type="button"
                disabled={resolved !== 'none'}
                onClick={() => handleChoose(opt)}
                style={{ flex: 1, textAlign: 'left', padding: '4px 6px' }}
              >
                <span className="hanzi" style={{ fontSize: 20, fontWeight: 700 }}>
                  {opt.word}
                </span>
                {resolved !== 'none' && (
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)', marginLeft: 8 }}>
                    ({opt.word_pinyin}) — {opt.meaning}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {attempts === 1 && resolved === 'none' && (
        <div style={{ fontSize: 12, color: 'var(--coral)', textAlign: 'center' }}>
          Chưa đúng — bấm loa nhỏ để nghe thử từng đáp án rồi chọn lại nhé!
        </div>
      )}

      {resolved !== 'none' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 700, color: resolved === 'win' ? 'var(--jade)' : 'var(--amber)' }}>
            {resolved === 'win' ? (
              <>
                <CheckCircle2 size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> Chuẩn xác!
              </>
            ) : (
              `Đáp án đúng: ${cur?.word} (${cur?.word_pinyin})`
            )}
          </span>
          <button className="btn btn-coral" onClick={handleNext}>
            Câu tiếp →
          </button>
        </div>
      )}
    </div>
  );
};
