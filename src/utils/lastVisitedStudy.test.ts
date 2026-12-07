import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLastVisitedStudy,
  clearLastVisitedStudy,
  LAST_VISITED_STUDY_KEY,
  loadLastVisitedStudy,
  resetLastVisitedStudyCache,
  saveLastVisitedStudy,
} from './lastVisitedStudy';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('buildLastVisitedStudy formats Kosakata chapter and Fondasi titles clearly', () => {
  const vocab = buildLastVisitedStudy({
    tab: 'kosakata',
    level: 'N4',
    chapterNumber: 3,
    now: 1234,
  });
  assert.equal(vocab.title, 'Kosakata N4 · Bab 3');
  assert.equal(vocab.chapterNumber, 3);
  assert.equal(vocab.level, 'N4');

  const fondasi = buildLastVisitedStudy({
    tab: 'fondasi',
    level: 'N3',
    now: 1234,
  });
  assert.equal(fondasi.title, 'Fondasi N3');
  assert.equal(fondasi.chapterNumber, null);

  const kana = buildLastVisitedStudy({
    tab: 'kana',
    level: 'N5',
    now: 1234,
  });
  assert.equal(kana.title, 'Kana · Hiragana & Katakana');
});

test('saveLastVisitedStudy, loadLastVisitedStudy, and clearLastVisitedStudy round-trip cleanly', () => {
  resetLastVisitedStudyCache();
  const storage = createMemoryStorage();
  assert.equal(loadLastVisitedStudy(storage), null);

  const entry = buildLastVisitedStudy({
    tab: 'bunpou',
    level: 'N3',
    chapterNumber: 2,
    now: 5000,
  });
  saveLastVisitedStudy(entry, storage);

  const loaded = loadLastVisitedStudy(storage);
  assert.deepEqual(loaded, entry);

  clearLastVisitedStudy(storage);
  assert.equal(loadLastVisitedStudy(storage), null);
});

test('loadLastVisitedStudy ignores corrupt or invalid JSON payloads', () => {
  const storage = createMemoryStorage();
  storage.setItem(LAST_VISITED_STUDY_KEY, '{bad-json');
  assert.equal(loadLastVisitedStudy(storage), null);

  storage.setItem(
    LAST_VISITED_STUDY_KEY,
    JSON.stringify({ tab: 'invalid', level: 'N5', title: 'Test' }),
  );
  assert.equal(loadLastVisitedStudy(storage), null);
});
