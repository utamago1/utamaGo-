/**
 * Dedicated localStorage queue for Kanji items added via "Tambah ke Anki"
 * and "Tambah semua kanji bab ini ke Anki".
 *
 * Kept strictly separate from Anki's core `UtamagoAppStateV2.ankiSrs` and
 * `AnkiCard` schemas so existing Anki decks and SRS records remain untouched.
 */

import type { KanjiEntry } from './kanjiData';

export interface QueuedKanjiAnkiItem {
  id: string; // Unicode e.g. "U+4E00"
  kanji: string;
  level: KanjiEntry['level'];
  onyomi: string[];
  kunyomi: string[];
  arti: string;
  artiEn?: string;
  goresan: number;
  radikal?: string;
  addedAt: number;
}

export type KanjiAnkiQueueStore = Record<string, QueuedKanjiAnkiItem>;

export const KANJI_ANKI_QUEUE_STORAGE_KEY = 'utamago_kanji_anki_queue_v1';

let cachedQueue: KanjiAnkiQueueStore | null = null;
const listeners = new Set<(store: KanjiAnkiQueueStore) => void>();

export function sanitizeKanjiAnkiQueueStore(raw: unknown): KanjiAnkiQueueStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: KanjiAnkiQueueStore = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Partial<QueuedKanjiAnkiItem>;
    if (typeof rec.id !== 'string' || typeof rec.kanji !== 'string' || !rec.kanji.trim()) {
      continue;
    }
    const level =
      rec.level === 'N5' ||
      rec.level === 'N4' ||
      rec.level === 'N3' ||
      rec.level === 'N2' ||
      rec.level === 'N1' ||
      rec.level === 'N0'
        ? rec.level
        : 'N5';
    out[key] = {
      id: rec.id,
      kanji: rec.kanji,
      level,
      onyomi: Array.isArray(rec.onyomi) ? rec.onyomi.filter((s) => typeof s === 'string') : [],
      kunyomi: Array.isArray(rec.kunyomi) ? rec.kunyomi.filter((s) => typeof s === 'string') : [],
      arti: typeof rec.arti === 'string' ? rec.arti : '',
      ...(typeof rec.artiEn === 'string' && rec.artiEn ? { artiEn: rec.artiEn } : {}),
      goresan: typeof rec.goresan === 'number' && Number.isFinite(rec.goresan) ? rec.goresan : 0,
      ...(typeof rec.radikal === 'string' && rec.radikal ? { radikal: rec.radikal } : {}),
      addedAt: typeof rec.addedAt === 'number' && Number.isFinite(rec.addedAt) ? rec.addedAt : 0,
    };
  }
  return out;
}

export function loadKanjiAnkiQueue(): KanjiAnkiQueueStore {
  if (cachedQueue) return cachedQueue;
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(KANJI_ANKI_QUEUE_STORAGE_KEY);
    cachedQueue = raw ? sanitizeKanjiAnkiQueueStore(JSON.parse(raw)) : {};
    return cachedQueue;
  } catch {
    cachedQueue = {};
    return cachedQueue;
  }
}

function commitQueue(next: KanjiAnkiQueueStore): KanjiAnkiQueueStore {
  cachedQueue = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KANJI_ANKI_QUEUE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  listeners.forEach((fn) => fn(next));
  return next;
}

export function subscribeKanjiAnkiQueue(
  listener: (store: KanjiAnkiQueueStore) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isKanjiInAnkiQueue(
  store: KanjiAnkiQueueStore,
  kanjiId: string,
): boolean {
  return Boolean(store[kanjiId]);
}

function toQueuedItem(entry: KanjiEntry, now: number): QueuedKanjiAnkiItem {
  return {
    id: entry.id,
    kanji: entry.kanji,
    level: entry.level,
    onyomi: [...entry.onyomi],
    kunyomi: [...entry.kunyomi],
    arti: entry.arti,
    ...(entry.artiEn ? { artiEn: entry.artiEn } : {}),
    goresan: entry.goresan,
    ...(entry.radikal ? { radikal: entry.radikal } : {}),
    addedAt: now,
  };
}

export function toggleKanjiInAnkiQueue(
  entry: KanjiEntry,
  now = Date.now(),
): { store: KanjiAnkiQueueStore; added: boolean } {
  const current = loadKanjiAnkiQueue();
  const next: KanjiAnkiQueueStore = { ...current };
  if (next[entry.id]) {
    delete next[entry.id];
    return { store: commitQueue(next), added: false };
  }
  next[entry.id] = toQueuedItem(entry, now);
  return { store: commitQueue(next), added: true };
}

export function addKanjiBatchToAnkiQueue(
  entries: readonly KanjiEntry[],
  now = Date.now(),
): {
  store: KanjiAnkiQueueStore;
  addedCount: number;
  alreadyCount: number;
  totalQueued: number;
} {
  const current = loadKanjiAnkiQueue();
  const next: KanjiAnkiQueueStore = { ...current };
  let addedCount = 0;
  let alreadyCount = 0;

  for (const entry of entries) {
    if (next[entry.id]) {
      alreadyCount += 1;
    } else {
      next[entry.id] = toQueuedItem(entry, now);
      addedCount += 1;
    }
  }

  const committed = addedCount > 0 ? commitQueue(next) : current;
  return {
    store: committed,
    addedCount,
    alreadyCount,
    totalQueued: Object.keys(committed).length,
  };
}

export function resetKanjiAnkiQueueMemoryCache(): void {
  cachedQueue = null;
}
