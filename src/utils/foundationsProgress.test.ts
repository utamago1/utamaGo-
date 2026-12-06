import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  countStudiedKanaForScript,
  FOUNDATIONS_PROGRESS_STORAGE_KEY,
  getFondasiMasteryCounts,
  isScoreMastered,
  loadFoundationsProgress,
  recordFondasiQuizResult,
  recordKanaCharStudied,
  recordKanaQuizResult,
  recordMiniPracticeResult,
} from './foundationsProgress';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('foundationsProgress', () => {
  it('returns clean default state on empty or corrupted storage', () => {
    const store = createMemoryStorage();
    const empty = loadFoundationsProgress(store);
    assert.equal(empty.kana.hiragana.attempts, 0);
    assert.equal(empty.kana.studiedKeys.length, 0);

    store.setItem(FOUNDATIONS_PROGRESS_STORAGE_KEY, '{broken-json');
    const fallback = loadFoundationsProgress(store);
    assert.equal(fallback.kana.katakana.bestScore, 0);
  });

  it('tracks studied Kana characters per script without duplicates', () => {
    const store = createMemoryStorage();
    recordKanaCharStudied('hiragana', 'a', store);
    recordKanaCharStudied('hiragana', 'a', store);
    recordKanaCharStudied('hiragana', 'ka', store);
    recordKanaCharStudied('katakana', 'a', store);

    const state = loadFoundationsProgress(store);
    assert.equal(countStudiedKanaForScript(state, 'hiragana'), 2);
    assert.equal(countStudiedKanaForScript(state, 'katakana'), 1);
  });

  it('keeps best score monotonically and evaluates >=80% mastery', () => {
    const store = createMemoryStorage();
    const first = recordKanaQuizResult(
      'hiragana',
      9,
      10,
      '2026-12-05T10:00:00.000Z',
      store,
    );
    assert.equal(first.kana.hiragana.bestScore, 9);
    assert.equal(first.kana.hiragana.attempts, 1);
    assert.equal(isScoreMastered(first.kana.hiragana), true);

    const second = recordKanaQuizResult(
      'hiragana',
      6,
      10,
      '2026-12-05T11:00:00.000Z',
      store,
    );
    assert.equal(second.kana.hiragana.bestScore, 9);
    assert.equal(second.kana.hiragana.attempts, 2);
  });

  it('tracks Fondasi quizzes and Mini Dokkai/Choukai completion counts', () => {
    const store = createMemoryStorage();
    recordFondasiQuizResult('konjugasi', 7, 8, '2026-12-05T10:00:00.000Z', store);
    recordFondasiQuizResult('partikel', 4, 7, '2026-12-05T10:05:00.000Z', store);
    recordMiniPracticeResult('dokkai', 'dokkai-n5-1', 2, 2, '2026-12-05T10:10:00.000Z', store);
    recordMiniPracticeResult('choukai', 'choukai-n5-1', 1, 1, '2026-12-05T10:12:00.000Z', store);

    const state = loadFoundationsProgress(store);
    const counts = getFondasiMasteryCounts(state);
    assert.equal(counts.masteredQuizzes, 1);
    assert.equal(counts.totalQuizzes, 4);
    assert.equal(counts.completedDokkai, 1);
    assert.equal(counts.completedChoukai, 1);
  });

  it('merges local and remote progress monotonically without losing cross-device data', async () => {
    const {
      hasAnyFoundationsProgress,
      mergeFoundationsProgress,
    } = await import('./foundationsProgress');

    const localStore = createMemoryStorage();
    recordKanaCharStudied('hiragana', 'a', localStore);
    recordKanaQuizResult('hiragana', 7, 10, '2026-12-05T08:00:00.000Z', localStore);
    recordFondasiQuizResult('konjugasi', 8, 8, '2026-12-05T09:00:00.000Z', localStore);

    const remoteStore = createMemoryStorage();
    recordKanaCharStudied('hiragana', 'i', remoteStore);
    recordKanaCharStudied('katakana', 'a', remoteStore);
    recordKanaQuizResult('hiragana', 9, 10, '2026-12-05T10:00:00.000Z', remoteStore);
    recordMiniPracticeResult('dokkai', 'dokkai-n5-1', 2, 2, '2026-12-05T10:30:00.000Z', remoteStore);

    const local = loadFoundationsProgress(localStore);
    const remote = loadFoundationsProgress(remoteStore);
    assert.equal(hasAnyFoundationsProgress(local), true);

    const merged = mergeFoundationsProgress(local, remote);
    assert.equal(countStudiedKanaForScript(merged, 'hiragana'), 2);
    assert.equal(countStudiedKanaForScript(merged, 'katakana'), 1);
    assert.equal(merged.kana.hiragana.bestScore, 9);
    assert.equal(merged.fondasi.quizzes.konjugasi.bestScore, 8);
    assert.equal(merged.fondasi.dokkai['dokkai-n5-1']?.bestScore, 2);
  });
});
