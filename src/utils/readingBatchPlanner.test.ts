import assert from 'node:assert/strict';
import test from 'node:test';
import type { JapaneseNewsItem } from './japaneseNewsFeed';
import {
  READING_ARTICLES_PER_DAY,
  READING_CYCLE_DAYS,
  READING_CYCLE_MS,
  READING_TARGET_PER_LEVEL,
  analyzeJapaneseReadability,
  classifyArticleLevelHeuristic,
  isReadingBatchFresh,
  planLevelRebalancing,
} from './readingBatchPlanner';

function makeMockArticle(
  id: string,
  sourceId: JapaneseNewsItem['sourceId'],
  plainBody: string,
  hasFurigana = sourceId === 'yasashii',
  publishedAtIso = '2026-12-08T00:00:00.000Z',
): JapaneseNewsItem {
  return {
    id,
    sourceId,
    titlePlain: `記事 ${id}`,
    titleSegments: [{ text: `記事 ${id}` }],
    publisher: sourceId,
    publishedAtIso,
    publishedLabelId: '8 Des 2026',
    articleUrl: `https://example.com/${id}`,
    blocks: [{ kind: 'p', segments: [{ text: plainBody }], plainText: plainBody }],
    plainBody,
    hasFullBodyInFeed: true,
    hasFurigana,
  };
}

test('3-day reading formula computes 6 articles per JLPT level (2/day x 3 days)', () => {
  assert.equal(READING_CYCLE_DAYS, 3);
  assert.equal(READING_ARTICLES_PER_DAY, 2);
  assert.equal(READING_TARGET_PER_LEVEL, 6);
  assert.equal(READING_CYCLE_MS, 72 * 60 * 60 * 1000);
});

test('isReadingBatchFresh stays valid for 72 hours and expires after 3 days', () => {
  const start = Date.parse('2026-12-08T00:00:00.000Z');
  assert.equal(
    isReadingBatchFresh('2026-12-08T00:00:00.000Z', start + 71 * 3600 * 1000),
    true,
  );
  assert.equal(
    isReadingBatchFresh('2026-12-08T00:00:00.000Z', start + 72 * 3600 * 1000),
    false,
  );
  assert.equal(isReadingBatchFresh('invalid-date', start), false);
});

test('analyzeJapaneseReadability and heuristic classifier separate easy vs advanced articles', () => {
  const easyText =
    'きょうはてんきがいいです。こうえんにいきました。ともだちとごはんをたべました。とてもたのしかったです。';
  const easyMetrics = analyzeJapaneseReadability(easyText);
  assert.ok(easyMetrics.kanjiRatio < 0.05);
  assert.equal(
    classifyArticleLevelHeuristic({
      sourceId: 'yasashii',
      plainBody: easyText,
      hasFurigana: true,
    }),
    'N5',
  );

  const hardSentence =
    '国際連合安全保障理事会の緊急会合において、各国代表は地政学的緊張緩和に向けた外交的枠組みの再構築と経済制裁措置の実効性について激しい議論を展開した。';
  const hardText = Array.from({ length: 20 }, () => hardSentence).join('\n');
  const hardMetrics = analyzeJapaneseReadability(hardText);
  assert.ok(hardMetrics.kanjiRatio > 0.35);
  assert.equal(
    classifyArticleLevelHeuristic({
      sourceId: 'bbc-ja',
      plainBody: hardText,
      hasFurigana: false,
    }),
    'N1',
  );
});

test('planLevelRebalancing caps full levels and picks closest-level donors for scarce levels', () => {
  const candidates = [
    // Only 2 N5 articles, 10 N4 articles, 4 N3 articles, 8 N2 articles, 1 N1 article
    ...Array.from({ length: 2 }, (_, i) => ({
      item: makeMockArticle(`n5-${i}`, 'yasashii', 'やさしい文です。'.repeat(10)),
      level: 'N5' as const,
    })),
    ...Array.from({ length: 10 }, (_, i) => ({
      item: makeMockArticle(`n4-${i}`, 'yasashii', '日本のニュースです。'.repeat(25)),
      level: 'N4' as const,
    })),
    ...Array.from({ length: 4 }, (_, i) => ({
      item: makeMockArticle(`n3-${i}`, 'nippon-ja', '日本社会の変化について。'.repeat(30), false),
      level: 'N3' as const,
    })),
    ...Array.from({ length: 8 }, (_, i) => ({
      item: makeMockArticle(`n2-${i}`, 'bbc-ja', '経済政策の課題が議論されている。'.repeat(40), false),
      level: 'N2' as const,
    })),
    {
      item: makeMockArticle('n1-0', 'bbc-ja', '外交戦略の再編に関する分析。'.repeat(60), false),
      level: 'N1' as const,
    },
  ];

  const plan = planLevelRebalancing(candidates, 6);

  assert.equal(plan.buckets.N5.length, 2);
  assert.equal(plan.buckets.N4.length, 6);
  assert.equal(plan.buckets.N3.length, 4);
  assert.equal(plan.buckets.N2.length, 6);
  assert.equal(plan.buckets.N1.length, 1);

  const n5Donors = plan.donorPlans.filter((p) => p.targetLevel === 'N5');
  const n3Donors = plan.donorPlans.filter((p) => p.targetLevel === 'N3');
  const n1Donors = plan.donorPlans.filter((p) => p.targetLevel === 'N1');

  assert.equal(n5Donors.length, 4);
  assert.equal(n3Donors.length, 2);
  assert.equal(n1Donors.length, 5);
  // N5 should pull its donors first from N4 surplus (distance 1)
  assert.ok(n5Donors.every((d) => d.donorLevel === 'N4'));
  // N1 should prefer N2 donors first (distance 1)
  assert.equal(n1Donors[0].donorLevel, 'N2');
});

test('Yasashii articles with heavy kanji or long bodies classify as N4/N3 instead of N5, and N5 donors avoid heavy politics', () => {
  const heavyPolitics =
    '政治資金パーティーの収入をめぐり、国会の委員会で厳しい追及が続いている。与党幹部は説明責任を果たす考えを示したが、野党側は関係者の証人喚問と法改正を強く求めている。'.repeat(
      4,
    );
  assert.notEqual(
    classifyArticleLevelHeuristic({
      sourceId: 'yasashii',
      plainBody: heavyPolitics,
      hasFurigana: true,
    }),
    'N5',
  );

  const politicalArticle = makeMockArticle('pol-1', 'yasashii', heavyPolitics);
  politicalArticle.titlePlain = '政治資金問題で国会が紛糾';
  const everydayArticle = makeMockArticle(
    'day-1',
    'yasashii',
    '春になって公園の桜が咲きました。週末に家族とお弁当を食べて楽しみました。'.repeat(4),
  );
  everydayArticle.titlePlain = '公園の桜が満開に、家族連れでにぎわう';

  const plan = planLevelRebalancing(
    [
      { item: politicalArticle, level: 'N4' },
      { item: everydayArticle, level: 'N4' },
    ],
    1,
  );
  const n5Donor = plan.donorPlans.find((d) => d.targetLevel === 'N5');
  assert.ok(n5Donor);
  assert.equal(n5Donor.donor.id, 'day-1');
});

