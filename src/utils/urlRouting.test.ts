import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAppUrlSearch,
  parseAppUrlRoute,
  resolveDocumentTitle,
} from './urlRouting';

test('parseAppUrlRoute parses valid tabs, learn sub-tabs, level, and arena view', () => {
  assert.deepEqual(parseAppUrlRoute(''), {});
  assert.deepEqual(parseAppUrlRoute('?tab=anki'), { tab: 'anki' });
  assert.deepEqual(parseAppUrlRoute('?tab=learn&sub=fondasi&level=n4'), {
    tab: 'learn',
    sub: 'fondasi',
    level: 'N4',
  });
  assert.deepEqual(parseAppUrlRoute('?sub=kana'), {
    tab: 'learn',
    sub: 'kana',
  });
  assert.deepEqual(parseAppUrlRoute('?view=challenges'), {
    tab: 'home',
    view: 'challenges',
  });
  assert.deepEqual(parseAppUrlRoute('?tab=invalid&sub=nope&level=N9'), {});
});

test('buildAppUrlSearch produces clean bookmarkable query strings', () => {
  assert.equal(buildAppUrlSearch({ tab: 'home' }), '');
  assert.equal(
    buildAppUrlSearch({ tab: 'home', view: 'challenges' }),
    '?tab=home&view=challenges',
  );
  assert.equal(
    buildAppUrlSearch({ tab: 'learn', sub: 'kana', level: 'N5' }),
    '?tab=learn&sub=kana',
  );
  assert.equal(
    buildAppUrlSearch({ tab: 'learn', sub: 'kanji', level: 'N3' }),
    '?tab=learn&sub=kanji&level=N3',
  );
  assert.equal(buildAppUrlSearch({ tab: 'tryout' }), '?tab=tryout');
});

test('resolveDocumentTitle returns readable Indonesian browser titles', () => {
  assert.equal(
    resolveDocumentTitle({ tab: 'learn', sub: 'kana' }),
    'Kana (Hiragana & Katakana) — UtamaGo!',
  );
  assert.equal(
    resolveDocumentTitle({ tab: 'learn', sub: 'bunpou', level: 'N4' }),
    'Materi Bunpou N4 — UtamaGo!',
  );
  assert.equal(
    resolveDocumentTitle({ tab: 'home', view: 'challenges' }),
    'Arena Tantangan — UtamaGo!',
  );
});
