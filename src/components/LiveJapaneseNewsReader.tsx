import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import { recordMiniPracticeResult } from '../utils/foundationsProgress';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import type {
  ArticleFullContentResponse,
  ArticleStudyPackResponse,
  JapaneseNewsFeedResponse,
  JapaneseNewsItem,
  NewsContentBlock,
  NewsRubySegment,
  NewsSourceId,
} from '../utils/japaneseNewsFeed';
import { speakJapanese, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import {
  isStudyItemSaved,
  loadStudyNotes,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';
import { NewsFeedSkeleton } from './SkeletonLoaders';

interface LiveJapaneseNewsReaderProps {
  selectedLevel: JlptLevel;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

interface NewsProgressRecord {
  bestScore: number;
  total: number;
  completedAt: string;
}

type AdvancedTopicFilter = 'all' | 'nippon-ja' | 'bbc-ja';
type ReadingStage = 'read' | 'quiz';

const PROGRESS_STORAGE_KEY = 'utamago_live_news_quiz_progress_v1';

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
    const entries = Object.entries(map).slice(-120);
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

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text.trim()) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function interleaveNewsItems(
  first: JapaneseNewsItem[],
  second: JapaneseNewsItem[],
): JapaneseNewsItem[] {
  const merged: JapaneseNewsItem[] = [];
  const maxLen = Math.max(first.length, second.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (first[i]) merged.push(first[i]);
    if (second[i]) merged.push(second[i]);
  }
  return merged;
}

function RubySegmentsText({
  segments,
  showFurigana,
  className = '',
}: {
  segments: NewsRubySegment[];
  showFurigana: boolean;
  className?: string;
}) {
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.reading && showFurigana ? (
          <ruby key={i} className="ruby-align">
            {seg.text}
            <rp>(</rp>
            <rt className="font-kanji text-[0.58em] font-medium text-on-surface-variant select-none">
              {seg.reading}
            </rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </span>
  );
}

function ArticleBlocksView({
  blocks,
  showFurigana,
  isBeginner,
}: {
  blocks: NewsContentBlock[];
  showFurigana: boolean;
  isBeginner: boolean;
}) {
  const textSizeClass = isBeginner
    ? 'text-[17px] leading-[2.35] sm:text-lg'
    : 'text-base leading-[2.15] sm:text-[17px]';

  return (
    <div className="space-y-4">
      {blocks.map((block, bIdx) => {
        if (block.kind === 'heading') {
          return (
            <h4
              key={bIdx}
              className="pt-2 font-kanji text-base font-extrabold leading-[1.9] text-on-surface sm:text-lg"
            >
              <RubySegmentsText
                segments={block.segments}
                showFurigana={showFurigana}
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
            />
          </p>
        );
      })}
    </div>
  );
}

export function LiveJapaneseNewsReader({
  selectedLevel,
  onAwardPracticeXp,
}: LiveJapaneseNewsReaderProps) {
  const { lang, t } = useLanguage();
  const beginner = isBeginnerLevel(selectedLevel);

  const [topicFilter, setTopicFilter] = useState<AdvancedTopicFilter>('all');
  const [showFurigana, setShowFurigana] = useState<boolean>(beginner);
  const [items, setItems] = useState<JapaneseNewsItem[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [activeItem, setActiveItem] = useState<JapaneseNewsItem | null>(null);
  const [readingStage, setReadingStage] = useState<ReadingStage>('read');
  const [showTextReferenceInQuiz, setShowTextReferenceInQuiz] = useState(false);

  const [articleBlocks, setArticleBlocks] = useState<NewsContentBlock[]>([]);
  const [articlePlainBody, setArticlePlainBody] = useState<string>('');
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [articleError, setArticleError] = useState<string | null>(null);

  const [studyPack, setStudyPack] = useState<ArticleStudyPackResponse | null>(
    null,
  );
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const [showSummary, setShowSummary] = useState(false);
  const [showVocab, setShowVocab] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [recordedIds, setRecordedIds] = useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [progressMap, setProgressMap] = useState<
    Record<string, NewsProgressRecord>
  >(() => loadNewsProgress());
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );

  const articleCacheRef = useRef<
    Map<string, { blocks: NewsContentBlock[]; plainBody: string }>
  >(new Map());
  const studyPackCacheRef = useRef<Map<string, ArticleStudyPackResponse>>(
    new Map(),
  );

  useEffect(() => {
    const unsubNotes = subscribeStudyNotes(setStudyNotes);
    return () => {
      unsubNotes();
      stopJapaneseSpeech();
    };
  }, []);

  // Automatically align reading difficulty and Furigana when JLPT level changes
  useEffect(() => {
    stopJapaneseSpeech();
    setSpeakingKey(null);
    setActiveItem(null);
    setReadingStage('read');
    setTopicFilter('all');
    setShowFurigana(isBeginnerLevel(selectedLevel));
  }, [selectedLevel]);

  const fetchSourceFeed = useCallback(
    async (
      sourceId: NewsSourceId,
      forceRefresh: boolean,
      signal?: AbortSignal,
    ): Promise<JapaneseNewsItem[]> => {
      const params = new URLSearchParams({ source: sourceId });
      if (forceRefresh) params.set('refresh', '1');
      const res = await fetch(`/api/reading-news?${params.toString()}`, {
        signal,
      });
      const data = await parseJsonSafe<
        JapaneseNewsFeedResponse | { error?: string }
      >(res);
      if (!res.ok || !data || !('items' in data)) {
        throw new Error(
          (data && 'error' in data && data.error) ||
            t(
              'Gagal memuat daftar berita Jepang. Coba lagi sebentar.',
              'Failed to load Japanese news list. Please try again shortly.',
            ),
        );
      }
      return data.items;
    },
    [t],
  );

  const loadLevelFeed = useCallback(
    async (forceRefresh = false, signal?: AbortSignal) => {
      setIsLoadingFeed(true);
      setFeedError(null);
      try {
        if (beginner) {
          const easyItems = await fetchSourceFeed(
            'yasashii',
            forceRefresh,
            signal,
          );
          if (!signal?.aborted) setItems(easyItems);
        } else {
          // For N3-N1, fetch both Japan society/culture and international Japanese news seamlessly
          const [nipponResult, bbcResult] = await Promise.allSettled([
            fetchSourceFeed('nippon-ja', forceRefresh, signal),
            fetchSourceFeed('bbc-ja', forceRefresh, signal),
          ]);
          if (signal?.aborted) return;

          const nipponItems =
            nipponResult.status === 'fulfilled' ? nipponResult.value : [];
          const bbcItems =
            bbcResult.status === 'fulfilled' ? bbcResult.value : [];

          if (nipponItems.length === 0 && bbcItems.length === 0) {
            const firstErr =
              nipponResult.status === 'rejected'
                ? nipponResult.reason
                : bbcResult.status === 'rejected'
                  ? bbcResult.reason
                  : null;
            throw firstErr instanceof Error
              ? firstErr
              : new Error(
                  t(
                    'Berita sedang tidak dapat dimuat dari internet.',
                    'News articles could not be loaded right now.',
                  ),
                );
          }

          setItems(interleaveNewsItems(nipponItems, bbcItems));
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setFeedError(
          err instanceof Error
            ? err.message
            : t(
                'Berita sedang tidak dapat dimuat.',
                'News feed is temporarily unavailable.',
              ),
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoadingFeed(false);
        }
      }
    },
    [beginner, fetchSourceFeed, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLevelFeed(false, controller.signal);
    return () => controller.abort();
  }, [loadLevelFeed]);

  const visibleItems = useMemo(() => {
    if (beginner || topicFilter === 'all') return items;
    return items.filter((item) => item.sourceId === topicFilter);
  }, [beginner, items, topicFilter]);

  const fetchStudyPack = useCallback(
    async (
      item: JapaneseNewsItem,
      plainText: string,
      signal?: AbortSignal,
    ) => {
      const packKey = `${item.id}::${selectedLevel}::${lang}`;
      const cachedPack = studyPackCacheRef.current.get(packKey);
      if (cachedPack) {
        setStudyPack(cachedPack);
        setQuizError(null);
        setIsLoadingQuiz(false);
        return;
      }

      setIsLoadingQuiz(true);
      setQuizError(null);
      setStudyPack(null);
      try {
        const res = await fetch('/api/reading-news/quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            articleId: item.id,
            title: item.titlePlain,
            bodyText: plainText,
            level: selectedLevel,
            lang,
          }),
          signal,
        });
        const data = await parseJsonSafe<
          ArticleStudyPackResponse | { error?: string }
        >(res);
        if (!res.ok || !data || !('questions' in data)) {
          throw new Error(
            (data && 'error' in data && data.error) ||
              t(
                'Soal pemahaman belum dapat dibuat untuk berita ini.',
                'Could not generate comprehension questions for this article.',
              ),
          );
        }
        studyPackCacheRef.current.set(packKey, data);
        setStudyPack(data);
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
    [selectedLevel, lang, t],
  );

  const loadFullArticleAndQuiz = useCallback(
    async (item: JapaneseNewsItem, signal?: AbortSignal) => {
      setShowSummary(false);
      setShowVocab(false);
      setShowTextReferenceInQuiz(false);
      setAnswers({});
      setStudyPack(null);
      setQuizError(null);
      setArticleError(null);

      if (item.hasFullBodyInFeed && item.blocks.length > 0) {
        setArticleBlocks(item.blocks);
        setArticlePlainBody(item.plainBody);
        setIsLoadingArticle(false);
        await fetchStudyPack(item, item.plainBody, signal);
        return;
      }

      const cachedArticle = articleCacheRef.current.get(item.id);
      if (cachedArticle) {
        setArticleBlocks(cachedArticle.blocks);
        setArticlePlainBody(cachedArticle.plainBody);
        setIsLoadingArticle(false);
        await fetchStudyPack(item, cachedArticle.plainBody, signal);
        return;
      }

      setArticleBlocks([]);
      setArticlePlainBody('');
      setIsLoadingArticle(true);
      try {
        const params = new URLSearchParams({
          source: item.sourceId,
          url: item.articleUrl,
        });
        const res = await fetch(
          `/api/reading-news/article?${params.toString()}`,
          { signal },
        );
        const data = await parseJsonSafe<
          ArticleFullContentResponse | { error?: string }
        >(res);
        if (!res.ok || !data || !('blocks' in data) || data.blocks.length === 0) {
          throw new Error(
            (data && 'error' in data && data.error) ||
              t(
                'Isi lengkap berita belum dapat dimuat di dalam aplikasi.',
                'Could not load the full article inside the app.',
              ),
          );
        }
        articleCacheRef.current.set(item.id, {
          blocks: data.blocks,
          plainBody: data.plainBody,
        });
        setArticleBlocks(data.blocks);
        setArticlePlainBody(data.plainBody);
        setIsLoadingArticle(false);
        await fetchStudyPack(item, data.plainBody, signal);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setIsLoadingArticle(false);
        setArticleError(
          err instanceof Error
            ? err.message
            : t(
                'Gagal memuat isi lengkap artikel.',
                'Failed to load full article content.',
              ),
        );
      }
    },
    [fetchStudyPack, t],
  );

  useEffect(() => {
    if (!activeItem) return;
    const controller = new AbortController();
    void loadFullArticleAndQuiz(activeItem, controller.signal);
    return () => controller.abort();
  }, [activeItem, loadFullArticleAndQuiz]);

  const handleOpenItem = (item: JapaneseNewsItem) => {
    vibrateTap();
    stopJapaneseSpeech();
    setSpeakingKey(null);
    setReadingStage('read');
    setActiveItem(item);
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
    setRecordedIds((prev) => ({ ...prev, [activeItem.id]: false }));
  };

  const completedCount = useMemo(
    () => visibleItems.filter((item) => Boolean(progressMap[item.id])).length,
    [visibleItems, progressMap],
  );

  // Pick one clear featured article (first unread, or first item if all read)
  const featuredItem = useMemo(() => {
    if (visibleItems.length === 0) return null;
    return visibleItems.find((item) => !progressMap[item.id]) ?? visibleItems[0];
  }, [visibleItems, progressMap]);

  const remainingItems = useMemo(() => {
    if (!featuredItem) return [];
    return visibleItems.filter((item) => item.id !== featuredItem.id);
  }, [visibleItems, featuredItem]);

  // =========================================================================
  // GUIDED 2-STEP IN-APP READING & QUIZ VIEW (Calm, Single-Focus Flow)
  // =========================================================================
  if (activeItem) {
    const activeIdx = visibleItems.findIndex((it) => it.id === activeItem.id);
    const nextItem =
      activeIdx >= 0 && activeIdx + 1 < visibleItems.length
        ? visibleItems[activeIdx + 1]
        : null;

    const questions = studyPack?.questions ?? [];
    const allQuestionsAnswered =
      questions.length > 0 &&
      questions.every((q) => answers[q.id] !== undefined);
    const currentScore = questions.filter(
      (q) => answers[q.id] === q.correctIndex,
    ).length;
    const audioText = articlePlainBody || activeItem.titlePlain;

    return (
      <section
        aria-label={`${t('Bacaan', 'Reading')}: ${activeItem.titlePlain}`}
        className="mx-auto max-w-3xl space-y-5"
      >
        {/* Clean Top Navigation + 2-Step Switcher */}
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

          {/* Simple Step Indicator Tabs */}
          <div
            role="tablist"
            aria-label={t('Tahap belajar bacaan', 'Reading steps')}
            className="flex items-center gap-4"
          >
            <button
              type="button"
              role="tab"
              aria-selected={readingStage === 'read'}
              onClick={() => {
                vibrateTap();
                setReadingStage('read');
              }}
              className={`min-h-[44px] whitespace-nowrap border-b-2 px-1 text-xs font-bold transition-colors ${
                readingStage === 'read'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              1. {t('Baca Teks', 'Read Text')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={readingStage === 'quiz'}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setSpeakingKey(null);
                setReadingStage('quiz');
              }}
              className={`min-h-[44px] whitespace-nowrap border-b-2 px-1 text-xs font-bold transition-colors ${
                readingStage === 'quiz'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              2. {t('Soal Latihan', 'Quiz')}
              {questions.length > 0 ? ` (${questions.length})` : ''}
            </button>
          </div>
        </div>

        {/* STEP 1: READ THE FULL ARTICLE IN-APP */}
        {readingStage === 'read' && (
          <article className="space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-8">
            <header className="space-y-2 border-b border-outline-variant pb-4">
              <p className="text-xs text-on-surface-variant">
                {selectedLevel} · {activeItem.publisher} ·{' '}
                {activeItem.publishedLabelId}
              </p>
              <h3 className="font-kanji text-xl font-extrabold leading-[1.9] text-on-surface sm:text-2xl">
                <RubySegmentsText
                  segments={activeItem.titleSegments}
                  showFurigana={showFurigana && activeItem.hasFurigana}
                />
              </h3>
            </header>

            {/* Beginner-Friendly Reading Tools Row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isLoadingArticle || !audioText}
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

              {activeItem.hasFurigana && (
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
                      ? t('Cara Baca: Aktif', 'Furigana: On')
                      : t('Cara Baca: Mati', 'Furigana: Off')}
                  </span>
                </button>
              )}
            </div>

            {/* Article Body */}
            {isLoadingArticle ? (
              <div
                role="status"
                aria-label={t('Memuat isi lengkap berita', 'Loading full article')}
                className="space-y-3 rounded-xl bg-surface p-5 sm:p-6"
              >
                <div className="h-4 w-5/6 rounded bg-surface-container-high" />
                <div className="h-4 w-full rounded bg-surface-container-high" />
                <div className="h-4 w-11/12 rounded bg-surface-container-high" />
                <div className="h-4 w-4/5 rounded bg-surface-container-high" />
                <p className="pt-2 text-xs text-on-surface-variant">
                  {t(
                    'Memuat teks lengkap berita ke dalam aplikasi…',
                    'Loading full article inside the app…',
                  )}
                </p>
              </div>
            ) : articleError ? (
              <div className="rounded-xl bg-surface p-6 text-center">
                <AlertCircle
                  className="mx-auto h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-bold text-on-surface">
                  {articleError}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    void loadFullArticleAndQuiz(activeItem);
                  }}
                  className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Muat Ulang Artikel', 'Retry Article')}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-surface p-5 sm:p-6">
                <ArticleBlocksView
                  blocks={articleBlocks}
                  showFurigana={showFurigana && activeItem.hasFurigana}
                  isBeginner={beginner}
                />
              </div>
            )}

            {/* Optional Study Helpers (Hidden by Default so Beginners Aren't Overwhelmed) */}
            {studyPack && (
              <div className="space-y-3 border-t border-outline-variant pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  {studyPack.summary && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setShowSummary((prev) => !prev);
                      }}
                      aria-expanded={showSummary}
                      className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface hover:border-outline"
                    >
                      <span>
                        {showSummary
                          ? t('Tutup Ringkasan', 'Hide Summary')
                          : t('Lihat Ringkasan Arti', 'Show Summary')}
                      </span>
                      {showSummary ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}

                  {studyPack.keyVocab.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setShowVocab((prev) => !prev);
                      }}
                      aria-expanded={showVocab}
                      className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface hover:border-outline"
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
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                {showSummary && studyPack.summary && (
                  <div className="rounded-xl bg-surface p-4">
                    <p className="text-xs font-bold text-primary">
                      {t('Ringkasan Isi Berita', 'Article Summary')}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
                      {studyPack.summary}
                    </p>
                  </div>
                )}

                {showVocab && studyPack.keyVocab.length > 0 && (
                  <div className="rounded-xl bg-surface p-4">
                    <ul className="divide-y divide-outline-variant">
                      {studyPack.keyVocab.map((vocab, vIdx) => {
                        const saveKey = `news-${activeItem.id}-${vIdx}`;
                        const saved = isStudyItemSaved(
                          studyNotes,
                          'fondasi',
                          saveKey,
                        );
                        const vocabSpeakKey = `vocab-${activeItem.id}-${vIdx}`;

                        return (
                          <li
                            key={saveKey}
                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0">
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
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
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

            {/* Single Clear Next-Step Button */}
            <div className="flex flex-col gap-3 border-t border-outline-variant pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-on-surface-variant">
                {t('Sudah selesai membaca? Lanjut cek pemahamanmu.', 'Finished reading? Check your understanding next.')}
              </p>
              <button
                type="button"
                disabled={isLoadingArticle || Boolean(articleError)}
                onClick={() => {
                  vibrateTap();
                  stopJapaneseSpeech();
                  setSpeakingKey(null);
                  setReadingStage('quiz');
                }}
                className="m3-tactile inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover disabled:opacity-50"
              >
                <span>
                  {questions.length > 0
                    ? t(
                        `Lanjut ke Soal Latihan (${questions.length})`,
                        `Continue to Quiz (${questions.length})`,
                      )
                    : t('Lanjut ke Soal Latihan', 'Continue to Quiz')}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        )}

        {/* STEP 2: INTERACTIVE COMPREHENSION QUIZ */}
        {readingStage === 'quiz' && (
          <div className="space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-4">
              <div className="space-y-0.5">
                <h3 className="font-display text-lg font-extrabold text-on-surface">
                  {t('Soal Pemahaman Bacaan', 'Reading Comprehension Quiz')}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {t(
                    'Jawab pertanyaan berikut sesuai isi berita yang baru kamu baca.',
                    'Answer each question based on the article you just read.',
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
                    setShowTextReferenceInQuiz((prev) => !prev);
                  }}
                  aria-expanded={showTextReferenceInQuiz}
                  className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface hover:border-outline"
                >
                  <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>
                    {showTextReferenceInQuiz
                      ? t('Tutup Teks', 'Hide Text')
                      : t('Lihat Teks Berita', 'Peek Article')}
                  </span>
                </button>
              </div>
            </div>

            {/* Optional Collapsible Article Reference Inside Quiz */}
            {showTextReferenceInQuiz && articleBlocks.length > 0 && (
              <div className="max-h-72 overflow-y-auto rounded-xl border border-outline-variant bg-surface p-4 sm:p-5">
                <p className="mb-3 font-kanji text-sm font-extrabold text-on-surface">
                  <RubySegmentsText
                    segments={activeItem.titleSegments}
                    showFurigana={showFurigana && activeItem.hasFurigana}
                  />
                </p>
                <ArticleBlocksView
                  blocks={articleBlocks}
                  showFurigana={showFurigana && activeItem.hasFurigana}
                  isBeginner={beginner}
                />
              </div>
            )}

            {(isLoadingArticle || isLoadingQuiz) && (
              <div
                role="status"
                aria-label={t('Menyusun soal latihan', 'Preparing questions')}
                className="space-y-4 py-2"
              >
                <p className="text-xs text-on-surface-variant">
                  {isLoadingArticle
                    ? t(
                        'Sedang memuat isi lengkap berita terlebih dahulu…',
                        'Loading full article text first…',
                      )
                    : t(
                        `Sedang menyusun soal pemahaman level ${selectedLevel} dari berita ini…`,
                        `Preparing ${selectedLevel} comprehension questions for this article…`,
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

            {!isLoadingArticle && !isLoadingQuiz && (articleError || quizError) && (
              <div className="rounded-xl bg-surface p-5 text-center">
                <AlertCircle
                  className="mx-auto h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-bold text-on-surface">
                  {articleError || quizError}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    if (articleError || !articlePlainBody) {
                      void loadFullArticleAndQuiz(activeItem);
                    } else {
                      void fetchStudyPack(activeItem, articlePlainBody);
                    }
                  }}
                  className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {articleError
                      ? t('Muat Ulang Artikel', 'Retry Article')
                      : t('Coba Buat Soal Lagi', 'Retry Questions')}
                  </span>
                </button>
              </div>
            )}

            {!isLoadingQuiz && questions.length > 0 && (
              <div className="space-y-7">
                {questions.map((q, qIdx) => {
                  const picked = answers[q.id];
                  const isDone = picked !== undefined;
                  const isCorrect = picked === q.correctIndex;

                  return (
                    <div key={q.id} className="space-y-3">
                      <div className="space-y-1">
                        <p className="font-kanji text-base font-bold leading-relaxed text-on-surface">
                          {qIdx + 1}. {q.questionJa}
                        </p>
                        {q.questionTranslation && (
                          <p className="text-xs leading-relaxed text-on-surface-variant">
                            {q.questionTranslation}
                          </p>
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
                              className={`m3-tactile flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left font-kanji text-sm font-semibold transition-colors ${tone}`}
                            >
                              <span>{opt}</span>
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
                      <span>{t('Berita Berikutnya', 'Next Article')}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  // =========================================================================
  // CALM, BEGINNER-FRIENDLY ARTICLE LIST VIEW (No Cluttered Source Pill Bar)
  // =========================================================================
  return (
    <section
      aria-label={`${t('Latihan Bacaan Berita Jepang', 'Japanese News Reading')} ${selectedLevel}`}
      className="space-y-6"
    >
      {/* Clean Single Header Row */}
      <div className="flex flex-col gap-3 border-b border-outline-variant pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-extrabold text-on-surface sm:text-xl">
            {beginner
              ? t(`Bacaan Pemula · ${selectedLevel}`, `Beginner Reading · ${selectedLevel}`)
              : t(`Bacaan Berita · ${selectedLevel}`, `News Reading · ${selectedLevel}`)}
          </h3>
          <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
            {beginner
              ? t(
                  'Berita Jepang sederhana lengkap dengan cara baca (Furigana), suara, dan 3 soal latihan di tiap artikel.',
                  'Easy Japanese news with Furigana readings, audio playback, and 3 comprehension questions per article.',
                )
              : t(
                  'Artikel berita Jepang penuh yang dibaca langsung di aplikasi lengkap dengan 3 soal pemahaman.',
                  'Full Japanese news articles read directly inside the app with 3 comprehension questions.',
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {beginner && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowFurigana((prev) => !prev);
              }}
              aria-pressed={showFurigana}
              className={`m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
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
                  ? t('Cara Baca: Aktif', 'Furigana: On')
                  : t('Cara Baca: Mati', 'Furigana: Off')}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isLoadingFeed}
            onClick={() => {
              vibrateTap();
              void loadLevelFeed(true);
            }}
            className="m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-bold text-on-surface-variant hover:border-outline hover:text-on-surface disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingFeed ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{t('Perbarui', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* Subtle Underline Topic Filter for N3-N1 Only (No Gray Pill Bar) */}
      {!beginner && !isLoadingFeed && items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="radiogroup"
            aria-label={t('Saring topik berita', 'Filter news topics')}
            className="flex items-center gap-5"
          >
            {(
              [
                { id: 'all', idLabel: 'Semua Berita', enLabel: 'All Articles' },
                {
                  id: 'nippon-ja',
                  idLabel: 'Jepang & Budaya',
                  enLabel: 'Japan & Culture',
                },
                {
                  id: 'bbc-ja',
                  idLabel: 'Berita Dunia',
                  enLabel: 'World News',
                },
              ] as const
            ).map((opt) => {
              const active = topicFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    vibrateTap();
                    setTopicFilter(opt.id);
                  }}
                  className={`min-h-[40px] whitespace-nowrap border-b-2 pb-1 text-xs font-bold transition-colors ${
                    active
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t(opt.idLabel, opt.enLabel)}
                </button>
              );
            })}
          </div>

          <p className="font-mono text-xs tabular-nums text-on-surface-variant">
            <strong className="font-bold text-on-surface">
              {completedCount}/{visibleItems.length}
            </strong>{' '}
            {t('selesai', 'done')}
          </p>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoadingFeed && (
        <NewsFeedSkeleton
          label={t('Memuat berita Jepang…', 'Loading Japanese news…')}
        />
      )}

      {/* Error State */}
      {!isLoadingFeed && feedError && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
          <AlertCircle
            className="mx-auto h-6 w-6 text-primary"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-bold text-on-surface">{feedError}</p>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              void loadLevelFeed(true);
            }}
            className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('Coba Lagi', 'Try Again')}</span>
          </button>
        </div>
      )}

      {/* Main Content: 1 Featured Start Card + Clean Secondary List */}
      {!isLoadingFeed && !feedError && featuredItem && (
        <div className="space-y-6">
          {/* Focal Anchor: Recommended Starting Article */}
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
              <span className="font-semibold text-primary">
                {progressMap[featuredItem.id]
                  ? t('Bacaan Pilihan', 'Featured Reading')
                  : t('Mulai dari Berita Ini', 'Start with This Article')}
              </span>
              <span>
                {featuredItem.publisher} · {featuredItem.publishedLabelId}
              </span>
            </div>

            <h4 className="mt-2.5 font-kanji text-lg font-extrabold leading-[1.9] text-on-surface sm:text-xl">
              <RubySegmentsText
                segments={featuredItem.titleSegments}
                showFurigana={showFurigana && featuredItem.hasFurigana}
              />
            </h4>

            {featuredItem.excerptPlain && (
              <p className="mt-2 line-clamp-2 font-kanji text-sm leading-relaxed text-on-surface-variant">
                {featuredItem.excerptPlain}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
              <p className="text-xs text-on-surface-variant">
                {t('Langkah: 1. Baca teks & dengar suara · 2. Jawab 3 soal', 'Steps: 1. Read & listen · 2. Answer 3 questions')}
              </p>
              <button
                type="button"
                onClick={() => handleOpenItem(featuredItem)}
                className="m3-tactile inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
              >
                <span>{t('Mulai Baca & Latihan', 'Start Reading & Quiz')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Remaining Articles in Clean Scannable List */}
          {remainingItems.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-on-surface">
                  {t('Berita Lainnya', 'More Articles')}
                </h4>
                {beginner && (
                  <p className="font-mono text-xs tabular-nums text-on-surface-variant">
                    <strong className="font-bold text-on-surface">
                      {completedCount}/{visibleItems.length}
                    </strong>{' '}
                    {t('selesai', 'done')}
                  </p>
                )}
              </div>

              <div className="divide-y divide-outline-variant rounded-2xl border border-outline-variant bg-surface-container-low">
                {remainingItems.map((item, idx) => {
                  const record = progressMap[item.id];
                  const numberLabel = String(idx + 2).padStart(2, '0');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className="m3-tactile group flex min-h-[72px] w-full items-center justify-between gap-4 p-4 text-left transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface sm:px-5"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs text-on-surface-variant">
                          <span className="font-mono tabular-nums">
                            {numberLabel}.
                          </span>{' '}
                          {item.categoryPlain ?? item.publisher} ·{' '}
                          {item.publishedLabelId}
                        </p>
                        <p className="font-kanji text-sm font-bold leading-[1.85] text-on-surface group-hover:text-primary sm:text-base">
                          <RubySegmentsText
                            segments={item.titleSegments}
                            showFurigana={showFurigana && item.hasFurigana}
                          />
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        {record && (
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-success">
                            <CheckCircle2
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>
                              {record.bestScore}/{record.total}
                            </span>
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
        </div>
      )}

      {!isLoadingFeed && !feedError && visibleItems.length === 0 && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center text-xs text-on-surface-variant">
          {t(
            'Belum ada berita terbaru yang tersedia saat ini. Coba perbarui sebentar lagi.',
            'No recent news articles available right now. Try refreshing in a moment.',
          )}
        </div>
      )}
    </section>
  );
}
