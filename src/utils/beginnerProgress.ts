import type { JlptLevel } from '../data/utamagoContent';
import type { AnkiSrsMap } from './ankiSrs';
import { getLocalDateKey } from './studyAnalytics';

export type DailyTargetTier = 5 | 10 | 20;

export type ItemLearningStatus =
  | 'baru'
  | 'dilihat'
  | 'dipelajari'
  | 'di_anki'
  | 'dikuasai';

export const ITEM_STATUS_RANK: Record<ItemLearningStatus, number> = {
  baru: 0,
  dilihat: 1,
  dipelajari: 2,
  di_anki: 3,
  dikuasai: 4,
};

export const ITEM_STATUS_LABEL: Record<ItemLearningStatus, string> = {
  baru: 'Baru',
  dilihat: 'Dilihat',
  dipelajari: 'Dipelajari',
  di_anki: 'Di Anki',
  dikuasai: 'Dikuasai',
};

export const ANKI_MASTERED_INTERVAL_DAYS = 21;

export const DAILY_TARGET_OPTIONS: ReadonlyArray<{
  value: DailyTargetTier;
  label: string;
  subtitle: string;
  estMinutes: number;
}> = [
  {
    value: 5,
    label: 'Santai',
    subtitle: '5 item baru / hari · ~5 menit',
    estMinutes: 5,
  },
  {
    value: 10,
    label: 'Normal',
    subtitle: '10 item baru / hari · ~10–15 menit',
    estMinutes: 15,
  },
  {
    value: 20,
    label: 'Serius',
    subtitle: '20 item baru / hari · ~20–30 menit',
    estMinutes: 25,
  },
];

export interface BeginnerChapterScore {
  skor: number; // 0..100
  lulus: boolean; // >= 70
  percobaan: number;
  terakhirDiubah: string; // ISO date or YYYY-MM-DD
}

export interface BeginnerWrongItem {
  id: string;
  label: string;
  sublabel: string;
  tipe: 'kanji' | 'kosakata' | 'bunpou';
  jumlahSalah: number;
}

export interface BeginnerProgressObject {
  schemaVersion: 1;
  level: JlptLevel;
  mulaiDariNol: boolean;
  targetHarian: DailyTargetTier;
  modeMahir: boolean;
  onboardingCompleted: boolean;
  item: Record<string, ItemLearningStatus>;
  bab: Record<string, BeginnerChapterScore>;
  streak: {
    hariBeruntun: number;
    terakhirBelajar: string | null;
    hariAktif: string[];
  };
  harian: {
    tanggal: string;
    kanjiBaru: number;
    kataBaru: number;
    reviewAnki: number;
  };
  salahItem: Record<string, BeginnerWrongItem>;
}

export const BEGINNER_PROGRESS_STORAGE_KEY = 'utamago_beginner_progress_v1';

const VALID_LEVELS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const VALID_STATUSES: readonly ItemLearningStatus[] = [
  'baru',
  'dilihat',
  'dipelajari',
  'di_anki',
  'dikuasai',
];

export function createDefaultBeginnerProgress(
  todayKey = getLocalDateKey(),
): BeginnerProgressObject {
  return {
    schemaVersion: 1,
    level: 'N5',
    mulaiDariNol: true,
    targetHarian: 10,
    modeMahir: false,
    onboardingCompleted: false,
    item: {},
    bab: {},
    streak: {
      hariBeruntun: 0,
      terakhirBelajar: null,
      hariAktif: [],
    },
    harian: {
      tanggal: todayKey,
      kanjiBaru: 0,
      kataBaru: 0,
      reviewAnki: 0,
    },
    salahItem: {},
  };
}

export function sanitizeBeginnerProgress(
  raw: unknown,
  todayKey = getLocalDateKey(),
): BeginnerProgressObject {
  const fallback = createDefaultBeginnerProgress(todayKey);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const rec = raw as Partial<BeginnerProgressObject>;

  const level: JlptLevel =
    typeof rec.level === 'string' &&
    (VALID_LEVELS as readonly string[]).includes(rec.level)
      ? (rec.level as JlptLevel)
      : fallback.level;

  const targetHarian: DailyTargetTier =
    rec.targetHarian === 5 || rec.targetHarian === 10 || rec.targetHarian === 20
      ? rec.targetHarian
      : fallback.targetHarian;

  const item: Record<string, ItemLearningStatus> = {};
  if (rec.item && typeof rec.item === 'object' && !Array.isArray(rec.item)) {
    for (const [k, v] of Object.entries(rec.item)) {
      if (
        typeof v === 'string' &&
        (VALID_STATUSES as readonly string[]).includes(v)
      ) {
        item[k] = v as ItemLearningStatus;
      }
    }
  }

  const bab: Record<string, BeginnerChapterScore> = {};
  if (rec.bab && typeof rec.bab === 'object' && !Array.isArray(rec.bab)) {
    for (const [k, v] of Object.entries(rec.bab)) {
      if (!v || typeof v !== 'object') continue;
      const b = v as Partial<BeginnerChapterScore>;
      const skor =
        typeof b.skor === 'number' && Number.isFinite(b.skor)
          ? Math.max(0, Math.min(100, Math.round(b.skor)))
          : 0;
      bab[k] = {
        skor,
        lulus: Boolean(b.lulus ?? skor >= 70),
        percobaan:
          typeof b.percobaan === 'number' && b.percobaan >= 1
            ? Math.round(b.percobaan)
            : 1,
        terakhirDiubah:
          typeof b.terakhirDiubah === 'string' ? b.terakhirDiubah : todayKey,
      };
    }
  }

  const rawStreak = rec.streak;
  const hariAktif = Array.isArray(rawStreak?.hariAktif)
    ? Array.from(
        new Set(
          rawStreak.hariAktif.filter(
            (d): d is string =>
              typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
          ),
        ),
      )
        .sort()
        .slice(-90)
    : [];

  const terakhirBelajar =
    typeof rawStreak?.terakhirBelajar === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(rawStreak.terakhirBelajar)
      ? rawStreak.terakhirBelajar
      : hariAktif.length > 0
        ? hariAktif[hariAktif.length - 1]
        : null;

  const hariBeruntun = computeStreakFromActiveDays(hariAktif, todayKey);

  const rawHarian = rec.harian;
  const harianSameDay = rawHarian?.tanggal === todayKey;
  const harian = {
    tanggal: todayKey,
    kanjiBaru:
      harianSameDay &&
      typeof rawHarian?.kanjiBaru === 'number' &&
      rawHarian.kanjiBaru >= 0
        ? Math.round(rawHarian.kanjiBaru)
        : 0,
    kataBaru:
      harianSameDay &&
      typeof rawHarian?.kataBaru === 'number' &&
      rawHarian.kataBaru >= 0
        ? Math.round(rawHarian.kataBaru)
        : 0,
    reviewAnki:
      harianSameDay &&
      typeof rawHarian?.reviewAnki === 'number' &&
      rawHarian.reviewAnki >= 0
        ? Math.round(rawHarian.reviewAnki)
        : 0,
  };

  const salahItem: Record<string, BeginnerWrongItem> = {};
  if (
    rec.salahItem &&
    typeof rec.salahItem === 'object' &&
    !Array.isArray(rec.salahItem)
  ) {
    for (const [k, v] of Object.entries(rec.salahItem)) {
      if (!v || typeof v !== 'object') continue;
      const w = v as Partial<BeginnerWrongItem>;
      if (typeof w.id !== 'string' || typeof w.label !== 'string') continue;
      const tipe =
        w.tipe === 'kanji' || w.tipe === 'kosakata' || w.tipe === 'bunpou'
          ? w.tipe
          : 'kosakata';
      const jumlahSalah =
        typeof w.jumlahSalah === 'number' && w.jumlahSalah > 0
          ? Math.round(w.jumlahSalah)
          : 1;
      salahItem[k] = {
        id: w.id,
        label: w.label,
        sublabel: typeof w.sublabel === 'string' ? w.sublabel : '',
        tipe,
        jumlahSalah,
      };
    }
  }

  return {
    schemaVersion: 1,
    level,
    mulaiDariNol:
      typeof rec.mulaiDariNol === 'boolean'
        ? rec.mulaiDariNol
        : level === 'N5',
    targetHarian,
    modeMahir: Boolean(rec.modeMahir),
    onboardingCompleted: Boolean(rec.onboardingCompleted),
    item,
    bab,
    streak: {
      hariBeruntun,
      terakhirBelajar,
      hariAktif,
    },
    harian,
    salahItem,
  };
}

function parseDateKeyUtcMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map((n) => Number.parseInt(n, 10));
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const ms = parseDateKeyUtcMs(dateKey) + deltaDays * 86_400_000;
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStreakFromActiveDays(
  hariAktif: readonly string[],
  todayKey = getLocalDateKey(),
): number {
  if (hariAktif.length === 0) return 0;
  const set = new Set(hariAktif);
  let cursor = set.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  if (!set.has(cursor)) return 0;

  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function getDaysSinceLastStudy(
  progress: Pick<BeginnerProgressObject, 'streak'>,
  todayKey = getLocalDateKey(),
): number | null {
  const last = progress.streak.terakhirBelajar;
  if (!last || !/^\d{4}-\d{2}-\d{2}$/.test(last)) return null;
  const diffMs = parseDateKeyUtcMs(todayKey) - parseDateKeyUtcMs(last);
  return Math.max(0, Math.floor(diffMs / 86_400_000));
}

export function shouldOfferFiveMinuteReturn(
  progress: Pick<BeginnerProgressObject, 'streak'>,
  todayKey = getLocalDateKey(),
): boolean {
  const days = getDaysSinceLastStudy(progress, todayKey);
  return days !== null && days >= 2;
}

export function resolveItemStatus(
  itemId: string,
  progress: Pick<BeginnerProgressObject, 'item'>,
  options?: {
    reviewedLessonIds?: ReadonlySet<string> | readonly string[];
    inAnkiQueue?: boolean;
    ankiIntervalDays?: number;
  },
): ItemLearningStatus {
  let status: ItemLearningStatus = progress.item[itemId] ?? 'baru';

  const upgrade = (candidate: ItemLearningStatus) => {
    if (ITEM_STATUS_RANK[candidate] > ITEM_STATUS_RANK[status]) {
      status = candidate;
    }
  };

  if (options?.reviewedLessonIds) {
    const has = Array.isArray(options.reviewedLessonIds)
      ? options.reviewedLessonIds.includes(itemId)
      : (options.reviewedLessonIds as ReadonlySet<string>).has(itemId);
    if (has) upgrade('dipelajari');
  }

  if (options?.inAnkiQueue) {
    upgrade('di_anki');
  }

  if (
    typeof options?.ankiIntervalDays === 'number' &&
    options.ankiIntervalDays >= ANKI_MASTERED_INTERVAL_DAYS
  ) {
    upgrade('dikuasai');
  } else if (
    typeof options?.ankiIntervalDays === 'number' &&
    options.ankiIntervalDays > 0
  ) {
    upgrade('di_anki');
  }

  return status;
}

/**
 * Unified progress predicate used across Kanji, Kosakata, and Bunpou chapters.
 */
export function isItemCountedAsLearned(status: ItemLearningStatus): boolean {
  return (
    status === 'dipelajari' || status === 'di_anki' || status === 'dikuasai'
  );
}

/**
 * Counts how many items in a chapter are considered learned under the unified status model.
 */
export function countChapterLearnedItems(
  lessonIds: readonly string[],
  progress: Pick<BeginnerProgressObject, 'item'>,
  reviewedSet?: ReadonlySet<string>,
  queuedRawIds?: ReadonlySet<string>,
  ankiSrs?: AnkiSrsMap,
): number {
  let count = 0;
  for (const lessonId of lessonIds) {
    const rawId = lessonId.includes(':')
      ? lessonId.slice(lessonId.indexOf(':') + 1)
      : lessonId;
    const srsRec = ankiSrs?.[lessonId] ?? ankiSrs?.[rawId];
    const status = resolveItemStatus(lessonId, progress, {
      reviewedLessonIds: reviewedSet,
      inAnkiQueue: queuedRawIds?.has(rawId) || queuedRawIds?.has(lessonId),
      ankiIntervalDays: srsRec?.intervalDays,
    });
    if (isItemCountedAsLearned(status)) {
      count += 1;
    }
  }
  return count;
}

export function getTopWrongItems(
  progress: Pick<BeginnerProgressObject, 'salahItem'>,
  limit = 3,
): BeginnerWrongItem[] {
  return Object.values(progress.salahItem)
    .filter((item) => item.jumlahSalah > 0)
    .sort((a, b) => b.jumlahSalah - a.jumlahSalah)
    .slice(0, limit);
}

export function makeBeginnerChapterKey(
  level: JlptLevel,
  chapterNumber: number,
): string {
  return `${level}-bab-${chapterNumber}`;
}

export type ChapterPathStep = 'kanji' | 'kosakata' | 'bunpou' | 'quiz';

export interface ChapterPathRecommendation {
  chapterNumber: number;
  babKey: string;
  nextStep: ChapterPathStep;
  stepLabel: string;
  ctaLabel: string;
  kanjiDone: boolean;
  kosakataDone: boolean;
  bunpouDone: boolean;
  quizPassed: boolean;
}

export function resolveChapterPathRecommendation(params: {
  level: JlptLevel;
  chapterCount: number;
  kanjiChapterDone: (chapterNumber: number) => boolean;
  kosakataChapterDone: (chapterNumber: number) => boolean;
  bunpouChapterDone: (chapterNumber: number) => boolean;
  progress: Pick<BeginnerProgressObject, 'bab'>;
}): ChapterPathRecommendation {
  const totalChapters = Math.max(1, params.chapterCount);

  for (let ch = 1; ch <= totalChapters; ch++) {
    const babKey = makeBeginnerChapterKey(params.level, ch);
    const kanjiDone = params.kanjiChapterDone(ch);
    const kosakataDone = params.kosakataChapterDone(ch);
    const bunpouDone = params.bunpouChapterDone(ch);
    const quizPassed = Boolean(params.progress.bab[babKey]?.lulus);

    if (!kanjiDone) {
      return {
        chapterNumber: ch,
        babKey,
        nextStep: 'kanji',
        stepLabel: 'Kanji',
        ctaLabel: `Lanjutkan: ${params.level} Bab ${ch} · Kanji`,
        kanjiDone,
        kosakataDone,
        bunpouDone,
        quizPassed,
      };
    }
    if (!kosakataDone) {
      return {
        chapterNumber: ch,
        babKey,
        nextStep: 'kosakata',
        stepLabel: 'Kosakata',
        ctaLabel: `Lanjutkan: ${params.level} Bab ${ch} · Kosakata`,
        kanjiDone,
        kosakataDone,
        bunpouDone,
        quizPassed,
      };
    }
    if (!bunpouDone) {
      return {
        chapterNumber: ch,
        babKey,
        nextStep: 'bunpou',
        stepLabel: 'Bunpou',
        ctaLabel: `Lanjutkan: ${params.level} Bab ${ch} · Bunpou`,
        kanjiDone,
        kosakataDone,
        bunpouDone,
        quizPassed,
      };
    }
    if (!quizPassed) {
      return {
        chapterNumber: ch,
        babKey,
        nextStep: 'quiz',
        stepLabel: 'Mini Kuis',
        ctaLabel: `Lanjutkan: ${params.level} Bab ${ch} · Mini Kuis`,
        kanjiDone,
        kosakataDone,
        bunpouDone,
        quizPassed,
      };
    }
  }

  const lastKey = makeBeginnerChapterKey(params.level, totalChapters);
  return {
    chapterNumber: totalChapters,
    babKey: lastKey,
    nextStep: 'quiz',
    stepLabel: 'Review Bab',
    ctaLabel: `Lanjutkan: Review ${params.level} Bab ${totalChapters}`,
    kanjiDone: true,
    kosakataDone: true,
    bunpouDone: true,
    quizPassed: true,
  };
}

// Persistent store & pub-sub
let cachedProgress: BeginnerProgressObject | null = null;
const listeners = new Set<(state: BeginnerProgressObject) => void>();

export function loadBeginnerProgress(
  todayKey = getLocalDateKey(),
): BeginnerProgressObject {
  if (cachedProgress && cachedProgress.harian.tanggal === todayKey) {
    return cachedProgress;
  }
  if (typeof window === 'undefined') {
    cachedProgress = createDefaultBeginnerProgress(todayKey);
    return cachedProgress;
  }
  try {
    const raw = window.localStorage.getItem(BEGINNER_PROGRESS_STORAGE_KEY);
    cachedProgress = raw
      ? sanitizeBeginnerProgress(JSON.parse(raw), todayKey)
      : createDefaultBeginnerProgress(todayKey);
    return cachedProgress;
  } catch {
    cachedProgress = createDefaultBeginnerProgress(todayKey);
    return cachedProgress;
  }
}

function commitProgress(
  next: BeginnerProgressObject,
): BeginnerProgressObject {
  cachedProgress = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        BEGINNER_PROGRESS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  listeners.forEach((fn) => fn(next));
  return next;
}

export function subscribeBeginnerProgress(
  listener: (state: BeginnerProgressObject) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function withTodayActive(
  current: BeginnerProgressObject,
  todayKey: string,
): BeginnerProgressObject['streak'] {
  const nextDays = Array.from(
    new Set([...current.streak.hariAktif, todayKey]),
  )
    .sort()
    .slice(-90);
  return {
    hariBeruntun: computeStreakFromActiveDays(nextDays, todayKey),
    terakhirBelajar: todayKey,
    hariAktif: nextDays,
  };
}

function ensureDailyBucket(
  current: BeginnerProgressObject,
  todayKey: string,
): BeginnerProgressObject['harian'] {
  if (current.harian.tanggal === todayKey) {
    return { ...current.harian };
  }
  return {
    tanggal: todayKey,
    kanjiBaru: 0,
    kataBaru: 0,
    reviewAnki: 0,
  };
}

export function completeBeginnerOnboarding(params: {
  level: JlptLevel;
  mulaiDariNol: boolean;
  targetHarian: DailyTargetTier;
}): BeginnerProgressObject {
  const todayKey = getLocalDateKey();
  const current = loadBeginnerProgress(todayKey);
  return commitProgress({
    ...current,
    level: params.mulaiDariNol ? 'N5' : params.level,
    mulaiDariNol: params.mulaiDariNol,
    targetHarian: params.targetHarian,
    modeMahir: !params.mulaiDariNol && params.level !== 'N5' ? current.modeMahir : false,
    onboardingCompleted: true,
  });
}

export function skipBeginnerOnboarding(): BeginnerProgressObject {
  const todayKey = getLocalDateKey();
  const current = loadBeginnerProgress(todayKey);
  return commitProgress({
    ...current,
    onboardingCompleted: true,
  });
}

export function setBeginnerModeMahir(
  modeMahir: boolean,
): BeginnerProgressObject {
  const current = loadBeginnerProgress();
  if (current.modeMahir === modeMahir) return current;
  return commitProgress({
    ...current,
    modeMahir,
  });
}

export function setBeginnerTargetHarian(
  targetHarian: DailyTargetTier,
): BeginnerProgressObject {
  const current = loadBeginnerProgress();
  if (current.targetHarian === targetHarian) return current;
  return commitProgress({
    ...current,
    targetHarian,
  });
}

export function setBeginnerLevel(level: JlptLevel): BeginnerProgressObject {
  const current = loadBeginnerProgress();
  if (current.level === level) return current;
  return commitProgress({
    ...current,
    level,
  });
}

export function markBeginnerItemStatus(
  itemId: string,
  nextStatus: ItemLearningStatus,
  options?: {
    kind?: 'kanji' | 'kosakata' | 'bunpou';
    todayKey?: string;
  },
): BeginnerProgressObject {
  const todayKey = options?.todayKey ?? getLocalDateKey();
  const current = loadBeginnerProgress(todayKey);
  const existing = current.item[itemId] ?? 'baru';

  // Only upgrade status (never downgrade dipelajari back to dilihat)
  if (ITEM_STATUS_RANK[nextStatus] <= ITEM_STATUS_RANK[existing]) {
    return current;
  }

  const harian = ensureDailyBucket(current, todayKey);
  const becameLearned =
    !isItemCountedAsLearned(existing) && isItemCountedAsLearned(nextStatus);
  if (becameLearned) {
    if (options?.kind === 'kanji' || itemId.startsWith('kanji:')) {
      harian.kanjiBaru += 1;
    } else if (options?.kind === 'kosakata' || itemId.startsWith('kosakata:')) {
      harian.kataBaru += 1;
    }
  }

  return commitProgress({
    ...current,
    item: {
      ...current.item,
      [itemId]: nextStatus,
    },
    harian,
    streak: becameLearned ? withTodayActive(current, todayKey) : current.streak,
  });
}

export function recordBeginnerAnkiReview(
  options?: {
    cardId?: string;
    intervalDays?: number;
    todayKey?: string;
  },
): BeginnerProgressObject {
  const todayKey = options?.todayKey ?? getLocalDateKey();
  const current = loadBeginnerProgress(todayKey);
  const harian = ensureDailyBucket(current, todayKey);
  harian.reviewAnki += 1;

  let nextItem = current.item;
  if (options?.cardId) {
    const status: ItemLearningStatus =
      typeof options.intervalDays === 'number' &&
      options.intervalDays >= ANKI_MASTERED_INTERVAL_DAYS
        ? 'dikuasai'
        : 'di_anki';
    const existing = current.item[options.cardId] ?? 'baru';
    if (ITEM_STATUS_RANK[status] > ITEM_STATUS_RANK[existing]) {
      nextItem = {
        ...current.item,
        [options.cardId]: status,
      };
    }
  }

  return commitProgress({
    ...current,
    item: nextItem,
    harian,
    streak: withTodayActive(current, todayKey),
  });
}

export function recordBeginnerMiniQuizResult(params: {
  babKey: string;
  scorePercent: number;
  passed: boolean;
  wrongItems: ReadonlyArray<Omit<BeginnerWrongItem, 'jumlahSalah'>>;
  todayKey?: string;
}): BeginnerProgressObject {
  const todayKey = params.todayKey ?? getLocalDateKey();
  const current = loadBeginnerProgress(todayKey);
  const prevBab = current.bab[params.babKey];

  const nextSalah: Record<string, BeginnerWrongItem> = {
    ...current.salahItem,
  };
  for (const w of params.wrongItems) {
    const prev = nextSalah[w.id];
    nextSalah[w.id] = {
      ...w,
      jumlahSalah: (prev?.jumlahSalah ?? 0) + 1,
    };
  }

  return commitProgress({
    ...current,
    bab: {
      ...current.bab,
      [params.babKey]: {
        skor: Math.max(prevBab?.skor ?? 0, Math.round(params.scorePercent)),
        lulus: Boolean(prevBab?.lulus || params.passed),
        percobaan: (prevBab?.percobaan ?? 0) + 1,
        terakhirDiubah: todayKey,
      },
    },
    streak: withTodayActive(current, todayKey),
    salahItem: nextSalah,
  });
}

export function resetBeginnerProgressMemoryCache(): void {
  cachedProgress = null;
}
