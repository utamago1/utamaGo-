import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildKanjiCharMap,
  chunkKanjiIntoChapters,
  filterKanjiEntries,
  findKanjiEntriesInWord,
  formatKanjiLevelLabel,
  getKanjiDisplayMeaning,
  getKanjiShortMeaning,
  kanaToRomaji,
  makeKanjiLessonId,
  type KanjiEntry,
  type KanjiLevel,
} from './kanjiData';

function makeSampleKanji(index: number, overrides: Partial<KanjiEntry> = {}): KanjiEntry {
  const codePoint = 0x4e00 + index;
  const ch = String.fromCodePoint(codePoint);
  return {
    id: `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
    kanji: ch,
    level: 'N5',
    onyomi: ['イチ'],
    kunyomi: ['ひと.つ'],
    arti: '',
    artiEn: 'one',
    goresan: 1,
    radikal: '一',
    contoh: [{ kata: '一人', baca: 'ひとり', arti: '', artiEn: 'one person' }],
    ...overrides,
  };
}

test('chunkKanjiIntoChapters splits all N5-N1 and N0 dataset sizes into balanced 10-20 kanji chapters', () => {
  const sizes: Array<[number, KanjiLevel]> = [
    [103, 'N5'],
    [181, 'N4'],
    [341, 'N3'],
    [400, 'N2'],
    [1205, 'N1'],
    [1500, 'N0'],
  ];

  for (const [count, level] of sizes) {
    const items = Array.from({ length: count }, (_, i) =>
      makeSampleKanji(i, { level }),
    );
    const reviewed = [
      makeKanjiLessonId(items[0].id),
      makeKanjiLessonId(items[1].id),
    ];
    const chapters = chunkKanjiIntoChapters(items, level, reviewed);

    assert.ok(chapters.length >= 1, `Expected >= 1 chapter for ${level}`);
    for (const ch of chapters) {
      assert.ok(
        ch.items.length >= 10 && ch.items.length <= 20,
        `Expected 10..20 kanji per chapter for ${level}, got ${ch.items.length}`,
      );
    }
    assert.equal(
      chapters.reduce((acc, ch) => acc + ch.items.length, 0),
      count,
    );
    assert.equal(chapters[0].reviewedCount, 2);
    if (chapters.length > 1) {
      assert.equal(chapters[1].reviewedCount, 0);
    }
  }
});

test('kanaToRomaji converts katakana and hiragana readings cleanly', () => {
  assert.equal(kanaToRomaji('イチ'), 'ichi');
  assert.equal(kanaToRomaji('ひと.つ'), 'hitotsu');
  assert.equal(kanaToRomaji('いっしょ'), 'issho');
  assert.equal(kanaToRomaji('ジュウ'), 'juu');
});

test('filterKanjiEntries searches across kanji, readings (kana/romaji), meaning, and filters level/strokes/favorites', () => {
  const dataset: KanjiEntry[] = [
    makeSampleKanji(0, {
      id: 'U+4E00',
      kanji: '一',
      level: 'N5',
      onyomi: ['イチ', 'イツ'],
      kunyomi: ['ひと-', 'ひと.つ'],
      arti: '',
      artiEn: 'one',
      goresan: 1,
    }),
    makeSampleKanji(1, {
      id: 'U+5C71',
      kanji: '山',
      level: 'N5',
      onyomi: ['サン'],
      kunyomi: ['やま'],
      arti: 'gunung',
      artiEn: 'mountain',
      goresan: 3,
    }),
    makeSampleKanji(2, {
      id: 'U+68EE',
      kanji: '森',
      level: 'N4',
      onyomi: ['シン'],
      kunyomi: ['もり'],
      arti: '',
      artiEn: 'forest, woods',
      goresan: 12,
    }),
  ];

  // Search by romaji reading
  assert.deepEqual(
    filterKanjiEntries(dataset, { query: 'yama' }).map((k) => k.kanji),
    ['山'],
  );
  // Search by hiragana matching katakana onyomi
  assert.deepEqual(
    filterKanjiEntries(dataset, { query: 'いち' }).map((k) => k.kanji),
    ['一'],
  );
  // Search by Indonesian or English meaning
  assert.deepEqual(
    filterKanjiEntries(dataset, { query: 'gunung' }).map((k) => k.kanji),
    ['山'],
  );
  assert.deepEqual(
    filterKanjiEntries(dataset, { query: 'forest' }).map((k) => k.kanji),
    ['森'],
  );
  // Filter by level & strokes
  assert.deepEqual(
    filterKanjiEntries(dataset, { levelFilter: 'N4', strokeFilter: '10+' }).map(
      (k) => k.kanji,
    ),
    ['森'],
  );
  // Filter by favorites
  assert.deepEqual(
    filterKanjiEntries(dataset, {
      favoritesOnly: true,
      favoriteIds: new Set(['U+4E00']),
    }).map((k) => k.kanji),
    ['一'],
  );
});

test('getKanjiDisplayMeaning prefers Indonesian arti and falls back transparently to artiEn', () => {
  assert.equal(getKanjiDisplayMeaning({ arti: 'gunung', artiEn: 'mountain' }), 'gunung');
  assert.equal(getKanjiDisplayMeaning({ arti: '', artiEn: 'forest, woods' }), 'forest, woods');
  assert.equal(getKanjiShortMeaning({ arti: '', artiEn: 'forest, woods' }), 'forest');
  assert.equal(getKanjiDisplayMeaning({ arti: '' }), '—');
});

test('N0 non-JLPT kanji entries format label and filter cleanly', () => {
  assert.equal(formatKanjiLevelLabel('N5'), 'JLPT N5');
  assert.equal(formatKanjiLevelLabel('N0'), 'Non-JLPT (N0)');

  const dataset: KanjiEntry[] = [
    makeSampleKanji(0, { id: 'U+4E00', kanji: '一', level: 'N5', goresan: 1 }),
    makeSampleKanji(1, {
      id: 'U+97D3',
      kanji: '韓',
      level: 'N0',
      onyomi: ['カン'],
      kunyomi: ['から'],
      arti: '',
      artiEn: 'Korea',
      goresan: 18,
    }),
    makeSampleKanji(2, {
      id: 'U+4FE0',
      kanji: '俠',
      level: 'N0',
      onyomi: [],
      kunyomi: ['おとこだて'],
      arti: '',
      goresan: 0,
    }),
  ];

  assert.deepEqual(
    filterKanjiEntries(dataset, { levelFilter: 'N0' }).map((k) => k.kanji),
    ['韓', '俠'],
  );
  assert.deepEqual(
    filterKanjiEntries(dataset, { levelFilter: 'N0', strokeFilter: '10+' }).map((k) => k.kanji),
    ['韓'],
  );
});

test('buildKanjiCharMap and findKanjiEntriesInWord resolve kanji entries in order without duplicates', () => {
  const gaku = makeSampleKanji(0, { id: 'U+5B66', kanji: '学', arti: 'belajar; ilmu' });
  const kou = makeSampleKanji(1, { id: 'U+6821', kanji: '校', arti: 'sekolah' });
  const map = buildKanjiCharMap([gaku, kou]);

  const found = findKanjiEntriesInWord('小学校学', map);
  assert.deepEqual(
    found.map((item) => [item.char, item.entry?.arti ?? null]),
    [
      ['小', null],
      ['学', 'belajar; ilmu'],
      ['校', 'sekolah'],
    ],
  );
});
