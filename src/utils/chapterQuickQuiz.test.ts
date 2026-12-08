import assert from 'node:assert/strict';
import test from 'node:test';
import type { KanjiEntry } from './kanjiData';
import type { KosakataEntry } from './kosakataData';
import {
  generateKanjiChapterQuiz,
  generateKosakataChapterQuiz,
} from './practiceGenerators';

const SAMPLE_KANJI: KanjiEntry[] = [
  {
    id: 'U+4E00',
    kanji: '一',
    level: 'N5',
    onyomi: ['イチ'],
    kunyomi: ['ひと.つ'],
    arti: 'satu',
    goresan: 1,
    radikal: '一',
    contoh: [{ kata: '一つ', baca: 'ひとつ', arti: 'satu buah' }],
  },
  {
    id: 'U+4E8C',
    kanji: '二',
    level: 'N5',
    onyomi: ['ニ'],
    kunyomi: ['ふた.つ'],
    arti: 'dua',
    goresan: 2,
    radikal: '二',
  },
  {
    id: 'U+4E09',
    kanji: '三',
    level: 'N5',
    onyomi: ['サン'],
    kunyomi: ['みっ.つ'],
    arti: 'tiga',
    goresan: 3,
    radikal: '一',
  },
  {
    id: 'U+56DB',
    kanji: '四',
    level: 'N5',
    onyomi: ['シ'],
    kunyomi: ['よっ.つ'],
    arti: 'empat',
    goresan: 5,
    radikal: '囗',
  },
  {
    id: 'U+4E94',
    kanji: '五',
    level: 'N5',
    onyomi: ['ゴ'],
    kunyomi: ['いつ.つ'],
    arti: 'lima',
    goresan: 4,
    radikal: '二',
  },
  {
    id: 'U+516D',
    kanji: '六',
    level: 'N5',
    onyomi: ['ロク'],
    kunyomi: ['むっ.つ'],
    arti: 'enam',
    goresan: 4,
    radikal: '八',
  },
];

const SAMPLE_KOSAKATA: KosakataEntry[] = [
  {
    id: 'n5-1',
    kata: '食べる',
    baca: 'たべる',
    arti: 'makan',
    level: 'N5',
    contoh: [{ jp: 'ご飯を食べる。', id: 'Makan nasi.' }],
  },
  {
    id: 'n5-2',
    kata: '飲む',
    baca: 'のむ',
    arti: 'minum',
    level: 'N5',
  },
  {
    id: 'n5-3',
    kata: '見る',
    baca: 'みる',
    arti: 'melihat',
    level: 'N5',
  },
  {
    id: 'n5-4',
    kata: '聞く',
    baca: 'きく',
    arti: 'mendengar',
    level: 'N5',
  },
  {
    id: 'n5-5',
    kata: '読む',
    baca: 'よむ',
    arti: 'membaca',
    level: 'N5',
  },
  {
    id: 'n5-6',
    kata: '書く',
    baca: 'かく',
    arti: 'menulis',
    level: 'N5',
  },
];

test('generateKanjiChapterQuiz produces 5 valid multiple-choice questions with unique options', () => {
  const stage = generateKanjiChapterQuiz({
    chapterItems: SAMPLE_KANJI,
    allItems: SAMPLE_KANJI,
    levelLabel: 'N5',
    chapterTitle: 'Bab 1: Angka Dasar',
    count: 5,
    seed: 1,
  });

  assert.ok(stage);
  assert.equal(stage.questions.length, 5);
  assert.equal(stage.jlptLevel, 'N5');
  for (const q of stage.questions) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.explanation.includes('Jawaban benar'));
  }
});

test('generateKanjiChapterQuiz maps N0 safely to N1 and returns null for empty input', () => {
  const n0Stage = generateKanjiChapterQuiz({
    chapterItems: SAMPLE_KANJI.slice(0, 4),
    allItems: SAMPLE_KANJI,
    levelLabel: 'N0',
    chapterTitle: 'Bab 1',
    count: 4,
    seed: 2,
  });
  assert.ok(n0Stage);
  assert.equal(n0Stage.jlptLevel, 'N1');

  const empty = generateKanjiChapterQuiz({
    chapterItems: [],
    allItems: SAMPLE_KANJI,
    levelLabel: 'N5',
    chapterTitle: 'Kosong',
  });
  assert.equal(empty, null);
});

test('generateKosakataChapterQuiz produces 5 valid mixed-direction kosakata questions', () => {
  const stage = generateKosakataChapterQuiz({
    chapterItems: SAMPLE_KOSAKATA,
    allItems: SAMPLE_KOSAKATA,
    levelLabel: 'N5',
    chapterTitle: 'Bab 1: Aktivitas',
    count: 5,
    seed: 1,
  });

  assert.ok(stage);
  assert.equal(stage.questions.length, 5);
  assert.equal(stage.jlptLevel, 'N5');
  assert.ok(stage.questions.some((q) => q.tag.includes('Arti')));
  assert.ok(stage.questions.some((q) => q.tag.includes('Pilih Kata')));

  for (const q of stage.questions) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
  }
});

test('generateKosakataChapterQuiz returns null when chapter items are empty', () => {
  const empty = generateKosakataChapterQuiz({
    chapterItems: [],
    allItems: SAMPLE_KOSAKATA,
    levelLabel: 'N5',
    chapterTitle: 'Kosong',
  });
  assert.equal(empty, null);
});
