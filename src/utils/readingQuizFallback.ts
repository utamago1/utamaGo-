import type { JlptLevel } from '../data/utamagoContent';
import type {
  ArticleQuizQuestion,
  ArticleStudyPackResponse,
  ArticleVocabItem,
} from './japaneseNewsFeed';
import type { KosakataEntry } from './kosakataData';
import type {
  CuratedReadingArticle,
  ReadingLevelBatchResponse,
} from './readingBatchPlanner';
import { collectArticleRubyReadings } from './readingVocabMatcher';

interface ReadingBatchSeedFile {
  batchId?: string;
  generatedAt?: string;
  nextRefreshAt?: string;
  cycleDays?: number;
  articlesPerDay?: number;
  targetPerLevel?: number;
  levels?: Partial<Record<JlptLevel, CuratedReadingArticle[]>>;
}

interface ReadingQuizSeedFile {
  batchId?: string;
  packs?: Record<string, ArticleStudyPackResponse>;
}

let cachedBatchSeed: ReadingBatchSeedFile | null = null;
let cachedQuizPacks: Record<string, ArticleStudyPackResponse> | null = null;
let cachedTitleToArticleKey: Map<string, string> | null = null;

function normalizeTitle(text: string): string {
  return text.replace(/[\s\u3000「」『』・、。]/g, '').trim();
}

function stripArticleIdPrefixes(id: string): string {
  return id
    .replace(/^cycle-\d{4}-\d{2}-\d{2}-/, '')
    .replace(/-adapt-n[1-5]$/i, '')
    .trim();
}

async function getBatchSeed(): Promise<ReadingBatchSeedFile> {
  if (cachedBatchSeed) return cachedBatchSeed;
  const mod = await import('../data/readingBatchSeed.json');
  const data = (mod.default ?? mod) as ReadingBatchSeedFile;
  cachedBatchSeed = data;
  return data;
}

async function getQuizPacks(): Promise<Record<string, ArticleStudyPackResponse>> {
  if (cachedQuizPacks) return cachedQuizPacks;
  const mod = await import('../data/readingQuizSeed.json');
  const data = (mod.default ?? mod) as ReadingQuizSeedFile;
  const packs = data?.packs && typeof data.packs === 'object' ? data.packs : {};
  cachedQuizPacks = packs;
  return packs;
}

async function getTitleToArticleIdMap(): Promise<Map<string, string>> {
  if (cachedTitleToArticleKey) return cachedTitleToArticleKey;
  const map = new Map<string, string>();
  const batch = await getBatchSeed();
  const levels = batch.levels ?? {};
  for (const level of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) {
    const list = levels[level] ?? [];
    for (const item of list) {
      const norm = normalizeTitle(item.titlePlain ?? '');
      if (norm && !map.has(`${norm}::${level}`)) {
        map.set(`${norm}::${level}`, `${item.id}::${level}`);
      }
      if (norm && !map.has(norm)) {
        map.set(norm, `${item.id}::${level}`);
      }
    }
  }
  cachedTitleToArticleKey = map;
  return map;
}

/**
 * Loads the bundled 3-day curated reading batch for a JLPT level directly from
 * a lazy-loaded Vite ES module chunk (works offline, on static hosts, and never
 * depends on `/data/*.json` HTTP caching).
 */
export async function loadBundledReadingBatch(
  level: JlptLevel,
): Promise<ReadingLevelBatchResponse | null> {
  try {
    const seed = await getBatchSeed();
    const seedItems = seed.levels?.[level];
    if (!Array.isArray(seedItems) || seedItems.length === 0) {
      return null;
    }
    return {
      batchId: seed.batchId ?? 'seed-batch',
      level,
      generatedAt: seed.generatedAt ?? new Date().toISOString(),
      nextRefreshAt:
        seed.nextRefreshAt ??
        new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      cycleDays: seed.cycleDays ?? 3,
      articlesPerDay: seed.articlesPerDay ?? 2,
      targetPerLevel: seed.targetPerLevel ?? seedItems.length,
      levelCounts: {
        N5: seed.levels?.N5?.length ?? 0,
        N4: seed.levels?.N4?.length ?? 0,
        N3: seed.levels?.N3?.length ?? 0,
        N2: seed.levels?.N2?.length ?? 0,
        N1: seed.levels?.N1?.length ?? 0,
      },
      items: seedItems,
    };
  } catch {
    return null;
  }
}

/**
 * Finds a pre-authored JLPT comprehension study pack from the bundled lazy ES module.
 * Matches by exact ID+level+lang, assignedLevel, normalized bare ID, or article title.
 */
export async function findBundledStudyPack(
  item: Pick<CuratedReadingArticle, 'id' | 'assignedLevel' | 'titlePlain'>,
  selectedLevel: JlptLevel,
  lang: 'id' | 'en',
): Promise<ArticleStudyPackResponse | null> {
  try {
    const packs = await getQuizPacks();
    const exactCandidates = [
      `${item.id}::${selectedLevel}::${lang}`,
      `${item.id}::${item.assignedLevel}::${lang}`,
    ];
    for (const key of exactCandidates) {
      const hit = packs[key];
      if (hit && Array.isArray(hit.questions) && hit.questions.length > 0) {
        return hit;
      }
    }

    // Match by normalized bare article ID (handles cycle prefix or adaptation suffix variations)
    const targetBare = stripArticleIdPrefixes(item.id);
    if (targetBare) {
      const langSuffix = `::${lang}`;
      let levelFallback: ArticleStudyPackResponse | null = null;
      for (const [key, pack] of Object.entries(packs)) {
        if (!key.endsWith(langSuffix)) continue;
        if (!pack || !Array.isArray(pack.questions) || pack.questions.length === 0) {
          continue;
        }
        const [packItemId, packLevel] = key.split('::');
        if (stripArticleIdPrefixes(packItemId) === targetBare) {
          if (packLevel === selectedLevel) return pack;
          if (!levelFallback) levelFallback = pack;
        }
      }
      if (levelFallback) return levelFallback;
    }

    // Match by normalized article title (handles fresh RSS IDs for the exact same curated news item)
    const normTitle = normalizeTitle(item.titlePlain ?? '');
    if (normTitle) {
      const titleMap = await getTitleToArticleIdMap();
      const mapped =
        titleMap.get(`${normTitle}::${selectedLevel}`) ??
        titleMap.get(normTitle);
      if (mapped) {
        const hit = packs[`${mapped}::${lang}`];
        if (hit && Array.isArray(hit.questions) && hit.questions.length > 0) {
          return hit;
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function splitJapaneseSentences(text: string): string[] {
  return text
    .replace(/\r?\n+/g, '。')
    .split(/(?<=[。！？])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16 && s.length <= 110 && /[\u3040-\u30FF\u4E00-\u9FFF]/.test(s));
}

function truncateJapanese(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
}

function placeWithStableOrder(
  correct: string,
  distractors: string[],
  seed: string,
): { options: string[]; correctIndex: number } {
  const uniqueDistractors: string[] = [];
  const seen = new Set<string>([correct.trim()]);
  for (const d of distractors) {
    const clean = d.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    uniqueDistractors.push(clean);
    if (uniqueDistractors.length === 3) break;
  }
  const slot = stableHash(seed) % (uniqueDistractors.length + 1);
  const options = [...uniqueDistractors];
  options.splice(slot, 0, correct.trim());
  return { options, correctIndex: slot };
}

/**
 * Deterministic JLPT reading comprehension exercise builder derived strictly from
 * the article's actual Japanese text, sibling batch texts, and dictionary entries.
 * Only used as a resilient offline/static fallback for brand-new unseen live articles
 * when neither the bundled curated study pack nor the server endpoint is available.
 */
export async function buildLocalArticleStudyPack(params: {
  item: CuratedReadingArticle;
  siblingItems: CuratedReadingArticle[];
  dictionaryEntries: KosakataEntry[];
  level: JlptLevel;
  lang: 'id' | 'en';
}): Promise<ArticleStudyPackResponse> {
  const { item, siblingItems, dictionaryEntries, level, lang } = params;
  const isEn = lang === 'en';
  const body = item.plainBody || item.blocks.map((b) => b.plainText).join('\n');
  const articleSentences = splitJapaneseSentences(body);
  const articleReadings = collectArticleRubyReadings(
    item.titleSegments,
    item.blocks,
  );

  // Gather sibling articles from current batch + bundled seed for realistic Japanese distractors
  const bundled = await loadBundledReadingBatch(level);
  const otherArticles: CuratedReadingArticle[] = [];
  const seenIds = new Set<string>([item.id]);
  for (const candidate of [...siblingItems, ...(bundled?.items ?? [])]) {
    if (!candidate || seenIds.has(candidate.id)) continue;
    if (normalizeTitle(candidate.titlePlain) === normalizeTitle(item.titlePlain)) {
      continue;
    }
    seenIds.add(candidate.id);
    otherArticles.push(candidate);
  }

  // 1. Extract verified key vocabulary that literally appears in this article
  const dictByWord = new Map<string, KosakataEntry>();
  for (const entry of dictionaryEntries) {
    if (entry.kata && !dictByWord.has(entry.kata)) {
      dictByWord.set(entry.kata, entry);
    }
  }

  const keyVocab: ArticleVocabItem[] = [];
  const seenVocab = new Set<string>();
  const addVocabCandidate = (word: string, reading: string, meaning: string) => {
    const w = word.trim();
    if (!w || w.length < 2 || seenVocab.has(w) || !body.includes(w)) return;
    seenVocab.add(w);
    keyVocab.push({
      ja: w,
      reading: reading.trim() || articleReadings.get(w) || w,
      meaning: meaning.trim(),
    });
  };

  for (const word of item.outlierVocab ?? []) {
    const dict = dictByWord.get(word);
    if (dict) {
      addVocabCandidate(dict.kata, dict.baca, dict.arti);
    }
    if (keyVocab.length >= 5) break;
  }

  if (keyVocab.length < 5) {
    for (const entry of dictionaryEntries) {
      if (
        entry.kata.length >= 2 &&
        /[\u4E00-\u9FFF\u30A0-\u30FF]/.test(entry.kata) &&
        body.includes(entry.kata)
      ) {
        addVocabCandidate(entry.kata, entry.baca, entry.arti);
        if (keyVocab.length >= 5) break;
      }
    }
  }

  const questions: ArticleQuizQuestion[] = [];

  // Q1: Main topic / headline comprehension (テーマ・タイトル一致)
  const titleDistractors = otherArticles
    .map((a) => truncateJapanese(a.titlePlain, 56))
    .filter(Boolean);
  const fallbackTitles = [
    '新しい電車のダイヤと運賃の変更について',
    '全国で開かれる春の伝統祭りの予定',
    '小学生を対象にしたスポーツ大会の結果',
  ];
  const q1Correct = truncateJapanese(item.titlePlain, 56);
  const q1Placed = placeWithStableOrder(
    q1Correct,
    [...titleDistractors, ...fallbackTitles],
    `${item.id}-q1`,
  );
  questions.push({
    id: `${item.id}-local-q1`,
    questionJa:
      level === 'N5' || level === 'N4'
        ? 'この ぶんしょうは 何（なに）についての はなしですか。'
        : 'この記事の主なテーマとして最も適切なものはどれですか。',
    questionTranslation: isEn
      ? 'What is the main topic of this article?'
      : 'Apa topik utama yang dibahas dalam bacaan ini?',
    options: q1Placed.options,
    correctIndex: q1Placed.correctIndex,
    explanation: isEn
      ? `The headline and text focus on "${q1Correct}". The other choices describe unrelated articles.`
      : `Judul dan isi teks membahas tentang 「${q1Correct}」, sedangkan pilihan lain bukan topik bacaan ini.`,
  });

  // Q2: Contextual vocabulary cloze (文脈穴埋め) when a clean vocab-in-sentence match exists
  let clozeBuilt = false;
  for (const kv of keyVocab) {
    const sentence = articleSentences.find(
      (s) => s.includes(kv.ja) && s.length <= 90,
    );
    if (!sentence) continue;

    const distractorWords = dictionaryEntries
      .filter(
        (d) =>
          d.kata !== kv.ja &&
          d.kata.length >= 2 &&
          d.kata.length <= 6 &&
          !body.includes(d.kata) &&
          (d.level === level || d.level === item.assignedLevel),
      )
      .slice(0, 12)
      .map((d) => d.kata);

    const backupWords = ['天気', '季節', '図書館', '旅行', '運動', '音楽'].filter(
      (w) => w !== kv.ja && !body.includes(w),
    );
    const clozeSentence = sentence.replace(kv.ja, '（　　　）');
    const q2Placed = placeWithStableOrder(
      kv.ja,
      [...distractorWords, ...backupWords],
      `${item.id}-q2-${kv.ja}`,
    );

    if (q2Placed.options.length === 4) {
      questions.push({
        id: `${item.id}-local-q2`,
        questionJa: `次の文の（　　　）に入る言葉はどれですか。「${clozeSentence}」`,
        questionTranslation: isEn
          ? 'Which word from the article fits the blank in this sentence?'
          : 'Kata mana dari bacaan yang tepat untuk mengisi bagian kosong pada kalimat ini?',
        options: q2Placed.options,
        correctIndex: q2Placed.correctIndex,
        explanation: isEn
          ? `In the text, the sentence uses 「${kv.ja}」 (${kv.reading}: ${kv.meaning}).`
          : `Di dalam teks, kalimat tersebut menggunakan kata 「${kv.ja}」 (${kv.reading}: ${kv.meaning}).`,
      });
      clozeBuilt = true;
      break;
    }
  }

  // Q3 (and fallback Q2 if no cloze matched): Factual text verification (本文一致)
  const otherSentences = otherArticles
    .flatMap((a) => splitJapaneseSentences(a.plainBody || ''))
    .filter((s) => s.length >= 18 && s.length <= 75 && !body.includes(s))
    .map((s) => truncateJapanese(s, 64));

  const backupFalseSentences = [
    'この記事では来月から全国の学校が休みになると発表されました。',
    '調査の結果、すべての地域で雪が一年中降ることが分かりました。',
    '参加した人たちは全員で新しい駅を建設する計画を立てました。',
  ];

  const usableArticleSentences = articleSentences.filter(
    (s) => s.length >= 18 && s.length <= 85,
  );

  if (!clozeBuilt && usableArticleSentences.length >= 2) {
    const firstFact = truncateJapanese(usableArticleSentences[0], 64);
    const q2Alt = placeWithStableOrder(
      firstFact,
      [...otherSentences.slice(0, 4), ...backupFalseSentences],
      `${item.id}-q2-fact`,
    );
    questions.push({
      id: `${item.id}-local-q2`,
      questionJa:
        level === 'N5' || level === 'N4'
          ? 'ぶんしょうの はじめのほうに かいてあることは どれですか。'
          : '本文の冒頭で述べられている内容と合っているものはどれですか。',
      questionTranslation: isEn
        ? 'Which statement matches what is stated near the beginning of the text?'
        : 'Pernyataan mana yang sesuai dengan isi di bagian awal bacaan?',
      options: q2Alt.options,
      correctIndex: q2Alt.correctIndex,
      explanation: isEn
        ? `This exact fact appears in the opening part of the article: 「${firstFact}」.`
        : `Pernyataan tersebut tertulis langsung di bagian awal bacaan: 「${firstFact}」.`,
    });
  }

  const factSentence =
    usableArticleSentences[usableArticleSentences.length > 1 ? 1 : 0] ??
    truncateJapanese(item.excerptPlain || item.titlePlain, 64);
  const q3Correct = truncateJapanese(factSentence, 64);
  const q3Placed = placeWithStableOrder(
    q3Correct,
    [...otherSentences.slice(3), ...otherSentences.slice(0, 3), ...backupFalseSentences],
    `${item.id}-q3-fact`,
  );

  questions.push({
    id: `${item.id}-local-q3`,
    questionJa:
      level === 'N5' || level === 'N4'
        ? 'この ぶんしょうに かいてあることと おなじものは どれですか。'
        : '本文の内容と合っている文はどれですか。',
    questionTranslation: isEn
      ? 'Which sentence accurately matches the content of the article?'
      : 'Kalimat mana yang sesuai dengan isi bacaan di atas?',
    options: q3Placed.options,
    correctIndex: q3Placed.correctIndex,
    explanation: isEn
      ? `The text explicitly states: 「${q3Correct}」. The other statements come from unrelated topics.`
      : `Teks secara langsung menyebutkan: 「${q3Correct}」. Pilihan lain tidak terdapat di dalam bacaan.`,
  });

  const summary = isEn
    ? `This ${level} reading discusses "${item.titlePlain}" (${item.publisher}). Review the key vocabulary below and answer the 3 comprehension checks based directly on the passage.`
    : `Bacaan level ${level} ini membahas tentang "${item.titlePlain}" (${item.publisher}). Pelajari kosakata kunci di bawah lalu kerjakan 3 soal pemahaman berdasarkan teks di atas.`;

  return {
    articleId: item.id,
    level,
    lang,
    summary,
    keyVocab,
    questions,
  };
}
