import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getGradedDokkaiByLevel,
  GRADED_DOKKAI_PASSAGES,
  parseRubyMarkup,
  stripRubyMarkup,
} from '../data/dokkaiGradedData';
import type { JlptLevel } from '../data/utamagoContent';
import {
  buildConjugationDrillSession,
  buildParticleDrillSession,
  getAllConjugationEntries,
  getParticleDrillPool,
} from './particleConjugationDrill';

const LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

test('getParticleDrillPool provides rich N5-N1 contextual drills with valid answer indices', () => {
  for (const level of LEVELS) {
    const pool = getParticleDrillPool(level);
    assert.ok(pool.length >= 6, `Expected >= 6 particle drills for ${level}`);
    for (const item of pool) {
      assert.equal(item.level, level);
      assert.ok(item.options.length >= 2);
      assert.ok(
        item.correctIndex >= 0 && item.correctIndex < item.options.length,
        `Invalid correctIndex on ${item.id}`,
      );
      assert.ok(item.explanationId.trim().length > 0);
    }
  }
});

test('buildParticleDrillSession returns deterministic shuffled sessions bounded by count', () => {
  const s1 = buildParticleDrillSession({ level: 'N5', count: 6, seed: 42 });
  const s2 = buildParticleDrillSession({ level: 'N5', count: 6, seed: 42 });
  assert.equal(s1.length, 6);
  assert.deepEqual(
    s1.map((q) => q.id),
    s2.map((q) => q.id),
  );
});

test('buildConjugationDrillSession generates valid 4-choice items with unique options and respects form filters', () => {
  const entries = getAllConjugationEntries();
  assert.ok(entries.some((e) => e.id === 'v-iku'));
  assert.ok(entries.some((e) => e.id === 'a-ii'));

  const session = buildConjugationDrillSession({
    level: 'N5',
    selectedForms: ['teForm', 'naiForm'],
    count: 8,
    seed: 12345,
  });

  assert.equal(session.length, 8);
  for (const q of session) {
    assert.ok(q.targetForm === 'teForm' || q.targetForm === 'naiForm');
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options[q.correctIndex], q.correctAnswer);
    assert.notEqual(q.correctAnswer, '—');
  }
});

test('GRADED_DOKKAI_PASSAGES provides 20 curated passages (4 per level N5-N1) with valid furigana markup and questions', () => {
  assert.equal(GRADED_DOKKAI_PASSAGES.length, 20);
  for (const level of LEVELS) {
    const byLevel = getGradedDokkaiByLevel(level);
    assert.equal(byLevel.length, 4, `Expected 4 Dokkai passages for ${level}`);
    for (const p of byLevel) {
      assert.ok(p.bodyJa.trim().length > 30);
      assert.equal(stripRubyMarkup(p.bodyRuby), p.bodyJa);
      assert.ok(p.keyVocab.length >= 3);
      assert.ok(p.questions.length >= 1);
      for (const q of p.questions) {
        assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
      }
    }
  }
});

test('parseRubyMarkup cleanly separates kanji readings from surrounding kana and punctuation', () => {
  const segments = parseRubyMarkup('週末[しゅうまつ]の予定[よてい]です。');
  assert.deepEqual(segments, [
    { text: '週末', reading: 'しゅうまつ' },
    { text: 'の' },
    { text: '予定', reading: 'よてい' },
    { text: 'です。' },
  ]);
});
