import type { JlptLevel } from '../data/utamagoContent';
import { isValidMateriLevel, isValidMateriTab, type MateriTab } from './materiPrefs';

export interface LastVisitedStudy {
  tab: MateriTab;
  level: JlptLevel;
  chapterNumber?: number | null;
  title: string;
  subtitle: string;
  updatedAt: number;
}

export const LAST_VISITED_STUDY_KEY = 'utamago_last_visited_study_v1';

let cachedLastVisited: LastVisitedStudy | null | undefined;
const listeners = new Set<(value: LastVisitedStudy | null) => void>();

export function formatMateriTabLabel(tab: MateriTab): string {
  switch (tab) {
    case 'kana':
      return 'Kana (Hiragana & Katakana)';
    case 'kanji':
      return 'Kanji';
    case 'kosakata':
      return 'Kosakata';
    case 'bunpou':
      return 'Bunpou';
    case 'dokkai':
      return 'Bacaan Dokkai';
    case 'fondasi':
      return 'Fondasi';
  }
}

export function buildLastVisitedStudy(params: {
  tab: MateriTab;
  level: JlptLevel;
  chapterNumber?: number | null;
  detailLabel?: string;
  now?: number;
}): LastVisitedStudy {
  const { tab, level, chapterNumber, detailLabel, now = Date.now() } = params;

  if (tab === 'kana') {
    return {
      tab,
      level,
      chapterNumber: null,
      title: detailLabel ? `Kana · ${detailLabel}` : 'Kana · Hiragana & Katakana',
      subtitle: 'Terakhir kamu buka di Materi',
      updatedAt: now,
    };
  }

  if (tab === 'dokkai') {
    return {
      tab,
      level,
      chapterNumber: null,
      title: detailLabel
        ? `Bacaan Dokkai ${level} · ${detailLabel}`
        : `Bacaan Dokkai ${level}`,
      subtitle: 'Terakhir kamu buka di Materi',
      updatedAt: now,
    };
  }

  if (tab === 'fondasi') {
    return {
      tab,
      level,
      chapterNumber: null,
      title: detailLabel ? `Fondasi ${level} · ${detailLabel}` : `Fondasi ${level}`,
      subtitle: 'Terakhir kamu buka di Materi',
      updatedAt: now,
    };
  }

  const tabName = formatMateriTabLabel(tab);
  const title =
    typeof chapterNumber === 'number' && chapterNumber > 0
      ? `${tabName} ${level} · Bab ${chapterNumber}`
      : `${tabName} ${level}`;

  return {
    tab,
    level,
    chapterNumber:
      typeof chapterNumber === 'number' && chapterNumber > 0
        ? chapterNumber
        : null,
    title,
    subtitle: 'Terakhir kamu buka di Materi',
    updatedAt: now,
  };
}

export function sanitizeLastVisitedStudy(raw: unknown): LastVisitedStudy | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidate = raw as Partial<LastVisitedStudy>;
  if (!isValidMateriTab(candidate.tab)) return null;
  if (!isValidMateriLevel(candidate.level)) return null;
  if (typeof candidate.title !== 'string' || !candidate.title.trim()) return null;

  const chapterNumber =
    typeof candidate.chapterNumber === 'number' &&
    Number.isInteger(candidate.chapterNumber) &&
    candidate.chapterNumber > 0
      ? candidate.chapterNumber
      : null;

  return {
    tab: candidate.tab,
    level: candidate.level,
    chapterNumber,
    title: candidate.title.trim().slice(0, 80),
    subtitle:
      typeof candidate.subtitle === 'string' && candidate.subtitle.trim()
        ? candidate.subtitle.trim().slice(0, 80)
        : 'Terakhir kamu buka di Materi',
    updatedAt:
      typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt)
        ? candidate.updatedAt
        : 0,
  };
}

export function loadLastVisitedStudy(
  storage?: Pick<Storage, 'getItem'> | null,
): LastVisitedStudy | null {
  if (!storage && cachedLastVisited !== undefined) {
    return cachedLastVisited;
  }
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(LAST_VISITED_STUDY_KEY);
    if (!raw) {
      if (!storage) cachedLastVisited = null;
      return null;
    }
    const parsed = sanitizeLastVisitedStudy(JSON.parse(raw));
    if (!storage) cachedLastVisited = parsed;
    return parsed;
  } catch {
    if (!storage) cachedLastVisited = null;
    return null;
  }
}

export function saveLastVisitedStudy(
  entry: LastVisitedStudy,
  storage?: Pick<Storage, 'setItem'> | null,
): LastVisitedStudy {
  const sanitized = sanitizeLastVisitedStudy(entry) ?? entry;
  if (!storage) {
    cachedLastVisited = sanitized;
  }
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(LAST_VISITED_STUDY_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-mode errors
  }
  if (!storage) {
    listeners.forEach((fn) => fn(sanitized));
  }
  return sanitized;
}

export function clearLastVisitedStudy(
  storage?: Pick<Storage, 'removeItem'> | null,
): void {
  if (!storage) {
    cachedLastVisited = null;
  }
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.removeItem(LAST_VISITED_STUDY_KEY);
  } catch {
    // Ignore storage errors
  }
  if (!storage) {
    listeners.forEach((fn) => fn(null));
  }
}

export function subscribeLastVisitedStudy(
  listener: (value: LastVisitedStudy | null) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetLastVisitedStudyCache(): void {
  cachedLastVisited = undefined;
}
