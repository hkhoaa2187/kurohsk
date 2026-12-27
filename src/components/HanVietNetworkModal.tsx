import React, { useMemo, useState } from 'react';
import { Network, Star, Volume2, X } from 'lucide-react';
import { VocabItem } from '../types';
import { playAudio } from '../lib/audio';

interface Props {
  initialChar: string;
  allWords: VocabItem[];
  stars: Set<string>;
  onToggleStar: (id: string) => void;
  onClose: () => void;
}

const CJK_RE = /[\u4e00-\u9fff]/;

export const HanVietNetworkModal: React.FC<Props> = ({
  initialChar,
  allWords,
  stars,
  onToggleStar,
  onClose,
}) => {
  const [activeChar, setActiveChar] = useState(initialChar);
  const [filterLevel, setFilterLevel] = useState<number | 'all'>('all');

  const relatedWords = useMemo(() => {
    if (!activeChar) return [];
    return allWords
      .filter((w) => (w.word || '').includes(activeChar))
      .sort((a, b) => a.level - b.level || a.bai - b.bai);
  }, [activeChar, allWords]);

  const filtered = useMemo(() => {
    if (filterLevel === 'all') return relatedWords;
    return relatedWords.filter((w) => w.level === filterLevel);
  }, [relatedWords, filterLevel]);

  const levelCounts = useMemo(() => {
    const map: Record<number, number> = {};
    relatedWords.forEach((w) => {
      map[w.level] = (map[w.level] || 0) + 1;
    });
    return map;
  }, [relatedWords]);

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
        zIndex: 130,
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card"
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '84vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 20,
          position: 'relative',
        }}
      >
        <button
          className="icon-btn"
          onClick={onClose}
          style={{ position: 'absolute', top: 14, right: 14 }}
          aria-label="Đóng"
        >
          <X size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div
            className="hanzi"
            style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: 'var(--amber-soft)',
              border: '1.5px solid var(--amber)',
              color: 'var(--amber)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 30,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {activeChar}
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Network size={16} color="var(--amber)" /> Mạng lưới từ cùng gốc Hán-Việt
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Tìm thấy <strong>{relatedWords.length}</strong> từ HSK 1–6 chứa chữ{' '}
              <strong className="hanzi" style={{ color: 'var(--text)' }}>{activeChar}</strong> · Bấm vào chữ Hán khác để mở rộng mạng lưới
            </div>
          </div>
        </div>

        <div className="level-pills" style={{ marginBottom: 12, alignSelf: 'flex-start' }}>
          <button
            className={`level-pill ${filterLevel === 'all' ? 'active' : ''}`}
            onClick={() => setFilterLevel('all')}
          >
            Tất cả ({relatedWords.length})
          </button>
          {[1, 2, 3, 4, 5, 6].map((lv) =>
            levelCounts[lv] ? (
              <button
                key={lv}
                className={`level-pill ${filterLevel === lv ? 'active' : ''}`}
                onClick={() => setFilterLevel(lv)}
              >
                HSK {lv} ({levelCounts[lv]})
              </button>
            ) : null
          )}
        </div>

        <div
          style={{
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 8,
            paddingRight: 2,
          }}
        >
          {filtered.slice(0, 80).map((w) => (
            <div
              key={w.id}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: '10px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                  <span className="hanzi" style={{ fontSize: 20, fontWeight: 700 }}>
                    {w.word.split('').map((ch, idx) =>
                      CJK_RE.test(ch) ? (
                        <button
                          key={idx}
                          onClick={() => setActiveChar(ch)}
                          title={`Xem mạng lưới chữ ${ch}`}
                          style={{
                            color: ch === activeChar ? 'var(--amber)' : 'var(--text)',
                            fontWeight: ch === activeChar ? 800 : 700,
                            textDecoration: ch === activeChar ? 'underline' : 'none',
                            padding: 0,
                            fontSize: 'inherit',
                          }}
                        >
                          {ch}
                        </button>
                      ) : (
                        <span key={idx}>{ch}</span>
                      )
                    )}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--amber)', fontWeight: 600 }}>
                    {w.word_pinyin}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      padding: '1px 6px',
                      borderRadius: 6,
                      background: 'var(--coral-soft)',
                      color: 'var(--coral)',
                      fontWeight: 700,
                    }}
                  >
                    HSK {w.level}·B{w.bai}
                  </span>
                </div>
                {w.am_han_viet && (
                  <div style={{ fontSize: 11, color: 'var(--blue)', fontWeight: 600, marginTop: 2 }}>
                    Hán-Việt: {w.am_han_viet}
                  </div>
                )}
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {w.meaning}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                <button
                  className="icon-btn"
                  title="Nghe từ"
                  onClick={() => playAudio(w.audio_word, w.word)}
                >
                  <Volume2 size={13} />
                </button>
                <button
                  className="icon-btn"
                  title="Lưu sao"
                  onClick={() => onToggleStar(w.id)}
                >
                  <Star
                    size={13}
                    fill={stars.has(w.id) ? 'var(--amber)' : 'none'}
                    color={stars.has(w.id) ? 'var(--amber)' : 'currentColor'}
                  />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
