import type { JlptLevel } from '../data/utamagoContent';
import { kanaToRomaji, katakanaToHiragana } from './kanjiData';
import { JLPT_LEVELS_ASC } from './levelProgression';

export interface KosakataExample {
  jp: string;
  id: string;
}

export interface KosakataEntry {
  id: string; // e.g. "n5-0001"
  kata: string;
  baca: string;
  arti: string;
  jenis?: string;
  level: JlptLevel;
  contoh?: KosakataExample[];
}

export interface KosakataChapter {
  chapterNumber: number;
  shortLabel: string;
  title: string;
  level: JlptLevel;
  items: KosakataEntry[];
  reviewedCount: number;
  previewWords: string[];
}

export type KosakataPosFilter = 'ALL' | 'benda' | 'kerja' | 'sifat' | 'lainnya';

export const KOSAKATA_POS_FILTERS: ReadonlyArray<{
  id: KosakataPosFilter;
  label: string;
}> = [
  { id: 'ALL', label: 'Semua' },
  { id: 'benda', label: 'Kata Benda' },
  { id: 'kerja', label: 'Kata Kerja' },
  { id: 'sifat', label: 'Kata Sifat' },
  { id: 'lainnya', label: 'Lainnya' },
];

export function makeKosakataLessonId(vocabId: string): string {
  return `kosakata:${vocabId.trim()}`;
}

/**
 * Extracts unique CJK Kanji characters from a Japanese word in order of appearance.
 */
export function extractUniqueKanjiFromWord(kata: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ch of kata) {
    const cp = ch.codePointAt(0);
    if (
      cp !== undefined &&
      ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf))
    ) {
      if (!seen.has(ch)) {
        seen.add(ch);
        out.push(ch);
      }
    }
  }
  return out;
}

/**
 * Splits a level's vocabulary list into balanced chapters of 20-30 words (target 25).
 * When total < 20, returns 1 chapter without dropping items.
 */
export function chunkKosakataIntoChapters(
  items: readonly KosakataEntry[],
  level: JlptLevel,
  reviewedLessonIds: readonly string[] = [],
): KosakataChapter[] {
  if (items.length === 0) return [];
  const reviewedSet = new Set(reviewedLessonIds);

  let chapterCount = 1;
  if (items.length > 30) {
    chapterCount = Math.ceil(items.length / 25);
    while (chapterCount > 1 && Math.floor(items.length / chapterCount) < 20) {
      chapterCount -= 1;
    }
  }

  const baseSize = Math.floor(items.length / chapterCount);
  const remainder = items.length % chapterCount;
  const chapters: KosakataChapter[] = [];

  let offset = 0;
  for (let i = 0; i < chapterCount; i++) {
    const size = baseSize + (i < remainder ? 1 : 0);
    const slice = items.slice(offset, offset + size);
    offset += size;

    const reviewedCount = slice.filter((entry) =>
      reviewedSet.has(makeKosakataLessonId(entry.id)),
    ).length;

    chapters.push({
      chapterNumber: i + 1,
      shortLabel: `Bab ${i + 1}`,
      title: `Bab ${i + 1} · Kosakata ${level}`,
      level,
      items: slice,
      reviewedCount,
      previewWords: slice.slice(0, 4).map((w) => w.kata),
    });
  }

  return chapters;
}

export function classifyKosakataPos(
  jenis?: string,
): Exclude<KosakataPosFilter, 'ALL'> {
  const lower = (jenis ?? '').toLowerCase();
  if (lower.includes('kata benda') || lower.includes('nomina')) {
    return 'benda';
  }
  if (lower.includes('kata kerja') || lower.includes('verba')) {
    return 'kerja';
  }
  if (lower.includes('kata sifat') || lower.includes('adjektiva')) {
    return 'sifat';
  }
  return 'lainnya';
}

function normalizeReadingForSearch(raw: string): string {
  return katakanaToHiragana(raw).replace(/[.\-\s・]/g, '').toLowerCase();
}

export interface KosakataFilterOptions {
  query?: string;
  levelFilter?: 'ALL' | JlptLevel;
  posFilter?: KosakataPosFilter;
  favoritesOnly?: boolean;
  favoriteIds?: ReadonlySet<string>;
}

export function filterKosakataEntries(
  entries: readonly KosakataEntry[],
  options: KosakataFilterOptions,
): KosakataEntry[] {
  const rawQuery = (options.query ?? '').trim();
  const qLower = rawQuery.toLowerCase();
  const qKana = normalizeReadingForSearch(rawQuery);
  const levelFilter = options.levelFilter ?? 'ALL';
  const posFilter = options.posFilter ?? 'ALL';
  const favoritesOnly = Boolean(options.favoritesOnly);
  const favoriteIds = options.favoriteIds;

  return entries.filter((entry) => {
    if (levelFilter !== 'ALL' && entry.level !== levelFilter) {
      return false;
    }
    if (posFilter !== 'ALL' && classifyKosakataPos(entry.jenis) !== posFilter) {
      return false;
    }
    if (favoritesOnly && (!favoriteIds || !favoriteIds.has(entry.id))) {
      return false;
    }
    if (!qLower) return true;

    if (entry.kata.includes(rawQuery)) return true;
    if (entry.id.toLowerCase().includes(qLower)) return true;
    if (entry.arti.toLowerCase().includes(qLower)) return true;
    if (entry.jenis?.toLowerCase().includes(qLower)) return true;

    const bacaNorm = normalizeReadingForSearch(entry.baca);
    if (bacaNorm.includes(qKana)) return true;
    if (kanaToRomaji(entry.baca).includes(qLower)) return true;

    return false;
  });
}

// Lazy per-level JSON loader with in-memory caching
const levelCache = new Map<JlptLevel, KosakataEntry[]>();
const inflightRequests = new Map<JlptLevel, Promise<KosakataEntry[]>>();

export async function loadKosakataLevel(
  level: JlptLevel,
): Promise<KosakataEntry[]> {
  const cached = levelCache.get(level);
  if (cached) return cached;

  const inflight = inflightRequests.get(level);
  if (inflight) return inflight;

  const url = `/data/kosakata/kosakata-${level.toLowerCase()}.json`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Gagal memuat data Kosakata ${level} (${res.status})`);
      }
      const data = (await res.json()) as unknown;
      const list = Array.isArray(data) ? (data as KosakataEntry[]) : [];
      levelCache.set(level, list);
      return list;
    })
    .finally(() => {
      inflightRequests.delete(level);
    });

  inflightRequests.set(level, promise);
  return promise;
}

export async function loadAllKosakataLevels(): Promise<KosakataEntry[]> {
  const results = await Promise.all(
    JLPT_LEVELS_ASC.map((lvl) =>
      loadKosakataLevel(lvl).catch(() => [] as KosakataEntry[]),
    ),
  );
  return results.flat();
}

export function getCachedKosakataLevel(
  level: JlptLevel,
): KosakataEntry[] | null {
  return levelCache.get(level) ?? null;
}
