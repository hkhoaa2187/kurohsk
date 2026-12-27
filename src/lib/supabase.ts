import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  CustomYoutubeLesson,
  LessonProgress,
  QuizHistoryEntry,
  SrsEntry,
  UserStats,
} from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

const SESSION_KEY = 'baohsk_session_v1';

export interface BaoSession {
  token: string;
  account_id: string;
  username: string;
}

export interface CloudUserState {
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
  updated_at?: string;
}

export function getSavedSession(): BaoSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as BaoSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: BaoSession | null): void {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function registerAccount(
  username: string,
  password: string
): Promise<{ session?: BaoSession; error?: string }> {
  if (!supabase) return { error: 'Chưa kết nối máy chủ.' };
  const { data, error } = await supabase.rpc('baohsk_register', {
    p_username: username,
    p_password: password,
  });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  const session: BaoSession = {
    token: data.token,
    account_id: data.account_id,
    username: data.username,
  };
  saveSession(session);
  return { session };
}

export async function loginAccount(
  username: string,
  password: string
): Promise<{ session?: BaoSession; error?: string }> {
  if (!supabase) return { error: 'Chưa kết nối máy chủ.' };
  const { data, error } = await supabase.rpc('baohsk_login', {
    p_username: username,
    p_password: password,
  });
  if (error) return { error: error.message };
  if (data?.error) return { error: data.error };
  const session: BaoSession = {
    token: data.token,
    account_id: data.account_id,
    username: data.username,
  };
  saveSession(session);
  return { session };
}

export async function logoutAccount(token: string): Promise<void> {
  saveSession(null);
  if (!supabase || !token) return;
  await supabase.rpc('baohsk_logout', { p_token: token });
}

export async function fetchCloudState(
  token: string
): Promise<{ state: CloudUserState | null; invalidSession?: boolean }> {
  if (!supabase) return { state: null };
  const { data, error } = await supabase.rpc('baohsk_get_state', { p_token: token });
  if (error) {
    console.warn('fetchCloudState error:', error.message);
    return { state: null };
  }
  if (data?.error === 'invalid_session') {
    saveSession(null);
    return { state: null, invalidSession: true };
  }
  return { state: (data?.state as CloudUserState) ?? null };
}

export async function upsertCloudState(
  token: string,
  payload: CloudUserState
): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('baohsk_save_state', {
    p_token: token,
    p_state: payload,
  });
  if (error || data?.error) {
    console.warn('upsertCloudState error:', error?.message || data?.error);
    return false;
  }
  return true;
}

export function mergeStates(local: CloudUserState, cloud: CloudUserState): CloudUserState {
  const stars = Array.from(new Set([...(local.stars || []), ...(cloud.stars || [])]));
  const known = Array.from(new Set([...(local.known || []), ...(cloud.known || [])]));

  const srs_map: Record<string, SrsEntry> = { ...(cloud.srs_map || {}) };
  for (const [k, v] of Object.entries(local.srs_map || {})) {
    const existing = srs_map[k];
    if (
      !existing ||
      v.lastReview > existing.lastReview ||
      v.correctCount + v.wrongCount > existing.correctCount + existing.wrongCount
    ) {
      srs_map[k] = v;
    }
  }

  const lesson_progress: Record<string, LessonProgress> = { ...(cloud.lesson_progress || {}) };
  for (const [k, v] of Object.entries(local.lesson_progress || {})) {
    const existing = lesson_progress[k];
    if (!existing) {
      lesson_progress[k] = v;
    } else {
      lesson_progress[k] = {
        ...existing,
        ...v,
        dictationCompletedIds: Array.from(
          new Set([
            ...(existing.dictationCompletedIds || []),
            ...(v.dictationCompletedIds || []),
          ])
        ),
        quizBestScore: Math.max(existing.quizBestScore || 0, v.quizBestScore || 0) || undefined,
      };
    }
  }

  const ls = local.stats;
  const cs = cloud.stats;
  const stats: UserStats = {
    streak: Math.max(ls?.streak || 0, cs?.streak || 0),
    lastActiveDate:
      (ls?.lastActiveDate || '') >= (cs?.lastActiveDate || '')
        ? ls?.lastActiveDate || null
        : cs?.lastActiveDate || null,
    todayDate: ls?.todayDate || cs?.todayDate || new Date().toISOString().slice(0, 10),
    todayCount:
      ls?.todayDate === cs?.todayDate
        ? Math.max(ls?.todayCount || 0, cs?.todayCount || 0)
        : ls?.todayCount || 0,
    dailyGoal: ls?.dailyGoal || cs?.dailyGoal || 20,
    totalXP: Math.max(ls?.totalXP || 0, cs?.totalXP || 0),
    studyPath: ls?.studyPath || cs?.studyPath,
    streakFreezes: Math.max(ls?.streakFreezes || 0, cs?.streakFreezes || 0),
    lastFreezeUsedDate: ls?.lastFreezeUsedDate || cs?.lastFreezeUsedDate || null,
  };

  // Merge quiz history by id (keep newest 50)
  const historyMap = new Map<string, QuizHistoryEntry>();
  [...(cloud.quiz_history || []), ...(local.quiz_history || [])].forEach((h) => {
    if (h && h.id) historyMap.set(h.id, h);
  });
  const quiz_history = Array.from(historyMap.values())
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 50);

  // Merge activity log (max count per date)
  const activity_log: Record<string, number> = { ...(cloud.activity_log || {}) };
  for (const [date, count] of Object.entries(local.activity_log || {})) {
    activity_log[date] = Math.max(activity_log[date] || 0, count || 0);
  }

  // Merge custom YouTube lessons by videoId
  const videoMap = new Map<string, CustomYoutubeLesson>();
  [...(cloud.custom_videos || []), ...(local.custom_videos || [])].forEach((v) => {
    if (v && v.videoId) videoMap.set(v.videoId, v);
  });
  const custom_videos = Array.from(videoMap.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 30);

  return {
    stars,
    known,
    srs_map,
    lesson_progress,
    stats,
    last_level: cloud.last_level || local.last_level || 1,
    last_bai: cloud.last_bai || local.last_bai || 1,
    quiz_history,
    activity_log,
    custom_videos,
  };
}
