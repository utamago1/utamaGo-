import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addKanjiBatchToAnkiQueue,
  isKanjiInAnkiQueue,
  resetKanjiAnkiQueueMemoryCache,
  sanitizeKanjiAnkiQueueStore,
  toggleKanjiInAnkiQueue,
} from './kanjiAnkiQueue';
import type { KanjiEntry } from './kanjiData';

const KANJI_ONE: KanjiEntry = {
  id: 'U+4E00',
  kanji: '一',
  level: 'N5',
  onyomi: ['イチ'],
  kunyomi: ['ひと.つ'],
  arti: '',
  artiEn: 'one',
  goresan: 1,
  radikal: '一',
};

const KANJI_TWO: KanjiEntry = {
  id: 'U+4E8C',
  kanji: '二',
  level: 'N5',
  onyomi: ['ニ'],
  kunyomi: ['ふた.つ'],
  arti: '',
  artiEn: 'two',
  goresan: 2,
  radikal: '二',
};

test('toggleKanjiInAnkiQueue adds and removes kanji idempotently', () => {
  resetKanjiAnkiQueueMemoryCache();
  const added = toggleKanjiInAnkiQueue(KANJI_ONE, 100);
  assert.equal(added.added, true);
  assert.equal(isKanjiInAnkiQueue(added.store, 'U+4E00'), true);

  const removed = toggleKanjiInAnkiQueue(KANJI_ONE, 200);
  assert.equal(removed.added, false);
  assert.equal(isKanjiInAnkiQueue(removed.store, 'U+4E00'), false);
});

test('addKanjiBatchToAnkiQueue adds missing entries and skips existing duplicates', () => {
  resetKanjiAnkiQueueMemoryCache();
  const first = addKanjiBatchToAnkiQueue([KANJI_ONE], 100);
  assert.equal(first.addedCount, 1);
  assert.equal(first.alreadyCount, 0);
  assert.equal(first.totalQueued, 1);

  const second = addKanjiBatchToAnkiQueue([KANJI_ONE, KANJI_TWO], 200);
  assert.equal(second.addedCount, 1);
  assert.equal(second.alreadyCount, 1);
  assert.equal(second.totalQueued, 2);
});

test('sanitizeKanjiAnkiQueueStore drops malformed records and keeps valid ones including N0', () => {
  const sanitized = sanitizeKanjiAnkiQueueStore({
    'U+4E00': { ...KANJI_ONE, addedAt: 123 },
    'U+97D3': {
      ...KANJI_ONE,
      id: 'U+97D3',
      kanji: '韓',
      level: 'N0',
      addedAt: 456,
    },
    bad: { id: 123 },
  });
  assert.deepEqual(Object.keys(sanitized), ['U+4E00', 'U+97D3']);
  assert.equal(sanitized['U+4E00'].kanji, '一');
  assert.equal(sanitized['U+97D3'].level, 'N0');
});
