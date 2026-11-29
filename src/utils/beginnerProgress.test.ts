import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANKI_MASTERED_INTERVAL_DAYS,
  computeStreakFromActiveDays,
  countChapterLearnedItems,
  createDefaultBeginnerProgress,
  getDaysSinceLastStudy,
  getTopWrongItems,
  isItemCountedAsLearned,
  markBeginnerItemStatus,
  recordBeginnerAnkiReview,
  recordBeginnerMiniQuizResult,
  resetBeginnerProgressMemoryCache,
  resolveChapterPathRecommendation,
  resolveItemStatus,
  sanitizeBeginnerProgress,
  shouldOfferFiveMinuteReturn,
} from './beginnerProgress';

test('resolveItemStatus resolves 5 statuses including Dikuasai at >=21 days interval', () => {
  const base = createDefaultBeginnerProgress('2026-11-29');
  base.item['kanji:U+4E00'] = 'dilihat';

  assert.equal(resolveItemStatus('kanji:U+4E8C', base), 'baru');
  assert.equal(resolveItemStatus('kanji:U+4E00', base), 'dilihat');
  assert.equal(
    resolveItemStatus('kanji:U+4E00', base, {
      reviewedLessonIds: new Set(['kanji:U+4E00']),
    }),
    'dipelajari',
  );
  assert.equal(
    resolveItemStatus('kanji:U+4E00', base, { inAnkiQueue: true }),
    'di_anki',
  );
  assert.equal(
    resolveItemStatus('kanji:U+4E00', base, {
      ankiIntervalDays: ANKI_MASTERED_INTERVAL_DAYS,
    }),
    'dikuasai',
  );
  assert.equal(isItemCountedAsLearned('dilihat'), false);
  assert.equal(isItemCountedAsLearned('dipelajari'), true);
  assert.equal(isItemCountedAsLearned('di_anki'), true);
  assert.equal(isItemCountedAsLearned('dikuasai'), true);
});

test('countChapterLearnedItems counts unified statuses consistently across tabs', () => {
  const base = createDefaultBeginnerProgress('2026-11-29');
  base.item['kanji:U+4E00'] = 'dilihat';
  base.item['kanji:U+4E8C'] = 'dipelajari';

  const count = countChapterLearnedItems(
    ['kanji:U+4E00', 'kanji:U+4E8C', 'kanji:U+4E09', 'kanji:U+56DB'],
    base,
    new Set(['kanji:U+4E09']),
    new Set(['U+56DB']),
  );
  assert.equal(count, 3);
});

test('shouldOfferFiveMinuteReturn triggers when user has been away for >=2 days', () => {
  const state = createDefaultBeginnerProgress('2026-11-29');
  state.streak.terakhirBelajar = '2026-11-27';
  assert.equal(getDaysSinceLastStudy(state, '2026-11-29'), 2);
  assert.equal(shouldOfferFiveMinuteReturn(state, '2026-11-29'), true);

  state.streak.terakhirBelajar = '2026-11-28';
  assert.equal(shouldOfferFiveMinuteReturn(state, '2026-11-29'), false);
});

test('computeStreakFromActiveDays calculates consecutive study days accurately', () => {
  assert.equal(
    computeStreakFromActiveDays(
      ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'],
      '2026-11-29',
    ),
    4,
  );
  assert.equal(
    computeStreakFromActiveDays(['2026-11-25', '2026-11-28'], '2026-11-29'),
    1,
  );
  assert.equal(
    computeStreakFromActiveDays(['2026-11-25'], '2026-11-29'),
    0,
  );
});

test('markBeginnerItemStatus, recordBeginnerAnkiReview, and recordBeginnerMiniQuizResult update single object cleanly', () => {
  resetBeginnerProgressMemoryCache();
  const s1 = markBeginnerItemStatus('kanji:U+4E00', 'dilihat', {
    kind: 'kanji',
    todayKey: '2026-11-29',
  });
  assert.equal(s1.item['kanji:U+4E00'], 'dilihat');
  assert.equal(s1.harian.kanjiBaru, 0);

  const s2 = markBeginnerItemStatus('kanji:U+4E00', 'dipelajari', {
    kind: 'kanji',
    todayKey: '2026-11-29',
  });
  assert.equal(s2.item['kanji:U+4E00'], 'dipelajari');
  assert.equal(s2.harian.kanjiBaru, 1);
  assert.equal(s2.streak.hariBeruntun, 1);

  const s3 = recordBeginnerAnkiReview({
    cardId: 'n5-0001',
    intervalDays: 25,
    todayKey: '2026-11-29',
  });
  assert.equal(s3.harian.reviewAnki, 1);
  assert.equal(s3.item['n5-0001'], 'dikuasai');

  const s4 = recordBeginnerMiniQuizResult({
    babKey: 'N5-bab-1',
    scorePercent: 80,
    passed: true,
    wrongItems: [
      { id: 'n5-0002', label: '学校', sublabel: 'Sekolah', tipe: 'kosakata' },
    ],
    todayKey: '2026-11-29',
  });
  assert.equal(s4.bab['N5-bab-1'].lulus, true);
  assert.equal(s4.bab['N5-bab-1'].skor, 80);
  assert.equal(getTopWrongItems(s4, 3)[0]?.id, 'n5-0002');
});

test('resolveChapterPathRecommendation guides Kanji -> Kosakata -> Bunpou -> Mini Kuis -> Bab berikutnya', () => {
  const base = createDefaultBeginnerProgress('2026-11-29');

  const r1 = resolveChapterPathRecommendation({
    level: 'N5',
    chapterCount: 4,
    kanjiChapterDone: () => false,
    kosakataChapterDone: () => false,
    bunpouChapterDone: () => false,
    progress: base,
  });
  assert.equal(r1.chapterNumber, 1);
  assert.equal(r1.nextStep, 'kanji');

  const r2 = resolveChapterPathRecommendation({
    level: 'N5',
    chapterCount: 4,
    kanjiChapterDone: (ch) => ch === 1,
    kosakataChapterDone: (ch) => ch === 1,
    bunpouChapterDone: (ch) => ch === 1,
    progress: base,
  });
  assert.equal(r2.chapterNumber, 1);
  assert.equal(r2.nextStep, 'quiz');

  base.bab['N5-bab-1'] = {
    skor: 85,
    lulus: true,
    percobaan: 1,
    terakhirDiubah: '2026-11-29',
  };
  const r3 = resolveChapterPathRecommendation({
    level: 'N5',
    chapterCount: 4,
    kanjiChapterDone: (ch) => ch === 1,
    kosakataChapterDone: (ch) => ch === 1,
    bunpouChapterDone: (ch) => ch === 1,
    progress: base,
  });
  assert.equal(r3.chapterNumber, 2);
  assert.equal(r3.nextStep, 'kanji');
});

test('sanitizeBeginnerProgress restores safe defaults for corrupted payloads', () => {
  const clean = sanitizeBeginnerProgress({ level: 'INVALID', targetHarian: 99 }, '2026-11-29');
  assert.equal(clean.level, 'N5');
  assert.equal(clean.targetHarian, 10);
});
