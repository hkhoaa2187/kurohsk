import { NavSection } from '../types';

export interface ParsedRoute {
  section?: NavSection;
  level?: number;
  bai?: number;
}

const VALID_SECTIONS: NavSection[] = [
  'home',
  'listening',
  'vocabulary',
  'practice',
  'review',
  'playlists',
  'free-dictation',
  'games',
];

export function parseRoute(pathname: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/home') {
    return { section: 'home' };
  }

  // Match /hsk-3/bai-5/listening (or vocabulary / practice)
  const lessonMatch = clean.match(/^\/hsk-([1-6])\/bai-(\d+)\/(listening|vocabulary|practice)$/);
  if (lessonMatch) {
    return {
      level: Number(lessonMatch[1]),
      bai: Math.max(1, Number(lessonMatch[2])),
      section: lessonMatch[3] as NavSection,
    };
  }

  // Match top-level sections: /review, /playlists, /free-dictation, /listening, /vocabulary, /practice
  const seg = clean.slice(1) as NavSection;
  if (VALID_SECTIONS.includes(seg)) {
    return { section: seg };
  }

  return {};
}

export function buildRoute(section: NavSection, level: number, bai: number): string {
  if (section === 'listening' || section === 'vocabulary' || section === 'practice') {
    return `/hsk-${level}/bai-${bai}/${section}`;
  }
  if (section === 'home') return '/home';
  return `/${section}`;
}
