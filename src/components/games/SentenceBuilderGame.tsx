import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight, RotateCcw, Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio, stopAudio } from '../../lib/audio';
import { tokenizeSentence } from '../../lib/text';
import { playComboCorrect, playGameClick, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';

interface Props {
  words: VocabItem[];
  allLevelWords: VocabItem[];
  onWordResult: (wordId: string, isCorrect: boolean) => void;
  onFinishGame: (score: number, bestKey: string) => void;
  bestKey: string;
  prevBest?: number;
  onBackToHub?: () => void;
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
  prevBest = 0,
  onBackToHub,
}) => {
  const [seed, setSeed] = useState(0);
  const pool = useMemo(() => {
    const valid = words.filter(
      (w) => w.example && tokenizeSentence(w.example, w.word).filter((c) => c.isWord).length >= 2
    );
    return shuffle(valid).slice(0, 10);
  }, [words, seed]);

  const [idx, setIdx] = useState(0);
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [solved, setSolved] = useState<'none' | 'win' | 'revealed'>('none');
  const [starsEarned, setStarsEarned] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);
  const [finished, setFinished] = useState(false);

  const cur = pool[idx];

  const { targetChunks, tilePool } = useMemo(() => {
    if (!cur) return { targetChunks: [] as string[], tilePool: [] as { id: number; text: string }[] };
    const tChunks = tokenizeSentence(cur.example, cur.word)
      .filter((c) => c.isWord)
      .map((c) => c.text);

    const distractors = shuffle(
      allLevelWords
        .filter((w) => w.id !== cur.id && w.word && !tChunks.includes(w.word))
        .map((w) => w.word)
    ).slice(0, Math.min(3, Math.max(2, Math.floor(tChunks.length / 2))));

    const tiles = shuffle([...tChunks, ...distractors]).map((text, i) => ({ id: i, text }));
    return { targetChunks: tChunks, tilePool: tiles };
  }, [cur?.id, allLevelWords]);

  const playSentence = () => {
    if (!cur) return;
    playAudio(cur.audio_example, cur.example, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  useEffect(() => {
    if (cur && !finished) {
      playSentence();
    }
    return () => stopAudio();
  }, [cur?.id, finished]);

  const handleToggleTile = (tileId: number) => {
    if (solved !== 'none') return;
    playGameClick();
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
      const nc = firstTry ? combo + 1 : 0;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const pts = firstTry ? 110 + Math.min(4, nc) * 15 : 50;
      setSolved('win');
      if (firstTry) setStarsEarned((s) => s + 1);
      setScore((s) => s + pts);
      setScorePop({ key: Date.now(), text: `+${pts}`, tone: 'jade' });
      onWordResult(cur.id, firstTry);
      playComboCorrect(Math.max(1, nc));
      playSentence();
    } else {
      const nextAtt = attempts + 1;
      setAttempts(nextAtt);
      setCombo(0);
      setScreenShake(true);
      playGameWrong();
      setScorePop({ key: Date.now(), text: `Thử lại (${nextAtt}/3)`, tone: 'coral' });
      setTimeout(() => setScreenShake(false), 280);
      if (nextAtt >= 3) {
        setSolved('revealed');
        onWordResult(cur.id, false);
        playSentence();
      }
    }
  };

  const handleNext = () => {
    playGameClick();
    if (idx + 1 >= pool.length) {
      setFinished(true);
      playVictoryFanfare();
      onFinishGame(score, bestKey);
    } else {
      setIdx((i) => i + 1);
      setPickedIds([]);
      setAttempts(0);
      setSolved('none');
    }
  };

  const restart = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setPickedIds([]);
    setAttempts(0);
    setSolved('none');
    setStarsEarned(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setFinished(false);
  };

  if (pool.length === 0) {
    return <div className="card">Chưa đủ câu ví dụ trong phạm vi này để chơi Ráp Câu.</div>;
  }

  if (finished) {
    const ratio = starsEarned / pool.length;
    const starCount: 1 | 2 | 3 = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    return (
      <GameResultModal
        title="Hoàn Thành Ráp Câu Nghe!"
        subtitle={`Đúng ngay lần đầu ${starsEarned}/${pool.length} câu`}
        won
        score={score}
        prevBest={prevBest}
        maxCombo={maxCombo}
        stars={starCount}
        onReplay={restart}
        onBackToHub={onBackToHub}
      />
    );
  }

  return (
    <div className={`card game-stage-card ${screenShake ? 'game-screen-shake' : ''}`}>
      <ScorePopOverlay pop={scorePop} />
      <GameHUD current={idx} total={pool.length} score={score} combo={combo} />

      <div className="game-prompt-banner">
        <button
          type="button"
          className={`btn-3d btn-3d-amber sb-audio-btn ${isSpeaking ? 'speaking' : ''}`}
          onClick={playSentence}
        >
          <Volume2 size={18} />
          <span>Nghe câu mẫu</span>
          <span className={`sb-mini-waves ${isSpeaking ? 'active' : ''}`} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </button>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 10 }}>
          Nghĩa: <strong style={{ color: 'var(--text)' }}>{cur.meaning_ex}</strong>
        </div>
        {attempts >= 2 && (
          <div style={{ fontSize: 13, color: 'var(--amber)', marginTop: 4, fontWeight: 600 }}>
            Gợi ý Pinyin: {cur.pinyin}
          </div>
        )}
      </div>

      {/* Duolingo-style Answer Tray */}
      <div className={`sb-answer-tray ${solved === 'win' ? 'tray-ok' : ''}`}>
        {pickedIds.length === 0 ? (
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Chạm các viên gạch chữ Hán bên dưới theo đúng thứ tự nghe được...
          </span>
        ) : (
          pickedIds.map((id) => {
            const tile = tilePool.find((t) => t.id === id);
            return (
              <button
                key={id}
                type="button"
                className="btn-3d btn-3d-coral sb-duo-tile tile-slide-in hanzi"
                onClick={() => handleToggleTile(id)}
              >
                {tile?.text}
              </button>
            );
          })
        )}
      </div>

      {/* Duolingo-style 3D Tile Bank */}
      <div className="sb-tile-bank">
        {tilePool.map((t) => {
          const used = pickedIds.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              className={`btn-3d btn-3d-cockpit sb-duo-tile hanzi ${used ? 'used' : ''}`}
              disabled={used || solved !== 'none'}
              onClick={() => handleToggleTile(t.id)}
            >
              {t.text}
            </button>
          );
        })}
      </div>

      {solved !== 'none' ? (
        <div
          className={`cinema-answer-reveal ${solved === 'win' ? 'exact' : 'hint'}`}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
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
            <div className="hanzi" style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>
              {cur.example}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{cur.pinyin}</div>
          </div>
          <button type="button" className="btn-3d btn-3d-coral btn-3d-sm" onClick={handleNext}>
            Tiếp tục <ChevronRight size={15} />
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button
            type="button"
            className="btn-3d btn-3d-ghost btn-3d-sm"
            onClick={() => setPickedIds([])}
            disabled={pickedIds.length === 0}
          >
            <RotateCcw size={14} /> Xếp lại
          </button>
          <button
            type="button"
            className="btn-3d btn-3d-coral btn-3d-sm"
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
