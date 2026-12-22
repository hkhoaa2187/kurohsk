import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Headphones,
  Play,
  Youtube,
} from 'lucide-react';
import { HskMeta, LessonVideo, VideosByLevel } from '../types';

interface Props {
  meta: HskMeta | null;
  videosByLevel: VideosByLevel;
  onPracticeLesson: (level: number, bai: number) => void;
}

export const PlaylistsView: React.FC<Props> = ({
  videosByLevel,
  onPracticeLesson,
}) => {
  const availableLevels = useMemo(
    () => Object.keys(videosByLevel).sort((a, b) => Number(a) - Number(b)),
    [videosByLevel]
  );

  const [selectedLevel, setSelectedLevel] = useState<string>('3');
  const [selectedVolume, setSelectedVolume] = useState<string>('all');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);

  const levelVideos = videosByLevel[selectedLevel] || [];

  const volumes = useMemo(() => {
    const vols = Array.from(new Set(levelVideos.map((v) => v.volume)));
    return vols.length > 1 ? vols : [];
  }, [levelVideos]);

  const filteredVideos = useMemo(() => {
    if (selectedVolume === 'all' || volumes.length === 0) return levelVideos;
    return levelVideos.filter((v) => v.volume === selectedVolume);
  }, [levelVideos, selectedVolume, volumes.length]);

  const currentIdx = useMemo(() => {
    const found = filteredVideos.findIndex((v) => v.videoId === selectedVideoId);
    return found >= 0 ? found : 0;
  }, [filteredVideos, selectedVideoId]);

  const currentVideo: LessonVideo | undefined = filteredVideos[currentIdx];

  const handleSelectLevel = (lv: string) => {
    setSelectedLevel(lv);
    setSelectedVolume('all');
    const first = videosByLevel[lv]?.[0];
    setSelectedVideoId(first ? first.videoId : null);
  };

  const cleanTitle = (t: string) =>
    t
      .replace(/^Giáo trình chuẩn HSK \d+\s*\|\s*/i, '')
      .replace(/\s*\|\s*Bài khóa$/i, '')
      .trim();

  const totalAllVideos = useMemo(
    () => Object.values(videosByLevel).reduce((s, arr) => s + arr.length, 0),
    [videosByLevel]
  );

  return (
    <div style={{ maxWidth: 1220, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="lesson-bar" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>
            Thư viện Video Bài Khóa HSK ({totalAllVideos} bài đầy đủ)
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
            Chọn trực tiếp từng bài HSK 3 (20 bài), HSK 4 (20 bài) và HSK 5 (36 bài) để xem và luyện nghe chép.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="level-pills">
            {availableLevels.map((lv) => (
              <button
                key={lv}
                className={`level-pill ${selectedLevel === lv ? 'active' : ''}`}
                onClick={() => handleSelectLevel(lv)}
              >
                HSK {lv} ({videosByLevel[lv]?.length || 0} bài)
              </button>
            ))}
          </div>

          {volumes.length > 0 && (
            <div className="level-pills">
              <button
                className={`level-pill ${selectedVolume === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedVolume('all')}
              >
                Tất cả
              </button>
              {volumes.map((vol) => (
                <button
                  key={vol}
                  className={`level-pill ${selectedVolume === vol ? 'active' : ''}`}
                  onClick={() => setSelectedVolume(vol)}
                >
                  Quyển {vol}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '340px minmax(0, 1fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* LEFT: Full Scrollable Lesson List */}
        <div
          className="card"
          style={{
            padding: 10,
            maxHeight: 'calc(100vh - 185px)',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {filteredVideos.map((v) => {
            const active = currentVideo?.videoId === v.videoId;
            return (
              <button
                key={v.videoId}
                onClick={() => setSelectedVideoId(v.videoId)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  textAlign: 'left',
                  background: active ? 'var(--coral-soft)' : 'var(--bg-card)',
                  border: `1.5px solid ${active ? 'var(--coral)' : 'var(--border)'}`,
                  transition: 'all 0.15s',
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: active ? 'var(--coral)' : 'var(--bg-input)',
                    color: active ? '#fff' : 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  {active ? <Play size={14} fill="currentColor" /> : `B${v.bai}`}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    className="hanzi"
                    style={{
                      fontSize: 13,
                      fontWeight: active ? 700 : 600,
                      color: active ? 'var(--text)' : 'var(--text-secondary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {cleanTitle(v.title)}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    HSK {selectedLevel}
                    {v.volume !== 'Toàn bộ' ? ` · Quyển ${v.volume}` : ''} · Bài {v.bai}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* RIGHT: Active Video Player */}
        <div className="card" style={{ padding: 16 }}>
          {currentVideo ? (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Youtube size={18} color="#ff4e45" />
                    <span className="hanzi" style={{ fontWeight: 700, fontSize: 16 }}>
                      {cleanTitle(currentVideo.title)}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    HSK {selectedLevel}
                    {currentVideo.volume !== 'Toàn bộ' ? ` · Quyển ${currentVideo.volume}` : ''} · Bài{' '}
                    {currentVideo.bai} ({currentIdx + 1}/{filteredVideos.length})
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-amber btn-sm"
                    onClick={() => onPracticeLesson(Number(selectedLevel), currentVideo.bai)}
                  >
                    <Headphones size={14} /> Nghe Chép bài này
                  </button>
                  <a
                    href={`https://www.youtube.com/watch?v=${currentVideo.videoId}&list=${currentVideo.playlistId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <ExternalLink size={14} /> YouTube
                  </a>
                </div>
              </div>

              <div
                style={{
                  position: 'relative',
                  paddingBottom: '56.25%',
                  height: 0,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#000',
                }}
              >
                <iframe
                  key={currentVideo.videoId}
                  src={`https://www.youtube.com/embed/${currentVideo.videoId}?rel=0`}
                  title={currentVideo.title}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    border: 0,
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 14,
                  gap: 10,
                }}
              >
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={currentIdx <= 0}
                  onClick={() => setSelectedVideoId(filteredVideos[currentIdx - 1].videoId)}
                >
                  <ChevronLeft size={15} /> Bài trước
                </button>
                <button
                  className="btn btn-coral btn-sm"
                  disabled={currentIdx >= filteredVideos.length - 1}
                  onClick={() => setSelectedVideoId(filteredVideos[currentIdx + 1].videoId)}
                >
                  Bài tiếp theo <ChevronRight size={15} />
                </button>
              </div>
            </>
          ) : (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
              Đang tải danh sách video bài khóa...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
