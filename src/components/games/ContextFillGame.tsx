import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Volume2 } from 'lucide-react';
import { VocabItem } from '../../types';
import { playAudio } from '../../lib/audio';
import { playComboCorrect, playGameClick, playGameWrong, playVictoryFanfare } from '../../lib/sfx';
import { GameHUD } from './GameHUD';
import { GameResultModal, ScorePopOverlay } from './GameResultModal';
import { KuroLogo } from '../KuroLogo';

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

export const ContextFillGame: React.FC<Props> = ({
  words,
  allLevelWords,
  onWordResult,
  onFinishGame,
  bestKey,
  prevBest = 0,
  onBackToHub,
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
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [screenShake, setScreenShake] = useState(false);
  const [scorePop, setScorePop] = useState<{ key: number; text: string; tone?: 'jade' | 'coral' | 'amber' } | null>(null);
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

  const sentenceParts = useMemo(() => {
    if (!cur || !cur.example) return { before: '', after: '', hasBlank: false };
    const pos = cur.word ? cur.example.indexOf(cur.word) : -1;
    if (pos === -1) return { before: cur.example, after: '', hasBlank: false };
    return {
      before: cur.example.slice(0, pos),
      after: cur.example.slice(pos + cur.word.length),
      hasBlank: true,
    };
  }, [cur]);

  const handleChoose = (opt: VocabItem) => {
    if (!cur || resolved !== 'none') return;
    if (opt.id === cur.id) {
      const firstTry = attempts === 0;
      const nc = firstTry ? combo + 1 : 0;
      setCombo(nc);
      setMaxCombo((m) => Math.max(m, nc));
      const pts = firstTry ? 100 + Math.min(4, nc) * 15 : 50;
      setScore((s) => s + pts);
      setResolved('win');
      setScorePop({ key: Date.now(), text: `+${pts}`, tone: 'jade' });
      onWordResult(cur.id, firstTry);
      playComboCorrect(Math.max(1, nc));
      playAudio(cur.audio_example, cur.example);
    } else {
      const na = attempts + 1;
      setAttempts(na);
      setCombo(0);
      setMistakes((m) => m + 1);
      setScreenShake(true);
      playGameWrong();
      setScorePop({ key: Date.now(), text: 'Thử lại nhé!', tone: 'coral' });
      setTimeout(() => setScreenShake(false), 280);
      if (na >= 2) {
        setResolved('revealed');
        onWordResult(cur.id, false);
        playAudio(cur.audio_example, cur.example);
      }
    }
  };

  const handleNext = () => {
    playGameClick();
    if (idx + 1 >= queue.length) {
      setFinished(true);
      playVictoryFanfare();
      onFinishGame(score, bestKey);
    } else {
      setIdx((i) => i + 1);
      setAttempts(0);
      setResolved('none');
    }
  };

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (resolved === 'none') {
        const n = Number(e.key);
        if (n >= 1 && n <= 3 && options[n - 1]) {
          e.preventDefault();
          handleChoose(options[n - 1]);
        }
      } else if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, resolved, options, cur?.id, attempts, combo, score, idx]);

  const restart = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setAttempts(0);
    setResolved('none');
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setMistakes(0);
    setFinished(false);
  };

  if (finished) {
    const starsEarned: 1 | 2 | 3 = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
    return (
      <GameResultModal
        title="Bậc Thầy Hội Thoại!"
        subtitle={`Hoàn thành ${queue.length} câu hội thoại · Nhầm ${mistakes} lần`}
        won
        score={score}
        prevBest={prevBest}
        maxCombo={maxCombo}
        stars={starsEarned}
        onReplay={restart}
        onBackToHub={onBackToHub}
      />
    );
  }

  return (
    <div className={`card game-stage-card ${screenShake ? 'game-screen-shake' : ''}`}>
      <ScorePopOverlay pop={scorePop} />
      <GameHUD
        current={idx}
        total={queue.length}
        score={score}
        combo={combo}
        extraLabel={`Hội thoại ${idx + 1}/${queue.length}`}
      />

      {/* WeChat-Style Dialogue Stage */}
      {cur && (
        <div className="wechat-stage">
          <div className="wechat-row">
            <div className="wechat-avatar">
              <KuroLogo size={42} mood={resolved === 'win' ? 'happy' : 'normal'} />
            </div>
            <div className={`wechat-bubble ${resolved === 'win' ? 'filled-ok' : ''}`}>
              <div className="wechat-sender">Kuro · Bạn cùng lớp</div>
              <div className="hanzi wechat-sentence">
                {sentenceParts.hasBlank ? (
                  <>
                    <span>{sentenceParts.before}</span>
                    <span
                      className={`chat-blank-slot ${
                        resolved === 'win' ? 'filled' : resolved === 'revealed' ? 'revealed' : ''
                      }`}
                    >
                      {resolved === 'none' ? '＿＿' : cur.word}
                    </span>
                    <span>{sentenceParts.after}</span>
                  </>
                ) : (
                  cur.example
                )}
              </div>
              {resolved !== 'none' && (
                <div className="wechat-pinyin">{cur.pinyin}</div>
              )}
              <div className="wechat-meaning">{cur.meaning_ex}</div>
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn-3d btn-3d-amber btn-3d-sm"
                  onClick={() => playAudio(cur.audio_example, cur.example)}
                >
                  <Volume2 size={14} /> Nghe cả câu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Horizontal 3D Vocab Choice Chips (with independent preview speaker) */}
      <div className="wechat-choices-row">
        {options.map((opt, i) => {
          const isAns = cur && opt.id === cur.id;
          let toneClass = 'btn-3d-cockpit';
          if (resolved !== 'none' && isAns) toneClass = 'btn-3d-jade';
          return (
            <div key={opt.id} className="wechat-chip-group">
              <button
                type="button"
                className="icon-btn wechat-preview-spk"
                title="Nghe thử từ này"
                onClick={() => playAudio(opt.audio_word, opt.word)}
                aria-label={`Nghe thử ${opt.word}`}
              >
                <Volume2 size={14} />
              </button>
              <button
                type="button"
                disabled={resolved !== 'none'}
                onClick={() => handleChoose(opt)}
                className={`btn-3d ${toneClass} wechat-word-chip`}
              >
                <span className="kbd-corner-badge">{i + 1}</span>
                <span className="hanzi" style={{ fontSize: 20, fontWeight: 800 }}>
                  {opt.word}
                </span>
                {resolved !== 'none' && (
                  <span style={{ fontSize: 11, opacity: 0.85 }}>{opt.word_pinyin}</span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {resolved !== 'none' && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn-3d btn-3d-coral btn-3d-sm" onClick={handleNext}>
            Câu tiếp <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
};
