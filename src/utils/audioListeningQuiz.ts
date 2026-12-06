import type { KosakataEntry } from './kosakataData';

export interface KosakataListeningOption {
  id: string;
  label: string;
  isCorrect: boolean;
}

export interface KosakataListeningQuestion {
  target: KosakataEntry;
  options: KosakataListeningOption[];
}

export interface BuildKosakataListeningQuizOptions {
  /** Number of questions to include when `targetIds` is not provided (default 10). */
  count?: number;
  /** Optional pool of extra entries used for distractor meanings (e.g., full JLPT level). */
  distractorPool?: KosakataEntry[];
  /** Optional subset of entry IDs to drill specifically (e.g., retry missed words). */
  targetIds?: string[];
  /** Optional RNG override for deterministic unit tests. */
  rng?: () => number;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeMeaning(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

function hasValidAudioAndMeaning(entry: KosakataEntry): boolean {
  const speechSource = (entry.baca || entry.kata || '').trim();
  const meaning = (entry.arti || '').trim();
  return speechSource.length > 0 && meaning.length > 0;
}

/**
 * Generates an audio-only listening quiz from Kosakata entries.
 * Each question plays Japanese speech and asks the learner to pick the matching
 * Indonesian meaning among up to 4 distinct choices.
 */
export function buildKosakataListeningQuiz(
  sourceEntries: readonly KosakataEntry[],
  options: BuildKosakataListeningQuizOptions = {},
): KosakataListeningQuestion[] {
  const {
    count = 10,
    distractorPool,
    targetIds,
    rng = Math.random,
  } = options;

  const validSources = sourceEntries.filter(hasValidAudioAndMeaning);
  if (validSources.length === 0) return [];

  // Deduplicate combined distractor pool by entry id
  const combinedMap = new Map<string, KosakataEntry>();
  for (const item of validSources) {
    combinedMap.set(item.id, item);
  }
  if (distractorPool) {
    for (const item of distractorPool) {
      if (hasValidAudioAndMeaning(item) && !combinedMap.has(item.id)) {
        combinedMap.set(item.id, item);
      }
    }
  }
  const allPool = Array.from(combinedMap.values());

  let targets: KosakataEntry[];
  if (targetIds && targetIds.length > 0) {
    const idSet = new Set(targetIds);
    const matched = allPool.filter((entry) => idSet.has(entry.id));
    targets = shuffleWithRng(matched, rng);
  } else {
    // Deduplicate targets by normalized meaning so two questions aren't ambiguous
    const shuffled = shuffleWithRng(validSources, rng);
    const limit = Math.max(1, Math.min(count, shuffled.length));
    targets = shuffled.slice(0, limit);
  }

  const questions: KosakataListeningQuestion[] = [];

  for (const target of targets) {
    const targetNorm = normalizeMeaning(target.arti);
    const usedMeanings = new Set<string>([targetNorm]);
    const distractors: KosakataEntry[] = [];

    const candidates = shuffleWithRng(
      allPool.filter((entry) => entry.id !== target.id),
      rng,
    );

    for (const candidate of candidates) {
      const norm = normalizeMeaning(candidate.arti);
      if (!usedMeanings.has(norm)) {
        usedMeanings.add(norm);
        distractors.push(candidate);
        if (distractors.length === 3) break;
      }
    }

    // Need at least 1 distractor (2 total choices) for a meaningful quiz
    if (distractors.length === 0) continue;

    const rawOptions: KosakataListeningOption[] = [
      { id: target.id, label: target.arti.trim(), isCorrect: true },
      ...distractors.map((entry) => ({
        id: entry.id,
        label: entry.arti.trim(),
        isCorrect: false,
      })),
    ];

    questions.push({
      target,
      options: shuffleWithRng(rawOptions, rng),
    });
  }

  return questions;
}
