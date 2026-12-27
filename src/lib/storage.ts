import {
  CustomYoutubeLesson,
  LessonProgress,
  QuizHistoryEntry,
  SrsEntry,
  StudyPath,
  UserStats,
} from '../types';

const KEYS = {
  STARS: 'baohsk_stars_v1',
  KNOWN: 'baohsk_known_v1',
  SRS: 'baohsk_srs_v1',
  LESSONS: 'baohsk_lessons_v1',
  STATS: 'baohsk_stats_v1',
  HISTORY: 'baohsk_quiz_history_v1',
  ACTIVITY_LOG: 'baohsk_activity_log_v1',
  CUSTOM_VIDEOS: 'baohsk_custom_videos_v1',
  THEME: 'baohsk_theme_v1',
  LAST_LOC: 'baohsk_last_loc_v1',
};

export const SRS_INTERVALS = [1, 2, 4, 8, 16]; // days for boxes 1..5

export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function getStars(): Set<string> {
  return new Set(readJSON<string[]>(KEYS.STARS, []));
}

export function toggleStar(id: string): Set<string> {
  const s = getStars();
  if (s.has(id)) s.delete(id);
  else s.add(id);
  writeJSON(KEYS.STARS, Array.from(s));
  return s;
}

export function getKnown(): Set<string> {
  return new Set(readJSON<string[]>(KEYS.KNOWN, []));
}

export function markKnown(id: string, known = true): Set<string> {
  const s = getKnown();
  if (known) s.add(id);
  else s.delete(id);
  writeJSON(KEYS.KNOWN, Array.from(s));
  return s;
}

export function getSrsMap(): Record<string, SrsEntry> {
  return readJSON<Record<string, SrsEntry>>(KEYS.SRS, {});
}

export function recordSrsResult(id: string, isCorrect: boolean): Record<string, SrsEntry> {
  const map = getSrsMap();
  const today = todayStr();
  const cur = map[id] || {
    box: 1,
    nextDue: today,
    lastReview: today,
    correctCount: 0,
    wrongCount: 0,
  };
  const nextBox = isCorrect ? Math.min(5, cur.box + 1) : 1;
  const interval = isCorrect ? SRS_INTERVALS[nextBox - 1] : 1;
  map[id] = {
    box: nextBox,
    nextDue: addDays(today, interval),
    lastReview: today,
    correctCount: cur.correctCount + (isCorrect ? 1 : 0),
    wrongCount: cur.wrongCount + (isCorrect ? 0 : 1),
  };
  writeJSON(KEYS.SRS, map);
  return map;
}

export function getLessonProgressMap(): Record<string, LessonProgress> {
  return readJSON<Record<string, LessonProgress>>(KEYS.LESSONS, {});
}

export function updateLessonProgress(
  level: number,
  bai: number,
  updater: (cur: LessonProgress) => LessonProgress
): Record<string, LessonProgress> {
  const map = getLessonProgressMap();
  const key = `${level}-${bai}`;
  map[key] = updater(map[key] || {});
  writeJSON(KEYS.LESSONS, map);
  return map;
}

export function getUserStats(): UserStats {
  const today = todayStr();
  const def: UserStats = {
    streak: 0,
    lastActiveDate: null,
    todayCount: 0,
    todayDate: today,
    dailyGoal: 20,
    totalXP: 0,
  };
  const cur = readJSON<UserStats>(KEYS.STATS, def);
  if (cur.todayDate !== today) {
    cur.todayCount = 0;
    cur.todayDate = today;
  }
  return cur;
}

export function getActivityLog(): Record<string, number> {
  return readJSON<Record<string, number>>(KEYS.ACTIVITY_LOG, {});
}

export function incrementActivityLog(countDelta = 1): Record<string, number> {
  const log = getActivityLog();
  const today = todayStr();
  log[today] = (log[today] || 0) + countDelta;
  writeJSON(KEYS.ACTIVITY_LOG, log);
  return log;
}

export function getCustomVideos(): CustomYoutubeLesson[] {
  return readJSON<CustomYoutubeLesson[]>(KEYS.CUSTOM_VIDEOS, []);
}

export function saveCustomVideo(lesson: CustomYoutubeLesson): CustomYoutubeLesson[] {
  const cur = getCustomVideos().filter((v) => v.videoId !== lesson.videoId);
  const next = [lesson, ...cur].slice(0, 30);
  writeJSON(KEYS.CUSTOM_VIDEOS, next);
  return next;
}

export function deleteCustomVideo(videoId: string): CustomYoutubeLesson[] {
  const next = getCustomVideos().filter((v) => v.videoId !== videoId);
  writeJSON(KEYS.CUSTOM_VIDEOS, next);
  return next;
}

export function buyStreakFreeze(): { stats: UserStats; ok: boolean; msg: string } {
  const stats = getUserStats();
  const curFreezes = stats.streakFreezes || 0;
  if (curFreezes >= 2) {
    return { stats, ok: false, msg: 'Bạn đã có tối đa 2 Khiên bảo vệ Streak.' };
  }
  if (stats.totalXP < 100) {
    return { stats, ok: false, msg: 'Cần 100 XP để đổi 1 Khiên bảo vệ Streak.' };
  }
  stats.totalXP -= 100;
  stats.streakFreezes = curFreezes + 1;
  writeJSON(KEYS.STATS, stats);
  return { stats, ok: true, msg: 'Đã đổi 1 Khiên bảo vệ Streak thành công!' };
}

export function addActivity(xp = 10, countDelta = 1): UserStats {
  const stats = getUserStats();
  const today = todayStr();
  const yest = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);

  if (stats.lastActiveDate !== today) {
    if (stats.lastActiveDate === yest) {
      stats.streak += 1;
    } else if (stats.lastActiveDate === twoDaysAgo && (stats.streakFreezes || 0) > 0) {
      // Auto-consume 1 Streak Freeze to save the streak!
      stats.streakFreezes = Math.max(0, (stats.streakFreezes || 0) - 1);
      stats.lastFreezeUsedDate = yest;
      stats.streak += 1;
    } else {
      stats.streak = 1;
    }
    stats.lastActiveDate = today;
  }
  stats.todayCount += countDelta;
  stats.totalXP += xp;
  writeJSON(KEYS.STATS, stats);
  incrementActivityLog(countDelta);
  return stats;
}

export function getSavedTheme(): 'dark' | 'light' {
  return readJSON<'dark' | 'light'>(KEYS.THEME, 'dark');
}

export function saveTheme(theme: 'dark' | 'light'): void {
  writeJSON(KEYS.THEME, theme);
}

export function getLastLocation(): { level: number; bai: number } {
  return readJSON<{ level: number; bai: number }>(KEYS.LAST_LOC, { level: 1, bai: 1 });
}

export function saveLastLocation(level: number, bai: number): void {
  writeJSON(KEYS.LAST_LOC, { level, bai });
}

export function hydrateAllLocal(state: {
  stars: string[];
  known: string[];
  srs_map: Record<string, SrsEntry>;
  lesson_progress: Record<string, LessonProgress>;
  stats: UserStats;
  last_level: number;
  last_bai: number;
  quiz_history?: QuizHistoryEntry[];
  activity_log?: Record<string, number>;
  custom_videos?: CustomYoutubeLesson[];
}): void {
  writeJSON(KEYS.STARS, state.stars);
  writeJSON(KEYS.KNOWN, state.known);
  writeJSON(KEYS.SRS, state.srs_map);
  writeJSON(KEYS.LESSONS, state.lesson_progress);
  writeJSON(KEYS.STATS, state.stats);
  writeJSON(KEYS.LAST_LOC, { level: state.last_level, bai: state.last_bai });
  if (Array.isArray(state.quiz_history)) writeJSON(KEYS.HISTORY, state.quiz_history);
  if (state.activity_log && typeof state.activity_log === 'object') {
    writeJSON(KEYS.ACTIVITY_LOG, state.activity_log);
  }
  if (Array.isArray(state.custom_videos)) {
    writeJSON(KEYS.CUSTOM_VIDEOS, state.custom_videos);
  }
}

export function setStudyPath(path: StudyPath): UserStats {
  const stats = getUserStats();
  stats.studyPath = path;
  stats.dailyGoal = path === 'busy' ? 10 : 25;
  writeJSON(KEYS.STATS, stats);
  return stats;
}

export function getQuizHistory(): QuizHistoryEntry[] {
  return readJSON<QuizHistoryEntry[]>(KEYS.HISTORY, []);
}

export function addQuizHistory(entry: QuizHistoryEntry): QuizHistoryEntry[] {
  const list = [entry, ...getQuizHistory()].slice(0, 50);
  writeJSON(KEYS.HISTORY, list);
  return list;
}

export function exportBackupPayload() {
  const srs = getSrsMap();
  const hardWords = Object.entries(srs)
    .filter(([, v]) => v.wrongCount > 0)
    .sort((a, b) => b[1].wrongCount - a[1].wrongCount)
    .slice(0, 30)
    .map(([id, v]) => ({ id, box: v.box, wrongCount: v.wrongCount, correctCount: v.correctCount }));

  return {
    app: 'KuroHSK',
    exportedAt: new Date().toISOString(),
    stats: getUserStats(),
    stars: Array.from(getStars()),
    known: Array.from(getKnown()),
    srs_map: srs,
    lesson_progress: getLessonProgressMap(),
    quiz_history: getQuizHistory(),
    activity_log: getActivityLog(),
    custom_videos: getCustomVideos(),
    last_location: getLastLocation(),
    teacher_summary: {
      studyPath: getUserStats().studyPath || 'unset',
      totalKnown: getKnown().size,
      totalSrsTracked: Object.keys(srs).length,
      streak: getUserStats().streak,
      topHardWords: hardWords,
    },
  };
}

export function importBackupPayload(raw: any): boolean {
  if (!raw || typeof raw !== 'object') return false;
  if (Array.isArray(raw.stars)) writeJSON(KEYS.STARS, raw.stars);
  if (Array.isArray(raw.known)) writeJSON(KEYS.KNOWN, raw.known);
  if (raw.srs_map && typeof raw.srs_map === 'object') writeJSON(KEYS.SRS, raw.srs_map);
  if (raw.lesson_progress && typeof raw.lesson_progress === 'object')
    writeJSON(KEYS.LESSONS, raw.lesson_progress);
  if (raw.stats && typeof raw.stats === 'object') writeJSON(KEYS.STATS, raw.stats);
  if (Array.isArray(raw.quiz_history)) writeJSON(KEYS.HISTORY, raw.quiz_history);
  if (raw.activity_log && typeof raw.activity_log === 'object')
    writeJSON(KEYS.ACTIVITY_LOG, raw.activity_log);
  if (Array.isArray(raw.custom_videos)) writeJSON(KEYS.CUSTOM_VIDEOS, raw.custom_videos);
  if (raw.last_location && typeof raw.last_location === 'object')
    writeJSON(KEYS.LAST_LOC, raw.last_location);
  return true;
}
