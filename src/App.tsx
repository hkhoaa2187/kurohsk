import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChevronRight,
  Cloud,
  Flame,
  Gamepad2,
  Headphones,
  Home,
  LogIn,
  Menu,
  Moon,
  Network,
  Radio,
  Search,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
  X,
  Youtube,
  GraduationCap,
} from 'lucide-react';
import {
  CollocationsMap,
  CustomYoutubeLesson,
  HskMeta,
  LessonProgress,
  NavSection,
  SrsEntry,
  UserStats,
  VideosByLevel,
  VideoTimelinesMap,
  VocabItem,
} from './types';
import {
  addActivity,
  buyStreakFreeze,
  deleteCustomVideo,
  getActivityLog,
  getCustomVideos,
  getKnown,
  getLastLocation,
  getLessonProgressMap,
  getQuizHistory,
  getSavedTheme,
  getSrsMap,
  getStars,
  getUserStats,
  hydrateAllLocal,
  markKnown,
  recordSrsResult,
  saveCustomVideo,
  saveLastLocation,
  saveTheme,
  setStudyPath,
  todayStr,
  toggleStar,
  updateLessonProgress,
} from './lib/storage';
import {
  BaoSession,
  fetchCloudState,
  getSavedSession,
  logoutAccount,
  mergeStates,
  supabase,
  upsertCloudState,
} from './lib/supabase';
import { playAudio, stopAudio } from './lib/audio';
import { getSfxEnabled, initGlobalUiSfx, playLevelPop, saveSfxEnabled } from './lib/sfx';
import { stripToneMarks } from './lib/text';
import { buildRoute, parseRoute } from './lib/router';
import { KuroLogo } from './components/KuroLogo';

const ListeningStudio = lazy(() =>
  import('./components/ListeningStudio').then((m) => ({ default: m.ListeningStudio }))
);
const HomeDashboard = lazy(() =>
  import('./components/HomeDashboard').then((m) => ({ default: m.HomeDashboard }))
);
const VocabView = lazy(() =>
  import('./components/VocabView').then((m) => ({ default: m.VocabView }))
);
const PracticeQuiz = lazy(() =>
  import('./components/PracticeQuiz').then((m) => ({ default: m.PracticeQuiz }))
);
const ReviewSrs = lazy(() =>
  import('./components/ReviewSrs').then((m) => ({ default: m.ReviewSrs }))
);
const PlaylistsView = lazy(() =>
  import('./components/PlaylistsView').then((m) => ({ default: m.PlaylistsView }))
);
const FreeDictationView = lazy(() =>
  import('./components/FreeDictationView').then((m) => ({ default: m.FreeDictationView }))
);
const GamesHub = lazy(() =>
  import('./components/GamesHub').then((m) => ({ default: m.GamesHub }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const DailyMixModal = lazy(() =>
  import('./components/DailyMixModal').then((m) => ({ default: m.DailyMixModal }))
);
const HanVietNetworkModal = lazy(() =>
  import('./components/HanVietNetworkModal').then((m) => ({ default: m.HanVietNetworkModal }))
);

export function App() {
  const initRoute = useMemo(() => {
    const loc = getLastLocation();
    const parsed = parseRoute(window.location.pathname);
    return {
      section: parsed.section || (window.location.pathname === '/' ? 'listening' : 'home'),
      level: parsed.level || loc.level,
      bai: parsed.bai || loc.bai,
    };
  }, []);

  const [section, setSection] = useState<NavSection>(initRoute.section);
  const [level, setLevel] = useState<number>(initRoute.level);
  const [bai, setBai] = useState<number>(initRoute.bai);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => getSavedTheme());
  const [sfxOn, setSfxOn] = useState<boolean>(() => getSfxEnabled());
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1440 && initRoute.section === 'listening') {
      return false;
    }
    return true;
  });

  // Global tactile UI sound effects for every icon & button across the site
  useEffect(() => initGlobalUiSfx(), []);

  // Auto-collapse left sidebar on < 1440px when entering ListeningStudio to maximize 2-column Watch Page
  useEffect(() => {
    if (section === 'listening' && typeof window !== 'undefined' && window.innerWidth < 1440) {
      setSidebarOpen(false);
    }
  }, [section]);
  const isPoppingRef = useRef<boolean>(false);

  const [meta, setMeta] = useState<HskMeta | null>(null);
  const [videosByLevel, setVideosByLevel] = useState<VideosByLevel>({});
  const [videoTimelines, setVideoTimelines] = useState<VideoTimelinesMap>({});
  const [collocationsMap, setCollocationsMap] = useState<CollocationsMap>({});
  const [levelCache, setLevelCache] = useState<Record<number, VocabItem[]>>({});
  const [loadingLevel, setLoadingLevel] = useState<boolean>(true);

  const [stars, setStars] = useState<Set<string>>(() => getStars());
  const [known, setKnown] = useState<Set<string>>(() => getKnown());
  const [srsMap, setSrsMap] = useState<Record<string, SrsEntry>>(() => getSrsMap());
  const [lessonProgressMap, setLessonProgressMap] = useState<Record<string, LessonProgress>>(
    () => getLessonProgressMap()
  );
  const [stats, setStats] = useState<UserStats>(() => getUserStats());
  const [activityLog, setActivityLog] = useState<Record<string, number>>(() => getActivityLog());
  const [customVideos, setCustomVideos] = useState<CustomYoutubeLesson[]>(() => getCustomVideos());

  // Modals: Daily Mix & Hán-Việt Network
  const [showDailyMix, setShowDailyMix] = useState(false);
  const [inspectHanziChar, setInspectHanziChar] = useState<string | null>(null);

  // Global Dictionary Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Username/Password Cloud Sync Session (no email required)
  const [session, setSession] = useState<BaoSession | null>(() => getSavedSession());
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const hydratedCloudRef = useRef<boolean>(false);

  // Load & merge cloud state on sign-in
  useEffect(() => {
    if (!session || !supabase) return;
    let cancelled = false;
    setSyncStatus('syncing');

    const localSnapshot = {
      stars: Array.from(getStars()),
      known: Array.from(getKnown()),
      srs_map: getSrsMap(),
      lesson_progress: getLessonProgressMap(),
      stats: getUserStats(),
      last_level: level,
      last_bai: bai,
      quiz_history: getQuizHistory(),
      activity_log: getActivityLog(),
      custom_videos: getCustomVideos(),
    };

    fetchCloudState(session.token).then(async ({ state: cloud, invalidSession }) => {
      if (cancelled) return;
      if (invalidSession) {
        setSession(null);
        hydratedCloudRef.current = false;
        setSyncStatus('idle');
        return;
      }
      const merged = cloud ? mergeStates(localSnapshot, cloud) : localSnapshot;
      hydrateAllLocal(merged);
      setStars(new Set(merged.stars));
      setKnown(new Set(merged.known));
      setSrsMap(merged.srs_map);
      setLessonProgressMap(merged.lesson_progress);
      setStats(merged.stats);
      if (merged.activity_log) setActivityLog(merged.activity_log);
      if (merged.custom_videos) setCustomVideos(merged.custom_videos);
      if (merged.last_level >= 1 && merged.last_level <= 6) {
        setLevel(merged.last_level);
        setBai(merged.last_bai || 1);
      }
      hydratedCloudRef.current = true;
      const ok = await upsertCloudState(session.token, merged);
      if (!cancelled) setSyncStatus(ok ? 'synced' : 'error');
    });

    return () => {
      cancelled = true;
    };
  }, [session?.token]);

  // Debounced auto-sync whenever progress changes while logged in
  useEffect(() => {
    if (!session || !supabase || !hydratedCloudRef.current) return;
    setSyncStatus('syncing');
    const timer = setTimeout(async () => {
      const ok = await upsertCloudState(session.token, {
        stars: Array.from(stars),
        known: Array.from(known),
        srs_map: srsMap,
        lesson_progress: lessonProgressMap,
        stats,
        last_level: level,
        last_bai: bai,
        quiz_history: getQuizHistory(),
        activity_log: activityLog,
        custom_videos: customVideos,
      });
      setSyncStatus(ok ? 'synced' : 'error');
    }, 1000);
    return () => clearTimeout(timer);
  }, [session?.token, stars, known, srsMap, lessonProgressMap, stats, level, bai, activityLog, customVideos]);

  const handleSignOut = async () => {
    const tok = session?.token || '';
    hydratedCloudRef.current = false;
    setSession(null);
    setSyncStatus('idle');
    await logoutAccount(tok);
  };

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    saveTheme(theme);
  }, [theme]);

  // Save last location & sync URL route (supports Browser Back/Forward & shareable links)
  useEffect(() => {
    saveLastLocation(level, bai);
    const nextUrl = buildRoute(section, level, bai);
    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      return;
    }
    if (window.location.pathname !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
  }, [section, level, bai]);

  useEffect(() => {
    const onPop = () => {
      const parsed = parseRoute(window.location.pathname);
      isPoppingRef.current = true;
      stopAudio();
      if (parsed.level) setLevel(parsed.level);
      if (parsed.bai) setBai(parsed.bai);
      if (parsed.section) setSection(parsed.section);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load meta.json & videos.json
  useEffect(() => {
    fetch('/data/meta.json')
      .then((r) => r.json())
      .then((m: HskMeta) => setMeta(m))
      .catch(console.error);
    fetch('/data/videos.json')
      .then((r) => r.json())
      .then((v: VideosByLevel) => setVideosByLevel(v))
      .catch(() => {});
    fetch('/data/video_segments.json')
      .then((r) => r.json())
      .then((vt: VideoTimelinesMap) => setVideoTimelines(vt))
      .catch(() => {});
    fetch('/data/collocations.json')
      .then((r) => r.json())
      .then((cm: CollocationsMap) => setCollocationsMap(cm))
      .catch(() => {});
  }, []);

  // Load current level JSON immediately, then prefetch remaining levels in background for instant dictionary
  useEffect(() => {
    let cancelled = false;
    if (levelCache[level]) {
      setLoadingLevel(false);
      return;
    }
    setLoadingLevel(true);
    fetch(`/data/hsk${level}.json`)
      .then((r) => r.json())
      .then((items: VocabItem[]) => {
        if (!cancelled) {
          setLevelCache((prev) => ({ ...prev, [level]: items }));
          setLoadingLevel(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingLevel(false);
      });
    return () => {
      cancelled = true;
    };
  }, [level]);

  // Global mobile virtual keyboard detector (hides Bottom Nav while typing in ANY input/textarea)
  useEffect(() => {
    const updateKb = () => {
      const el = document.activeElement as HTMLElement | null;
      const isField = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
      const vv = window.visualViewport;
      const shrunk = vv ? vv.height < window.innerHeight * 0.78 : false;
      document.body.classList.toggle('kb-open', Boolean(isField || shrunk));
    };
    const onFocusOut = () => setTimeout(updateKb, 60);
    window.addEventListener('focusin', updateKb);
    window.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', updateKb);
    return () => {
      window.removeEventListener('focusin', updateKb);
      window.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', updateKb);
      document.body.classList.remove('kb-open');
    };
  }, []);

  // Silent background prefetch of lazy tab chunks after 1.5s for instant mobile tab switching
  useEffect(() => {
    const timer = setTimeout(() => {
      import('./components/ListeningStudio').catch(() => {});
      import('./components/VocabView').catch(() => {});
      import('./components/PracticeQuiz').catch(() => {});
      import('./components/ReviewSrs').catch(() => {});
      import('./components/PlaylistsView').catch(() => {});
      import('./components/FreeDictationView').catch(() => {});
      import('./components/GamesHub').catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Background prefetch all 6 levels so global dictionary & SRS have all 4,757 words
  useEffect(() => {
    const timer = setTimeout(() => {
      [1, 2, 3, 4, 5, 6].forEach((lv) => {
        fetch(`/data/hsk${lv}.json`)
          .then((r) => r.json())
          .then((items: VocabItem[]) => {
            setLevelCache((prev) => (prev[lv] ? prev : { ...prev, [lv]: items }));
          })
          .catch(() => {});
      });
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  const currentLevelWords = levelCache[level] || [];
  const lessons = meta?.levels[String(level)]?.lessons || [1];

  const lessonWords = useMemo(
    () => currentLevelWords.filter((w) => w.bai === bai),
    [currentLevelWords, bai]
  );

  const allLoadedWords = useMemo(
    () =>
      [1, 2, 3, 4, 5, 6].flatMap((lv) => levelCache[lv] || []),
    [levelCache]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const normQ = stripToneMarks(q);
    const out: VocabItem[] = [];
    for (let i = 0; i < allLoadedWords.length; i++) {
      const w = allLoadedWords[i];
      if (
        (w.word || '').includes(q) ||
        stripToneMarks(w.word_pinyin).includes(normQ) ||
        stripToneMarks(w.meaning).includes(normQ) ||
        stripToneMarks(w.am_han_viet).includes(normQ)
      ) {
        out.push(w);
        if (out.length >= 25) break;
      }
    }
    return out;
  }, [searchQuery, allLoadedWords]);

  const dueSrsCount = useMemo(() => {
    const today = todayStr();
    return Object.values(srsMap).filter((e) => e.nextDue <= today).length;
  }, [srsMap]);

  const handleSelectLevel = (lv: number) => {
    stopAudio();
    setLevel(lv);
    setBai(1);
  };

  const handleSelectLessonAndGo = (nextBai: number, nextSection: NavSection) => {
    stopAudio();
    setBai(nextBai);
    setSection(nextSection);
  };

  const handleToggleStar = (id: string) => {
    setStars(toggleStar(id));
  };

  const handleMarkKnown = (id: string, isKnown: boolean) => {
    setKnown(markKnown(id, isKnown));
    if (isKnown) {
      setSrsMap(recordSrsResult(id, true));
      setStats(addActivity(5, 1));
      setActivityLog(getActivityLog());
    }
  };

  const handleAnswerResult = (wordId: string, isCorrect: boolean) => {
    setSrsMap(recordSrsResult(wordId, isCorrect));
    setStats(addActivity(isCorrect ? 10 : 2, 1));
    setActivityLog(getActivityLog());
  };

  const handleCompleteDictation = (wordId: string, hadMistake: boolean) => {
    setLessonProgressMap(
      updateLessonProgress(level, bai, (cur) => {
        const set = new Set(cur.dictationCompletedIds || []);
        set.add(wordId);
        return { ...cur, dictationCompletedIds: Array.from(set) };
      })
    );
    setSrsMap(recordSrsResult(wordId, !hadMistake));
    setStats(addActivity(hadMistake ? 8 : 15, 1));
    setActivityLog(getActivityLog());
  };

  const handleBuyFreeze = () => {
    const res = buyStreakFreeze();
    setStats(res.stats);
    return { ok: res.ok, msg: res.msg };
  };

  type NavItemDef = {
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    badge?: string;
    badgeTone?: 'coral' | 'amber';
  };

  const navGroups: { title: string; items: NavItemDef[] }[] = [
    {
      title: 'HỌC CHÍNH',
      items: [
        { id: 'home', label: 'Trang chủ', icon: <Home size={18} /> },
        {
          id: 'listening',
          label: 'Nghe & Chép',
          icon: <Headphones size={18} />,
          badge: 'HOT',
          badgeTone: 'coral',
        },
        { id: 'vocabulary', label: 'Từ vựng', icon: <BookOpen size={18} /> },
        {
          id: 'review',
          label: 'Ôn tập SRS',
          icon: <Brain size={18} />,
          badge: dueSrsCount > 0 ? String(dueSrsCount) : undefined,
          badgeTone: 'amber',
        },
      ],
    },
    {
      title: 'LUYỆN TẬP & MỞ RỘNG',
      items: [
        { id: 'practice', label: 'Luyện tập', icon: <GraduationCap size={18} /> },
        { id: 'playlists', label: 'Bài khóa Video', icon: <Youtube size={18} /> },
        { id: 'free-dictation', label: 'Nghe Chép Tự Do', icon: <Radio size={18} /> },
        {
          id: 'games',
          label: 'Đấu trường',
          icon: <Gamepad2 size={18} />,
          badge: 'NEW',
          badgeTone: 'amber',
        },
      ],
    },
  ];

  const goalPct = Math.min(100, Math.round((stats.todayCount / stats.dailyGoal) * 100));

  return (
    <div className="app-shell">
      {/* LEFT SIDEBAR */}
      <aside className={`sidebar ${sidebarOpen ? '' : 'closed'}`}>
        <div className="brand">
          <KuroLogo size={36} />
          <div className="brand-text">
            <div className="brand-title">KuroHSK</div>
            <div className="brand-sub">HSK 1–6 Studio</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Điều hướng chính">
          {navGroups.map((group) => (
            <div key={group.title} className="nav-group">
              <div className="nav-group-title">{group.title}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  title={item.label}
                  className={`nav-item ${section === item.id ? 'active' : ''}`}
                  onClick={() => {
                    stopAudio();
                    setSection(item.id);
                  }}
                >
                  <span className="nav-item-icon">{item.icon}</span>
                  <span className="nav-label">{item.label}</span>
                  {item.badge && (
                    <span
                      className={`nav-badge ${item.badgeTone === 'amber' ? 'amber' : 'coral'}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {/* Mini "Tiếp tục học" card */}
          <button
            className="sidebar-continue-card"
            onClick={() => {
              stopAudio();
              setSection('listening');
            }}
            title={`Tiếp tục HSK ${level} · Bài ${bai}`}
          >
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-continue-sub">ĐANG HỌC DỞ</div>
              <div className="sidebar-continue-title">
                HSK {level} · Bài {bai}
              </div>
            </div>
            <ArrowRight size={15} className="sidebar-continue-arrow" />
          </button>

          {/* Streak & Daily Goal Card */}
          <div className="streak-card">
            <div className="streak-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: 'var(--amber)' }}>
                <Flame size={14} /> {stats.streak} ngày
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
                Mục tiêu: <strong style={{ color: 'var(--text)' }}>{stats.todayCount}/{stats.dailyGoal} từ</strong>
              </span>
            </div>
            <div className="streak-bar">
              <div className="streak-fill" style={{ width: `${goalPct}%` }} />
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 7, display: 'flex', justifyContent: 'space-between' }}>
              <span>Tổng XP</span>
              <strong style={{ color: 'var(--text)' }}>{stats.totalXP} XP</strong>
            </div>
          </div>

          {supabase && (
            session ? (
              <button
                className="sidebar-account-card"
                onClick={() => setShowAuthModal(true)}
                title={`Quản lý tài khoản @${session.username}`}
              >
                <div className="sidebar-avatar">
                  {session.username.charAt(0).toUpperCase()}
                </div>
                <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                  <div className="sidebar-account-name">@{session.username}</div>
                  <div
                    className="sidebar-sync-status"
                    style={{
                      color:
                        syncStatus === 'error'
                          ? 'var(--coral)'
                          : syncStatus === 'syncing'
                          ? 'var(--amber)'
                          : 'var(--jade)',
                    }}
                  >
                    <span className="sync-dot" />
                    {syncStatus === 'syncing'
                      ? 'Đang đồng bộ...'
                      : syncStatus === 'error'
                      ? 'Lỗi đồng bộ'
                      : 'Đã đồng bộ Cloud'}
                  </div>
                </div>
                <ChevronRight size={15} color="var(--text-muted)" style={{ flexShrink: 0 }} />
              </button>
            ) : (
              <button
                className="btn btn-coral"
                style={{ width: '100%', padding: '10px 12px', fontSize: 13 }}
                onClick={() => setShowAuthModal(true)}
              >
                <LogIn size={15} />
                <span className="nav-label">Đăng nhập Cloud</span>
              </button>
            )
          )}
        </div>
      </aside>

      {/* MAIN COLUMN */}
      <div className="main-col">
        {/* TOPBAR */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn"
              title={sidebarOpen ? 'Thu gọn thanh bên' : 'Mở thanh bên'}
              aria-label={sidebarOpen ? 'Thu gọn thanh bên' : 'Mở thanh bên'}
              onClick={() => setSidebarOpen((v) => !v)}
            >
              <Menu size={18} />
            </button>

            {/* Global Dictionary Search */}
            <div className="search-wrap">
            <Search size={15} className="search-icon" />
            <input
              className="search-input"
              placeholder="Tra từ HSK 1–6..."
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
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

            {searchFocused && searchQuery.trim() && (
              <div className="search-dropdown">
                {searchResults.length === 0 ? (
                  <div style={{ padding: 14, fontSize: 13, color: 'var(--text-muted)' }}>
                    Không tìm thấy từ nào khớp với "{searchQuery}"
                  </div>
                ) : (
                  searchResults.map((w) => (
                    <div key={w.id} className="search-item">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                          <span className="hanzi" style={{ fontSize: 18, fontWeight: 700 }}>
                            {w.word}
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
                            HSK {w.level} · B{w.bai}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {w.meaning}
                        </div>
                        {collocationsMap[w.word] && collocationsMap[w.word].length > 0 && (
                          <div className="colloc-search-row">
                            <span className="colloc-search-label">搭配:</span>
                            {collocationsMap[w.word].slice(0, 3).map((c, ci) => (
                              <span key={ci} className="colloc-search-tag hanzi" title={`${c.pinyin} — ${c.meaning}`}>
                                {c.phrase}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                        <button
                          className="icon-btn"
                          title="Mạng lưới gốc Hán-Việt"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            const firstCjk = (w.word || '').split('').find((c) => /[\u4e00-\u9fff]/.test(c));
                            if (firstCjk) {
                              setInspectHanziChar(firstCjk);
                              setSearchFocused(false);
                            }
                          }}
                        >
                          <Network size={14} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Nghe từ"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            playAudio(w.audio_word, w.word);
                          }}
                        >
                          <Volume2 size={14} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Lưu sao"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleToggleStar(w.id);
                          }}
                        >
                          <Star
                            size={14}
                            fill={stars.has(w.id) ? 'var(--amber)' : 'none'}
                            color={stars.has(w.id) ? 'var(--amber)' : 'currentColor'}
                          />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
          </div>

          <div className="topbar-right">
            <select
              className="lesson-select mobile-hsk-select"
              value={level}
              onChange={(e) => handleSelectLevel(Number(e.target.value))}
              aria-label="Chọn cấp HSK"
            >
              {[1, 2, 3, 4, 5, 6].map((lv) => (
                <option key={lv} value={lv}>
                  HSK {lv}
                </option>
              ))}
            </select>

            <div className="level-pills">
              {[1, 2, 3, 4, 5, 6].map((lv) => (
                <button
                  key={lv}
                  className={`level-pill ${level === lv ? 'active' : ''}`}
                  onClick={() => handleSelectLevel(lv)}
                >
                  HSK {lv}
                </button>
              ))}
            </div>

            <button
              className="icon-btn"
              data-sfx="none"
              title={sfxOn ? 'Tắt âm thanh hiệu ứng UI' : 'Bật âm thanh hiệu ứng UI'}
              aria-label={sfxOn ? 'Tắt âm thanh hiệu ứng UI' : 'Bật âm thanh hiệu ứng UI'}
              style={
                sfxOn
                  ? { color: 'var(--amber)', borderColor: 'rgba(245, 166, 35, 0.35)' }
                  : { opacity: 0.65 }
              }
              onClick={() => {
                const next = !sfxOn;
                setSfxOn(next);
                saveSfxEnabled(next);
                if (next) playLevelPop(4);
              }}
            >
              {sfxOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            <button
              className="icon-btn"
              data-sfx="theme"
              title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Mobile Account / Login button (since sidebar is hidden on mobile) */}
            {supabase && (
              session ? (
                <button
                  className="icon-btn mobile-auth-btn"
                  title={`Tài khoản @${session.username}`}
                  onClick={() => setShowAuthModal(true)}
                  style={{ color: 'var(--jade)', borderColor: 'var(--jade)' }}
                >
                  <Cloud size={16} />
                </button>
              ) : (
                <button
                  className="icon-btn mobile-auth-btn"
                  title="Đăng nhập đồng bộ Cloud"
                  onClick={() => setShowAuthModal(true)}
                  style={{ color: 'var(--coral)', borderColor: 'var(--coral)' }}
                >
                  <LogIn size={16} />
                </button>
              )
            )}
          </div>
        </header>

        {/* CONTENT AREA */}
        <main className="content-area">
          <Suspense
            fallback={
              <div className="card" style={{ textAlign: 'center', padding: 40 }}>
                <Sparkles size={28} color="var(--coral)" style={{ margin: '0 auto 10px' }} />
                <div>Đang tải giao diện...</div>
              </div>
            }
          >
          {loadingLevel && section !== 'playlists' && section !== 'home' && section !== 'free-dictation' ? (
            <div className="card" style={{ textAlign: 'center', padding: 40 }}>
              <Sparkles size={28} color="var(--coral)" style={{ margin: '0 auto 10px' }} />
              <div>Đang tải dữ liệu HSK {level}...</div>
            </div>
          ) : section === 'home' ? (
            <HomeDashboard
              level={level}
              bai={bai}
              meta={meta}
              stats={stats}
              knownCount={known.size}
              dueSrsCount={dueSrsCount}
              lessonProgressMap={lessonProgressMap}
              activityLog={activityLog}
              onSelectLevel={handleSelectLevel}
              onSelectLessonAndGo={handleSelectLessonAndGo}
              onNavigate={setSection}
              onSelectStudyPath={(p) => setStats(setStudyPath(p))}
              onOpenDailyMix={() => setShowDailyMix(true)}
              onBuyFreeze={handleBuyFreeze}
            />
          ) : section === 'listening' ? (
            (() => {
              const lvVid =
                (videosByLevel[String(level)] || []).find((v) => v.bai === bai) || null;
              return (
                <ListeningStudio
                  level={level}
                  bai={bai}
                  lessons={lessons}
                  words={lessonWords}
                  meta={meta}
                  lessonVideo={lvVid}
                  videoTimeline={lvVid ? videoTimelines[lvVid.videoId] || null : null}
                  stars={stars}
                  lessonProgress={lessonProgressMap[`${level}-${bai}`] || {}}
                  onChangeLesson={(b) => setBai(b)}
                  onToggleStar={handleToggleStar}
                  onCompleteItem={handleCompleteDictation}
                  onInspectHanzi={(ch) => setInspectHanziChar(ch)}
                />
              );
            })()
          ) : section === 'vocabulary' ? (
            <VocabView
              level={level}
              bai={bai}
              lessons={lessons}
              words={lessonWords}
              stars={stars}
              known={known}
              collocationsMap={collocationsMap}
              onChangeLesson={(b) => setBai(b)}
              onToggleStar={handleToggleStar}
              onMarkKnown={handleMarkKnown}
              onInspectHanzi={(ch) => setInspectHanziChar(ch)}
            />
          ) : section === 'practice' ? (
            <PracticeQuiz
              level={level}
              bai={bai}
              lessons={lessons}
              words={lessonWords}
              allLevelWords={currentLevelWords}
              onChangeLesson={(b) => setBai(b)}
              onAnswerResult={handleAnswerResult}
            />
          ) : section === 'review' ? (
            <ReviewSrs
              allWords={allLoadedWords}
              stars={stars}
              srsMap={srsMap}
              onRecordSrs={handleAnswerResult}
              onToggleStar={handleToggleStar}
              onImportedBackup={() => {
                setStars(getStars());
                setKnown(getKnown());
                setSrsMap(getSrsMap());
                setLessonProgressMap(getLessonProgressMap());
                setStats(getUserStats());
                setActivityLog(getActivityLog());
                setCustomVideos(getCustomVideos());
              }}
            />
          ) : section === 'free-dictation' ? (
            <FreeDictationView
              customVideos={customVideos}
              stars={stars}
              onSaveVideo={(v) => setCustomVideos(saveCustomVideo(v))}
              onDeleteVideo={(vid) => setCustomVideos(deleteCustomVideo(vid))}
              onToggleStar={handleToggleStar}
              onCompleteItem={handleCompleteDictation}
              onInspectHanzi={(ch) => setInspectHanziChar(ch)}
              onOpenPlaylists={() => setSection('playlists')}
            />
          ) : section === 'games' ? (
            <GamesHub
              level={level}
              bai={bai}
              lessons={lessons}
              lessonWords={lessonWords}
              allLevelWords={currentLevelWords}
              onChangeLesson={(b) => setBai(b)}
              onWordResult={handleAnswerResult}
              onGameBonusXp={(xp) => {
                setStats(addActivity(xp, 1));
                setActivityLog(getActivityLog());
              }}
            />
          ) : (
            <PlaylistsView
              meta={meta}
              videosByLevel={videosByLevel}
              onPracticeLesson={(lv, b) => {
                stopAudio();
                setLevel(lv);
                setBai(b);
                setSection('listening');
              }}
            />
          )}
          </Suspense>
        </main>

        {/* MOBILE BOTTOM NAVIGATION BAR (< 768px — 5 standard mobile tabs) */}
        <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">
          {[
            { id: 'home' as NavSection, label: 'Trang chủ', icon: <Home size={19} /> },
            { id: 'listening' as NavSection, label: 'Nghe chép', icon: <Headphones size={19} /> },
            { id: 'vocabulary' as NavSection, label: 'Từ vựng', icon: <BookOpen size={19} /> },
            { id: 'practice' as NavSection, label: 'Quiz', icon: <GraduationCap size={19} /> },
            { id: 'review' as NavSection, label: 'Ôn SRS', icon: <Brain size={19} /> },
          ].map((item) => (
            <button
              key={item.id}
              className={`mobile-nav-btn ${section === item.id ? 'active' : ''}`}
              onClick={() => {
                stopAudio();
                setSection(item.id);
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
      <Suspense fallback={null}>
        {showAuthModal && (
          <AuthModal
            session={session}
            onSignOut={handleSignOut}
            onClose={() => setShowAuthModal(false)}
            onSuccess={(s) => setSession(s)}
          />
        )}
        {showDailyMix && (
          <DailyMixModal
            allWords={allLoadedWords}
            lessonWords={lessonWords}
            srsMap={srsMap}
            onRecordSrs={handleAnswerResult}
            onCompleteDictation={handleCompleteDictation}
            onFinishBonus={() => {
              setStats(addActivity(25, 1));
              setActivityLog(getActivityLog());
            }}
            onClose={() => setShowDailyMix(false)}
          />
        )}
        {inspectHanziChar && (
          <HanVietNetworkModal
            initialChar={inspectHanziChar}
            allWords={allLoadedWords}
            stars={stars}
            onToggleStar={handleToggleStar}
            onClose={() => setInspectHanziChar(null)}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
