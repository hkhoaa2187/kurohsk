import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Gamepad2,
  Maximize2,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';

export type GameCategory = 'all' | 'pre' | 'yct1' | 'yct2' | 'yct3' | 'yct4';

export interface YctGameItem {
  id: string;
  category: Exclude<GameCategory, 'all'>;
  pack: 'yct12' | 'yct34';
  slug: string;
  icon: string;
  title: string;
  tag: string;
  mode?: string;
}

export const YCT_GAMES: YctGameItem[] = [
  // Pre — Nền tảng phát âm (5 game)
  { id: 'pre-1', category: 'pre', pack: 'yct12', slug: 'game1-nl', icon: '🎈', title: 'Bắn Bom D-T-N-L', tag: 'Nền tảng phát âm' },
  { id: 'pre-2', category: 'pre', pack: 'yct12', slug: 'game2-nng', icon: '🐔', title: 'Về Đúng Chuồng N-NG', tag: 'Nền tảng phát âm' },
  { id: 'pre-3', category: 'pre', pack: 'yct12', slug: 'game3-jqx', icon: '🚀', title: 'Đấu Tàu Vũ Trụ J-Q-X', tag: 'Nền tảng phát âm' },
  { id: 'pre-4', category: 'pre', pack: 'yct12', slug: 'game4-zcs', icon: '🎣', title: 'Câu Cá Z-C-S / ZH-CH-SH', tag: 'Nền tảng phát âm' },
  { id: 'pre-5', category: 'pre', pack: 'yct12', slug: 'game5-full', icon: '🎓', title: 'Đại Tiệc Tốt Nghiệp Pinyin', tag: 'Ôn tổng hợp' },

  // YCT 1 (8 game)
  { id: 'yct1-1', category: 'yct1', pack: 'yct12', slug: 'yct1-game1-sinh-nhat', icon: '🎂', title: 'Đường Đua Sinh Nhật', tag: 'Bài 1–5' },
  { id: 'yct1-2', category: 'yct1', pack: 'yct12', slug: 'yct1-game2-dai-chien-rua-than', icon: '🐢', title: 'Đại Chiến Rùa Thần', tag: 'Ôn tổng 80 từ' },
  { id: 'yct1-3', category: 'yct1', pack: 'yct12', slug: 'yct1-game3-vuon-sao-dem-so', icon: '⭐', title: 'Vườn Sao Đếm Số', tag: 'Bài 1' },
  { id: 'yct1-4', category: 'yct1', pack: 'yct12', slug: 'yct1-game4-vong-quanh-the-gioi', icon: '🌍', title: 'Vòng Quanh Thế Giới', tag: 'Bài 3' },
  { id: 'yct1-5', category: 'yct1', pack: 'yct12', slug: 'yct1-game5-tiec-hoi-tuoi', icon: '🎉', title: 'Tiệc Hỏi Tuổi', tag: 'Bài 5' },
  { id: 'yct1-6', category: 'yct1', pack: 'yct12', slug: 'yct1-game6-vuon-thu', icon: '🦁', title: 'Vườn Thú', tag: 'Bài 7' },
  { id: 'yct1-7', category: 'yct1', pack: 'yct12', slug: 'yct1-game7-lich-tuan', icon: '📅', title: 'Lịch Tuần', tag: 'Bài 9' },
  { id: 'yct1-8', category: 'yct1', pack: 'yct12', slug: 'yct1-game8-nha-hang', icon: '🍽️', title: 'Nhà Hàng Nhỏ', tag: 'Bài 11' },

  // YCT 2 (8 game)
  { id: 'yct2-1', category: 'yct2', pack: 'yct12', slug: 'yct2-game1-mau-sac-luong-tu', icon: '🌈', title: 'Màu Sắc & Lượng Từ', tag: 'Bài 4' },
  { id: 'yct2-2', category: 'yct2', pack: 'yct12', slug: 'yct2-game2-cho-mua-sam', icon: '🛒', title: 'Chợ Mua Sắm', tag: 'Bài 6' },
  { id: 'yct2-3', category: 'yct2', pack: 'yct12', slug: 'yct2-game3-so-sanh', icon: '⚖️', title: 'So Sánh 比', tag: 'Bài 7' },
  { id: 'yct2-4', category: 'yct2', pack: 'yct12', slug: 'yct2-game4-so-sanh-chenh-lech', icon: '📏', title: 'So Sánh Chênh Lệch', tag: 'Bài 8' },
  { id: 'yct2-5', category: 'yct2', pack: 'yct12', slug: 'yct2-game5-tro-tu-le', icon: '📖', title: 'Kể Chuyện — Trợ Từ 了', tag: 'Bài 9' },
  { id: 'yct2-6', category: 'yct2', pack: 'yct12', slug: 'yct2-game6-thoi-luong', icon: '⏳', title: 'Thời Lượng', tag: 'Bài 11' },
  { id: 'yct2-7', category: 'yct2', pack: 'yct12', slug: 'yct2-game7-on-4-6', icon: '🔄', title: 'Ôn Tập Bài 4–6', tag: 'Ôn tập' },
  { id: 'yct2-8', category: 'yct2', pack: 'yct12', slug: 'yct2-game8-dai-chien-cuoi-ky', icon: '🏆', title: 'Rùa Thần Tối Thượng', tag: 'Ôn tổng 150 từ' },

  // YCT 3 (4 game)
  { id: 'yct3-1', category: 'yct3', pack: 'yct34', slug: 'yct3-game1-lop-hoc-the-thao', icon: '🏫', title: 'Lớp Học · Thể Thao · Đang Làm Gì', tag: 'Bài 1–3', mode: '🧩 Ráp câu' },
  { id: 'yct3-2', category: 'yct3', pack: 'yct34', slug: 'yct3-game2-dien-thoai-moi-an', icon: '📞', title: 'Điện Thoại · Mời Ăn · Tự Làm Được', tag: 'Bài 4–6', mode: '💬 Chọn đáp án' },
  { id: 'yct3-3', category: 'yct3', pack: 'yct34', slug: 'yct3-game3-sinh-nhat-thoi-tiet', icon: '🎂', title: 'Sinh Nhật · Thời Tiết · Cảm Xúc', tag: 'Bài 7–9', mode: '🖼️ Đoán tranh' },
  { id: 'yct3-4', category: 'yct3', pack: 'yct34', slug: 'yct3-game4-so-sanh-dua-do', icon: '🏃', title: 'So Sánh Nhanh Hơn · Đưa Đồ Vật', tag: 'Bài 10–11', mode: '🧩 Ráp câu' },

  // YCT 4 (4 game)
  { id: 'yct4-1', category: 'yct4', pack: 'yct34', slug: 'yct4-game1-so-lon-gio-giac', icon: '🔢', title: 'Số Lớn · Thời Lượng · Giờ Giấc', tag: 'Bài 1–3', mode: '🧠 Ghép thẻ' },
  { id: 'yct4-2', category: 'yct4', pack: 'yct34', slug: 'yct4-game2-bi-om-da-tung-den', icon: '🤒', title: 'Bị Ốm · Đóng Cửa · Đã Từng Đến', tag: 'Bài 4–6', mode: '🧩 Ráp câu' },
  { id: 'yct4-3', category: 'yct4', pack: 'yct34', slug: 'yct4-game3-phuong-tien-ke-chuyen', icon: '🚌', title: 'Phương Tiện · Sắp Xảy Ra · Kể Chuyện', tag: 'Bài 7–9', mode: '🍃 Bắt chữ rơi' },
  { id: 'yct4-4', category: 'yct4', pack: 'yct34', slug: 'yct4-game4-vi-sao-thay-doi', icon: '🐉', title: 'Đại Chiến Rùa Thần — Ôn Tổng Quyển 4', tag: 'Boss Quyển 4', mode: '🐢 Đấu Boss' },
];

const CATEGORY_META: { id: GameCategory; label: string; count: number; accent: string }[] = [
  { id: 'all', label: 'Tất cả', count: YCT_GAMES.length, accent: 'var(--coral)' },
  { id: 'pre', label: 'Pre Pinyin', count: 5, accent: 'var(--amber)' },
  { id: 'yct1', label: 'YCT 1', count: 8, accent: 'var(--blue)' },
  { id: 'yct2', label: 'YCT 2', count: 8, accent: 'var(--jade)' },
  { id: 'yct3', label: 'YCT 3', count: 4, accent: 'var(--amber)' },
  { id: 'yct4', label: 'YCT 4', count: 4, accent: 'var(--coral)' },
];

const SECTION_TITLES: Record<Exclude<GameCategory, 'all'>, { title: string; sub: string }> = {
  pre: { title: '🎈 Pre — Nền Tảng Phát Âm (5 game)', sub: 'Luyện thanh mẫu, vận mẫu & phản xạ Pinyin' },
  yct1: { title: '🎂 YCT 1 — Quyển 1 (8 game)', sub: 'Từ vựng & mẫu câu cơ bản + Đại Chiến Rùa Thần 80 từ' },
  yct2: { title: '🛍️ YCT 2 — Quyển 2 (8 game)', sub: 'So sánh 比, trợ từ 了, thời lượng + Rùa Thần 150 từ' },
  yct3: { title: '📙 YCT 3 — Quyển 3 (4 game)', sub: 'Ráp câu, chọn đáp án tình huống & đoán tranh theo bài 1–11' },
  yct4: { title: '📕 YCT 4 — Quyển 4 (4 game)', sub: 'Ghép thẻ trí nhớ, bắt chữ rơi & Đấu Boss Quyển 4' },
};

export const GamesHub: React.FC = () => {
  const [category, setCategory] = useState<GameCategory>('all');
  const [query, setQuery] = useState('');
  const [activeGame, setActiveGame] = useState<YctGameItem | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return YCT_GAMES.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.tag.toLowerCase().includes(q) ||
        (g.mode || '').toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const grouped = useMemo(() => {
    const order: Exclude<GameCategory, 'all'>[] = ['pre', 'yct1', 'yct2', 'yct3', 'yct4'];
    return order
      .map((cat) => ({
        cat,
        items: filtered.filter((g) => g.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  const getGameUrl = (g: YctGameItem) => `/games/${g.pack}/${g.slug}/index.html`;

  const handleFullscreen = () => {
    const el = iframeRef.current;
    if (!el) return;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  if (activeGame) {
    const gameUrl = getGameUrl(activeGame);
    return (
      <div className="game-player-shell">
        <div className="game-player-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveGame(null)}
            >
              <ArrowLeft size={15} /> Danh sách Game
            </button>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 15,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeGame.icon} {activeGame.title}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {activeGame.category.toUpperCase()} · {activeGame.tag}
                {activeGame.mode ? ` · ${activeGame.mode}` : ''}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Chơi lại từ đầu"
            >
              <RotateCcw size={14} /> Chơi lại
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleFullscreen}
              title="Toàn màn hình"
            >
              <Maximize2 size={14} />
            </button>
            <a
              href={gameUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-coral btn-sm"
              style={{ textDecoration: 'none' }}
              title="Mở ở tab mới"
            >
              <ExternalLink size={14} /> Tab mới
            </a>
          </div>
        </div>

        <div className="game-iframe-wrap">
          <iframe
            key={`${activeGame.id}-${reloadKey}`}
            ref={iframeRef}
            src={gameUrl}
            title={activeGame.title}
            className="game-iframe"
            allow="autoplay; fullscreen"
          />
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1240, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ padding: 18 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Gamepad2 size={20} color="var(--coral)" />
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                Kho Trò Chơi Tiếng Trung YCT (29 Game)
              </h2>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              Đầy đủ 5 game Pinyin nền tảng + 8 game YCT 1 + 8 game YCT 2 + 4 game YCT 3 + 4 game YCT 4 kèm 402 file audio bản ngữ.
            </p>
          </div>

          <div style={{ position: 'relative', minWidth: 220, flex: '0 1 280px' }}>
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Tìm tên game, bài học..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="level-pills" style={{ marginTop: 14, flexWrap: 'wrap' }}>
          {CATEGORY_META.map((c) => (
            <button
              key={c.id}
              className={`level-pill ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label} ({c.count})
            </button>
          ))}
        </div>
      </div>

      {grouped.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
          Không tìm thấy trò chơi nào khớp với "{query}".
        </div>
      ) : (
        grouped.map(({ cat, items }) => (
          <section key={cat} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 800 }}>{SECTION_TITLES[cat].title}</h3>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {SECTION_TITLES[cat].sub}
              </div>
            </div>
            <div className="games-grid">
              {items.map((g) => (
                <button
                  key={g.id}
                  className="game-hub-card"
                  onClick={() => {
                    setReloadKey(0);
                    setActiveGame(g);
                  }}
                >
                  <div className="game-hub-icon">{g.icon}</div>
                  <div className="game-hub-title">{g.title}</div>
                  <div className="game-hub-tags">
                    <span className="game-hub-tag">{g.tag}</span>
                    {g.mode && <span className="game-hub-mode">{g.mode}</span>}
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
};
