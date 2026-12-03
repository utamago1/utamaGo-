import type { JlptLevel } from '../data/utamagoContent';
import {
  buildJapaneseSearchVariants,
  matchesJapaneseVariant,
} from './japaneseRomajiSearch';
import { JLPT_LEVELS_ASC } from './levelProgression';

export type KanjiLevel = JlptLevel | 'N0';

export const KANJI_LEVELS: readonly KanjiLevel[] = [
  ...JLPT_LEVELS_ASC,
  'N0',
] as const;

export function formatKanjiLevelLabel(level: KanjiLevel): string {
  return level === 'N0' ? 'Non-JLPT (N0)' : `JLPT ${level}`;
}

export interface KanjiExample {
  kata: string;
  baca: string;
  arti: string;
  artiEn?: string;
  kosakataId?: string;
  kosakataLevel?: JlptLevel;
}

export interface KanjiEntry {
  id: string; // Unicode e.g. "U+4E00"
  kanji: string;
  level: KanjiLevel;
  onyomi: string[];
  kunyomi: string[];
  arti: string; // Indonesian meaning ("" if unavailable in source .txt)
  artiEn?: string; // Verbatim English gloss from source .txt
  goresan: number;
  radikal?: string;
  contoh?: KanjiExample[];
}

export interface KanjiChapter {
  chapterNumber: number;
  title: string;
  shortLabel: string;
  level: KanjiLevel;
  items: KanjiEntry[];
  reviewedCount: number;
  previewKanji: string[];
}

export type KanjiStrokeFilter = 'ALL' | '1-3' | '4-6' | '7-9' | '10+';

export const KANJI_STROKE_FILTERS: ReadonlyArray<{
  id: KanjiStrokeFilter;
  label: string;
}> = [
  { id: 'ALL', label: 'Semua' },
  { id: '1-3', label: '1–3 goresan' },
  { id: '4-6', label: '4–6 goresan' },
  { id: '7-9', label: '7–9 goresan' },
  { id: '10+', label: '10+ goresan' },
];

export function makeKanjiLessonId(kanjiId: string): string {
  return `kanji:${kanjiId.trim()}`;
}

export function getKanjiDisplayMeaning(entry: Pick<KanjiEntry, 'arti' | 'artiEn'>): string {
  const idMeaning = entry.arti.trim();
  if (idMeaning) return idMeaning;
  const enMeaning = entry.artiEn?.trim();
  if (enMeaning) return enMeaning;
  return '—';
}

export function getKanjiShortMeaning(entry: Pick<KanjiEntry, 'arti' | 'artiEn'>): string {
  const full = getKanjiDisplayMeaning(entry);
  const first = full.split(/[,;]/)[0]?.trim();
  return first || full;
}

export function isKanjiMeaningFallbackEn(entry: Pick<KanjiEntry, 'arti' | 'artiEn'>): boolean {
  return entry.arti.trim().length === 0 && Boolean(entry.artiEn?.trim());
}

/**
 * Splits a level's kanji list into balanced chapters of 10-20 kanji (target 15).
 * When total < 10 (e.g. partial dataset), returns 1 chapter without dropping items.
 */
export function chunkKanjiIntoChapters(
  items: readonly KanjiEntry[],
  level: KanjiLevel,
  reviewedLessonIds: readonly string[] = [],
): KanjiChapter[] {
  if (items.length === 0) return [];
  const reviewedSet = new Set(reviewedLessonIds);

  let chapterCount = 1;
  if (items.length > 20) {
    chapterCount = Math.ceil(items.length / 15);
    // Ensure average stays >= 10 when splitting
    while (chapterCount > 1 && Math.floor(items.length / chapterCount) < 10) {
      chapterCount -= 1;
    }
  }

  const baseSize = Math.floor(items.length / chapterCount);
  const remainder = items.length % chapterCount;
  const chapters: KanjiChapter[] = [];

  let offset = 0;
  for (let i = 0; i < chapterCount; i++) {
    const size = baseSize + (i < remainder ? 1 : 0);
    const slice = items.slice(offset, offset + size);
    offset += size;

    const reviewedCount = slice.filter((entry) =>
      reviewedSet.has(makeKanjiLessonId(entry.id)),
    ).length;

    chapters.push({
      chapterNumber: i + 1,
      shortLabel: `Bab ${i + 1}`,
      title:
        level === 'N0'
          ? `Bab ${i + 1} · Kanji Non-JLPT (N0)`
          : `Bab ${i + 1} · Kanji ${level}`,
      level,
      items: slice,
      reviewedCount,
      previewKanji: slice.slice(0, 6).map((k) => k.kanji),
    });
  }

  return chapters;
}

export function katakanaToHiragana(input: string): string {
  let out = '';
  for (const ch of input) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp >= 0x30a1 && cp <= 0x30f6) {
      out += String.fromCodePoint(cp - 0x60);
    } else {
      out += ch;
    }
  }
  return out;
}

const DIGRAPH_KANA_TO_ROMAJI: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
};

const SINGLE_KANA_TO_ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
};

export function kanaToRomaji(input: string): string {
  const hira = katakanaToHiragana(input).replace(/[.\-\s]/g, '');
  let out = '';
  for (let i = 0; i < hira.length; i++) {
    const ch = hira[i];
    if (ch === 'っ' && i + 1 < hira.length) {
      const nextPair = DIGRAPH_KANA_TO_ROMAJI[hira.slice(i + 1, i + 3)];
      const nextSingle = SINGLE_KANA_TO_ROMAJI[hira[i + 1]];
      const nextRomaji = nextPair || nextSingle || '';
      if (nextRomaji) {
        out += nextRomaji[0];
        continue;
      }
    }
    if (ch === 'ー' && out.length > 0) {
      out += out[out.length - 1];
      continue;
    }
    const pair = DIGRAPH_KANA_TO_ROMAJI[hira.slice(i, i + 2)];
    if (pair) {
      out += pair;
      i += 1;
      continue;
    }
    out += SINGLE_KANA_TO_ROMAJI[ch] ?? ch;
  }
  return out;
}

function normalizeReadingForSearch(raw: string): string {
  return katakanaToHiragana(raw).replace(/[.\-\s]/g, '').toLowerCase();
}

export function matchesStrokeFilter(
  goresan: number,
  filter: KanjiStrokeFilter,
): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case '1-3':
      return goresan >= 1 && goresan <= 3;
    case '4-6':
      return goresan >= 4 && goresan <= 6;
    case '7-9':
      return goresan >= 7 && goresan <= 9;
    case '10+':
      return goresan >= 10;
  }
}

export interface KanjiFilterOptions {
  query?: string;
  levelFilter?: 'ALL' | KanjiLevel;
  strokeFilter?: KanjiStrokeFilter;
  favoritesOnly?: boolean;
  favoriteIds?: ReadonlySet<string>;
}

export function filterKanjiEntries(
  entries: readonly KanjiEntry[],
  options: KanjiFilterOptions,
): KanjiEntry[] {
  const rawQuery = (options.query ?? '').trim();
  const qLower = rawQuery.toLowerCase();
  const qKana = normalizeReadingForSearch(rawQuery);
  const variants = buildJapaneseSearchVariants(rawQuery);
  const levelFilter = options.levelFilter ?? 'ALL';
  const strokeFilter = options.strokeFilter ?? 'ALL';
  const favoritesOnly = Boolean(options.favoritesOnly);
  const favoriteIds = options.favoriteIds;

  return entries.filter((entry) => {
    if (levelFilter !== 'ALL' && entry.level !== levelFilter) {
      return false;
    }
    if (!matchesStrokeFilter(entry.goresan, strokeFilter)) {
      return false;
    }
    if (favoritesOnly && (!favoriteIds || !favoriteIds.has(entry.id))) {
      return false;
    }
    if (!qLower) return true;

    if (entry.kanji.includes(rawQuery)) return true;
    if (entry.id.toLowerCase().includes(qLower)) return true;
    if (entry.arti.toLowerCase().includes(qLower)) return true;
    if (entry.artiEn?.toLowerCase().includes(qLower)) return true;
    if (entry.radikal?.includes(rawQuery)) return true;

    for (const reading of [...entry.onyomi, ...entry.kunyomi]) {
      const norm = normalizeReadingForSearch(reading);
      if (norm.includes(qKana)) return true;
      if (variants.hiragana && norm.includes(variants.hiragana)) return true;
      if (kanaToRomaji(reading).includes(qLower)) return true;
    }

    if (entry.contoh) {
      for (const ex of entry.contoh) {
        if (matchesJapaneseVariant(ex.kata, variants)) return true;
        if (matchesJapaneseVariant(ex.baca, variants)) return true;
        if (normalizeReadingForSearch(ex.baca).includes(qKana)) return true;
        if (kanaToRomaji(ex.baca).includes(qLower)) return true;
        if (ex.arti.toLowerCase().includes(qLower)) return true;
        if (ex.artiEn?.toLowerCase().includes(qLower)) return true;
      }
    }

    return false;
  });
}

// Lazy per-level JSON loader with in-memory caching
const levelCache = new Map<KanjiLevel, KanjiEntry[]>();
const inflightRequests = new Map<KanjiLevel, Promise<KanjiEntry[]>>();

export async function loadKanjiLevel(level: KanjiLevel): Promise<KanjiEntry[]> {
  const cached = levelCache.get(level);
  if (cached) return cached;

  const inflight = inflightRequests.get(level);
  if (inflight) return inflight;

  const url = `/data/kanji/kanji-${level.toLowerCase()}.json`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Gagal memuat data Kanji ${level} (${res.status})`);
      }
      const data = (await res.json()) as unknown;
      const list = Array.isArray(data) ? (data as KanjiEntry[]) : [];
      levelCache.set(level, list);
      return list;
    })
    .finally(() => {
      inflightRequests.delete(level);
    });

  inflightRequests.set(level, promise);
  return promise;
}

export async function loadAllKanjiLevels(): Promise<KanjiEntry[]> {
  const results = await Promise.all(
    KANJI_LEVELS.map((lvl) => loadKanjiLevel(lvl).catch(() => [] as KanjiEntry[])),
  );
  return results.flat();
}

export function getCachedKanjiLevel(level: KanjiLevel): KanjiEntry[] | null {
  return levelCache.get(level) ?? null;
}

export function getCachedAllKanjiLevels(): KanjiEntry[] | null {
  const out: KanjiEntry[] = [];
  for (const lvl of KANJI_LEVELS) {
    const cached = levelCache.get(lvl);
    if (!cached) return null;
    out.push(...cached);
  }
  return out;
}

export function buildKanjiCharMap(
  entries: readonly KanjiEntry[],
): Map<string, KanjiEntry> {
  const map = new Map<string, KanjiEntry>();
  for (const entry of entries) {
    if (!map.has(entry.kanji)) {
      map.set(entry.kanji, entry);
    }
  }
  return map;
}

const CJK_KANJI_CHAR_RE =
  /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u{20000}-\u{323AF}]/u;

export function findKanjiEntriesInWord(
  kata: string,
  kanjiByChar: ReadonlyMap<string, KanjiEntry>,
): Array<{ char: string; entry: KanjiEntry | null }> {
  const seen = new Set<string>();
  const out: Array<{ char: string; entry: KanjiEntry | null }> = [];
  for (const ch of Array.from(kata)) {
    if (CJK_KANJI_CHAR_RE.test(ch) && !seen.has(ch)) {
      seen.add(ch);
      out.push({ char: ch, entry: kanjiByChar.get(ch) ?? null });
    }
  }
  return out;
}
