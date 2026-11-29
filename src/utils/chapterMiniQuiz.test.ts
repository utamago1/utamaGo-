import assert from 'node:assert/strict';
import test from 'node:test';
import type { BunpouN2Item } from './bunpouN2Parser';
import {
  buildChapterMiniQuiz,
  evaluateMiniQuiz,
  MINI_QUIZ_PASS_PERCENT,
} from './chapterMiniQuiz';
import type { KanjiEntry } from './kanjiData';
import type { KosakataEntry } from './kosakataData';

const sampleKanji: KanjiEntry[] = [
  { id: 'U+4E00', kanji: '一', level: 'N5', onyomi: ['イチ'], kunyomi: ['ひと'], arti: '', artiEn: 'one', goresan: 1 },
  { id: 'U+4E8C', kanji: '二', level: 'N5', onyomi: ['ニ'], kunyomi: ['ふた'], arti: '', artiEn: 'two', goresan: 2 },
  { id: 'U+4E09', kanji: '三', level: 'N5', onyomi: ['サン'], kunyomi: ['み'], arti: '', artiEn: 'three', goresan: 3 },
  { id: 'U+56DB', kanji: '四', level: 'N5', onyomi: ['シ'], kunyomi: ['よん'], arti: '', artiEn: 'four', goresan: 5 },
];

const sampleVocab: KosakataEntry[] = [
  { id: 'n5-0001', kata: '学校', baca: 'がっこう', arti: 'Sekolah', level: 'N5' },
  { id: 'n5-0002', kata: '先生', baca: 'せんせい', arti: 'Guru', level: 'N5' },
  { id: 'n5-0003', kata: '水', baca: 'みず', arti: 'Air', level: 'N5' },
  { id: 'n5-0004', kata: '本', baca: 'ほん', arti: 'Buku', level: 'N5' },
  { id: 'n5-0005', kata: '猫', baca: 'ねこ', arti: 'Kucing', level: 'N5' },
];

const sampleBunpou: BunpouN2Item[] = [
  { id: 'b1', level: 'N5', index: 1, code: '1', pattern: '～です', romaji: 'desu', crossReference: '', lessonNumber: 1, lessonTitle: 'Bab 1', lessonFullTitle: 'Bab 1', groupId: 'BAB1_4', groupTitle: 'Dasar', meaning: 'Adalah (sopan)', register: '', formula: 'N + です', note: '', examples: [] },
  { id: 'b2', level: 'N5', index: 2, code: '2', pattern: '～ます', romaji: 'masu', crossReference: '', lessonNumber: 1, lessonTitle: 'Bab 1', lessonFullTitle: 'Bab 1', groupId: 'BAB1_4', groupTitle: 'Dasar', meaning: 'Bentuk sopan kata kerja', register: '', formula: 'V + ます', note: '', examples: [] },
  { id: 'b3', level: 'N5', index: 3, code: '3', pattern: '～か', romaji: 'ka', crossReference: '', lessonNumber: 1, lessonTitle: 'Bab 1', lessonFullTitle: 'Bab 1', groupId: 'BAB1_4', groupTitle: 'Dasar', meaning: 'Partikel tanya', register: '', formula: 'S + か', note: '', examples: [] },
  { id: 'b4', level: 'N5', index: 4, code: '4', pattern: '～の', romaji: 'no', crossReference: '', lessonNumber: 1, lessonTitle: 'Bab 1', lessonFullTitle: 'Bab 1', groupId: 'BAB1_4', groupTitle: 'Dasar', meaning: 'Kepemilikan', register: '', formula: 'N1 の N2', note: '', examples: [] },
];

test('buildChapterMiniQuiz creates 5-10 authentic multiple-choice questions with 4 unique options each', () => {
  const questions = buildChapterMiniQuiz({
    level: 'N5',
    chapterNumber: 1,
    kanjiChapterItems: sampleKanji,
    kosakataChapterItems: sampleVocab,
    bunpouChapterItems: sampleBunpou,
    allKanjiPool: sampleKanji,
    allKosakataPool: sampleVocab,
    allBunpouPool: sampleBunpou,
    maxQuestions: 8,
  });

  assert.equal(questions.length, 8);
  for (const q of questions) {
    assert.equal(q.options.length, 4);
    assert.ok(q.options.includes(q.correctAnswer));
    assert.equal(new Set(q.options).size, 4);
  }
});

test('evaluateMiniQuiz passes at >=70% and returns wrongQuestions for retry-wrong-only mode', () => {
  const questions = buildChapterMiniQuiz({
    level: 'N5',
    chapterNumber: 1,
    kanjiChapterItems: sampleKanji,
    kosakataChapterItems: sampleVocab,
    bunpouChapterItems: sampleBunpou,
    allKanjiPool: sampleKanji,
    allKosakataPool: sampleVocab,
    allBunpouPool: sampleBunpou,
    maxQuestions: 5,
  });

  // 4/5 = 80% -> passed
  const answersPass: Record<string, string> = {};
  questions.forEach((q, idx) => {
    answersPass[q.id] = idx === 0 ? '__wrong__' : q.correctAnswer;
  });
  const resPass = evaluateMiniQuiz(questions, answersPass);
  assert.equal(resPass.scorePercent, 80);
  assert.equal(resPass.passed, true);
  assert.equal(resPass.wrongQuestions.length, 1);

  // 3/5 = 60% -> failed (< 70%)
  const answersFail: Record<string, string> = {};
  questions.forEach((q, idx) => {
    answersFail[q.id] = idx < 2 ? '__wrong__' : q.correctAnswer;
  });
  const resFail = evaluateMiniQuiz(questions, answersFail);
  assert.equal(resFail.scorePercent, 60);
  assert.equal(resFail.passed, MINI_QUIZ_PASS_PERCENT <= 60);
  assert.equal(resFail.wrongQuestions.length, 2);
});
