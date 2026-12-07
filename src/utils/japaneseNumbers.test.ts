import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertDateToJapanese,
  convertNumberToJapanese,
  convertTimeToJapanese,
} from './japaneseNumbers';

test('convertNumberToJapanese handles rendaku hundreds, thousands, man, and Yen', () => {
  assert.equal(convertNumberToJapanese(0).kana, 'ぜろ');
  assert.equal(convertNumberToJapanese(300).kana, 'さんびゃく');
  assert.equal(convertNumberToJapanese(600).kana, 'ろっぴゃく');
  assert.equal(convertNumberToJapanese(800).kana, 'はっぴゃく');
  assert.equal(convertNumberToJapanese(3000).kana, 'さんぜん');
  assert.equal(convertNumberToJapanese(8000).kana, 'はっせん');
  assert.equal(convertNumberToJapanese(10000).kana, 'いちまん');
  assert.equal(
    convertNumberToJapanese(150000, { asYen: true }).kana,
    'じゅうごまんえん',
  );
  assert.equal(
    convertNumberToJapanese(1280, { asYen: true }).romaji,
    'sen nihyaku hachijuu en',
  );
});

test('convertTimeToJapanese handles irregular hours and pun/fun minutes', () => {
  const t1 = convertTimeToJapanese(7, 30);
  assert.equal(t1.kana, 'ごぜん しちじ さんじゅっぷん');
  assert.equal(t1.romaji, 'gozen shichiji sanjuppun');

  const t2 = convertTimeToJapanese(16, 4);
  assert.equal(t2.kana, 'ごご よじ よんぷん');
  assert.equal(t2.romaji, 'gogo yoji yonpun');

  const t3 = convertTimeToJapanese(21, 15);
  assert.equal(t3.kana, 'ごご くじ じゅうごふん');
});

test('convertDateToJapanese handles irregular months and special dates', () => {
  const d1 = convertDateToJapanese(4, 1);
  assert.equal(d1.japanese, '4月1日');
  assert.equal(d1.kana, 'しがつ ついたち');
  assert.equal(d1.romaji, 'shigatsu tsuitachi');

  const d2 = convertDateToJapanese(9, 20);
  assert.equal(d2.kana, 'くがつ はつか');
  assert.equal(d2.romaji, 'kugatsu hatsuka');

  const d3 = convertDateToJapanese(12, 24);
  assert.equal(d3.kana, 'じゅうにがつ にじゅうよっか');
});
