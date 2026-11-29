import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chunkKosakataIntoChapters,
  classifyKosakataPos,
  extractUniqueKanjiFromWord,
  filterKosakataEntries,
  makeKosakataLessonId,
  type KosakataEntry,
} from './kosakataData';

function makeWord(
  idx: number,
  overrides: Partial<KosakataEntry> = {},
): KosakataEntry {
  return {
    id: `n5-${String(idx).padStart(4, '0')}`,
    kata: `単語${idx}`,
    baca: `たんご${idx}`,
    arti: `Arti kata ${idx}`,
    jenis: 'Kata benda',
    level: 'N5',
    ...overrides,
  };
}

test('chunkKosakataIntoChapters splits 654 N5 words into balanced 20-30 word chapters', () => {
  const items = Array.from({ length: 654 }, (_, i) => makeWord(i + 1));
  const chapters = chunkKosakataIntoChapters(items, 'N5', [
    makeKosakataLessonId('n5-0001'),
    makeKosakataLessonId('n5-0002'),
  ]);

  assert.ok(chapters.length >= 22);
  let total = 0;
  for (const ch of chapters) {
    assert.ok(
      ch.items.length >= 20 && ch.items.length <= 30,
      `Chapter ${ch.chapterNumber} size ${ch.items.length} out of 20-30 range`,
    );
    total += ch.items.length;
  }
  assert.equal(total, 654);
  assert.equal(chapters[0].reviewedCount, 2);
  assert.equal(chapters[1].reviewedCount, 0);
});

test('chunkKosakataIntoChapters handles small datasets (<20) in a single chapter', () => {
  const items = Array.from({ length: 12 }, (_, i) => makeWord(i + 1));
  const chapters = chunkKosakataIntoChapters(items, 'N5');
  assert.equal(chapters.length, 1);
  assert.equal(chapters[0].items.length, 12);
});

test('extractUniqueKanjiFromWord extracts unique kanji in order and ignores kana', () => {
  assert.deepEqual(extractUniqueKanjiFromWord('小学校'), ['小', '学', '校']);
  assert.deepEqual(extractUniqueKanjiFromWord('人々'), ['人']);
  assert.deepEqual(extractUniqueKanjiFromWord('かばん'), []);
  assert.deepEqual(extractUniqueKanjiFromWord('食べる'), ['食']);
  assert.deepEqual(extractUniqueKanjiFromWord('山川山'), ['山', '川']);
});

test('filterKosakataEntries searches by kata, kana reading, romaji, arti, level, POS, and favorites', () => {
  const sample: KosakataEntry[] = [
    makeWord(1, {
      id: 'n5-0001',
      kata: '学校',
      baca: 'がっこう',
      arti: 'Sekolah',
      jenis: 'Kata benda',
      level: 'N5',
    }),
    makeWord(2, {
      id: 'n5-0002',
      kata: '食べる',
      baca: 'たべる',
      arti: 'Makan',
      jenis: 'Kata kerja (Ichidan)',
      level: 'N5',
    }),
    makeWord(3, {
      id: 'n4-0001',
      kata: '優しい',
      baca: 'やさしい',
      arti: 'Baik hati, ramah',
      jenis: 'Kata sifat-i',
      level: 'N4',
    }),
  ];

  // Kanji query
  assert.equal(filterKosakataEntries(sample, { query: '学校' }).length, 1);
  // Romaji query with double consonant (っ)
  assert.equal(filterKosakataEntries(sample, { query: 'gakkou' })[0]?.id, 'n5-0001');
  // Katakana query matching hiragana reading
  assert.equal(filterKosakataEntries(sample, { query: 'タベル' })[0]?.id, 'n5-0002');
  // Indonesian meaning query
  assert.equal(filterKosakataEntries(sample, { query: 'ramah' })[0]?.id, 'n4-0001');
  // Level filter
  assert.equal(filterKosakataEntries(sample, { levelFilter: 'N4' }).length, 1);
  // POS filter
  assert.equal(filterKosakataEntries(sample, { posFilter: 'kerja' })[0]?.id, 'n5-0002');
  assert.equal(classifyKosakataPos('Ungkapan'), 'lainnya');
  // Favorites filter
  const favs = new Set(['n5-0002']);
  assert.deepEqual(
    filterKosakataEntries(sample, { favoritesOnly: true, favoriteIds: favs }).map(
      (w) => w.id,
    ),
    ['n5-0002'],
  );
});
