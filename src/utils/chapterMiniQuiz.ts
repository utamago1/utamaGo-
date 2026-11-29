import type { JlptLevel } from '../data/utamagoContent';
import type { BunpouN2Item } from './bunpouN2Parser';
import { getKanjiDisplayMeaning, kanaToRomaji, type KanjiEntry } from './kanjiData';
import type { KosakataEntry } from './kosakataData';

export const MINI_QUIZ_PASS_PERCENT = 70;

export interface ChapterMiniQuizQuestion {
  id: string;
  itemId: string;
  tipe: 'kanji' | 'kosakata' | 'bunpou';
  promptLabel: string;
  promptMain: string;
  promptReading?: string;
  promptRomaji?: string;
  options: string[];
  correctAnswer: string;
  itemLabel: string;
  itemSublabel: string;
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  let state = deterministicHash(seed) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickUniqueDistractors(
  correct: string,
  pool: readonly string[],
  seed: string,
  count = 3,
): string[] {
  const normCorrect = correct.trim().toLowerCase();
  const candidates: string[] = [];
  const seen = new Set<string>([normCorrect]);

  for (const raw of pool) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push(cleaned);
  }

  return deterministicShuffle(candidates, seed).slice(0, count);
}

/**
 * Builds 5–10 authentic multiple-choice questions strictly from real Kanji,
 * Kosakata, and Bunpou data in the chapter (never fabricates entries).
 */
export function buildChapterMiniQuiz(params: {
  level: JlptLevel;
  chapterNumber: number;
  kanjiChapterItems: readonly KanjiEntry[];
  kosakataChapterItems: readonly KosakataEntry[];
  bunpouChapterItems: readonly BunpouN2Item[];
  allKanjiPool: readonly KanjiEntry[];
  allKosakataPool: readonly KosakataEntry[];
  allBunpouPool: readonly BunpouN2Item[];
  maxQuestions?: number;
}): ChapterMiniQuizQuestion[] {
  const targetMax = Math.max(5, Math.min(10, params.maxQuestions ?? 8));
  const seedBase = `${params.level}-ch${params.chapterNumber}`;
  const questions: ChapterMiniQuizQuestion[] = [];

  // 1. Up to 3 Kanji questions
  const kanjiMeaningPool = (
    params.allKanjiPool.length > 0 ? params.allKanjiPool : params.kanjiChapterItems
  ).map((k) => getKanjiDisplayMeaning(k));

  const kanjiCandidates = deterministicShuffle(
    params.kanjiChapterItems,
    `${seedBase}-kanji`,
  );
  for (const k of kanjiCandidates) {
    if (questions.length >= 3) break;
    const meaning = getKanjiDisplayMeaning(k);
    if (!meaning || meaning === '—') continue;
    const distractors = pickUniqueDistractors(
      meaning,
      kanjiMeaningPool,
      `${seedBase}-kd-${k.id}`,
      3,
    );
    if (distractors.length < 3) continue;
    const reading = [...k.kunyomi, ...k.onyomi].slice(0, 2).join(' · ');
    questions.push({
      id: `q-kanji-${k.id}`,
      itemId: `kanji:${k.id}`,
      tipe: 'kanji',
      promptLabel: 'Apa arti kanji ini?',
      promptMain: k.kanji,
      promptReading: reading || undefined,
      promptRomaji: reading ? kanaToRomaji(reading.split(' · ')[0]) : undefined,
      options: deterministicShuffle(
        [meaning, ...distractors],
        `${seedBase}-ko-${k.id}`,
      ),
      correctAnswer: meaning,
      itemLabel: k.kanji,
      itemSublabel: meaning,
    });
  }

  // 2. Up to 3 Kosakata questions (or more if Kanji/Bunpou is sparse)
  const vocabMeaningPool = (
    params.allKosakataPool.length > 0
      ? params.allKosakataPool
      : params.kosakataChapterItems
  ).map((v) => v.arti);

  const vocabCandidates = deterministicShuffle(
    params.kosakataChapterItems,
    `${seedBase}-vocab`,
  );
  const vocabGoal =
    params.bunpouChapterItems.length > 0 ? Math.min(targetMax - 2, 6) : targetMax;

  for (const v of vocabCandidates) {
    if (questions.length >= vocabGoal) break;
    const meaning = v.arti.trim();
    if (!meaning) continue;
    const distractors = pickUniqueDistractors(
      meaning,
      vocabMeaningPool,
      `${seedBase}-vd-${v.id}`,
      3,
    );
    if (distractors.length < 3) continue;
    questions.push({
      id: `q-vocab-${v.id}`,
      itemId: `kosakata:${v.id}`,
      tipe: 'kosakata',
      promptLabel: 'Apa arti kosakata ini?',
      promptMain: v.kata,
      promptReading: v.baca !== v.kata ? v.baca : undefined,
      promptRomaji: kanaToRomaji(v.baca),
      options: deterministicShuffle(
        [meaning, ...distractors],
        `${seedBase}-vo-${v.id}`,
      ),
      correctAnswer: meaning,
      itemLabel: v.kata,
      itemSublabel: meaning,
    });
  }

  // 3. Up to 2 Bunpou questions
  const bunpouMeaningPool = (
    params.allBunpouPool.length > 0
      ? params.allBunpouPool
      : params.bunpouChapterItems
  ).map((b) => b.meaning);

  const bunpouCandidates = deterministicShuffle(
    params.bunpouChapterItems,
    `${seedBase}-bunpou`,
  );
  for (const b of bunpouCandidates) {
    if (questions.length >= targetMax) break;
    const meaning = b.meaning.trim();
    if (!meaning) continue;
    const distractors = pickUniqueDistractors(
      meaning,
      bunpouMeaningPool,
      `${seedBase}-bd-${b.id}`,
      3,
    );
    if (distractors.length < 3) continue;
    questions.push({
      id: `q-bunpou-${b.id}`,
      itemId: b.id,
      tipe: 'bunpou',
      promptLabel: 'Apa arti pola bunpou ini?',
      promptMain: b.pattern,
      options: deterministicShuffle(
        [meaning, ...distractors],
        `${seedBase}-bo-${b.id}`,
      ),
      correctAnswer: meaning,
      itemLabel: b.pattern,
      itemSublabel: meaning,
    });
  }

  // 4. Fill remaining slots up to targetMax from vocab or kanji if still < targetMax
  for (const v of vocabCandidates) {
    if (questions.length >= targetMax) break;
    if (questions.some((q) => q.itemId === `kosakata:${v.id}`)) continue;
    const meaning = v.arti.trim();
    if (!meaning) continue;
    const distractors = pickUniqueDistractors(
      meaning,
      vocabMeaningPool,
      `${seedBase}-vf-${v.id}`,
      3,
    );
    if (distractors.length < 3) continue;
    questions.push({
      id: `q-vocab-${v.id}`,
      itemId: `kosakata:${v.id}`,
      tipe: 'kosakata',
      promptLabel: 'Apa arti kosakata ini?',
      promptMain: v.kata,
      promptReading: v.baca !== v.kata ? v.baca : undefined,
      promptRomaji: kanaToRomaji(v.baca),
      options: deterministicShuffle(
        [meaning, ...distractors],
        `${seedBase}-vfo-${v.id}`,
      ),
      correctAnswer: meaning,
      itemLabel: v.kata,
      itemSublabel: meaning,
    });
  }

  return questions.slice(0, targetMax);
}

export function evaluateMiniQuiz(
  questions: readonly ChapterMiniQuizQuestion[],
  answersByQuestionId: Record<string, string>,
): {
  total: number;
  correctCount: number;
  scorePercent: number;
  passed: boolean;
  wrongQuestions: ChapterMiniQuizQuestion[];
} {
  const total = questions.length;
  if (total === 0) {
    return {
      total: 0,
      correctCount: 0,
      scorePercent: 0,
      passed: false,
      wrongQuestions: [],
    };
  }
  const wrongQuestions: ChapterMiniQuizQuestion[] = [];
  let correctCount = 0;

  for (const q of questions) {
    if (answersByQuestionId[q.id] === q.correctAnswer) {
      correctCount += 1;
    } else {
      wrongQuestions.push(q);
    }
  }

  const scorePercent = Math.round((correctCount / total) * 100);
  return {
    total,
    correctCount,
    scorePercent,
    passed: scorePercent >= MINI_QUIZ_PASS_PERCENT,
    wrongQuestions,
  };
}
