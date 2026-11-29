/**
 * Dedicated localStorage queue for Kosakata items added via "Tambah ke Anki"
 * and "Tambah semua kata bab ini ke Anki".
 *
 * Kept strictly separate from Anki's core `UtamagoAppStateV2.ankiSrs` and
 * `AnkiCard` schemas so existing Anki decks and SRS records remain untouched.
 */

import type { KosakataEntry } from './kosakataData';

export interface QueuedKosakataAnkiItem {
  id: string; // e.g. "n5-0001"
  kata: string;
  baca: string;
  arti: string;
  jenis?: string;
  level: KosakataEntry['level'];
  addedAt: number;
}

export type KosakataAnkiQueueStore = Record<string, QueuedKosakataAnkiItem>;

export const KOSAKATA_ANKI_QUEUE_STORAGE_KEY = 'utamago_kosakata_anki_queue_v1';

let cachedQueue: KosakataAnkiQueueStore | null = null;
const listeners = new Set<(store: KosakataAnkiQueueStore) => void>();

export function sanitizeKosakataAnkiQueueStore(
  raw: unknown,
): KosakataAnkiQueueStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: KosakataAnkiQueueStore = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Partial<QueuedKosakataAnkiItem>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.kata !== 'string' ||
      !rec.kata.trim()
    ) {
      continue;
    }
    const level =
      rec.level === 'N5' ||
      rec.level === 'N4' ||
      rec.level === 'N3' ||
      rec.level === 'N2' ||
      rec.level === 'N1'
        ? rec.level
        : 'N5';
    out[key] = {
      id: rec.id,
      kata: rec.kata,
      baca: typeof rec.baca === 'string' ? rec.baca : rec.kata,
      arti: typeof rec.arti === 'string' ? rec.arti : '',
      ...(typeof rec.jenis === 'string' && rec.jenis ? { jenis: rec.jenis } : {}),
      level,
      addedAt:
        typeof rec.addedAt === 'number' && Number.isFinite(rec.addedAt)
          ? rec.addedAt
          : 0,
    };
  }
  return out;
}

export function loadKosakataAnkiQueue(): KosakataAnkiQueueStore {
  if (cachedQueue) return cachedQueue;
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(KOSAKATA_ANKI_QUEUE_STORAGE_KEY);
    cachedQueue = raw ? sanitizeKosakataAnkiQueueStore(JSON.parse(raw)) : {};
    return cachedQueue;
  } catch {
    cachedQueue = {};
    return cachedQueue;
  }
}

function commitQueue(next: KosakataAnkiQueueStore): KosakataAnkiQueueStore {
  cachedQueue = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        KOSAKATA_ANKI_QUEUE_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore quota errors
    }
  }
  listeners.forEach((fn) => fn(next));
  return next;
}

export function subscribeKosakataAnkiQueue(
  listener: (store: KosakataAnkiQueueStore) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isKosakataInAnkiQueue(
  store: KosakataAnkiQueueStore,
  vocabId: string,
): boolean {
  return Boolean(store[vocabId]);
}

function toQueuedItem(
  entry: KosakataEntry,
  now: number,
): QueuedKosakataAnkiItem {
  return {
    id: entry.id,
    kata: entry.kata,
    baca: entry.baca,
    arti: entry.arti,
    ...(entry.jenis ? { jenis: entry.jenis } : {}),
    level: entry.level,
    addedAt: now,
  };
}

export function toggleKosakataInAnkiQueue(
  entry: KosakataEntry,
  now = Date.now(),
): { store: KosakataAnkiQueueStore; added: boolean } {
  const current = loadKosakataAnkiQueue();
  const next: KosakataAnkiQueueStore = { ...current };
  if (next[entry.id]) {
    delete next[entry.id];
    return { store: commitQueue(next), added: false };
  }
  next[entry.id] = toQueuedItem(entry, now);
  return { store: commitQueue(next), added: true };
}

export function addKosakataBatchToAnkiQueue(
  entries: readonly KosakataEntry[],
  now = Date.now(),
): {
  store: KosakataAnkiQueueStore;
  addedCount: number;
  alreadyCount: number;
  totalQueued: number;
} {
  const current = loadKosakataAnkiQueue();
  const next: KosakataAnkiQueueStore = { ...current };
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

export function resetKosakataAnkiQueueMemoryCache(): void {
  cachedQueue = null;
}
