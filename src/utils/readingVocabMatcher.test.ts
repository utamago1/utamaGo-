import assert from 'node:assert/strict';
import test from 'node:test';
import {
  annotatePlainJapaneseWithFurigana,
  buildAlignedRubySegments,
  buildReadingVocabLookup,
  collectArticleRubyReadings,
  enrichSegmentsWithFurigana,
  extractContextSentence,
  parseInlineFuriganaToSegments,
  tokenizeInteractiveRubySegments,
} from './readingVocabMatcher.ts';
import type { KosakataEntry } from './kosakataData.ts';

const SAMPLE_DICT: KosakataEntry[] = [
  {
    id: 'n5-1',
    kata: '食べる',
    baca: 'たべる',
    arti: 'makan',
    jenis: 'Kata kerja',
    level: 'N5',
  },
  {
    id: 'n4-1',
    kata: '発表',
    baca: 'はっぴょう',
    arti: 'pengumuman; presentasi',
    jenis: 'Kata benda',
    level: 'N4',
  },
  {
    id: 'n3-1',
    kata: '環境',
    baca: 'かんきょう',
    arti: 'lingkungan',
    jenis: 'Kata benda',
    level: 'N3',
  },
  {
    id: 'n3-2',
    kata: '環境問題',
    baca: 'かんきょうもんだい',
    arti: 'masalah lingkungan',
    jenis: 'Kata benda',
    level: 'N3',
  },
];

test('buildAlignedRubySegments separates trailing okurigana cleanly', () => {
  assert.deepEqual(buildAlignedRubySegments('食べる', 'たべる'), [
    { text: '食', reading: 'た' },
    { text: 'べる' },
  ]);
  assert.deepEqual(buildAlignedRubySegments('お知らせ', 'おしらせ'), [
    { text: 'お' },
    { text: '知', reading: 'し' },
    { text: 'らせ' },
  ]);
});

test('enrichSegmentsWithFurigana backfills missing Kanji readings for N5/N4', () => {
  const lookup = buildReadingVocabLookup({
    selectedLevel: 'N5',
    dictionaryEntries: SAMPLE_DICT,
  });

  const enriched = enrichSegmentsWithFurigana(
    [{ text: '今日、発表を聞いて食べる。' }],
    lookup,
  );

  assert.ok(enriched.some((s) => s.text === '発表' && s.reading === 'はっぴょう'));
  assert.ok(enriched.some((s) => s.text === '食' && s.reading === 'た'));
});

test('tokenizeInteractiveRubySegments prefers longest match and preserves ruby tags', () => {
  const lookup = buildReadingVocabLookup({
    selectedLevel: 'N4',
    dictionaryEntries: SAMPLE_DICT,
    keyVocab: [
      { ja: '発表', reading: 'はっぴょう', meaning: 'pengumuman resmi' },
    ],
  });

  const tokens = tokenizeInteractiveRubySegments(
    [
      { text: '環境問題', reading: 'かんきょうもんだい' },
      { text: 'について' },
      { text: '発表', reading: 'はっぴょう' },
      { text: 'しました。' },
    ],
    lookup,
  );

  const vocabTokens = tokens.filter((t) => t.kind === 'vocab');
  assert.equal(vocabTokens.length, 2);
  assert.equal(vocabTokens[0].word, '環境問題');
  assert.equal(vocabTokens[0].entry.meaning, 'masalah lingkungan');
  assert.equal(vocabTokens[0].segments[0].reading, 'かんきょうもんだい');

  // keyVocab contextual meaning overrides dictionary meaning
  assert.equal(vocabTokens[1].word, '発表');
  assert.equal(vocabTokens[1].entry.source, 'key_vocab');
  assert.equal(vocabTokens[1].entry.meaning, 'pengumuman resmi');
});

test('tokenizeInteractiveRubySegments makes unknown Kanji compounds clickable too', () => {
  const lookup = buildReadingVocabLookup({
    selectedLevel: 'N4',
    dictionaryEntries: SAMPLE_DICT,
  });

  const tokens = tokenizeInteractiveRubySegments(
    [{ text: '琵琶湖', reading: 'びわこ' }, { text: 'へ行きます。' }],
    lookup,
  );

  const vocabTokens = tokens.filter((t) => t.kind === 'vocab');
  assert.equal(vocabTokens.length, 1);
  assert.equal(vocabTokens[0].word, '琵琶湖');
  assert.equal(vocabTokens[0].entry.reading, 'びわこ');
  assert.equal(vocabTokens[0].entry.source, 'kanji_token');
  assert.equal(vocabTokens[0].entry.isDifficult, true);
});

test('annotatePlainJapaneseWithFurigana annotates quiz text using article readings', () => {
  const articleReadings = collectArticleRubyReadings(
    [{ text: '琵琶湖', reading: 'びわこ' }, { text: 'のニュース' }],
    [],
  );
  const lookup = buildReadingVocabLookup({
    selectedLevel: 'N5',
    dictionaryEntries: SAMPLE_DICT,
    articleReadings,
  });

  const annotated = annotatePlainJapaneseWithFurigana(
    '琵琶湖について発表しましたか。',
    lookup,
  );
  assert.ok(annotated.some((s) => s.text === '琵琶湖' && s.reading === 'びわこ'));
  assert.ok(annotated.some((s) => s.text === '発表' && s.reading === 'はっぴょう'));
});

test('extractContextSentence extracts exact sentence containing the tapped word', () => {
  const para = '昨日は雨でした。今日、環境問題について発表しました。明日も続きます。';
  assert.equal(
    extractContextSentence(para, '環境問題'),
    '今日、環境問題について発表しました。',
  );
});

test('parseInlineFuriganaToSegments converts inline furigana and ruby tags into above-kanji segments', () => {
  const fullWidth = parseInlineFuriganaToSegments(
    '学校（がっこう）で 買(か)いました。',
  );
  assert.deepEqual(fullWidth, [
    { text: '学校', reading: 'がっこう' },
    { text: 'で ' },
    { text: '買', reading: 'か' },
    { text: 'いました。' },
  ]);

  const htmlRuby = parseInlineFuriganaToSegments(
    '<ruby>新聞<rt>しんぶん</rt></ruby>と大会（たいかい）（FIFA）です。',
  );
  assert.deepEqual(htmlRuby, [
    { text: '新聞', reading: 'しんぶん' },
    { text: 'と' },
    { text: '大会', reading: 'たいかい' },
    { text: '（FIFA）です。' },
  ]);
});

test('annotatePlainJapaneseWithFurigana combines inline furigana with dictionary lookup', () => {
  const lookup = buildReadingVocabLookup({
    selectedLevel: 'N5',
    dictionaryEntries: SAMPLE_DICT,
  });

  const segments = annotatePlainJapaneseWithFurigana(
    '学校（がっこう）で発表します。',
    lookup,
  );
  assert.ok(segments.some((s) => s.text === '学校' && s.reading === 'がっこう'));
  assert.ok(segments.some((s) => s.text === '発表' && s.reading === 'はっぴょう'));
});
