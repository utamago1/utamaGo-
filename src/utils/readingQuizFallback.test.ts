import assert from 'node:assert/strict';
import test from 'node:test';
import type { CuratedReadingArticle } from './readingBatchPlanner';
import {
  buildLocalArticleStudyPack,
  findBundledStudyPack,
  loadBundledReadingBatch,
} from './readingQuizFallback';
import { parseInlineFuriganaToSegments } from './readingVocabMatcher';

test('loads all 5 JLPT levels from bundled reading batch and resolves all 30 curated quiz packs in ID and EN', async () => {
  for (const level of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) {
    const batch = await loadBundledReadingBatch(level);
    assert.ok(batch, `Expected bundled batch for ${level}`);
    assert.equal(batch.items.length, 6);

    for (const item of batch.items) {
      for (const lang of ['id', 'en'] as const) {
        const pack = await findBundledStudyPack(item, level, lang);
        assert.ok(pack, `Expected quiz pack for ${item.id} (${level}/${lang})`);
        assert.equal(pack.questions.length, 3);
        for (const q of pack.questions) {
          assert.equal(q.options.length, 4);
          assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
        }
      }
    }
  }
});

test('ensures all bundled N5 and N4 reading passages are adapted with 100% furigana and appropriate length', async () => {
  const kanjiRegex = /[\u4E00-\u9FFF]/;

  for (const level of ['N5', 'N4'] as const) {
    const batch = await loadBundledReadingBatch(level);
    assert.ok(batch, `Expected bundled batch for ${level}`);

    const maxChars = level === 'N5' ? 230 : 340;
    for (const item of batch.items) {
      assert.equal(
        item.hasFurigana,
        true,
        `${level} article ${item.id} must have furigana enabled`,
      );
      assert.equal(
        item.isAdapted,
        true,
        `${level} article ${item.id} must be adapted for ${level}`,
      );
      const compactBodyLen = item.plainBody.replace(/\s+/g, '').length;
      assert.ok(
        compactBodyLen <= maxChars,
        `${level} article ${item.id} is too long (${compactBodyLen} > ${maxChars} chars)`,
      );

      for (const seg of item.titleSegments) {
        if (kanjiRegex.test(seg.text)) {
          assert.ok(
            seg.reading && seg.reading.trim().length > 0,
            `${level} article ${item.id} title has unannotated kanji: ${seg.text}`,
          );
        }
      }
      for (const block of item.blocks) {
        for (const seg of block.segments) {
          if (kanjiRegex.test(seg.text)) {
            assert.ok(
              seg.reading && seg.reading.trim().length > 0,
              `${level} article ${item.id} body has unannotated kanji: ${seg.text}`,
            );
          }
        }
      }
    }
  }
});

test('matches bundled study packs by cycle-prefixed ID or normalized article title', async () => {
  const batch = await loadBundledReadingBatch('N5');
  assert.ok(batch);
  const first = batch.items[0];

  const byPrefixedId = await findBundledStudyPack(
    {
      id: `cycle-2026-12-09-${first.id}`,
      assignedLevel: 'N5',
      titlePlain: 'Different title',
    },
    'N5',
    'id',
  );
  assert.ok(byPrefixedId);
  assert.equal(byPrefixedId.questions.length, 3);

  const byTitle = await findBundledStudyPack(
    {
      id: 'fresh-rss-999999',
      assignedLevel: 'N5',
      titlePlain: first.titlePlain,
    },
    'N5',
    'id',
  );
  assert.ok(byTitle);
  assert.equal(byTitle.questions.length, 3);
});

test('builds a valid 3-question deterministic Japanese comprehension pack for unseen live articles', async () => {
  const unseenArticle: CuratedReadingArticle = {
    id: 'unseen-live-article-001',
    sourceId: 'yasashii',
    titlePlain: '新しい公園が駅の前につくられました',
    titleSegments: [{ text: '新しい公園が駅の前につくられました' }],
    excerptPlain: '市民が集まる新しい公園が完成しました。',
    publisher: '朝日新聞',
    publishedAtIso: '2026-12-10T00:00:00Z',
    publishedLabelId: '10 Des',
    articleUrl: 'https://yasashii.asahi.com/articles/unseen001',
    blocks: [
      {
        kind: 'p',
        segments: [
          {
            text: '先週、大きな駅の前に新しい公園がつくられました。毎日たくさんの家族が散歩を楽しんでいます。',
          },
        ],
        plainText:
          '先週、大きな駅の前に新しい公園がつくられました。毎日たくさんの家族が散歩を楽しんでいます。',
      },
      {
        kind: 'p',
        segments: [
          {
            text: '公園の中には図書館やカフェもあって、雨の日でもゆっくり本を読むことができます。',
          },
        ],
        plainText:
          '公園の中には図書館やカフェもあって、雨の日でもゆっくり本を読むことができます。',
      },
    ],
    plainBody:
      '先週、大きな駅の前に新しい公園がつくられました。毎日たくさんの家族が散歩を楽しんでいます。公園の中には図書館やカフェもあって、雨の日でもゆっくり本を読むことができます。',
    hasFullBodyInFeed: true,
    hasFurigana: false,
    assignedLevel: 'N5',
    originalLevel: 'N5',
    isAdapted: false,
    estimatedMinutes: 2,
    kanjiRatio: 0.25,
    outlierVocab: ['公園', '図書館'],
  };

  const pack = await buildLocalArticleStudyPack({
    item: unseenArticle,
    siblingItems: [],
    dictionaryEntries: [
      {
        id: 'k1',
        kata: '公園',
        baca: 'こうえん',
        arti: 'taman',
        level: 'N5',
        jenis: 'kata benda',
      },
      {
        id: 'k2',
        kata: '図書館',
        baca: 'としょかん',
        arti: 'perpustakaan',
        level: 'N5',
        jenis: 'kata benda',
      },
      {
        id: 'k3',
        kata: '病院',
        baca: 'びょういん',
        arti: 'rumah sakit',
        level: 'N5',
        jenis: 'kata benda',
      },
      {
        id: 'k4',
        kata: '学校',
        baca: 'がっこう',
        arti: 'sekolah',
        level: 'N5',
        jenis: 'kata benda',
      },
      {
        id: 'k5',
        kata: '銀行',
        baca: 'ぎんこう',
        arti: 'bank',
        level: 'N5',
        jenis: 'kata benda',
      },
    ],
    level: 'N5',
    lang: 'id',
  });

  assert.equal(pack.questions.length, 3);
  assert.ok(pack.keyVocab.length >= 2);
  for (const q of pack.questions) {
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.questionJa.length > 5);
    assert.ok(q.explanation.length > 5);
  }
});

test('ensures all bundled N5 and N4 quiz questions and options use Kanji with 100% furigana above every Kanji', async () => {
  const kanjiRegex = /[\u4E00-\u9FFF]/;

  for (const level of ['N5', 'N4'] as const) {
    const batch = await loadBundledReadingBatch(level);
    assert.ok(batch, `Expected bundled batch for ${level}`);

    for (const item of batch.items) {
      for (const lang of ['id', 'en'] as const) {
        const pack = await findBundledStudyPack(item, level, lang);
        assert.ok(pack, `Expected quiz pack for ${item.id} (${level}/${lang})`);

        for (const [qIdx, q] of pack.questions.entries()) {
          const qSegments = parseInlineFuriganaToSegments(q.questionJa);
          assert.ok(
            qSegments.some((s) => kanjiRegex.test(s.text)),
            `${level}/${lang} ${item.id} Q${qIdx + 1} should include Kanji with furigana: ${q.questionJa}`,
          );
          for (const seg of qSegments) {
            if (kanjiRegex.test(seg.text)) {
              assert.ok(
                seg.reading && seg.reading.trim().length > 0,
                `${level}/${lang} ${item.id} Q${qIdx + 1} has unannotated Kanji "${seg.text}" in "${q.questionJa}"`,
              );
            }
          }

          for (const [optIdx, opt] of q.options.entries()) {
            const optSegments = parseInlineFuriganaToSegments(opt);
            for (const seg of optSegments) {
              if (kanjiRegex.test(seg.text)) {
                assert.ok(
                  seg.reading && seg.reading.trim().length > 0,
                  `${level}/${lang} ${item.id} Q${qIdx + 1} opt ${optIdx + 1} has unannotated Kanji "${seg.text}" in "${opt}"`,
                );
              }
            }
          }
        }
      }
    }
  }
});
