import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import { saveAnkiCustomCardToFirestore } from '../services/ankiPersistence';
import { getFirebaseAuthHeaders } from '../services/firebaseClient';
import {
  createCustomCardRecord,
  findExistingCustomAnkiCard,
  loadLocalAnkiCustomizations,
  makeAnkiCustomizationKey,
  saveLocalAnkiCustomizations,
  subscribeAnkiCustomizations,
  type AnkiCustomCardsMap,
} from '../utils/ankiCustomCards';
import type { AnkiDeckId } from '../utils/ankiParser';
import { recordMiniPracticeResult } from '../utils/foundationsProgress';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import type {
  ArticleStudyPackResponse,
  NewsContentBlock,
  NewsRubySegment,
} from '../utils/japaneseNewsFeed';
import { speakJapanese, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import {
  buildKanjiCharMap,
  getCachedAllKanjiLevels,
  getCachedKanjiLevel,
  loadAllKanjiLevels,
  loadKanjiLevel,
  type KanjiEntry,
} from '../utils/kanjiData';
import {
  getCachedAllKosakataLevels,
  getCachedKosakataLevel,
  loadAllKosakataLevels,
  loadKosakataLevel,
  type KosakataEntry,
} from '../utils/kosakataData';
import type {
  CuratedReadingArticle,
  ReadingLevelBatchResponse,
} from '../utils/readingBatchPlanner';
import {
  buildKanjiBreakdownFallback,
  lookupLocalReadingWord,
} from '../utils/readingLocalGlossary';
import {
  buildLocalArticleStudyPack,
  findBundledStudyPack,
  loadBundledReadingBatch,
} from '../utils/readingQuizFallback';
import {
  annotatePlainJapaneseWithFurigana,
  buildReadingVocabLookup,
  collectArticleRubyReadings,
  enrichSegmentsWithFurigana,
  extractContextSentence,
  segmentsHaveAnyFurigana,
  tokenizeInteractiveRubySegments,
  type ReadingVocabEntry,
  type ReadingVocabLookup,
} from '../utils/readingVocabMatcher';
import {
  isStudyItemSaved,
  loadStudyNotes,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';
import {
  ReadingVocabDialog,
  type SelectedReadingVocab,
} from './ReadingVocabDialog';
import { NewsFeedSkeleton } from './SkeletonLoaders';

interface LiveJapaneseNewsReaderProps {
  selectedLevel: JlptLevel;
  userId?: string;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

interface NewsProgressRecord {
  bestScore: number;
  total: number;
  completedAt: string;
}

const PROGRESS_STORAGE_KEY = 'utamago_live_news_quiz_progress_v1';
const STUDY_PACK_STORAGE_KEY = 'utamago_reading_quiz_cache_v3';
const STUDY_PACK_MAX_STORED = 25;

function loadStoredStudyPacks(): Record<string, ArticleStudyPackResponse> {
  try {
    const raw = localStorage.getItem(STUDY_PACK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, ArticleStudyPackResponse>;
  } catch {
    return {};
  }
}

function saveStoredStudyPack(key: string, pack: ArticleStudyPackResponse): void {
  try {
    const current = loadStoredStudyPacks();
    current[key] = pack;
    const entries = Object.entries(current).slice(-STUDY_PACK_MAX_STORED);
    localStorage.setItem(
      STUDY_PACK_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadNewsProgress(): Record<string, NewsProgressRecord> {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, NewsProgressRecord>;
  } catch {
    return {};
  }
}

function saveNewsProgress(map: Record<string, NewsProgressRecord>) {
  try {
    const entries = Object.entries(map).slice(-160);
    localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function isBeginnerLevel(level: JlptLevel): boolean {
  return level === 'N5' || level === 'N4';
}

function formatShortCycleDate(iso: string | undefined, lang: 'id' | 'en'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'short',
  });
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text.trim()) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function renderRubySegmentList(
  segments: readonly NewsRubySegment[],
  showFurigana: boolean,
  keyPrefix = 'seg',
) {
  return segments.map((seg, i) =>
    seg.reading && showFurigana ? (
      <ruby key={`${keyPrefix}-${i}`} className="ruby-align">
        {seg.text}
        <rp>(</rp>
        <rt className="font-kanji text-[0.58em] font-medium text-on-surface-variant select-none">
          {seg.reading}
        </rt>
        <rp>)</rp>
      </ruby>
    ) : (
      <span key={`${keyPrefix}-${i}`}>{seg.text}</span>
    ),
  );
}

function RubySegmentsText({
  segments,
  showFurigana,
  className = '',
  lookup,
  enrichFurigana = false,
  contextText,
  onSelectVocab,
}: {
  segments: NewsRubySegment[];
  showFurigana: boolean;
  className?: string;
  lookup?: ReadingVocabLookup;
  enrichFurigana?: boolean;
  contextText?: string;
  onSelectVocab?: (entry: ReadingVocabEntry, paragraphText: string) => void;
}) {
  if (lookup && onSelectVocab) {
    const tokens = tokenizeInteractiveRubySegments(segments, lookup, {
      enrichFurigana,
      allowUnknownKanjiCompounds: true,
    });
    const resolvedContext =
      contextText ?? segments.map((s) => s.text).join('');

    return (
      <span className={className}>
        {tokens.map((tok, idx) => {
          if (tok.kind === 'plain') {
            return (
              <span key={`p-${idx}`}>
                {renderRubySegmentList(tok.segments, showFurigana, `p-${idx}`)}
              </span>
            );
          }

          return (
            <button
              key={`v-${idx}-${tok.word}`}
              type="button"
              onClick={() => onSelectVocab(tok.entry, resolvedContext)}
              aria-label={`Lihat arti ${tok.word}`}
              className={
                tok.entry.isDifficult
                  ? 'inline cursor-pointer rounded-sm px-0.5 text-left font-inherit underline decoration-dotted decoration-primary/70 underline-offset-[5px] transition-colors hover:bg-primary-container/60 focus-visible:outline-2 focus-visible:outline-primary'
                  : 'inline cursor-pointer rounded-sm text-left font-inherit transition-colors hover:bg-surface-container-high hover:underline hover:decoration-dotted hover:underline-offset-[5px] focus-visible:outline-2 focus-visible:outline-primary'
              }
            >
              {renderRubySegmentList(tok.segments, showFurigana, `v-${idx}`)}
            </button>
          );
        })}
      </span>
    );
  }

  const displaySegments =
    enrichFurigana && lookup
      ? enrichSegmentsWithFurigana(segments, lookup)
      : segments;

  return (
    <span className={className}>
      {renderRubySegmentList(displaySegments, showFurigana)}
    </span>
  );
}

function ArticleBlocksView({
  blocks,
  showFurigana,
  isBeginner,
  lookup,
  onSelectVocab,
}: {
  blocks: NewsContentBlock[];
  showFurigana: boolean;
  isBeginner: boolean;
  lookup: ReadingVocabLookup;
  onSelectVocab: (entry: ReadingVocabEntry, paragraphText: string) => void;
}) {
  const textSizeClass = isBeginner
    ? 'text-[17px] leading-[2.35] sm:text-lg'
    : 'text-base leading-[2.15] sm:text-[17px]';

  return (
    <div className="space-y-4">
      {blocks.map((block, bIdx) => {
        const plainParagraph =
          block.plainText || block.segments.map((s) => s.text).join('');

        if (block.kind === 'heading') {
          return (
            <h4
              key={bIdx}
              className="pt-2 font-kanji text-base font-extrabold leading-[1.9] text-on-surface sm:text-lg"
            >
              <RubySegmentsText
                segments={block.segments}
                showFurigana={showFurigana}
                lookup={lookup}
                enrichFurigana={isBeginner}
                contextText={plainParagraph}
                onSelectVocab={onSelectVocab}
              />
            </h4>
          );
        }
        if (block.kind === 'li') {
          return (
            <p
              key={bIdx}
              className={`flex gap-2.5 font-kanji tracking-wide text-on-surface ${textSizeClass}`}
            >
              <span className="text-primary" aria-hidden="true">
                •
              </span>
              <span>
                <RubySegmentsText
                  segments={block.segments}
                  showFurigana={showFurigana}
                  lookup={lookup}
                  enrichFurigana={isBeginner}
                  contextText={plainParagraph}
                  onSelectVocab={onSelectVocab}
                />
              </span>
            </p>
          );
        }
        return (
          <p
            key={bIdx}
            className={`font-kanji tracking-wide text-on-surface ${textSizeClass}`}
          >
            <RubySegmentsText
              segments={block.segments}
              showFurigana={showFurigana}
              lookup={lookup}
              enrichFurigana={isBeginner}
              contextText={plainParagraph}
              onSelectVocab={onSelectVocab}
            />
          </p>
        );
      })}
    </div>
  );
}

export function LiveJapaneseNewsReader({
  selectedLevel,
  userId,
  onAwardPracticeXp,
}: LiveJapaneseNewsReaderProps) {
  const { lang, t } = useLanguage();
  const beginner = isBeginnerLevel(selectedLevel);

  const [showFurigana, setShowFurigana] = useState<boolean>(beginner);
  const [batchData, setBatchData] = useState<ReadingLevelBatchResponse | null>(
    null,
  );
  const [isLoadingBatch, setIsLoadingBatch] = useState(true);
  const [batchError, setBatchError] = useState<string | null>(null);

  const [activeItem, setActiveItem] = useState<CuratedReadingArticle | null>(
    null,
  );

  const [studyPack, setStudyPack] = useState<ArticleStudyPackResponse | null>(
    null,
  );
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const [showSummary, setShowSummary] = useState(false);
  const [showVocab, setShowVocab] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealedQuestionHints, setRevealedQuestionHints] = useState<
    Record<string, boolean>
  >({});
  const [recordedIds, setRecordedIds] = useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [progressMap, setProgressMap] = useState<
    Record<string, NewsProgressRecord>
  >(() => loadNewsProgress());
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );
  const [customAnkiMap, setCustomAnkiMap] = useState<AnkiCustomCardsMap>(() =>
    loadLocalAnkiCustomizations(),
  );
  const [dictionaryEntries, setDictionaryEntries] = useState<KosakataEntry[]>(
    () => getCachedAllKosakataLevels() ?? [],
  );
  const [kanjiEntries, setKanjiEntries] = useState<KanjiEntry[]>(
    () => getCachedAllKanjiLevels() ?? [],
  );

  const [selectedVocab, setSelectedVocab] =
    useState<SelectedReadingVocab | null>(null);
  const [isLookingUpVocab, setIsLookingUpVocab] = useState(false);
  const [vocabLookupError, setVocabLookupError] = useState<string | null>(null);

  const articleTopRef = useRef<HTMLDivElement | null>(null);
  const quizSectionRef = useRef<HTMLDivElement | null>(null);
  const batchCacheRef = useRef<Map<JlptLevel, ReadingLevelBatchResponse>>(
    new Map(),
  );
  const studyPackCacheRef = useRef<Map<string, ArticleStudyPackResponse>>(
    new Map(),
  );
  const vocabLookupCacheRef = useRef<
    Map<
      string,
      {
        reading: string;
        meaning: string;
        partOfSpeech?: string;
        jlptLevel?: JlptLevel;
      }
    >
  >(new Map());
  const lookupAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const unsubNotes = subscribeStudyNotes(setStudyNotes);
    const unsubAnki = subscribeAnkiCustomizations(setCustomAnkiMap);
    return () => {
      unsubNotes();
      unsubAnki();
      lookupAbortRef.current?.abort();
      stopJapaneseSpeech();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cachedAll = getCachedAllKosakataLevels();
    if (cachedAll && cachedAll.length > 0) {
      setDictionaryEntries(cachedAll);
      return;
    }
    const cachedLevel = getCachedKosakataLevel(selectedLevel);
    if (cachedLevel && cachedLevel.length > 0) {
      setDictionaryEntries((prev) =>
        prev.length >= cachedLevel.length ? prev : cachedLevel,
      );
      return;
    }
    loadKosakataLevel(selectedLevel)
      .then((levelList) => {
        if (!cancelled && levelList.length > 0) {
          setDictionaryEntries((prev) => {
            if (prev.length === 0) return levelList;
            const seen = new Set(prev.map((e) => e.id));
            const merged = [...prev];
            for (const entry of levelList) {
              if (!seen.has(entry.id)) {
                seen.add(entry.id);
                merged.push(entry);
              }
            }
            return merged;
          });
        }
      })
      .catch(() => {
        // Non-critical fallback
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLevel]);

  useEffect(() => {
    let cancelled = false;
    const cachedAll = getCachedAllKanjiLevels();
    if (cachedAll && cachedAll.length > 0) {
      setKanjiEntries(cachedAll);
      return;
    }
    const cachedLevel = getCachedKanjiLevel(selectedLevel);
    if (cachedLevel && cachedLevel.length > 0) {
      setKanjiEntries((prev) =>
        prev.length >= cachedLevel.length ? prev : cachedLevel,
      );
      return;
    }
    loadKanjiLevel(selectedLevel)
      .then((levelList) => {
        if (!cancelled && levelList.length > 0) {
          setKanjiEntries((prev) => {
            if (prev.length === 0) return levelList;
            const seen = new Set(prev.map((e) => e.id));
            const merged = [...prev];
            for (const entry of levelList) {
              if (!seen.has(entry.id)) {
                seen.add(entry.id);
                merged.push(entry);
              }
            }
            return merged;
          });
        }
      })
      .catch(() => {
        // Non-critical fallback
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLevel]);

  const kanjiByChar = useMemo(
    () => buildKanjiCharMap(kanjiEntries),
    [kanjiEntries],
  );

  useEffect(() => {
    stopJapaneseSpeech();
    setSpeakingKey(null);
    setActiveItem(null);
    setSelectedVocab(null);
    setShowFurigana(isBeginnerLevel(selectedLevel));
  }, [selectedLevel]);

  const loadLevelBatch = useCallback(
    async (bypassClientCache = false, signal?: AbortSignal) => {
      const cached = !bypassClientCache
        ? batchCacheRef.current.get(selectedLevel)
        : undefined;
      if (cached && Date.parse(cached.nextRefreshAt) > Date.now()) {
        setBatchData(cached);
        setBatchError(null);
        setIsLoadingBatch(false);
        return;
      }

      setIsLoadingBatch(true);
      setBatchError(null);
      try {
        let resolvedBatch: ReadingLevelBatchResponse | null = null;
        let apiErrorMessage: string | null = null;

        try {
          const res = await fetch(
            `/api/reading-batch?level=${encodeURIComponent(selectedLevel)}`,
            { signal },
          );
          const data = await parseJsonSafe<
            ReadingLevelBatchResponse | { error?: string }
          >(res);
          if (res.ok && data && 'items' in data && Array.isArray(data.items)) {
            resolvedBatch = data;
          } else if (data && 'error' in data && data.error) {
            apiErrorMessage = data.error;
          }
        } catch (apiErr) {
          if ((apiErr as { name?: string })?.name === 'AbortError') throw apiErr;
        }

        // Seamless fallback to bundled reading snapshot (lazy ES module — works offline, on static hosting, and on cold starts)
        if (!resolvedBatch) {
          resolvedBatch = await loadBundledReadingBatch(selectedLevel);
        }

        if (!resolvedBatch) {
          throw new Error(
            apiErrorMessage ||
              t(
                'Paket bacaan 3 hari sedang disiapkan. Coba muat ulang sebentar lagi.',
                'The 3-day reading batch is being prepared. Please retry shortly.',
              ),
          );
        }

        batchCacheRef.current.set(selectedLevel, resolvedBatch);
        setBatchData(resolvedBatch);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setBatchError(
          err instanceof Error
            ? err.message
            : t(
                'Gagal memuat bacaan untuk level ini.',
                'Failed to load readings for this level.',
              ),
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoadingBatch(false);
        }
      }
    },
    [selectedLevel, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLevelBatch(false, controller.signal);
    return () => controller.abort();
  }, [loadLevelBatch]);

  const fetchStudyPack = useCallback(
    async (item: CuratedReadingArticle, signal?: AbortSignal) => {
      const packKey = `${batchData?.batchId ?? 'cur'}::${item.id}::${selectedLevel}::${lang}`;
      const cachedPack =
        studyPackCacheRef.current.get(packKey) ??
        loadStoredStudyPacks()[packKey];
      if (cachedPack && Array.isArray(cachedPack.questions) && cachedPack.questions.length > 0) {
        studyPackCacheRef.current.set(packKey, cachedPack);
        setStudyPack(cachedPack);
        setQuizError(null);
        setIsLoadingQuiz(false);
        return;
      }

      setIsLoadingQuiz(true);
      setQuizError(null);
      setStudyPack(null);
      try {
        // 1. Check bundled curated JLPT study packs first (lazy ES module — instant, works offline & on static hosts)
        const bundledPack = await findBundledStudyPack(item, selectedLevel, lang);
        if (signal?.aborted) return;
        if (
          bundledPack &&
          Array.isArray(bundledPack.questions) &&
          bundledPack.questions.length > 0
        ) {
          studyPackCacheRef.current.set(packKey, bundledPack);
          saveStoredStudyPack(packKey, bundledPack);
          setStudyPack(bundledPack);
          return;
        }

        // 2. For brand-new live RSS articles not in the curated bank, request live quiz from server with bounded timeout
        let serverPack: ArticleStudyPackResponse | null = null;
        try {
          const authHeaders = await getFirebaseAuthHeaders();
          if (signal?.aborted) return;
          const timeoutController = new AbortController();
          const onExternalAbort = () => timeoutController.abort();
          signal?.addEventListener('abort', onExternalAbort, { once: true });
          const timerId = window.setTimeout(() => timeoutController.abort(), 16_000);
          try {
            const res = await fetch('/api/reading-news/quiz', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...authHeaders,
              },
              body: JSON.stringify({
                articleId: `${batchData?.batchId ?? 'b'}-${item.id}`,
                title: item.titlePlain,
                bodyText: item.plainBody,
                level: selectedLevel,
                lang,
              }),
              signal: timeoutController.signal,
            });
            const data = await parseJsonSafe<
              ArticleStudyPackResponse | { error?: string }
            >(res);
            if (
              res.ok &&
              data &&
              'questions' in data &&
              Array.isArray(data.questions) &&
              data.questions.length > 0
            ) {
              serverPack = data;
            }
          } finally {
            window.clearTimeout(timerId);
            signal?.removeEventListener('abort', onExternalAbort);
          }
        } catch (apiErr) {
          if (signal?.aborted) return;
          // Fall through cleanly to deterministic text-based comprehension pack below
          void apiErr;
        }

        if (signal?.aborted) return;

        if (serverPack) {
          studyPackCacheRef.current.set(packKey, serverPack);
          saveStoredStudyPack(packKey, serverPack);
          setStudyPack(serverPack);
          return;
        }

        // 3. Resilient deterministic comprehension drill built strictly from the article's real Japanese text & batch corpus
        const localPack = await buildLocalArticleStudyPack({
          item,
          siblingItems: batchData?.items ?? [],
          dictionaryEntries,
          level: selectedLevel,
          lang,
        });
        if (signal?.aborted) return;
        studyPackCacheRef.current.set(packKey, localPack);
        setStudyPack(localPack);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setQuizError(
          err instanceof Error
            ? err.message
            : t(
                'Gagal menyusun soal pemahaman. Silakan coba lagi.',
                'Failed to generate comprehension questions. Please try again.',
              ),
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoadingQuiz(false);
        }
      }
    },
    [batchData?.batchId, batchData?.items, dictionaryEntries, selectedLevel, lang, t],
  );

  useEffect(() => {
    if (!activeItem) return;
    setShowSummary(false);
    setShowVocab(false);
    setShowAnalysis(false);
    setAnswers({});
    setRevealedQuestionHints({});
    const controller = new AbortController();
    void fetchStudyPack(activeItem, controller.signal);
    return () => controller.abort();
  }, [activeItem, fetchStudyPack]);

  const handleOpenItem = (item: CuratedReadingArticle) => {
    vibrateTap();
    stopJapaneseSpeech();
    setSpeakingKey(null);
    setActiveItem(item);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSpeakToggle = (key: string, text: string) => {
    vibrateTap();
    if (speakingKey === key) {
      stopJapaneseSpeech();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    speakJapanese(text, {
      onEnd: () => setSpeakingKey(null),
    });
  };

  const handleAnswerQuestion = (questionId: string, optionIndex: number) => {
    if (!activeItem || !studyPack) return;
    if (answers[questionId] !== undefined) return;

    const question = studyPack.questions.find((q) => q.id === questionId);
    if (!question) return;

    const nextAnswers = { ...answers, [questionId]: optionIndex };
    setAnswers(nextAnswers);

    if (optionIndex === question.correctIndex) {
      vibrateSuccess();
    } else {
      vibrateError();
    }

    const allAnswered = studyPack.questions.every(
      (q) => nextAnswers[q.id] !== undefined,
    );
    if (allAnswered && !recordedIds[activeItem.id]) {
      const correctCount = studyPack.questions.filter(
        (q) => nextAnswers[q.id] === q.correctIndex,
      ).length;
      const totalCount = studyPack.questions.length;

      recordMiniPracticeResult('dokkai', activeItem.id, correctCount, totalCount);
      setRecordedIds((prev) => ({ ...prev, [activeItem.id]: true }));

      setProgressMap((prev) => {
        const existing = prev[activeItem.id];
        const bestScore = existing
          ? Math.max(existing.bestScore, correctCount)
          : correctCount;
        const nextMap: Record<string, NewsProgressRecord> = {
          ...prev,
          [activeItem.id]: {
            bestScore,
            total: totalCount,
            completedAt: new Date().toISOString(),
          },
        };
        saveNewsProgress(nextMap);
        return nextMap;
      });

      const xp = correctCount === totalCount ? 25 : 15;
      onAwardPracticeXp?.(xp, 'learn');
    }
  };

  const handleResetQuiz = () => {
    if (!activeItem) return;
    vibrateTap();
    setAnswers({});
    setRevealedQuestionHints({});
    setRecordedIds((prev) => ({ ...prev, [activeItem.id]: false }));
  };

  const items = batchData?.items ?? [];

  const completedCount = useMemo(
    () => items.filter((item) => Boolean(progressMap[item.id])).length,
    [items, progressMap],
  );

  const featuredItem = useMemo(() => {
    if (items.length === 0) return null;
    return items.find((item) => !progressMap[item.id]) ?? items[0];
  }, [items, progressMap]);

  const remainingItems = useMemo(() => {
    if (!featuredItem) return [];
    return items.filter((item) => item.id !== featuredItem.id);
  }, [items, featuredItem]);

  const listVocabLookup = useMemo(
    () =>
      buildReadingVocabLookup({
        selectedLevel,
        dictionaryEntries,
      }),
    [selectedLevel, dictionaryEntries],
  );

  const activeArticleLookup = useMemo(() => {
    if (!activeItem) return listVocabLookup;
    const articleReadings = collectArticleRubyReadings(
      activeItem.titleSegments,
      activeItem.blocks,
    );
    return buildReadingVocabLookup({
      selectedLevel,
      keyVocab: studyPack?.keyVocab,
      outlierVocab: activeItem.outlierVocab,
      dictionaryEntries,
      articleReadings,
    });
  }, [
    activeItem,
    selectedLevel,
    studyPack?.keyVocab,
    dictionaryEntries,
    listVocabLookup,
  ]);

  const handleSelectVocab = useCallback(
    (entry: ReadingVocabEntry, paragraphText: string) => {
      vibrateTap();
      lookupAbortRef.current?.abort();
      setVocabLookupError(null);

      const contextSentence = extractContextSentence(paragraphText, entry.word);
      const cacheKey = `${entry.word}::${lang}`;
      const cached = vocabLookupCacheRef.current.get(cacheKey);

      if (entry.meaning && (lang === 'id' || entry.source === 'key_vocab')) {
        setIsLookingUpVocab(false);
        setSelectedVocab({ entry, contextSentence });
        return;
      }

      if (cached) {
        setIsLookingUpVocab(false);
        setSelectedVocab({
          entry: {
            ...entry,
            reading: entry.reading || cached.reading,
            meaning: cached.meaning || entry.meaning,
            partOfSpeech: entry.partOfSpeech || cached.partOfSpeech,
            jlptLevel: entry.jlptLevel || cached.jlptLevel,
          },
          contextSentence,
        });
        return;
      }

      // Instant local glossary, place/date resolver, and 3,730-kanji + 9,058-contoh dictionary
      const localHit = lookupLocalReadingWord(entry.word, {
        readingHint: entry.reading,
        kanjiEntries,
        lang,
      });
      if (localHit) {
        const resolved = {
          reading: entry.reading || localHit.reading,
          meaning: localHit.meaning,
          partOfSpeech: entry.partOfSpeech || localHit.partOfSpeech,
          jlptLevel: entry.jlptLevel || localHit.jlptLevel,
        };
        vocabLookupCacheRef.current.set(cacheKey, resolved);
        setIsLookingUpVocab(false);
        setSelectedVocab({
          entry: {
            ...entry,
            ...resolved,
          },
          contextSentence,
        });
        return;
      }

      setSelectedVocab({ entry, contextSentence });
      setIsLookingUpVocab(true);

      const controller = new AbortController();
      lookupAbortRef.current = controller;

      void getFirebaseAuthHeaders()
        .then((authHeaders) =>
          fetch('/api/reading-news/lookup', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
            },
            body: JSON.stringify({
              word: entry.word,
              reading: entry.reading,
              context: contextSentence,
              level: selectedLevel,
              lang,
            }),
            signal: controller.signal,
          }),
        )
        .then(async (res) => {
          const data = await parseJsonSafe<{
            reading?: string;
            meaning?: string;
            partOfSpeech?: string;
            jlptLevel?: JlptLevel;
            error?: string;
          }>(res);
          if (!res.ok || !data || !data.meaning) {
            throw new Error(
              data?.error ||
                t(
                  'Arti kosakata belum dapat ditemukan saat ini.',
                  'Could not look up the meaning right now.',
                ),
            );
          }

          const resolved = {
            reading: (data.reading || entry.reading || '').trim(),
            meaning: data.meaning.trim(),
            partOfSpeech: data.partOfSpeech?.trim() || entry.partOfSpeech,
            jlptLevel: data.jlptLevel || entry.jlptLevel,
          };
          vocabLookupCacheRef.current.set(cacheKey, resolved);

          setSelectedVocab((prev) => {
            if (!prev || prev.entry.word !== entry.word) return prev;
            return {
              ...prev,
              entry: {
                ...prev.entry,
                reading: prev.entry.reading || resolved.reading,
                meaning: resolved.meaning,
                partOfSpeech: prev.entry.partOfSpeech || resolved.partOfSpeech,
                jlptLevel: prev.entry.jlptLevel || resolved.jlptLevel,
              },
            };
          });
        })
        .catch(async (err) => {
          if ((err as { name?: string })?.name === 'AbortError') return;

          // Resilient offline/static fallback: lazily load full Kosakata + Kanji datasets on demand only when a word misses active level & server
          let activeKanjiList = kanjiEntries;
          let activeKanjiMap = kanjiByChar;
          let matchedKosakata: KosakataEntry | undefined;
          if (!getCachedAllKosakataLevels()) {
            try {
              const allKosa = await loadAllKosakataLevels();
              if (allKosa.length > 0) {
                setDictionaryEntries(allKosa);
                matchedKosakata = allKosa.find((k) => k.kata === entry.word);
              }
            } catch {
              // Ignore load errors
            }
          }
          if (!matchedKosakata && !getCachedAllKanjiLevels()) {
            try {
              activeKanjiList = await loadAllKanjiLevels();
              if (activeKanjiList.length > 0) {
                setKanjiEntries(activeKanjiList);
                activeKanjiMap = buildKanjiCharMap(activeKanjiList);
              }
            } catch {
              // Ignore load errors
            }
          }
          if (controller.signal.aborted) return;

          const lateExact = matchedKosakata
            ? {
                reading: entry.reading || matchedKosakata.baca,
                meaning: matchedKosakata.arti,
                partOfSpeech: matchedKosakata.jenis || entry.partOfSpeech || 'Kosakata',
                jlptLevel: matchedKosakata.level,
                isExact: true,
              }
            : lookupLocalReadingWord(entry.word, {
                readingHint: entry.reading,
                kanjiEntries: activeKanjiList,
                lang,
              });
          const fallback =
            lateExact ??
            buildKanjiBreakdownFallback(entry.word, {
              readingHint: entry.reading,
              kanjiByChar: activeKanjiMap,
              lang,
            });

          if (fallback) {
            const resolved = {
              reading: entry.reading || fallback.reading,
              meaning: fallback.meaning,
              partOfSpeech: entry.partOfSpeech || fallback.partOfSpeech,
              jlptLevel: entry.jlptLevel || fallback.jlptLevel,
            };
            vocabLookupCacheRef.current.set(cacheKey, resolved);
            setVocabLookupError(null);
            setSelectedVocab((prev) => {
              if (!prev || prev.entry.word !== entry.word) return prev;
              return {
                ...prev,
                entry: {
                  ...prev.entry,
                  reading: prev.entry.reading || resolved.reading,
                  meaning: resolved.meaning,
                  partOfSpeech: prev.entry.partOfSpeech || resolved.partOfSpeech,
                  jlptLevel: prev.entry.jlptLevel || resolved.jlptLevel,
                },
              };
            });
            return;
          }

          setVocabLookupError(
            err instanceof Error
              ? err.message
              : t(
                  'Gagal mencari arti kosakata.',
                  'Failed to look up vocabulary meaning.',
                ),
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLookingUpVocab(false);
          }
        });
    },
    [kanjiByChar, kanjiEntries, lang, selectedLevel, t],
  );

  const isWordInAnkiDeck = useCallback(
    (deckId: AnkiDeckId, word: string) =>
      Boolean(findExistingCustomAnkiCard(customAnkiMap, deckId, word)),
    [customAnkiMap],
  );

  const handleAddWordToAnki = useCallback(
    (payload: {
      deckId: AnkiDeckId;
      word: string;
      reading: string;
      meaning: string;
      partOfSpeech: string;
      exampleJp: string;
    }) => {
      const existing = findExistingCustomAnkiCard(
        customAnkiMap,
        payload.deckId,
        payload.word,
      );
      if (existing) return;

      const record = createCustomCardRecord(payload.deckId, {
        word: payload.word.trim().slice(0, 120),
        furigana: payload.reading.trim().slice(0, 120),
        meaning: payload.meaning.trim().slice(0, 300),
        partOfSpeech: (payload.partOfSpeech || 'Kata benda').trim().slice(0, 60),
        formula: '',
        note: t('Ditambahkan dari Materi Bacaan', 'Added from Reading Material'),
        exampleJp: payload.exampleJp.trim().slice(0, 260),
        exampleId: '',
      });

      const key = makeAnkiCustomizationKey(payload.deckId, record.cardId);
      const nextMap: AnkiCustomCardsMap = {
        ...customAnkiMap,
        [key]: record,
      };
      setCustomAnkiMap(nextMap);
      saveLocalAnkiCustomizations(nextMap);

      if (userId && userId !== 'utamago-preview') {
        saveAnkiCustomCardToFirestore(userId, record).catch((err) => {
          console.warn('Gagal menyinkronkan kartu Anki dari bacaan:', err);
        });
      }
    },
    [customAnkiMap, userId, t],
  );

  // =========================================================================
  // SINGLE SCROLLABLE READING VIEW: ARTICLE TEXT ON TOP, QUIZ DIRECTLY BELOW
  // =========================================================================
  if (activeItem) {
    const activeIdx = items.findIndex((it) => it.id === activeItem.id);
    const nextItem =
      activeIdx >= 0 && activeIdx + 1 < items.length
        ? items[activeIdx + 1]
        : null;

    const questions = studyPack?.questions ?? [];
    const allQuestionsAnswered =
      questions.length > 0 &&
      questions.every((q) => answers[q.id] !== undefined);
    const currentScore = questions.filter(
      (q) => answers[q.id] === q.correctIndex,
    ).length;
    const audioText = activeItem.plainBody || activeItem.titlePlain;

    return (
      <section
        ref={articleTopRef}
        aria-label={`${t('Bacaan', 'Reading')}: ${activeItem.titlePlain}`}
        className="mx-auto max-w-3xl space-y-6"
      >
        {/* Clean Top Bar: Back + Quick Jump to Quiz Below */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              stopJapaneseSpeech();
              setSpeakingKey(null);
              setActiveItem(null);
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('Daftar Bacaan', 'Back to List')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              quizSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface hover:border-outline"
          >
            <span>
              {questions.length > 0
                ? t(
                    `Ke Soal Latihan (${questions.length})`,
                    `Jump to Quiz (${questions.length})`,
                  )
                : t('Ke Soal Latihan', 'Jump to Quiz')}
            </span>
            <ArrowDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          </button>
        </div>

        {/* FULL ARTICLE BODY (Already Downloaded in 3-Day Batch) */}
        <article className="space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-8">
          <header className="space-y-2 border-b border-outline-variant pb-4">
            <p className="text-xs text-on-surface-variant">
              {selectedLevel} · {activeItem.publisher} ·{' '}
              {activeItem.publishedLabelId} · ~{activeItem.estimatedMinutes}{' '}
              {t('menit', 'min')}
            </p>
            <h3 className="font-kanji text-xl font-extrabold leading-[1.9] text-on-surface sm:text-2xl">
              <RubySegmentsText
                segments={activeItem.titleSegments}
                showFurigana={
                  showFurigana &&
                  (activeItem.hasFurigana ||
                    beginner ||
                    segmentsHaveAnyFurigana(activeItem.titleSegments))
                }
                lookup={activeArticleLookup}
                enrichFurigana={beginner}
                contextText={activeItem.titlePlain}
                onSelectVocab={handleSelectVocab}
              />
            </h3>
            {activeItem.isAdapted && (
              <p className="text-xs text-on-surface-variant">
                {t(
                  `Teks disesuaikan dari berita asli agar kosakata dan tata bahasanya pas untuk level ${selectedLevel}.`,
                  `Adapted from the original news report to match ${selectedLevel} vocabulary and grammar.`,
                )}
              </p>
            )}
          </header>

          {/* Beginner-Friendly Reading Tools Row */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!audioText}
              onClick={() =>
                handleSpeakToggle(`body-${activeItem.id}`, audioText)
              }
              className="m3-tactile inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover disabled:opacity-50"
            >
              {speakingKey === `body-${activeItem.id}` ? (
                <>
                  <Square
                    className="h-3.5 w-3.5 fill-current"
                    aria-hidden="true"
                  />
                  <span>{t('Hentikan Suara', 'Stop Audio')}</span>
                </>
              ) : (
                <>
                  <Play
                    className="h-3.5 w-3.5 fill-current"
                    aria-hidden="true"
                  />
                  <span>{t('Dengarkan Suara', 'Listen')}</span>
                </>
              )}
            </button>

            <QuickSpeechRateToggle />

            {(activeItem.hasFurigana || beginner) && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setShowFurigana((prev) => !prev);
                }}
                aria-pressed={showFurigana}
                className={`m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  showFurigana
                    ? 'border-primary bg-primary-container/50 text-on-surface'
                    : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline'
                }`}
              >
                {showFurigana ? (
                  <Eye className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {showFurigana
                    ? t('Furigana: Aktif', 'Furigana: On')
                    : t('Furigana: Mati', 'Furigana: Off')}
                </span>
              </button>
            )}
          </div>

          <p className="text-xs text-on-surface-variant">
            {t(
              'Ketuk kata bergaris bawah di teks untuk melihat arti dan menambahkannya ke Anki.',
              'Tap underlined words in the text to view their meaning and add them to Anki.',
            )}
          </p>

          {/* Full Japanese Article Paragraphs */}
          <div className="rounded-xl bg-surface p-5 sm:p-6">
            <ArticleBlocksView
              blocks={activeItem.blocks}
              showFurigana={showFurigana && (activeItem.hasFurigana || beginner)}
              isBeginner={beginner}
              lookup={activeArticleLookup}
              onSelectVocab={handleSelectVocab}
            />
          </div>

          {/* Optional Study Helpers (Collapsed by Default) */}
          {(studyPack ||
            activeItem.classificationReason ||
            (activeItem.keyGrammar && activeItem.keyGrammar.length > 0)) && (
            <div className="space-y-3 border-t border-outline-variant pt-4">
              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
                {studyPack?.summary && (
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setShowSummary((prev) => !prev);
                    }}
                    aria-expanded={showSummary}
                    className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-between gap-2 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-xs font-semibold text-on-surface hover:border-outline sm:w-auto sm:justify-center sm:gap-1.5 sm:px-3.5 sm:py-2"
                  >
                    <span>
                      {showSummary
                        ? t('Tutup Ringkasan', 'Hide Summary')
                        : t('Lihat Ringkasan Arti', 'Show Summary')}
                    </span>
                    {showSummary ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-on-surface-variant sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-on-surface-variant sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}

                {studyPack && studyPack.keyVocab.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setShowVocab((prev) => !prev);
                    }}
                    aria-expanded={showVocab}
                    className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-between gap-2 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-xs font-semibold text-on-surface hover:border-outline sm:w-auto sm:justify-center sm:gap-1.5 sm:px-3.5 sm:py-2"
                  >
                    <span>
                      {showVocab
                        ? t('Tutup Kosakata', 'Hide Vocabulary')
                        : t(
                            `Kosakata Penting (${studyPack.keyVocab.length})`,
                            `Key Vocabulary (${studyPack.keyVocab.length})`,
                          )}
                    </span>
                    {showVocab ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-on-surface-variant sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-on-surface-variant sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}

                {(activeItem.classificationReason ||
                  (activeItem.keyGrammar && activeItem.keyGrammar.length > 0)) && (
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setShowAnalysis((prev) => !prev);
                    }}
                    aria-expanded={showAnalysis}
                    className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-between gap-2 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-xs font-semibold text-on-surface hover:border-outline sm:w-auto sm:justify-center sm:gap-1.5 sm:px-3.5 sm:py-2"
                  >
                    <span>
                      {showAnalysis
                        ? t('Tutup Analisis Level', 'Hide Level Analysis')
                        : t(`Analisis Level ${selectedLevel}`, `${selectedLevel} Level Analysis`)}
                    </span>
                    {showAnalysis ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-on-surface-variant sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-on-surface-variant sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>

              {showSummary && studyPack?.summary && (
                <div className="rounded-xl bg-surface p-4">
                  <p className="text-xs font-bold text-primary">
                    {t('Ringkasan Isi Berita', 'Article Summary')}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
                    {studyPack.summary}
                  </p>
                </div>
              )}

              {showAnalysis &&
                (activeItem.classificationReason ||
                  (activeItem.keyGrammar && activeItem.keyGrammar.length > 0)) && (
                  <div className="space-y-2.5 rounded-xl bg-surface p-4 text-xs leading-relaxed sm:text-sm">
                    <p className="text-xs font-bold text-primary">
                      {t(
                        `Analisis Kurikulum JLPT (${selectedLevel})`,
                        `JLPT Curriculum Analysis (${selectedLevel})`,
                      )}
                    </p>
                    {activeItem.classificationReason && (
                      <p className="text-on-surface-variant">
                        <strong className="font-semibold text-on-surface">
                          {t('Alasan Singkat: ', 'Brief Reason: ')}
                        </strong>
                        {activeItem.classificationReason}
                      </p>
                    )}
                    {activeItem.keyGrammar && activeItem.keyGrammar.length > 0 && (
                      <p className="text-on-surface-variant">
                        <strong className="font-semibold text-on-surface">
                          {t('Pola Tata Bahasa Kunci: ', 'Key Grammar: ')}
                        </strong>
                        <span className="font-kanji text-on-surface">
                          {activeItem.keyGrammar.join(' · ')}
                        </span>
                      </p>
                    )}
                    {activeItem.outlierVocab &&
                      activeItem.outlierVocab.length > 0 && (
                        <div className="space-y-1.5 text-on-surface-variant">
                          <strong className="font-semibold text-on-surface">
                            {t('Kosakata Sulit (Ketuk untuk Arti): ', 'Difficult Vocabulary (Tap for Meaning): ')}
                          </strong>
                          <div className="flex flex-wrap gap-1.5">
                            {activeItem.outlierVocab.map((rawWord, idx) => {
                              const cleaned = rawWord
                                .replace(/[（(][^）)]*[）)]/g, '')
                                .trim();
                              const lookupHit = activeArticleLookup.entries.get(cleaned);
                              const entry: ReadingVocabEntry = lookupHit ?? {
                                word: cleaned || rawWord,
                                reading: activeArticleLookup.readings.get(cleaned) || '',
                                meaning: '',
                                source: 'outlier',
                                isDifficult: true,
                              };
                              return (
                                <button
                                  key={`${cleaned}-${idx}`}
                                  type="button"
                                  onClick={() =>
                                    handleSelectVocab(entry, activeItem.plainBody)
                                  }
                                  className="m3-tactile inline-flex min-h-[36px] items-center rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 font-kanji text-xs font-semibold text-on-surface transition-colors hover:border-primary hover:bg-primary-container/50"
                                >
                                  {rawWord}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>
                )}

              {showVocab && studyPack && studyPack.keyVocab.length > 0 && (
                <div className="rounded-xl bg-surface p-4">
                  <ul className="divide-y divide-outline-variant">
                    {studyPack.keyVocab.map((vocab, vIdx) => {
                      const saveKey = `news-${activeItem.id}-${vIdx}`;
                      const saved = isStudyItemSaved(
                        studyNotes,
                        'fondasi',
                        saveKey,
                      );
                      const inAnki = isWordInAnkiDeck(selectedLevel, vocab.ja);
                      const vocabSpeakKey = `vocab-${activeItem.id}-${vIdx}`;

                      return (
                        <li
                          key={saveKey}
                          className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectVocab(
                                {
                                  word: vocab.ja,
                                  reading: vocab.reading || '',
                                  meaning: vocab.meaning,
                                  source: 'key_vocab',
                                  isDifficult: true,
                                },
                                activeItem.plainBody,
                              )
                            }
                            className="min-w-0 flex-1 text-left transition-colors hover:text-primary"
                          >
                            <p className="font-kanji text-sm font-bold text-on-surface">
                              {vocab.ja}{' '}
                              {vocab.reading && (
                                <span className="font-normal text-on-surface-variant">
                                  ({vocab.reading})
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-on-surface-variant">
                              {vocab.meaning}
                            </p>
                          </button>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={inAnki}
                              onClick={() => {
                                vibrateSuccess();
                                handleAddWordToAnki({
                                  deckId: selectedLevel,
                                  word: vocab.ja,
                                  reading: vocab.reading || '',
                                  meaning: vocab.meaning,
                                  partOfSpeech: 'Kata benda',
                                  exampleJp: extractContextSentence(
                                    activeItem.plainBody,
                                    vocab.ja,
                                  ),
                                });
                              }}
                              className={`m3-tactile inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                                inAnki
                                  ? 'border-success bg-success-container text-on-success-container'
                                  : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-primary hover:text-primary'
                              }`}
                            >
                              {inAnki ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('Di Anki', 'In Anki')}</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('Ke Anki', 'Add Anki')}</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label={`${t('Dengar', 'Listen')} ${vocab.ja}`}
                              onClick={() =>
                                handleSpeakToggle(vocabSpeakKey, vocab.ja)
                              }
                              className={`m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                                speakingKey === vocabSpeakKey
                                  ? 'bg-primary-container text-primary'
                                  : 'text-on-surface-variant hover:bg-surface-container hover:text-primary'
                              }`}
                            >
                              <Volume2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={
                                saved
                                  ? t(
                                      `Hapus ${vocab.ja} dari tersimpan`,
                                      `Remove ${vocab.ja} from saved`,
                                    )
                                  : t(`Simpan ${vocab.ja}`, `Save ${vocab.ja}`)
                              }
                              aria-pressed={saved}
                              onClick={() => {
                                vibrateTap();
                                toggleStudyBookmark('fondasi', saveKey);
                              }}
                              className={`m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                                saved
                                  ? 'text-primary'
                                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                              }`}
                            >
                              <Bookmark
                                className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </article>

        {/* COMPREHENSION QUIZ DIRECTLY BELOW ARTICLE (SCROLL UP ANYTIME TO RE-READ) */}
        <div
          ref={quizSectionRef}
          className="scroll-mt-4 space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-4">
            <div className="space-y-0.5">
              <h3 className="font-display text-lg font-extrabold text-on-surface">
                {t('Soal Pemahaman Bacaan', 'Reading Comprehension Quiz')}
              </h3>
              <p className="text-xs text-on-surface-variant">
                {t(
                  'Jawab berdasarkan teks di atas. Gulir ke atas kapan saja jika perlu cek ulang bacaannya.',
                  'Answer based on the text above. Scroll up anytime to re-check the passage.',
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {allQuestionsAnswered && (
                <span className="font-mono text-sm font-bold tabular-nums text-success">
                  {t('Skor', 'Score')} {currentScore}/{questions.length}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  articleTopRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }}
                className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface-variant hover:border-outline hover:text-on-surface"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Ke Teks', 'Back to Text')}</span>
              </button>
            </div>
          </div>

          {isLoadingQuiz && (
            <div
              role="status"
              aria-label={t('Menyusun soal latihan', 'Preparing questions')}
              className="space-y-4 py-2"
            >
              <p className="text-xs text-on-surface-variant">
                {t(
                  `Sedang menyusun soal pemahaman level ${selectedLevel} dari bacaan di atas…`,
                  `Preparing ${selectedLevel} comprehension questions for the text above…`,
                )}
              </p>
              {[0, 1, 2].map((slot) => (
                <div
                  key={slot}
                  className="space-y-2 rounded-xl border border-outline-variant/60 bg-surface p-4"
                >
                  <div className="h-4 w-4/5 rounded bg-surface-container-high" />
                  <div className="h-10 w-full rounded-lg bg-surface-container" />
                  <div className="h-10 w-full rounded-lg bg-surface-container" />
                </div>
              ))}
            </div>
          )}

          {!isLoadingQuiz && quizError && (
            <div className="rounded-xl bg-surface p-5 text-center">
              <AlertCircle
                className="mx-auto h-5 w-5 text-primary"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-bold text-on-surface">
                {quizError}
              </p>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  void fetchStudyPack(activeItem);
                }}
                className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Coba Buat Soal Lagi', 'Retry Questions')}</span>
              </button>
            </div>
          )}

          {!isLoadingQuiz && questions.length > 0 && (
            <div className="space-y-7">
              {questions.map((q, qIdx) => {
                const picked = answers[q.id];
                const isDone = picked !== undefined;
                const isCorrect = picked === q.correctIndex;
                const isHintVisible = Boolean(revealedQuestionHints[q.id]);

                return (
                  <div key={q.id} className="space-y-3">
                    <div className="space-y-1.5">
                      <p className="font-kanji text-base font-bold leading-[1.9] text-on-surface">
                        {qIdx + 1}.{' '}
                        {beginner && showFurigana ? (
                          <RubySegmentsText
                            segments={annotatePlainJapaneseWithFurigana(
                              q.questionJa,
                              activeArticleLookup,
                            )}
                            showFurigana
                          />
                        ) : (
                          q.questionJa
                        )}
                      </p>
                      {q.questionTranslation && (
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              vibrateTap();
                              setRevealedQuestionHints((prev) => ({
                                ...prev,
                                [q.id]: !prev[q.id],
                              }));
                            }}
                            aria-expanded={isHintVisible}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant/80 bg-surface px-2.5 py-1 text-xs font-semibold text-on-surface-variant transition-colors hover:border-outline hover:text-on-surface"
                          >
                            {isHintVisible ? (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {isHintVisible
                                ? t('Sembunyikan arti', 'Hide meaning')
                                : t('Tunjukkan arti', 'Show meaning')}
                            </span>
                          </button>
                          {isHintVisible && (
                            <p className="text-xs leading-relaxed text-on-surface-variant">
                              {q.questionTranslation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = picked === optIdx;
                        const isCorrectOpt = optIdx === q.correctIndex;
                        let tone =
                          'border-outline-variant bg-surface text-on-surface hover:border-outline';
                        if (isDone) {
                          if (isCorrectOpt) {
                            tone =
                              'border-success bg-success-container text-on-success-container';
                          } else if (isPicked) {
                            tone =
                              'border-primary bg-primary-container text-on-primary-container';
                          } else {
                            tone =
                              'border-outline-variant/60 bg-surface text-on-surface-variant opacity-65';
                          }
                        }

                        return (
                          <button
                            key={`${q.id}-${optIdx}`}
                            type="button"
                            disabled={isDone}
                            onClick={() => handleAnswerQuestion(q.id, optIdx)}
                            className={`m3-tactile flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left font-kanji text-sm font-semibold leading-[1.8] transition-colors ${tone}`}
                          >
                            <span>
                              {beginner && showFurigana ? (
                                <RubySegmentsText
                                  segments={annotatePlainJapaneseWithFurigana(
                                    opt,
                                    activeArticleLookup,
                                  )}
                                  showFurigana
                                />
                              ) : (
                                opt
                              )}
                            </span>
                            {isDone && isCorrectOpt && (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-success"
                                aria-hidden="true"
                              />
                            )}
                            {isDone && isPicked && !isCorrectOpt && (
                              <XCircle
                                className="h-4 w-4 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isDone && (
                      <p
                        className={`text-xs leading-relaxed sm:text-sm ${
                          isCorrect
                            ? 'text-on-surface-variant'
                            : 'text-on-surface'
                        }`}
                      >
                        <strong
                          className={
                            isCorrect ? 'text-success' : 'text-primary'
                          }
                        >
                          {isCorrect
                            ? t('Benar · ', 'Correct · ')
                            : t('Pembahasan · ', 'Explanation · ')}
                        </strong>
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {allQuestionsAnswered && (
            <div className="flex flex-col gap-2.5 border-t border-outline-variant pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-bold text-on-surface">
                {t(
                  `Hasil latihan: ${currentScore} dari ${questions.length} benar`,
                  `Result: ${currentScore} of ${questions.length} correct`,
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Ulangi Soal', 'Retry Quiz')}</span>
                </button>
                {nextItem && (
                  <button
                    type="button"
                    onClick={() => handleOpenItem(nextItem)}
                    className="m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                  >
                    <span>{t('Bacaan Berikutnya', 'Next Article')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <ReadingVocabDialog
          selected={selectedVocab}
          defaultDeckId={selectedLevel}
          isLookingUp={isLookingUpVocab}
          lookupError={vocabLookupError}
          isAlreadyInDeck={isWordInAnkiDeck}
          onAddToAnki={handleAddWordToAnki}
          onClose={() => {
            lookupAbortRef.current?.abort();
            setIsLookingUpVocab(false);
            setSelectedVocab(null);
          }}
        />
      </section>
    );
  }

  // =========================================================================
  // CALM, BEGINNER-FRIENDLY 3-DAY BATCH LIST VIEW
  // =========================================================================
  const nextRefreshLabel = formatShortCycleDate(batchData?.nextRefreshAt, lang);
  const targetCount = batchData?.targetPerLevel ?? 6;
  const cycleDays = batchData?.cycleDays ?? 3;
  const perDay = batchData?.articlesPerDay ?? 2;

  return (
    <section
      aria-label={t('Daftar bacaan berita Jepang', 'Japanese reading list')}
      className="mx-auto max-w-5xl space-y-6"
    >
      {/* Simple, Clear Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-extrabold text-on-surface sm:text-xl">
            {t(`Bacaan ${selectedLevel}`, `${selectedLevel} Reading`)}
          </h3>
          <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
            {t(
              `Paket ${targetCount} bacaan untuk ${cycleDays} hari (${perDay} bacaan/hari)${nextRefreshLabel ? ` · Pembaruan berikutnya ${nextRefreshLabel}` : ''}.`,
              `${targetCount} curated readings for ${cycleDays} days (${perDay}/day)${nextRefreshLabel ? ` · Next refresh ${nextRefreshLabel}` : ''}.`,
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {items.length > 0 && (
            <span className="font-mono text-xs font-bold tabular-nums text-on-surface-variant">
              {t('Selesai', 'Done')} {completedCount}/{items.length}
            </span>
          )}
          <button
            type="button"
            disabled={isLoadingBatch}
            onClick={() => {
              vibrateTap();
              void loadLevelBatch(true);
            }}
            aria-label={t('Muat ulang daftar bacaan', 'Reload reading list')}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface-variant hover:border-outline hover:text-on-surface disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingBatch ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{t('Segarkan', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoadingBatch && (
        <div className="space-y-2">
          <p className="text-xs text-on-surface-variant">
            {t(
              `Menyiapkan paket bacaan ${selectedLevel} untuk 3 hari…`,
              `Preparing your 3-day ${selectedLevel} reading batch…`,
            )}
          </p>
          <NewsFeedSkeleton
            label={t(
              `Memuat paket bacaan ${selectedLevel}`,
              `Loading ${selectedLevel} reading batch`,
            )}
          />
        </div>
      )}

      {/* Error State */}
      {!isLoadingBatch && batchError && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
          <AlertCircle
            className="mx-auto h-5 w-5 text-primary"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-bold text-on-surface">{batchError}</p>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              void loadLevelBatch(true);
            }}
            className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('Coba Lagi', 'Try Again')}</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoadingBatch && !batchError && items.length === 0 && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
          <p className="text-sm font-semibold text-on-surface">
            {t(
              'Belum ada bacaan yang siap untuk level ini.',
              'No readings are ready for this level yet.',
            )}
          </p>
        </div>
      )}

      {/* Featured "Start Here" Card */}
      {!isLoadingBatch && !batchError && featuredItem && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-6">
          <p className="text-xs font-bold text-primary">
            {t('Mulai dari Bacaan Ini', 'Start With This Reading')}
          </p>

          <h4 className="mt-2 font-kanji text-lg font-extrabold leading-[1.95] text-on-surface sm:text-xl">
            <RubySegmentsText
              segments={featuredItem.titleSegments}
              showFurigana={beginner}
              lookup={listVocabLookup}
              enrichFurigana={beginner}
            />
          </h4>

          {featuredItem.excerptPlain && (
            <p className="mt-2 line-clamp-2 font-kanji text-sm leading-[1.95] text-on-surface-variant">
              {beginner && featuredItem.blocks[0]?.segments?.length ? (
                <RubySegmentsText
                  segments={featuredItem.blocks[0].segments}
                  showFurigana
                  lookup={listVocabLookup}
                  enrichFurigana
                />
              ) : (
                featuredItem.excerptPlain
              )}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
            <p className="text-xs text-on-surface-variant">
              {featuredItem.publisher} · {featuredItem.publishedLabelId} · ~
              {featuredItem.estimatedMinutes} {t('menit', 'min')}
              {featuredItem.isAdapted
                ? ` · ${t(`Disesuaikan ke ${selectedLevel}`, `Adapted for ${selectedLevel}`)}`
                : ''}
            </p>

            <button
              type="button"
              onClick={() => handleOpenItem(featuredItem)}
              className="m3-tactile inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
            >
              <span>{t('Mulai Baca', 'Start Reading')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Clean Numbered List of Remaining Readings in the 3-Day Batch */}
      {!isLoadingBatch && !batchError && remainingItems.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-on-surface-variant">
            {t('Bacaan Lainnya di Paket 3 Hari Ini', 'More Readings in This 3-Day Batch')}
          </h4>

          <div className="grid gap-3 lg:grid-cols-2">
            {remainingItems.map((item, idx) => {
              const progress = progressMap[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className="group flex h-full w-full items-start justify-between gap-4 rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-4 text-left transition-colors hover:border-outline hover:bg-surface sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 w-5 shrink-0 font-mono text-xs font-bold tabular-nums text-on-surface-variant">
                      {idx + 2}.
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="font-kanji text-sm font-bold leading-[1.95] text-on-surface group-hover:text-primary sm:text-base">
                        <RubySegmentsText
                          segments={item.titleSegments}
                          showFurigana={beginner}
                          lookup={listVocabLookup}
                          enrichFurigana={beginner}
                        />
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {item.publisher} · {item.publishedLabelId} · ~
                        {item.estimatedMinutes} {t('menit', 'min')}
                        {item.isAdapted
                          ? ` · ${t(`Disesuaikan ke ${selectedLevel}`, `Adapted for ${selectedLevel}`)}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 pt-0.5">
                    {progress && (
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-success">
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {progress.bestScore}/{progress.total}
                      </span>
                    )}
                    <ArrowRight
                      className="h-4 w-4 text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
