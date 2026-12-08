import type { JlptLevel } from '../data/utamagoContent';

export type MateriTab =
  | 'kana'
  | 'kanji'
  | 'kosakata'
  | 'bunpou'
  | 'dokkai'
  | 'fondasi';

export const MATERI_TABS: readonly MateriTab[] = [
  'kana',
  'kanji',
  'kosakata',
  'bunpou',
  'dokkai',
  'fondasi',
] as const;

export const MATERI_LEVELS: readonly JlptLevel[] = [
  'N5',
  'N4',
  'N3',
  'N2',
  'N1',
] as const;

export const MATERI_TAB_STORAGE_KEY = 'utamago_materi_tab_v1';
export const MATERI_LEVEL_STORAGE_KEY = 'utamago_materi_level_v1';

export const DEFAULT_MATERI_TAB: MateriTab = 'kanji';
export const DEFAULT_MATERI_LEVEL: JlptLevel = 'N5';

export function isValidMateriTab(value: unknown): value is MateriTab {
  return (
    typeof value === 'string' &&
    (MATERI_TABS as readonly string[]).includes(value)
  );
}

export function isValidMateriLevel(value: unknown): value is JlptLevel {
  return (
    typeof value === 'string' &&
    (MATERI_LEVELS as readonly string[]).includes(value)
  );
}

export function loadMateriTab(
  storage?: Pick<Storage, 'getItem'> | null,
): MateriTab {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(MATERI_TAB_STORAGE_KEY);
    return isValidMateriTab(raw) ? raw : DEFAULT_MATERI_TAB;
  } catch {
    return DEFAULT_MATERI_TAB;
  }
}

export function saveMateriTab(
  tab: MateriTab,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(MATERI_TAB_STORAGE_KEY, tab);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadMateriLevel(
  storage?: Pick<Storage, 'getItem'> | null,
): JlptLevel {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(MATERI_LEVEL_STORAGE_KEY);
    return isValidMateriLevel(raw) ? raw : DEFAULT_MATERI_LEVEL;
  } catch {
    return DEFAULT_MATERI_LEVEL;
  }
}

export function saveMateriLevel(
  level: JlptLevel,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(MATERI_LEVEL_STORAGE_KEY, level);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
