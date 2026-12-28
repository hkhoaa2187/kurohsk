export interface CollocationItem {
  phrase: string;
  pinyin: string;
  meaning: string;
}

export type CollocationsMap = Record<string, CollocationItem[]>;

export interface VocabItem {
  id: string;
  level: number;
  bai: number;
  word: string;
  pos: string;
  am_han_viet: string;
  meaning: string;
  example: string;
  pinyin: string;
  meaning_ex: string;
  word_pinyin: string;
  audio_word: string;
  audio_example: string;
}

export interface HskMeta {
  audioBase: string;
  volumeSplit: Record<string, number>;
  playlists: Record<string, string | { Thượng: string; Hạ: string }>;
  levels: Record<
    string,
    {
      totalWords: number;
      lessons: number[];
      lessonCounts: Record<string, number>;
    }
  >;
}

export type NavSection =
  | 'home'
  | 'listening'
  | 'vocabulary'
  | 'practice'
  | 'review'
  | 'playlists'
  | 'free-dictation'
  | 'games';

export type DictationDifficulty = 'easy' | 'normal' | 'hard';

export interface SrsEntry {
  box: number; // 1..5 (Leitner)
  nextDue: string; // YYYY-MM-DD
  lastReview: string;
  correctCount: number;
  wrongCount: number;
}

export interface LessonProgress {
  flashcardsDone?: boolean;
  dictationDone?: boolean;
  quizBestScore?: number;
  dictationCompletedIds?: string[];
}

export interface LessonVideo {
  videoId: string;
  title: string;
  duration: string;
  bai: number;
  volume: string;
  playlistId: string;
}

export interface VideoTimelineSegment {
  id: string;
  start: number;
  end: number;
  lang: string;
  text: string;
  meaning?: string;
}

export interface VideoTimelineEntry {
  lang: string;
  segments: VideoTimelineSegment[];
}

export type VideoTimelinesMap = Record<string, VideoTimelineEntry>;

export type VideosByLevel = Record<string, LessonVideo[]>;

export type StudyPath = 'busy' | 'deep';

export interface QuizHistoryEntry {
  id: string;
  ts: number;
  level: number;
  baiLabel: string; // e.g. "Bài 1" or "Tổng hợp Bài 1–5"
  mode: string;
  correct: number;
  total: number;
  totalMs: number;
  avgMs: number;
}

export interface CustomYoutubeLesson {
  id: string;
  videoId: string;
  title: string;
  createdAt: number;
}

export interface UserStats {
  streak: number;
  lastActiveDate: string | null;
  todayCount: number;
  todayDate: string;
  dailyGoal: number;
  totalXP: number;
  studyPath?: StudyPath;
  streakFreezes?: number;
  lastFreezeUsedDate?: string | null;
}
