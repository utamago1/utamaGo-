import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSimilarKanjiFor,
  SIMILAR_KANJI_GROUPS,
} from '../data/similarKanji';

test('getSimilarKanjiFor returns curated look-alike pairs excluding the queried Kanji', () => {
  const res = getSimilarKanjiFor('日');
  assert.ok(res);
  assert.ok(res.tipId.length > 0);
  assert.ok(res.currentCueId.length > 0);
  assert.equal(
    res.others.some((m) => m.kanji === '日'),
    false,
  );
  assert.equal(
    res.others.some((m) => m.kanji === '目'),
    true,
  );
  assert.equal(
    res.others.some((m) => m.kanji === '白'),
    true,
  );
});

test('getSimilarKanjiFor works symmetrically for classic pairs like 未/末 and 待/持', () => {
  const mi = getSimilarKanjiFor('未');
  const matsu = getSimilarKanjiFor('末');
  assert.ok(mi && matsu);
  assert.equal(mi.others[0].kanji, '末');
  assert.equal(matsu.others[0].kanji, '未');

  const matsuWait = getSimilarKanjiFor('待');
  assert.ok(matsuWait);
  assert.equal(
    matsuWait.others.some((m) => m.kanji === '持'),
    true,
  );
});

test('SIMILAR_KANJI_GROUPS all have >= 2 unique members and valid Indonesian tips', () => {
  assert.ok(SIMILAR_KANJI_GROUPS.length >= 40);
  for (const group of SIMILAR_KANJI_GROUPS) {
    assert.ok(group.tipId.trim().length > 5);
    assert.ok(group.members.length >= 2);
    const seen = new Set<string>();
    for (const m of group.members) {
      assert.equal(m.kanji.length, 1);
      assert.ok(m.meaningId.trim().length > 0);
      assert.ok(m.cueId.trim().length > 0);
      assert.equal(seen.has(m.kanji), false);
      seen.add(m.kanji);
    }
  }
});

test('getSimilarKanjiFor returns null for empty or unindexed characters', () => {
  assert.equal(getSimilarKanjiFor(''), null);
  assert.equal(getSimilarKanjiFor('鬱'), null);
});
