import type { KanaScript } from '../data/kanaCompleteData';

export const FOUNDATIONS_PROGRESS_STORAGE_KEY = 'utamago_foundations_progress_v1';

export type FondasiQuizTopicId = 'konjugasi' | 'partikel' | 'counter' | 'keigo';

export interface MasteryScoreRecord {
  bestScore: number;
  total: number;
  attempts: number;
  lastCompletedAt: string | null;
}

export interface FoundationsProgressStore {
  version: 1;
  kana: {
    hiragana: MasteryScoreRecord;
    katakana: MasteryScoreRecord;
    studiedKeys: string[];
  };
  fondasi: {
    quizzes: Record<FondasiQuizTopicId, MasteryScoreRecord>;
    dokkai: Record<string, MasteryScoreRecord>;
    choukai: Record<string, MasteryScoreRecord>;
  };
}

const EMPTY_SCORE: MasteryScoreRecord = {
  bestScore: 0,
  total: 0,
  attempts: 0,
  lastCompletedAt: null,
};

export function createDefaultFoundationsProgress(): FoundationsProgressStore {
  return {
    version: 1,
    kana: {
      hiragana: { ...EMPTY_SCORE },
      katakana: { ...EMPTY_SCORE },
      studiedKeys: [],
    },
    fondasi: {
      quizzes: {
        konjugasi: { ...EMPTY_SCORE },
        partikel: { ...EMPTY_SCORE },
        counter: { ...EMPTY_SCORE },
        keigo: { ...EMPTY_SCORE },
      },
      dokkai: {},
      choukai: {},
    },
  };
}

function sanitizeScoreRecord(raw: unknown): MasteryScoreRecord {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_SCORE };
  const obj = raw as Record<string, unknown>;
  const total =
    typeof obj.total === 'number' && Number.isFinite(obj.total) && obj.total >= 0
      ? Math.floor(obj.total)
      : 0;
  const bestRaw =
    typeof obj.bestScore === 'number' &&
    Number.isFinite(obj.bestScore) &&
    obj.bestScore >= 0
      ? Math.floor(obj.bestScore)
      : 0;
  const bestScore = total > 0 ? Math.min(bestRaw, total) : bestRaw;
  const attempts =
    typeof obj.attempts === 'number' &&
    Number.isFinite(obj.attempts) &&
    obj.attempts >= 0
      ? Math.floor(obj.attempts)
      : 0;
  const lastCompletedAt =
    typeof obj.lastCompletedAt === 'string' && obj.lastCompletedAt.trim()
      ? obj.lastCompletedAt
      : null;
  return { bestScore, total, attempts, lastCompletedAt };
}

function sanitizeRecordMap(
  raw: unknown,
): Record<string, MasteryScoreRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, MasteryScoreRecord> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && k.trim()) {
      const clean = sanitizeScoreRecord(v);
      if (clean.attempts > 0 || clean.total > 0) {
        result[k] = clean;
      }
    }
  }
  return result;
}

export function sanitizeFoundationsProgress(
  raw: unknown,
): FoundationsProgressStore {
  const base = createDefaultFoundationsProgress();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const rawKana = (obj.kana ?? {}) as Record<string, unknown>;
  const rawFondasi = (obj.fondasi ?? {}) as Record<string, unknown>;
  const rawQuizzes = (rawFondasi.quizzes ?? {}) as Record<string, unknown>;

  const studiedSet = new Set<string>();
  if (Array.isArray(rawKana.studiedKeys)) {
    for (const item of rawKana.studiedKeys) {
      if (typeof item === 'string' && item.trim()) {
        studiedSet.add(item.trim());
      }
    }
  }

  return {
    version: 1,
    kana: {
      hiragana: sanitizeScoreRecord(rawKana.hiragana),
      katakana: sanitizeScoreRecord(rawKana.katakana),
      studiedKeys: Array.from(studiedSet).slice(0, 300),
    },
    fondasi: {
      quizzes: {
        konjugasi: sanitizeScoreRecord(rawQuizzes.konjugasi),
        partikel: sanitizeScoreRecord(rawQuizzes.partikel),
        counter: sanitizeScoreRecord(rawQuizzes.counter),
        keigo: sanitizeScoreRecord(rawQuizzes.keigo),
      },
      dokkai: sanitizeRecordMap(rawFondasi.dokkai),
      choukai: sanitizeRecordMap(rawFondasi.choukai),
    },
  };
}

export function isScoreMastered(record: MasteryScoreRecord | undefined): boolean {
  if (!record || record.total <= 0) return false;
  return record.bestScore / record.total >= 0.8;
}

export function makeKanaStudiedKey(script: KanaScript, romaji: string): string {
  return `${script}:${romaji.trim().toLowerCase()}`;
}

export function countStudiedKanaForScript(
  progress: FoundationsProgressStore,
  script: KanaScript,
): number {
  const prefix = `${script}:`;
  return progress.kana.studiedKeys.filter((k) => k.startsWith(prefix)).length;
}

function updateMasteryScore(
  prev: MasteryScoreRecord | undefined,
  score: number,
  total: number,
  nowIso: string,
): MasteryScoreRecord {
  const safeTotal = Math.max(1, Math.floor(total));
  const safeScore = Math.max(0, Math.min(safeTotal, Math.floor(score)));
  const prevBest = prev?.bestScore ?? 0;
  const prevTotal = prev?.total ?? 0;
  const prevRatio = prevTotal > 0 ? prevBest / prevTotal : -1;
  const nextRatio = safeScore / safeTotal;

  return {
    bestScore: nextRatio >= prevRatio ? safeScore : prevBest,
    total: nextRatio >= prevRatio ? safeTotal : prevTotal,
    attempts: (prev?.attempts ?? 0) + 1,
    lastCompletedAt: nowIso,
  };
}

type Listener = (next: FoundationsProgressStore) => void;
const listeners = new Set<Listener>();

function emit(next: FoundationsProgressStore): void {
  for (const cb of listeners) {
    try {
      cb(next);
    } catch {
      // ignore listener errors
    }
  }
}

export function loadFoundationsProgress(
  storage?: Pick<Storage, 'getItem'> | null,
): FoundationsProgressStore {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(FOUNDATIONS_PROGRESS_STORAGE_KEY);
    if (!raw) return createDefaultFoundationsProgress();
    return sanitizeFoundationsProgress(JSON.parse(raw));
  } catch {
    return createDefaultFoundationsProgress();
  }
}

export function saveFoundationsProgress(
  next: FoundationsProgressStore,
  storage?: Pick<Storage, 'setItem'> | null,
): FoundationsProgressStore {
  const clean = sanitizeFoundationsProgress(next);
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(FOUNDATIONS_PROGRESS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
  emit(clean);
  return clean;
}

export function subscribeFoundationsProgress(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function recordKanaCharStudied(
  script: KanaScript,
  romaji: string,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): FoundationsProgressStore {
  const current = loadFoundationsProgress(storage);
  const key = makeKanaStudiedKey(script, romaji);
  if (current.kana.studiedKeys.includes(key)) {
    return current;
  }
  return saveFoundationsProgress(
    {
      ...current,
      kana: {
        ...current.kana,
        studiedKeys: [...current.kana.studiedKeys, key],
      },
    },
    storage,
  );
}

export function recordKanaQuizResult(
  script: KanaScript,
  score: number,
  total: number,
  nowIso = new Date().toISOString(),
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): FoundationsProgressStore {
  const current = loadFoundationsProgress(storage);
  return saveFoundationsProgress(
    {
      ...current,
      kana: {
        ...current.kana,
        [script]: updateMasteryScore(current.kana[script], score, total, nowIso),
      },
    },
    storage,
  );
}

export function recordFondasiQuizResult(
  topic: FondasiQuizTopicId,
  score: number,
  total: number,
  nowIso = new Date().toISOString(),
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): FoundationsProgressStore {
  const current = loadFoundationsProgress(storage);
  return saveFoundationsProgress(
    {
      ...current,
      fondasi: {
        ...current.fondasi,
        quizzes: {
          ...current.fondasi.quizzes,
          [topic]: updateMasteryScore(
            current.fondasi.quizzes[topic],
            score,
            total,
            nowIso,
          ),
        },
      },
    },
    storage,
  );
}

export function recordMiniPracticeResult(
  kind: 'dokkai' | 'choukai',
  itemId: string,
  score: number,
  total: number,
  nowIso = new Date().toISOString(),
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): FoundationsProgressStore {
  const current = loadFoundationsProgress(storage);
  const prevMap = current.fondasi[kind];
  return saveFoundationsProgress(
    {
      ...current,
      fondasi: {
        ...current.fondasi,
        [kind]: {
          ...prevMap,
          [itemId]: updateMasteryScore(prevMap[itemId], score, total, nowIso),
        },
      },
    },
    storage,
  );
}

export function getFondasiMasteryCounts(
  progress: FoundationsProgressStore,
): {
  masteredQuizzes: number;
  totalQuizzes: number;
  completedDokkai: number;
  completedChoukai: number;
} {
  const topicIds: FondasiQuizTopicId[] = [
    'konjugasi',
    'partikel',
    'counter',
    'keigo',
  ];
  const masteredQuizzes = topicIds.filter((id) =>
    isScoreMastered(progress.fondasi.quizzes[id]),
  ).length;
  return {
    masteredQuizzes,
    totalQuizzes: topicIds.length,
    completedDokkai: Object.keys(progress.fondasi.dokkai).length,
    completedChoukai: Object.keys(progress.fondasi.choukai).length,
  };
}
