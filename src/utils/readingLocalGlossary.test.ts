import assert from 'node:assert/strict';
import test from 'node:test';
import { buildKanjiCharMap, type KanjiEntry } from './kanjiData';
import {
  buildKanjiBreakdownFallback,
  lookupLocalReadingWord,
} from './readingLocalGlossary';

test('lookupLocalReadingWord resolves Japanese prefectures, cities, landmarks, and curated reading terms instantly', () => {
  const nara = lookupLocalReadingWord('奈良', { lang: 'id' });
  assert.ok(nara);
  assert.equal(nara.reading, 'なら');
  assert.match(nara.meaning, /Nara/i);
  assert.equal(nara.partOfSpeech, 'Nama tempat');

  const todaiji = lookupLocalReadingWord('東大寺', { lang: 'id' });
  assert.ok(todaiji);
  assert.equal(todaiji.reading, 'とうだいじ');
  assert.match(todaiji.meaning, /Todai-ji/i);

  const kyotoPref = lookupLocalReadingWord('京都府', { lang: 'id' });
  assert.ok(kyotoPref);
  assert.equal(kyotoPref.reading, 'きょうとふ');
  assert.match(kyotoPref.meaning, /Prefektur Kyoto/i);

  const day7 = lookupLocalReadingWord('7日', { lang: 'id' });
  assert.ok(day7);
  assert.equal(day7.reading, 'なのか');
  assert.match(day7.meaning, /Tanggal 7/);

  const dec = lookupLocalReadingWord('12月', { lang: 'en' });
  assert.ok(dec);
  assert.match(dec.meaning, /December/);
});

test('lookupLocalReadingWord resolves single kanji and kanji contoh entries from the built-in kanji dataset', () => {
  const sampleKanji: KanjiEntry[] = [
    {
      id: 'U+5149',
      kanji: '光',
      level: 'N4',
      onyomi: ['コウ'],
      kunyomi: ['ひかり'],
      arti: 'cahaya, sinar',
      artiEn: 'light, ray',
      goresan: 6,
      contoh: [
        {
          kata: '観光',
          baca: 'かんこう',
          arti: 'wisata, tamasya',
          artiEn: 'sightseeing',
          kosakataLevel: 'N3',
        },
      ],
    },
  ];

  const single = lookupLocalReadingWord('光', {
    kanjiEntries: sampleKanji,
    lang: 'id',
  });
  assert.ok(single);
  assert.equal(single.meaning, 'cahaya, sinar');

  const ex = lookupLocalReadingWord('観光', {
    kanjiEntries: sampleKanji,
    lang: 'id',
  });
  assert.ok(ex);
  assert.equal(ex.meaning, 'wisata, tamasya');
  assert.equal(ex.reading, 'かんこう');
});

test('buildKanjiBreakdownFallback provides literal per-kanji meanings for unknown compounds', () => {
  const sampleKanji: KanjiEntry[] = [
    {
      id: 'U+65B0',
      kanji: '新',
      level: 'N5',
      onyomi: ['シン'],
      kunyomi: ['あたらしい'],
      arti: 'baru',
      goresan: 13,
    },
    {
      id: 'U+5C71',
      kanji: '山',
      level: 'N5',
      onyomi: ['サン'],
      kunyomi: ['やま'],
      arti: 'gunung',
      goresan: 3,
    },
  ];

  const breakdown = buildKanjiBreakdownFallback('新山', {
    readingHint: 'しんやま',
    kanjiByChar: buildKanjiCharMap(sampleKanji),
    lang: 'id',
  });
  assert.ok(breakdown);
  assert.equal(breakdown.isExact, false);
  assert.match(breakdown.meaning, /新 \(baru\) \+ 山 \(gunung\)/);
});
