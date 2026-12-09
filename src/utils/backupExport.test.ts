import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKUP_FORMAT_ID,
  BACKUP_SCHEMA_VERSION,
  buildStudyBackupPayload,
  isBackupEligibleKey,
  parseStudyBackupJson,
  restoreStudyBackupToStorage,
  type StorageLike,
} from './backupExport';
import { APP_STATE_STORAGE_KEY, getAppStateStorageKey } from './storage';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  dump: () => Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test('isBackupEligibleKey allows UtamaGo study keys and blocks caches or unsafe keys', () => {
  assert.equal(isBackupEligibleKey('utamago_app_state_v2'), true);
  assert.equal(isBackupEligibleKey('utamago_study_notes_v1'), true);
  assert.equal(isBackupEligibleKey('utamago_tryout_explain_cache_v1'), false);
  assert.equal(isBackupEligibleKey('utamago_ui_trans_en'), false);
  assert.equal(isBackupEligibleKey('utamago_admin_session'), false);
  assert.equal(isBackupEligibleKey('__proto__'), false);
  assert.equal(isBackupEligibleKey('random_third_party_key'), false);
});

test('buildStudyBackupPayload and restoreStudyBackupToStorage preserve progress across accounts', () => {
  const oldUid = 'user-old-123';
  const newUid = 'user-new-456';
  const oldKey = getAppStateStorageKey(oldUid);
  const sourceStorage = createMemoryStorage({
    [oldKey]: '{"totalXp":420}',
    utamago_theme_mode_v1: 'dark',
    utamago_tryout_explain_cache_v1: '{"ignored":true}',
    unrelated_key: 'skip',
  });

  const payload = buildStudyBackupPayload(sourceStorage, {
    userId: oldUid,
    appVersion: 'v1.3.0',
    nowIso: '2026-12-09T00:00:00.000Z',
  });

  assert.equal(payload.format, BACKUP_FORMAT_ID);
  assert.equal(payload.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(payload.primaryAppStateKey, oldKey);
  assert.deepEqual(Object.keys(payload.entries).sort(), [
    oldKey,
    'utamago_theme_mode_v1',
  ]);

  const parsed = parseStudyBackupJson(JSON.stringify(payload));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const targetStorage = createMemoryStorage();
  restoreStudyBackupToStorage(targetStorage, parsed.payload, newUid);

  const restored = targetStorage.dump();
  assert.equal(restored[getAppStateStorageKey(newUid)], '{"totalXp":420}');
  assert.equal(restored.utamago_theme_mode_v1, 'dark');
});

test('parseStudyBackupJson rejects malformed or non-UtamaGo JSON safely', () => {
  assert.equal(parseStudyBackupJson('not json').ok, false);
  assert.equal(parseStudyBackupJson(JSON.stringify({ format: 'other' })).ok, false);
  assert.equal(
    parseStudyBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        entries: { [APP_STATE_STORAGE_KEY]: 12345 },
      }),
    ).ok,
    false,
  );
});
