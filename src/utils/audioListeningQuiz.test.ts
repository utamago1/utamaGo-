import assert from 'node:assert/strict';
import test from 'node:test';
import type { KosakataEntry } from './kosakataData';
import { buildKosakataListeningQuiz } from './audioListeningQuiz';

const SAMPLE_ENTRIES: KosakataEntry[] = [
  { id: 'n5-001', kata: '水', baca: 'みず', arti: 'air', level: 'N5' },
  { id: 'n5-002', kata: '火', baca: 'ひ', arti: 'api', level: 'N5' },
  { id: 'n5-003', kata: '木', baca: 'き', arti: 'pohon', level: 'N5' },
  { id: 'n5-004', kata: '山', baca: 'やま', arti: 'gunung', level: 'N5' },
  { id: 'n5-005', kata: '川', baca: 'かわ', arti: 'sungai', level: 'N5' },
  { id: 'n5-006', kata: '空', baca: 'そら', arti: 'langit', level: 'N5' },
];

function createSeededRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('buildKosakataListeningQuiz builds 4 unique Indonesian meaning options with 1 correct choice', () => {
  const questions = buildKosakataListeningQuiz(SAMPLE_ENTRIES, {
    count: 4,
    rng: createSeededRng(7),
  });

  assert.equal(questions.length, 4);
  for (const q of questions) {
    assert.equal(q.options.length, 4);
    const correct = q.options.filter((opt) => opt.isCorrect);
    assert.equal(correct.length, 1);
    assert.equal(correct[0].id, q.target.id);
    assert.equal(correct[0].label, q.target.arti);

    const uniqueLabels = new Set(
      q.options.map((opt) => opt.label.toLowerCase()),
    );
    assert.equal(uniqueLabels.size, 4);
  }
});

test('buildKosakataListeningQuiz supports targetIds retry mode using distractorPool', () => {
  const chapterSubset = SAMPLE_ENTRIES.slice(0, 2);
  const questions = buildKosakataListeningQuiz(chapterSubset, {
    distractorPool: SAMPLE_ENTRIES,
    targetIds: ['n5-001', 'n5-002'],
    rng: createSeededRng(13),
  });

  assert.equal(questions.length, 2);
  const targetIds = new Set(questions.map((q) => q.target.id));
  assert.deepEqual(targetIds, new Set(['n5-001', 'n5-002']));
  for (const q of questions) {
    assert.equal(q.options.length, 4);
  }
});

test('buildKosakataListeningQuiz deduplicates identical Indonesian meanings among options', () => {
  const withDuplicates: KosakataEntry[] = [
    { id: 'd1', kata: '大きい', baca: 'おおきい', arti: 'besar', level: 'N5' },
    { id: 'd2', kata: 'でかい', baca: 'でかい', arti: 'Besar ', level: 'N5' },
    { id: 'd3', kata: '小さい', baca: 'ちいさい', arti: 'kecil', level: 'N5' },
    { id: 'd4', kata: '高い', baca: 'たかい', arti: 'tinggi', level: 'N5' },
  ];

  const questions = buildKosakataListeningQuiz(withDuplicates, {
    targetIds: ['d1'],
    rng: createSeededRng(3),
  });

  assert.equal(questions.length, 1);
  const labels = questions[0].options.map((o) => o.label.toLowerCase());
  assert.equal(new Set(labels).size, labels.length);
  assert.ok(labels.includes('besar'));
  assert.ok(labels.includes('kecil'));
  assert.ok(labels.includes('tinggi'));
  assert.equal(labels.length, 3);
});

test('buildKosakataListeningQuiz returns empty array safely when pool has fewer than 2 valid entries', () => {
  assert.deepEqual(buildKosakataListeningQuiz([]), []);
  assert.deepEqual(buildKosakataListeningQuiz([SAMPLE_ENTRIES[0]]), []);
});
