import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Star, Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio, stopAudio } from '../../lib/audio';
import { tokenizeSentence } from '../../lib/text';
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

export const SentenceBuilderGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
}) => {
  const pool = useMemo(() => {
    const valid = words.filter((w) => w.example && tokenizeSentence(w.example, w.word).filter((c) => c.isWord).length >= 2);
    return shuffle(valid).slice(0, 10);
  }, [words]);

  const [idx, setIdx] = useState(0);
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [solved, setSolved] = useState<'none' | 'win' | 'revealed'>('none');
  const [starsEarned, setStarsEarned] = useState(0);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const cur = pool[idx];

  const { targetChunks, tilePool } = useMemo(() => {
    if (!cur) return { targetChunks: [] as string[], tilePool: [] as { id: number; text: string }[] };
    const tChunks = tokenizeSentence(cur.example, cur.word)
      .filter((c) => c.isWord)
      .map((c) => c.text);

    // Add 2-3 distractor chunks from other words in the level
    const distractors = shuffle(
      allLevelWords
        .filter((w) => w.id !== cur.id && w.word && !tChunks.includes(w.word))
        .map((w) => w.word)
    ).slice(0, Math.min(3, Math.max(2, Math.floor(tChunks.length / 2))));

    const tiles = shuffle([...tChunks, ...distractors]).map((text, i) => ({ id: i, text }));
    return { targetChunks: tChunks, tilePool: tiles };
  }, [cur?.id, allLevelWords]);

  useEffect(() => {
    if (cur && !finished) {
      playAudio(cur.audio_example, cur.example);
    }
    return () => stopAudio();
  }, [cur?.id, finished]);

  const handleToggleTile = (tileId: number) => {
    if (solved !== 'none') return;
    setPickedIds((prev) =>
      prev.includes(tileId) ? prev.filter((x) => x !== tileId) : [...prev, tileId]
    );
  };

  const handleCheck = () => {
    if (!cur || solved !== 'none') return;
    const built = pickedIds.map((id) => tilePool.find((t) => t.id === id)?.text || '').join('');
    const expected = targetChunks.join('');
    if (built === expected) {
      const firstTry = attempts === 0;
      setSolved('win');
      if (firstTry) setStarsEarned((s) => s + 1);
      setScore((s) => s + (firstTry ? 100 : 50));
      onWordResult(cur.id, firstTry);
      playCompleteChime();
      playAudio(cur.audio_example, cur.example);
    } else {
      const nextAtt = attempts + 1;
      setAttempts(nextAtt);
      playHintTick();
      if (nextAtt >= 3) {
        setSolved('revealed');
        onWordResult(cur.id, false);
        playAudio(cur.audio_example, cur.example);
      }
    }
  };

  const handleNext = () => {
    if (idx + 1 >= pool.length) {
      setFinished(true);
      onFinishGame(score, bestKey);
    } else {
      setIdx((i) => i + 1);
      setPickedIds([]);
      setAttempts(0);
      setSolved('none');
    }
  };

  if (pool.length === 0) {
    return <div className="card">Chưa đủ câu ví dụ trong phạm vi này để chơi Ráp Câu.</div>;
  }

  if (finished) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 44 }}>🧩</div>
        <h3 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>Hoàn thành Ráp Câu Nghe!</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
          Điểm: <strong style={{ color: 'var(--jade)' }}>{score}</strong> · Đúng ngay lần đầu:{' '}
          <strong style={{ color: 'var(--amber)' }}>{starsEarned}/{pool.length} ★</strong>
        </p>
        <button
          className="btn btn-coral"
          style={{ marginTop: 18 }}
          onClick={() => {
            setIdx(0);
            setPickedIds([]);
            setAttempts(0);
            setSolved('none');
            setStarsEarned(0);
            setScore(0);
            setFinished(false);
          }}
        >
          <RotateCcw size={15} /> Chơi lại lượt mới
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
        <span style={{ color: 'var(--text-muted)' }}>
          Câu <strong>{idx + 1}</strong> / {pool.length}
        </span>
        <span style={{ display: 'inline-flex', gap: 12, fontWeight: 700 }}>
          <span style={{ color: 'var(--amber)' }}>
            <Star size={14} fill="var(--amber)" style={{ display: 'inline', verticalAlign: '-2px' }} /> {starsEarned}
          </span>
          <span style={{ color: 'var(--jade)' }}>{score} điểm</span>
        </span>
      </div>

      <div style={{ textAlign: 'center' }}>
        <button
          className="btn btn-amber"
          onClick={() => playAudio(cur.audio_example, cur.example)}
        >
          <Volume2 size={18} /> Nghe câu mẫu
        </button>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>
          Nghĩa: <strong style={{ color: 'var(--text)' }}>{cur.meaning_ex}</strong>
        </div>
        {attempts >= 2 && (
          <div style={{ fontSize: 13, color: 'var(--amber)', marginTop: 4, fontWeight: 600 }}>
            Gợi ý Pinyin: {cur.pinyin}
          </div>
        )}
      </div>

      {/* Answer Drop Area */}
      <div className="sb-answer-tray">
        {pickedIds.length === 0 ? (
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Chạm các mảnh chữ bên dưới theo đúng thứ tự nghe được...
          </span>
        ) : (
          pickedIds.map((id) => {
            const tile = tilePool.find((t) => t.id === id);
            return (
              <button
                key={id}
                className="sb-tile picked hanzi"
                onClick={() => handleToggleTile(id)}
              >
                {tile?.text}
              </button>
            );
          })
        )}
      </div>

      {/* Scrambled Tiles */}
      <div className="sb-tile-bank">
        {tilePool.map((t) => {
          const used = pickedIds.includes(t.id);
          return (
            <button
              key={t.id}
              className={`sb-tile hanzi ${used ? 'used' : ''}`}
              disabled={used || solved !== 'none'}
              onClick={() => {
                playUnlockChime();
                handleToggleTile(t.id);
              }}
            >
              {t.text}
            </button>
          );
        })}
      </div>

      {attempts > 0 && solved === 'none' && (
        <div style={{ fontSize: 12, color: 'var(--coral)', textAlign: 'center' }}>
          Chưa khớp (thử lần {attempts}/3) — bấm vào mảnh đã chọn để gỡ hoặc sắp xếp lại nhé!
        </div>
      )}

      {solved !== 'none' && (
        <div
          className={`cinema-answer-reveal ${solved === 'win' ? 'exact' : 'hint'}`}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
        >
          <div>
            <div style={{ fontWeight: 700, color: solved === 'win' ? 'var(--jade)' : 'var(--amber)' }}>
              {solved === 'win' ? (
                <>
                  <CheckCircle2 size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> Chính xác!
                </>
              ) : (
                'Đáp án đúng:'
              )}
            </div>
            <div className="hanzi" style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
              {cur.example}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{cur.pinyin}</div>
          </div>
          <button className="btn btn-coral" onClick={handleNext}>
            Tiếp tục →
          </button>
        </div>
      )}

      {solved === 'none' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setPickedIds([])}
            disabled={pickedIds.length === 0}
          >
            Xóa xếp lại
          </button>
          <button
            className="btn btn-coral"
            onClick={handleCheck}
            disabled={pickedIds.length === 0}
          >
            Kiểm tra câu
          </button>
        </div>
      )}
    </div>
  );
};
