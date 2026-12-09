import { APP_STATE_STORAGE_KEY, getAppStateStorageKey } from './storage';

export const BACKUP_FORMAT_ID = 'utamago-backup';
export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
export const BACKUP_MAX_ENTRIES = 60;

const ALLOWED_KEY_PATTERN = /^utamago_[a-zA-Z0-9_-]{1,120}$/;
const EXCLUDED_KEY_PREFIXES = [
  'utamago_tryout_explain_cache',
  'utamago_ui_trans',
  'utamago_admin_',
];
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface UtamaGoBackupPayload {
  format: typeof BACKUP_FORMAT_ID;
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  appVersion?: string;
  primaryAppStateKey: string;
  entries: Record<string, string>;
}

export interface StorageLike {
  length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isBackupEligibleKey(key: string): boolean {
  if (!ALLOWED_KEY_PATTERN.test(key) || FORBIDDEN_KEYS.has(key)) {
    return false;
  }
  return !EXCLUDED_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function buildStudyBackupPayload(
  storage: StorageLike,
  options?: { userId?: string | null; appVersion?: string; nowIso?: string },
): UtamaGoBackupPayload {
  const entries: Record<string, string> = {};
  const primaryAppStateKey = getAppStateStorageKey(options?.userId);

  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key || !isBackupEligibleKey(key)) continue;
    const value = storage.getItem(key);
    if (typeof value !== 'string') continue;
    entries[key] = value;
  }

  return {
    format: BACKUP_FORMAT_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: options?.nowIso ?? new Date().toISOString(),
    appVersion: options?.appVersion,
    primaryAppStateKey,
    entries,
  };
}

export function parseStudyBackupJson(rawText: string): {
  ok: true;
  payload: UtamaGoBackupPayload;
} | {
  ok: false;
  error: string;
} {
  if (!rawText || rawText.length > BACKUP_MAX_FILE_BYTES) {
    return {
      ok: false,
      error: 'Ukuran file cadangan melebihi batas 5 MB atau file kosong.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'File bukan format JSON yang valid.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Struktur file cadangan tidak dikenali.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== BACKUP_FORMAT_ID) {
    return {
      ok: false,
      error: 'File ini bukan file cadangan resmi UtamaGo!.',
    };
  }
  if (obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'Versi format cadangan tidak didukung.',
    };
  }
  if (!obj.entries || typeof obj.entries !== 'object' || Array.isArray(obj.entries)) {
    return {
      ok: false,
      error: 'Data progres di dalam file cadangan tidak ditemukan.',
    };
  }

  const rawEntries = obj.entries as Record<string, unknown>;
  const safeEntries: Record<string, string> = {};
  let count = 0;

  for (const [key, value] of Object.entries(rawEntries)) {
    if (!isBackupEligibleKey(key)) continue;
    if (typeof value !== 'string' || value.length > 4 * 1024 * 1024) continue;
    safeEntries[key] = value;
    count += 1;
    if (count >= BACKUP_MAX_ENTRIES) break;
  }

  if (count === 0) {
    return {
      ok: false,
      error: 'Tidak ada data progres belajar valid di dalam file cadangan.',
    };
  }

  const primaryAppStateKey =
    typeof obj.primaryAppStateKey === 'string' &&
    isBackupEligibleKey(obj.primaryAppStateKey)
      ? obj.primaryAppStateKey
      : APP_STATE_STORAGE_KEY;

  return {
    ok: true,
    payload: {
      format: BACKUP_FORMAT_ID,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      appVersion:
        typeof obj.appVersion === 'string' ? obj.appVersion : undefined,
      primaryAppStateKey,
      entries: safeEntries,
    },
  };
}

export function restoreStudyBackupToStorage(
  storage: StorageLike,
  payload: UtamaGoBackupPayload,
  targetUserId?: string | null,
): { restoredKeys: number } {
  let restoredKeys = 0;
  for (const [key, value] of Object.entries(payload.entries)) {
    if (!isBackupEligibleKey(key)) continue;
    storage.setItem(key, value);
    restoredKeys += 1;
  }

  // Ensure the primary app state is also mapped to the currently signed-in account key
  const targetAppStateKey = getAppStateStorageKey(targetUserId);
  const sourceAppState =
    payload.entries[payload.primaryAppStateKey] ??
    payload.entries[APP_STATE_STORAGE_KEY];
  if (
    typeof sourceAppState === 'string' &&
    targetAppStateKey !== payload.primaryAppStateKey
  ) {
    storage.setItem(targetAppStateKey, sourceAppState);
    restoredKeys += 1;
  }

  return { restoredKeys };
}

export function downloadStudyBackupFile(
  options?: { userId?: string | null; appVersion?: string },
): { filename: string; keyCount: number } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Browser storage is unavailable.');
  }
  const payload = buildStudyBackupPayload(window.localStorage, options);
  const datePart = payload.exportedAt.slice(0, 10);
  const filename = `utamago-backup-${datePart}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { filename, keyCount: Object.keys(payload.entries).length };
}
