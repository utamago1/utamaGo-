import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FONDASI_LEVEL_DESCRIPTIONS,
  N1_CLASSICAL_PATTERNS,
  N1_CLASSICAL_QUIZ,
  N1_CONTRAST_GROUPS,
  N1_CONTRAST_QUIZ,
  N1_FORMAL_KEIGO,
  N1_FORMAL_KEIGO_QUIZ,
  N2_COMPOUND_QUIZ,
  N2_COMPOUND_VERBS,
  N2_CONNECTOR_GROUPS,
  N2_CONNECTOR_QUIZ,
  N2_WRITTEN_PATTERNS,
  N2_WRITTEN_QUIZ,
  N3_KEIGO_PITFALLS,
  N3_KEIGO_QUIZ,
  N3_PARTICLE_GROUPS,
  N3_PARTICLE_QUIZ,
  N3_TRANSITIVE_PAIRS,
  N3_VERB_QUIZ,
  N4_EXTRA_PARTICLE_GROUPS,
  N4_PARTICLE_QUIZ,
  N5_PARTICLE_QUIZ,
} from '../data/jlptLevelFoundationsData';
import type { JlptLevel } from '../data/utamagoContent';

test('N5-N1 level foundation descriptions cover every JLPT level', () => {
  const levels: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
  for (const lvl of levels) {
    assert.ok(FONDASI_LEVEL_DESCRIPTIONS[lvl].id.includes(lvl));
    assert.ok(FONDASI_LEVEL_DESCRIPTIONS[lvl].en.includes(lvl));
  }
});

test('N3, N2, and N1 foundation datasets have rich entries and valid quizzes without N5 beginner particle overlap', () => {
  assert.ok(N3_TRANSITIVE_PAIRS.length >= 8);
  assert.ok(N3_PARTICLE_GROUPS.length >= 5);
  assert.ok(N3_KEIGO_PITFALLS.length >= 5);
  assert.ok(N2_COMPOUND_VERBS.length >= 8);
  assert.ok(N2_CONNECTOR_GROUPS.length >= 4);
  assert.ok(N2_WRITTEN_PATTERNS.length >= 6);
  assert.ok(N1_CLASSICAL_PATTERNS.length >= 8);
  assert.ok(N1_CONTRAST_GROUPS.length >= 4);
  assert.ok(N1_FORMAL_KEIGO.length >= 6);
  assert.ok(N4_EXTRA_PARTICLE_GROUPS.length >= 1);

  // Confirm N3/N2/N1 particle/contrast groups never repeat beginner は vs が
  const upperIds = [
    ...N3_PARTICLE_GROUPS,
    ...N2_CONNECTOR_GROUPS,
    ...N1_CONTRAST_GROUPS,
  ].map((g) => g.pairLabel);
  for (const label of upperIds) {
    assert.ok(!label.includes('は vs が'), `Unexpected N5 particle in upper level: ${label}`);
  }

  const allQuizzes = [
    ...N5_PARTICLE_QUIZ,
    ...N4_PARTICLE_QUIZ,
    ...N3_VERB_QUIZ,
    ...N3_PARTICLE_QUIZ,
    ...N3_KEIGO_QUIZ,
    ...N2_COMPOUND_QUIZ,
    ...N2_CONNECTOR_QUIZ,
    ...N2_WRITTEN_QUIZ,
    ...N1_CLASSICAL_QUIZ,
    ...N1_CONTRAST_QUIZ,
    ...N1_FORMAL_KEIGO_QUIZ,
  ];

  const seenIds = new Set<string>();
  for (const q of allQuizzes) {
    assert.ok(!seenIds.has(q.id), `Duplicate quiz id: ${q.id}`);
    seenIds.add(q.id);
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
    assert.ok(q.explanationId.trim().length > 0);
  }
});
