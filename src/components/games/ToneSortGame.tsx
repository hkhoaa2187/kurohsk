import React, { useEffect, useMemo, useState } from 'react';
import { Flame, RotateCcw, Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playCompleteChime, playHintTick, playUnlockChime } from '../../lib/sfx';

interface Props {
  words: VocabItem[];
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

function detectFirstTone(pinyin: string): 1 | 2 | 3 | 4 | null {
  if (!pinyin) return null;
  const firstSyllable = pinyin.trim().split(/[\s,;/]+/)[0] || '';
  if (/[āēīōūǖ]/.test(firstSyllable)) return 1;
  if (/[áéíóúǘ]/.test(firstSyllable)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(firstSyllable)) return 3;
  if (/[àèìòùǜ]/.test(firstSyllable)) return 4;
  return null;
}

const TONE_BARNS: { tone: 1 | 2 | 3 | 4; label: string; mark: string; contour: string; color: string }[] = [
  { tone: 1, label: 'Thanh 1', mark: 'ˉ', contour: 'Cao bằng (55)', color: 'var(--coral)' },
  { tone: 2, label: 'Thanh 2', mark: 'ˊ', contour: 'Đi lên (35)', color: 'var(--amber)' },
  { tone: 3, label: 'Thanh 3', mark: 'ˇ', contour: 'Xuống rồi lên (214)', color: 'var(--jade)' },
  { tone: 4, label: 'Thanh 4', mark: 'ˋ', contour: 'Đi xuống mạnh (51)', color: 'var(--blue)' },
];

export const ToneSortGame: React.FC<Props> = ({
  words,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const [seed, setSeed] = useState(0);
  const queue = useMemo(() => {
    const withTone = words
      .map((w) => ({ w, tone: detectFirstTone(w.word_pinyin) }))
      .filter((x): x is { w: VocabItem; tone: 1 | 2 | 3 | 4 } => x.tone !== null);
    return shuffle(withTone).slice(0, Math.min(12, withTone.length));
  }, [words, seed]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [pickedTone, setPickedTone] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);

  const cur = queue[idx];

  useEffect(() => {
    if (cur && !finished) {
      playAudio(cur.w.audio_word, cur.w.word);
    }
  }, [cur?.w.id, finished]);

  const handleSort = (tone: 1 | 2 | 3 | 4) => {
    if (!cur || pickedTone !== null || finished) return;
    setPickedTone(tone);
    const ok = tone === cur.tone;
    onWordResult(cur.w.id, ok);
    let nextScore = score;
    if (ok) {
      const nc = combo + 1;
      setCombo(nc);
      nextScore = score + 60 + Math.min(4, nc) * 15;
      setScore(nextScore);
      playUnlockChime();
    } else {
      setCombo(0);
      playHintTick();
    }
    setTimeout(() => {
      if (idx + 1 >= queue.length) {
        setFinished(true);
        playCompleteChime();
        onFinishGame(nextScore, bestKey);
      } else {
        setIdx((i) => i + 1);
        setPickedTone(null);
      }
    }, 600);
  };

  if (queue.length === 0) {
    return <div className="card">Không đủ từ có dấu thanh điệu trong bài này.</div>;
  }

  if (finished) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 48 }}>🐔🏆</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>Phân loại Thanh điệu xuất sắc!</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Tổng điểm: <strong style={{ color: 'var(--amber)', fontSize: 18 }}>{score}</strong>
        </p>
        <button
          className="btn btn-coral"
          style={{ marginTop: 18 }}
          onClick={() => {
            setSeed((s) => s + 1);
            setIdx(0);
            setScore(0);
            setCombo(0);
            setPickedTone(null);
            setFinished(false);
          }}
        >
          <RotateCcw size={15} /> Chơi lượt mới
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
        <span style={{ color: 'var(--text-muted)' }}>
          Từ <strong>{idx + 1}</strong> / {queue.length}
        </span>
        <span style={{ display: 'inline-flex', gap: 12, fontWeight: 700 }}>
          {combo >= 2 && (
            <span style={{ color: 'var(--amber)' }}>
              <Flame size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> x{combo}
            </span>
          )}
          <span style={{ color: 'var(--jade)' }}>{score} điểm</span>
        </span>
      </div>

      {cur && (
        <div style={{ textAlign: 'center', padding: '6px 0' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            NGHE &amp; ĐƯA ÂM TIẾT ĐẦU TIÊN VÀO ĐÚNG CHUỒNG THANH ĐIỆU
          </div>
          <div className="hanzi" style={{ fontSize: 50, fontWeight: 800, marginTop: 4 }}>
            {cur.w.word}
          </div>
          <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{cur.w.meaning}</div>
          {pickedTone !== null && (
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--amber)', marginTop: 4 }}>
              {cur.w.word_pinyin} (Thanh {cur.tone})
            </div>
          )}
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 8 }}
            onClick={() => playAudio(cur.w.audio_word, cur.w.word)}
          >
            <Volume2 size={14} /> Nghe lại
          </button>
        </div>
      )}

      <div className="grid-2">
        {TONE_BARNS.map((b) => {
          const isAns = cur && b.tone === cur.tone;
          const isPicked = pickedTone === b.tone;
          let border = 'var(--border)';
          let bg = 'var(--bg-card)';
          if (pickedTone !== null) {
            if (isAns) {
              border = 'var(--jade)';
              bg = 'var(--jade-soft)';
            } else if (isPicked) {
              border = 'var(--coral)';
              bg = 'var(--coral-soft)';
            }
          }
          return (
            <button
              key={b.tone}
              onClick={() => handleSort(b.tone)}
              disabled={pickedTone !== null}
              style={{
                background: bg,
                border: `1.5px solid ${border}`,
                borderRadius: 14,
                padding: '16px 14px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 28, fontWeight: 800, color: b.color, lineHeight: 1 }}>
                {b.mark}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>{b.label}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{b.contour}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
