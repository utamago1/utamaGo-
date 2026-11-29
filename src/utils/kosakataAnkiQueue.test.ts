import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addKosakataBatchToAnkiQueue,
  isKosakataInAnkiQueue,
  resetKosakataAnkiQueueMemoryCache,
  sanitizeKosakataAnkiQueueStore,
  toggleKosakataInAnkiQueue,
} from './kosakataAnkiQueue';
import type { KosakataEntry } from './kosakataData';

const sampleEntries: KosakataEntry[] = [
  {
    id: 'n5-0001',
    kata: '学校',
    baca: 'がっこう',
    arti: 'Sekolah',
    jenis: 'Kata benda',
    level: 'N5',
  },
  {
    id: 'n5-0002',
    kata: '先生',
    baca: 'せんせい',
    arti: 'Guru',
    jenis: 'Kata benda',
    level: 'N5',
  },
];

test('sanitizeKosakataAnkiQueueStore strips malformed items and normalizes level', () => {
  const cleaned = sanitizeKosakataAnkiQueueStore({
    'n5-0001': {
      id: 'n5-0001',
      kata: '学校',
      baca: 'がっこう',
      arti: 'Sekolah',
      level: 'N5',
      addedAt: 123,
    },
    broken: { id: 'bad', kata: '' },
    wrongLevel: { id: 'x', kata: '本', level: 'N9' },
  });

  assert.equal(Object.keys(cleaned).length, 2);
  assert.equal(cleaned['n5-0001'].kata, '学校');
  assert.equal(cleaned.wrongLevel.level, 'N5');
});

test('toggleKosakataInAnkiQueue and addKosakataBatchToAnkiQueue avoid duplicates', () => {
  resetKosakataAnkiQueueMemoryCache();
  const first = toggleKosakataInAnkiQueue(sampleEntries[0], 1000);
  assert.equal(first.added, true);
  assert.equal(isKosakataInAnkiQueue(first.store, 'n5-0001'), true);

  const batch = addKosakataBatchToAnkiQueue(sampleEntries, 2000);
  assert.equal(batch.addedCount, 1);
  assert.equal(batch.alreadyCount, 1);
  assert.equal(batch.totalQueued, 2);

  const removed = toggleKosakataInAnkiQueue(sampleEntries[0], 3000);
  assert.equal(removed.added, false);
  assert.equal(isKosakataInAnkiQueue(removed.store, 'n5-0001'), false);
});
