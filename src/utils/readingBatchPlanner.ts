import type { JapaneseNewsItem } from './japaneseNewsFeed';

export type ReadingBatchJlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export const READING_BATCH_LEVELS: readonly ReadingBatchJlptLevel[] = [
  'N5',
  'N4',
  'N3',
  'N2',
  'N1',
] as const;

/**
 * 3-Day Reading Cycle Formula:
 * - Refresh cycle: 3 days (72 hours)
 * - Daily reading target: 2 articles/day (1 main + 1 extra practice)
 * - Target per JLPT level (X): 3 * 2 = 6 articles per level (30 total across N5-N1)
 */
export const READING_CYCLE_DAYS = 3;
export const READING_ARTICLES_PER_DAY = 2;
export const READING_TARGET_PER_LEVEL =
  READING_CYCLE_DAYS * READING_ARTICLES_PER_DAY;
export const READING_CYCLE_MS = READING_CYCLE_DAYS * 24 * 60 * 60 * 1000;

export interface ReadabilityMetrics {
  charCount: number;
  kanjiCount: number;
  kanjiRatio: number;
  sentenceCount: number;
  avgSentenceLength: number;
  estimatedMinutes: number;
}

export interface CuratedReadingArticle extends JapaneseNewsItem {
  assignedLevel: ReadingBatchJlptLevel;
  originalLevel: ReadingBatchJlptLevel;
  isAdapted: boolean;
  adaptedFromLevel?: ReadingBatchJlptLevel;
  estimatedMinutes: number;
  kanjiRatio: number;
  classificationReason?: string;
  keyGrammar?: string[];
  outlierVocab?: string[];
}

export interface ReadingBatchStore {
  version: number;
  batchId: string;
  generatedAt: string;
  nextRefreshAt: string;
  cycleDays: number;
  articlesPerDay: number;
  targetPerLevel: number;
  levels: Record<ReadingBatchJlptLevel, CuratedReadingArticle[]>;
}

export interface ReadingLevelBatchResponse {
  batchId: string;
  level: ReadingBatchJlptLevel;
  generatedAt: string;
  nextRefreshAt: string;
  cycleDays: number;
  articlesPerDay: number;
  targetPerLevel: number;
  levelCounts: Record<ReadingBatchJlptLevel, number>;
  items: CuratedReadingArticle[];
}

export interface RebalanceDonorPlan {
  targetLevel: ReadingBatchJlptLevel;
  donor: JapaneseNewsItem;
  donorLevel: ReadingBatchJlptLevel;
}

export interface RebalancePlanResult {
  buckets: Record<ReadingBatchJlptLevel, JapaneseNewsItem[]>;
  donorPlans: RebalanceDonorPlan[];
}

const KANJI_CHAR_RE = /[\u4e00-\u9faf\u3400-\u4dbf]/g;
const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]/g;

export function analyzeJapaneseReadability(text: string): ReadabilityMetrics {
  const cleaned = text.replace(/\s+/g, '').trim();
  const jpMatches = cleaned.match(JAPANESE_CHAR_RE) ?? [];
  const kanjiMatches = cleaned.match(KANJI_CHAR_RE) ?? [];
  const charCount = Math.max(jpMatches.length, cleaned.length);
  const kanjiCount = kanjiMatches.length;
  const kanjiRatio =
    jpMatches.length > 0 ? Number((kanjiCount / jpMatches.length).toFixed(3)) : 0;

  const sentences = text
    .split(/[。！？\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);
  const sentenceCount = Math.max(1, sentences.length);
  const avgSentenceLength = Math.round(charCount / sentenceCount);

  // Learners average ~180-260 Japanese chars/min depending on Kanji density
  const charsPerMinute = kanjiRatio >= 0.3 ? 170 : kanjiRatio >= 0.2 ? 210 : 240;
  const estimatedMinutes = Math.max(
    1,
    Math.min(12, Math.round(charCount / charsPerMinute)),
  );

  return {
    charCount,
    kanjiCount,
    kanjiRatio,
    sentenceCount,
    avgSentenceLength,
    estimatedMinutes,
  };
}

/**
 * Deterministic readability classifier used as baseline & fallback
 * when sorting downloaded Japanese articles across JLPT N5-N1.
 */
export function classifyArticleLevelHeuristic(
  item: Pick<JapaneseNewsItem, 'sourceId' | 'plainBody' | 'hasFurigana'>,
): ReadingBatchJlptLevel {
  const m = analyzeJapaneseReadability(item.plainBody);

  // Yasashii Asahi articles are written in simplified Japanese with Furigana,
  // but true JLPT N5 must be very short and low-Kanji; longer/heavier Yasashii articles are N4 or N3
  if (item.sourceId === 'yasashii' || item.hasFurigana) {
    if (m.charCount <= 260 && m.avgSentenceLength <= 28 && m.kanjiRatio <= 0.18) {
      return 'N5';
    }
    if (m.charCount <= 520 && m.avgSentenceLength <= 38 && m.kanjiRatio <= 0.28) {
      return 'N4';
    }
    return 'N3';
  }

  // Standard Japanese news (nippon.com & BBC Japan) spans N3-N1
  if (m.charCount >= 1400 || (m.kanjiRatio >= 0.35 && m.avgSentenceLength >= 48)) {
    return 'N1';
  }
  if (m.charCount >= 820 || m.kanjiRatio >= 0.3 || m.avgSentenceLength >= 40) {
    return 'N2';
  }
  return 'N3';
}

const HEAVY_TOPIC_RE =
  /政治|資金|百条委員会|国会|総理|大臣|議会|選挙|裁判|被告|容疑|逮捕|殺人|事件|突き落とし|抗日|戦争|軍事|ミサイル|制裁|外交|政権|汚職|捜査|起訴/;
const FRIENDLY_TOPIC_RE =
  /天気|春|夏|秋|冬|桜|花|動物|犬|猫|パンダ|学校|子ども|子供|食|料理|カフェ|電車|駅|旅行|観光|祭り|スポーツ|野球|サッカー|音楽|映画|本|美術館|博物館|宇宙|星|科学|健康|自然|海|山|公園|町/;

export function scoreBeginnerTopicFriendliness(
  item: Pick<JapaneseNewsItem, 'titlePlain' | 'plainBody'>,
): number {
  const sample = `${item.titlePlain} ${item.plainBody.slice(0, 260)}`;
  let score = 0;
  if (FRIENDLY_TOPIC_RE.test(sample)) score += 3;
  if (HEAVY_TOPIC_RE.test(sample)) score -= 5;
  return score;
}

export function isReadingBatchFresh(
  generatedAtIso: string,
  nowMs = Date.now(),
  cycleMs = READING_CYCLE_MS,
): boolean {
  const parsed = Date.parse(generatedAtIso);
  if (!Number.isFinite(parsed)) return false;
  return nowMs - parsed < cycleMs && parsed <= nowMs + 60_000;
}

export function createBatchIdFromDate(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `cycle-${yyyy}-${mm}-${dd}`;
}

const LEVEL_INDEX: Record<ReadingBatchJlptLevel, number> = {
  N5: 0,
  N4: 1,
  N3: 2,
  N2: 3,
  N1: 4,
};

/**
 * Sorts candidate articles into N5-N1 buckets up to `targetPerLevel`,
 * then schedules closest-level donor articles to be adapted for any
 * under-filled level so every JLPT level gets exactly `targetPerLevel` articles.
 */
export function planLevelRebalancing(
  classifiedItems: Array<{
    item: JapaneseNewsItem;
    level: ReadingBatchJlptLevel;
  }>,
  targetPerLevel = READING_TARGET_PER_LEVEL,
): RebalancePlanResult {
  const buckets: Record<ReadingBatchJlptLevel, JapaneseNewsItem[]> = {
    N5: [],
    N4: [],
    N3: [],
    N2: [],
    N1: [],
  };
  const surplus: Array<{
    item: JapaneseNewsItem;
    level: ReadingBatchJlptLevel;
  }> = [];

  // Prefer newer articles first, then cleaner medium-length texts
  const sorted = [...classifiedItems].sort((a, b) => {
    const timeA = a.item.publishedAtIso ? Date.parse(a.item.publishedAtIso) : 0;
    const timeB = b.item.publishedAtIso ? Date.parse(b.item.publishedAtIso) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return b.item.plainBody.length - a.item.plainBody.length;
  });

  const seenIds = new Set<string>();
  for (const entry of sorted) {
    if (seenIds.has(entry.item.id)) continue;
    seenIds.add(entry.item.id);
    if (buckets[entry.level].length < targetPerLevel) {
      buckets[entry.level].push(entry.item);
    } else {
      surplus.push(entry);
    }
  }

  const donorPlans: RebalanceDonorPlan[] = [];
  const usedSurplusIds = new Set<string>();

  for (const targetLevel of READING_BATCH_LEVELS) {
    const deficit = Math.max(0, targetPerLevel - buckets[targetLevel].length);
    if (deficit === 0) continue;

    const targetIdx = LEVEL_INDEX[targetLevel];
    const isBeginnerTarget = targetLevel === 'N5' || targetLevel === 'N4';
    const usedIdsInTarget = new Set(buckets[targetLevel].map((it) => it.id));

    const rankCandidates = (
      a: { item: JapaneseNewsItem; level: ReadingBatchJlptLevel },
      b: { item: JapaneseNewsItem; level: ReadingBatchJlptLevel },
    ): number => {
      if (isBeginnerTarget) {
        const friendDiff =
          scoreBeginnerTopicFriendliness(b.item) -
          scoreBeginnerTopicFriendliness(a.item);
        if (friendDiff !== 0) return friendDiff;
      }
      const distA = Math.abs(LEVEL_INDEX[a.level] - targetIdx);
      const distB = Math.abs(LEVEL_INDEX[b.level] - targetIdx);
      if (distA !== distB) return distA - distB;
      if (isBeginnerTarget) {
        return a.item.plainBody.length - b.item.plainBody.length;
      }
      return b.item.plainBody.length - a.item.plainBody.length;
    };

    // Candidate donors: unused surplus first, ordered by beginner topic friendliness (for N5/N4) & closest JLPT distance
    const rankedSurplus = surplus
      .filter(
        (s) => !usedSurplusIds.has(s.item.id) && !usedIdsInTarget.has(s.item.id),
      )
      .sort(rankCandidates);

    let needed = deficit;
    for (const candidate of rankedSurplus) {
      if (needed <= 0) break;
      usedSurplusIds.add(candidate.item.id);
      usedIdsInTarget.add(candidate.item.id);
      donorPlans.push({
        targetLevel,
        donor: candidate.item,
        donorLevel: candidate.level,
      });
      needed -= 1;
    }

    // If total downloaded pool was smaller than 5 * targetPerLevel,
    // borrow closest articles from neighboring full buckets to rewrite for this level
    if (needed > 0) {
      const neighborDonors = READING_BATCH_LEVELS.filter(
        (lvl) => lvl !== targetLevel,
      )
        .flatMap((lvl) =>
          buckets[lvl].map((item) => ({ item, level: lvl })),
        )
        .filter((cand) => !usedIdsInTarget.has(cand.item.id))
        .sort(rankCandidates);

      for (const candidate of neighborDonors) {
        if (needed <= 0) break;
        usedIdsInTarget.add(candidate.item.id);
        donorPlans.push({
          targetLevel,
          donor: candidate.item,
          donorLevel: candidate.level,
        });
        needed -= 1;
      }
    }
  }

  return { buckets, donorPlans };
}
