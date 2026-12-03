import type { JlptLevel } from '../data/utamagoContent';
import {
  buildJapaneseSearchVariants,
  matchesJapaneseVariant,
} from './japaneseRomajiSearch';
import {
  kanaToRomaji,
  katakanaToHiragana,
  type KanjiLevel,
} from './kanjiData';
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
  const variants = buildJapaneseSearchVariants(rawQuery);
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

    if (matchesJapaneseVariant(entry.kata, variants)) return true;
    if (entry.id.toLowerCase().includes(qLower)) return true;
    if (entry.arti.toLowerCase().includes(qLower)) return true;
    if (entry.jenis?.toLowerCase().includes(qLower)) return true;

    const bacaNorm = normalizeReadingForSearch(entry.baca);
    if (bacaNorm.includes(qKana)) return true;
    if (variants.hiragana && bacaNorm.includes(variants.hiragana)) return true;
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

export function getCachedAllKosakataLevels(): KosakataEntry[] | null {
  const out: KosakataEntry[] = [];
  for (const lvl of JLPT_LEVELS_ASC) {
    const cached = levelCache.get(lvl);
    if (!cached) return null;
    out.push(...cached);
  }
  return out;
}

function jlptLevelRank(level: KanjiLevel): number {
  switch (level) {
    case 'N5':
      return 5;
    case 'N4':
      return 4;
    case 'N3':
      return 3;
    case 'N2':
      return 2;
    case 'N1':
      return 1;
    default:
      return 0;
  }
}

export interface FindKosakataForKanjiOptions {
  preferredLevel?: KanjiLevel;
  excludeIds?: ReadonlySet<string>;
  excludeKata?: ReadonlySet<string>;
  limit?: number;
}

/**
 * Finds Kosakata entries containing the given Kanji character, deduplicated by `kata`
 * and ranked by JLPT level proximity (preferring same/easier level) and conciseness.
 */
export function findKosakataForKanji(
  kanjiChar: string,
  allVocab: readonly KosakataEntry[],
  options: FindKosakataForKanjiOptions = {},
): KosakataEntry[] {
  const target = kanjiChar.trim();
  if (!target) return [];

  const { preferredLevel, excludeIds, excludeKata, limit } = options;
  const kRank = preferredLevel ? jlptLevelRank(preferredLevel) : 0;
  const bestByKata = new Map<string, { entry: KosakataEntry; score: number }>();

  for (const entry of allVocab) {
    if (!entry.kata.includes(target)) continue;
    if (excludeIds?.has(entry.id)) continue;
    if (excludeKata?.has(entry.kata)) continue;

    const vRank = jlptLevelRank(entry.level);
    const len = Array.from(entry.kata).length;
    let score = 0;
    if (kRank >= 1) {
      if (vRank === kRank) score += 50;
      else if (vRank > kRank) score += 25;
      score -= Math.abs(vRank - kRank) * 6;
    } else {
      score += vRank * 4;
    }
    if (len <= 4) score += 12;
    else if (len <= 6) score += 4;
    else score -= 6;

    const prev = bestByKata.get(entry.kata);
    if (!prev || score > prev.score) {
      bestByKata.set(entry.kata, { entry, score });
    }
  }

  const sorted = Array.from(bestByKata.values())
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return Array.from(a.entry.kata).length - Array.from(b.entry.kata).length;
    })
    .map((x) => x.entry);

  return typeof limit === 'number' && limit > 0 ? sorted.slice(0, limit) : sorted;
}
