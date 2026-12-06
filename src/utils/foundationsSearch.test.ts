import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAllFoundationSearchItems,
  searchFoundations,
} from './foundationsSearch';

test('getAllFoundationSearchItems indexes Kana, Konjugasi, Partikel, Counter, and Keigo', () => {
  const all = getAllFoundationSearchItems();
  const kinds = new Set(all.map((item) => item.kind));
  assert.ok(kinds.has('kana'));
  assert.ok(kinds.has('konjugasi'));
  assert.ok(kinds.has('partikel'));
  assert.ok(kinds.has('counter'));
  assert.ok(kinds.has('keigo'));
  assert.ok(all.length > 100);
});

test('searchFoundations finds exact Kana by romaji and Hiragana/Katakana', () => {
  const byRomaji = searchFoundations('shi');
  assert.ok(byRomaji.length > 0);
  assert.equal(byRomaji[0].kind, 'kana');
  assert.equal(byRomaji[0].reading, 'shi');

  const byChar = searchFoundations('シ');
  assert.ok(byChar.length > 0);
  assert.equal(byChar[0].kind, 'kana');
  assert.ok(byChar[0].title.includes('シ'));
});

test('searchFoundations finds Partikel, Konjugasi, Counter, and Keigo with everyday Indonesian queries', () => {
  const partikelRes = searchFoundations('partikel ni');
  assert.ok(partikelRes.some((item) => item.kind === 'partikel' && item.title.includes('に')));

  const teFormRes = searchFoundations('bentuk te');
  assert.ok(teFormRes.some((item) => item.kind === 'konjugasi'));

  const keigoRes = searchFoundations('keigo');
  assert.ok(keigoRes.some((item) => item.kind === 'keigo'));

  const dateRes = searchFoundations('tanggal 20');
  assert.ok(
    dateRes.some(
      (item) =>
        item.kind === 'counter' &&
        item.details.some((d) => d.value.includes('はつか')),
    ),
  );
});
