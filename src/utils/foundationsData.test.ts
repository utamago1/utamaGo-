import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CONJUGATION_ENTRIES,
  CONJUGATION_QUIZ,
  COUNTER_GROUPS,
  COUNTER_QUIZ,
  KEIGO_QUIZ,
  KEIGO_TABLE,
  PARTICLE_COMPARISON_GROUPS,
  PARTICLE_QUIZ,
} from '../data/jlptFoundationsData';
import {
  ALL_KANA_ENTRIES,
  KANA_DAKUTEN_ROWS,
  KANA_SEION_ROWS,
  KANA_SPECIAL_RULES,
  KANA_YOUON_ROWS,
} from '../data/kanaCompleteData';
import {
  MINI_CHOUKAI_DIALOGUES,
  MINI_DOKKAI_PASSAGES,
} from '../data/miniPracticeData';
import type { JlptLevel } from '../data/utamagoContent';
import { isValidMateriTab, MATERI_TABS } from './materiPrefs';

describe('kanaCompleteData', () => {
  it('contains complete 46 Seion, 25 Dakuten/Handakuten, and 33 Youon entries (104 total)', () => {
    const seionCount = KANA_SEION_ROWS.flatMap((r) => r.cells).filter(
      Boolean,
    ).length;
    const dakutenCount = KANA_DAKUTEN_ROWS.flatMap((r) => r.cells).filter(
      Boolean,
    ).length;
    const youonCount = KANA_YOUON_ROWS.flatMap((r) => r.cells).filter(
      Boolean,
    ).length;

    assert.equal(seionCount, 46);
    assert.equal(dakutenCount, 25);
    assert.equal(youonCount, 33);
    assert.equal(ALL_KANA_ENTRIES.length, 104);
  });

  it('has valid hiragana, katakana, romaji, and example fields on every Kana entry', () => {
    for (const entry of ALL_KANA_ENTRIES) {
      assert.ok(entry.hiragana.length > 0);
      assert.ok(entry.katakana.length > 0);
      assert.ok(entry.romaji.length > 0);
      assert.ok(entry.exampleJa.length > 0);
      assert.ok(entry.exampleId.length > 0);
    }
    assert.ok(KANA_SPECIAL_RULES.length >= 3);
  });
});

describe('jlptFoundationsData', () => {
  it('covers all 5 conjugation groups and has complete forms', () => {
    assert.equal(CONJUGATION_ENTRIES.length, 12);
    const groups = new Set(CONJUGATION_ENTRIES.map((e) => e.group));
    assert.ok(groups.has('godan'));
    assert.ok(groups.has('ichidan'));
    assert.ok(groups.has('irregular'));
    assert.ok(groups.has('i-adj'));
    assert.ok(groups.has('na-adj'));

    for (const entry of CONJUGATION_ENTRIES) {
      for (const value of Object.values(entry.forms)) {
        assert.ok(value.trim().length > 0, `Empty form in ${entry.id}`);
      }
    }
  });

  it('provides rich reference groups for Partikel, Counter, and Keigo', () => {
    assert.ok(PARTICLE_COMPARISON_GROUPS.length >= 6);
    assert.ok(COUNTER_GROUPS.length >= 6);
    assert.ok(KEIGO_TABLE.length >= 9);
  });

  it('has valid answer indices and non-empty explanations on all foundation quiz items', () => {
    const allQuizzes = [
      ...CONJUGATION_QUIZ,
      ...PARTICLE_QUIZ,
      ...COUNTER_QUIZ,
      ...KEIGO_QUIZ,
    ];
    assert.ok(allQuizzes.length >= 26);

    const seenIds = new Set<string>();
    for (const q of allQuizzes) {
      assert.ok(!seenIds.has(q.id), `Duplicate quiz id: ${q.id}`);
      seenIds.add(q.id);
      assert.ok(q.options.length >= 3, `Too few options on ${q.id}`);
      assert.ok(
        q.correctIndex >= 0 && q.correctIndex < q.options.length,
        `Invalid correctIndex on ${q.id}`,
      );
      assert.ok(q.explanationId.trim().length > 0);
    }
  });
});

describe('miniPracticeData', () => {
  const levels: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

  it('covers all JLPT levels N5–N1 for both Mini Dokkai and Mini Choukai', () => {
    for (const lvl of levels) {
      const dokkaiForLvl = MINI_DOKKAI_PASSAGES.filter((p) => p.level === lvl);
      const choukaiForLvl = MINI_CHOUKAI_DIALOGUES.filter(
        (d) => d.level === lvl,
      );
      assert.ok(
        dokkaiForLvl.length >= 2,
        `Expected >=2 Dokkai passages for ${lvl}`,
      );
      assert.ok(
        choukaiForLvl.length >= 1,
        `Expected >=1 Choukai dialogue for ${lvl}`,
      );
    }
  });

  it('validates all Mini Dokkai and Mini Choukai questions', () => {
    for (const passage of MINI_DOKKAI_PASSAGES) {
      assert.ok(passage.bodyJa.trim().length > 0);
      assert.ok(passage.translationId.trim().length > 0);
      assert.ok(passage.questions.length >= 1);
      for (const q of passage.questions) {
        assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
        assert.ok(q.explanationId.trim().length > 0);
      }
    }

    for (const dialogue of MINI_CHOUKAI_DIALOGUES) {
      assert.ok(dialogue.lines.length >= 3);
      assert.ok(dialogue.questions.length >= 1);
      for (const q of dialogue.questions) {
        assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
        assert.ok(q.explanationId.trim().length > 0);
      }
    }
  });
});

describe('materiPrefs extended tabs', () => {
  it('accepts kana, dokkai, and fondasi while rejecting legacy removed tabs', () => {
    assert.deepEqual(
      [...MATERI_TABS],
      ['kana', 'kanji', 'kosakata', 'bunpou', 'dokkai', 'fondasi'],
    );
    assert.equal(isValidMateriTab('kana'), true);
    assert.equal(isValidMateriTab('dokkai'), true);
    assert.equal(isValidMateriTab('fondasi'), true);
    assert.equal(isValidMateriTab('choukai'), false);
  });
});
