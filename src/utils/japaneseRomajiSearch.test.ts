import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildJapaneseSearchVariants,
  isExactJapaneseVariantMatch,
  matchesJapaneseVariant,
  romajiToHiragana,
} from './japaneseRomajiSearch.ts';

test('romajiToHiragana converts standard Hepburn, sokuon, nasal n, and loanwords cleanly', () => {
  assert.equal(romajiToHiragana('tesuto'), 'てすと');
  assert.equal(romajiToHiragana('taberu'), 'たべる');
  assert.equal(romajiToHiragana('gakkou'), 'がっこう');
  assert.equal(romajiToHiragana('shinkansen'), 'しんかんせん');
  assert.equal(romajiToHiragana('matcha'), 'まっちゃ');
  assert.equal(romajiToHiragana('shimbun'), 'しんぶん');
  assert.equal(romajiToHiragana('teiru'), 'ている');
  assert.equal(romajiToHiragana('tame ni'), 'ために');
  assert.equal(romajiToHiragana('ko-hi-'), 'こーひー');
  // Non-romaji Indonesian/English strings return null so they do not generate broken kana
  assert.equal(romajiToHiragana('test'), null);
  assert.equal(romajiToHiragana('sekolah'), null);
});

test('buildJapaneseSearchVariants expands romaji "tesuto" to both てすと and テスト', () => {
  const v = buildJapaneseSearchVariants('tesuto');
  assert.equal(v.isRomajiQuery, true);
  assert.equal(v.hiragana, 'てすと');
  assert.equal(v.katakana, 'テスト');

  assert.equal(matchesJapaneseVariant('テスト', v), true);
  assert.equal(matchesJapaneseVariant('てすと', v), true);
  assert.equal(isExactJapaneseVariantMatch('テスト', v), true);
  assert.equal(isExactJapaneseVariantMatch('てすと', v), true);
});

test('buildJapaneseSearchVariants expands long-vowel romaji to katakana chōonpu (ラーメン, コーヒー)', () => {
  const ramen = buildJapaneseSearchVariants('raamen');
  assert.equal(ramen.hiragana, 'らあめん');
  assert.equal(ramen.katakanaLong, 'ラーメン');
  assert.equal(matchesJapaneseVariant('ラーメン', ramen), true);
  assert.equal(isExactJapaneseVariantMatch('ラーメン', ramen), true);

  const coffee = buildJapaneseSearchVariants('koohii');
  assert.equal(coffee.katakanaLong, 'コーヒー');
  assert.equal(matchesJapaneseVariant('コーヒー', coffee), true);
});

test('buildJapaneseSearchVariants matches hiragana <-> katakana bidirectionally', () => {
  const fromHira = buildJapaneseSearchVariants('てすと');
  assert.equal(fromHira.katakana, 'テスト');
  assert.equal(matchesJapaneseVariant('テスト', fromHira), true);

  const fromKata = buildJapaneseSearchVariants('テスト');
  assert.equal(fromKata.hiragana, 'てすと');
  assert.equal(matchesJapaneseVariant('てすと', fromKata), true);
});
