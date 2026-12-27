import React, { useState } from 'react';
import { Headphones, Plus, Trash2, Youtube } from 'lucide-react';
import { CustomYoutubeLesson, LessonProgress, LessonVideo } from '../types';
import { ListeningStudio } from './ListeningStudio';

interface Props {
  customVideos: CustomYoutubeLesson[];
  stars: Set<string>;
  onSaveVideo: (lesson: CustomYoutubeLesson) => void;
  onDeleteVideo: (videoId: string) => void;
  onToggleStar: (id: string) => void;
  onCompleteItem: (wordId: string, hadMistake: boolean) => void;
  onInspectHanzi?: (char: string) => void;
  onOpenPlaylists?: () => void;
}

export function extractYoutubeId(input: string): string | null {
  const s = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id.length === 11 ? id : null;
    }
    const v = u.searchParams.get('v');
    if (v && v.length === 11) return v;
    const m = u.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
    if (m) return m[1];
  } catch {
    // not a valid URL
  }
  return null;
}

export const FreeDictationView: React.FC<Props> = ({
  customVideos,
  stars,
  onSaveVideo,
  onDeleteVideo,
  onToggleStar,
  onCompleteItem,
  onInspectHanzi,
  onOpenPlaylists,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<CustomYoutubeLesson | null>(
    customVideos[0] || null
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const vid = extractYoutubeId(urlInput);
    if (!vid) {
      setErr('Link hoặc ID YouTube không hợp lệ (ví dụ: https://www.youtube.com/watch?v=...).');
      return;
    }
    const item: CustomYoutubeLesson = {
      id: `custom-${vid}`,
      videoId: vid,
      title: titleInput.trim() || `Video YouTube (${vid})`,
      createdAt: Date.now(),
    };
    onSaveVideo(item);
    setActiveVideo(item);
    setUrlInput('');
    setTitleInput('');
  };

  const activeLessonVideo: LessonVideo | null = activeVideo
    ? {
        videoId: activeVideo.videoId,
        title: activeVideo.title,
        duration: '',
        bai: 1,
        volume: 'Tự do',
        playlistId: '',
      }
    : null;

  const emptyProgress: LessonProgress = {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 1320, margin: '0 auto' }}>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Youtube size={18} color="#ff4e45" />
            <h2 style={{ fontSize: 18, fontWeight: 800 }}>
              Nghe Chép Tự Do (YouTube bất kỳ)
            </h2>
          </div>
          {onOpenPlaylists && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenPlaylists}>
              <Youtube size={14} color="var(--coral)" /> Thư viện 76 bài khóa HSK 3–5 →
            </button>
          )}
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
          Dán link vlog, phim Hoa ngữ, podcast hoặc tin tức YouTube. Hệ thống tự cắt đoạn 6 giây để tự dừng sạch sẽ — bạn có thể bấm nút <strong>Nạp .SRT</strong> trong phòng nghe để chấm tự động từng chữ Hán.
        </p>

        <form
          onSubmit={handleAdd}
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <input
            type="text"
            className="search-input"
            style={{ flex: '2 1 280px', paddingLeft: 14 }}
            placeholder="Dán link YouTube (https://youtube.com/watch?v=...) hoặc Video ID..."
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            required
          />
          <input
            type="text"
            className="search-input"
            style={{ flex: '1 1 180px', paddingLeft: 14 }}
            placeholder="Tên bài (tùy chọn)..."
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
          />
          <button type="submit" className="btn btn-coral">
            <Plus size={15} /> Mở phòng Nghe Chép
          </button>
        </form>
        {err && <div style={{ color: 'var(--coral)', fontSize: 12, marginTop: 8 }}>{err}</div>}

        {customVideos.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {customVideos.map((v) => {
              const isSelected = activeVideo?.videoId === v.videoId;
              return (
                <div
                  key={v.videoId}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 10px',
                    borderRadius: 99,
                    background: isSelected ? 'var(--coral-soft)' : 'var(--bg-card)',
                    border: `1px solid ${isSelected ? 'var(--coral)' : 'var(--border)'}`,
                    fontSize: 12,
                  }}
                >
                  <button
                    onClick={() => setActiveVideo(v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontWeight: isSelected ? 700 : 500,
                      color: 'var(--text)',
                    }}
                  >
                    <Headphones size={12} /> {v.title}
                  </button>
                  <button
                    title="Xóa video này"
                    onClick={() => {
                      onDeleteVideo(v.videoId);
                      if (activeVideo?.videoId === v.videoId) {
                        const rest = customVideos.filter((x) => x.videoId !== v.videoId);
                        setActiveVideo(rest[0] || null);
                      }
                    }}
                    style={{ color: 'var(--text-muted)', display: 'inline-flex' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeLessonVideo ? (
        <ListeningStudio
          key={activeLessonVideo.videoId}
          level={0}
          bai={1}
          lessons={[1]}
          words={[]}
          meta={null}
          lessonVideo={activeLessonVideo}
          videoTimeline={null}
          stars={stars}
          lessonProgress={emptyProgress}
          onChangeLesson={() => {}}
          onToggleStar={onToggleStar}
          onCompleteItem={onCompleteItem}
          onInspectHanzi={onInspectHanzi}
        />
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
          <Youtube size={36} color="#ff4e45" style={{ margin: '0 auto 10px' }} />
          <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text)' }}>
            Chưa có video tự do nào
          </div>
          <p style={{ fontSize: 13, marginTop: 6 }}>
            Dán một đường link YouTube tiếng Trung bất kỳ ở ô phía trên để bắt đầu luyện nghe chép ngay!
          </p>
        </div>
      )}
    </div>
  );
};
