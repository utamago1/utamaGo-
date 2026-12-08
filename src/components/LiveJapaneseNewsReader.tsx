import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Newspaper,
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

function getDefaultSourceForLevel(level: JlptLevel): NewsSourceId {
  return level === 'N5' || level === 'N4' ? 'yasashii' : 'nippon-ja';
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

export function LiveJapaneseNewsReader({
  selectedLevel,
  onAwardPracticeXp,
}: LiveJapaneseNewsReaderProps) {
  const { lang, t } = useLanguage();
  const [sourceId, setSourceId] = useState<NewsSourceId>(() =>
    getDefaultSourceForLevel(selectedLevel),
  );
  const [showFurigana, setShowFurigana] = useState<boolean>(
    selectedLevel === 'N5' || selectedLevel === 'N4',
  );
  const [feed, setFeed] = useState<JapaneseNewsFeedResponse | null>(null);
  const [isLoadingFeed, setIsLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [activeItem, setActiveItem] = useState<JapaneseNewsItem | null>(null);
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
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [recordedIds, setRecordedIds] = useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [progressMap, setProgressMap] = useState<
    Record<string, NewsProgressRecord>
  >(() => loadNewsProgress());
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );

  // Session-local caches so returning to an opened article or quiz is instant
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

  // Sync recommended news source and furigana default when switching JLPT level
  useEffect(() => {
    stopJapaneseSpeech();
    setSpeakingKey(null);
    setActiveItem(null);
    setSourceId(getDefaultSourceForLevel(selectedLevel));
    setShowFurigana(selectedLevel === 'N5' || selectedLevel === 'N4');
  }, [selectedLevel]);

  const fetchFeed = useCallback(
    async (
      targetSource: NewsSourceId,
      forceRefresh = false,
      signal?: AbortSignal,
    ) => {
      setIsLoadingFeed(true);
      setFeedError(null);
      try {
        const params = new URLSearchParams({ source: targetSource });
        if (forceRefresh) params.set('refresh', '1');
        const res = await fetch(`/api/reading-news?${params.toString()}`, {
          signal,
        });
        const data = (await res.json()) as
          | JapaneseNewsFeedResponse
          | { error?: string };
        if (!res.ok || !('items' in data)) {
          throw new Error(
            ('error' in data && data.error) ||
              t(
                'Gagal memuat daftar berita Jepang. Coba lagi sebentar.',
                'Failed to load Japanese news list. Please try again shortly.',
              ),
          );
        }
        setFeed(data);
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
    [t],
  );

  useEffect(() => {
    const controller = new AbortController();
    setActiveItem(null);
    stopJapaneseSpeech();
    setSpeakingKey(null);
    void fetchFeed(sourceId, false, controller.signal);
    return () => controller.abort();
  }, [sourceId, fetchFeed]);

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
        const data = (await res.json()) as
          | ArticleStudyPackResponse
          | { error?: string };
        if (!res.ok || !('questions' in data)) {
          throw new Error(
            ('error' in data && data.error) ||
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
      setAnswers({});
      setStudyPack(null);
      setQuizError(null);
      setArticleError(null);

      // Yasashii Asahi already ships full ruby-annotated paragraphs inside the RSS feed
      if (item.hasFullBodyInFeed && item.blocks.length > 0) {
        setArticleBlocks(item.blocks);
        setArticlePlainBody(item.plainBody);
        setIsLoadingArticle(false);
        await fetchStudyPack(item, item.plainBody, signal);
        return;
      }

      // Check session cache for N3-N1 full article text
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
        const data = (await res.json()) as
          | ArticleFullContentResponse
          | { error?: string };
        if (!res.ok || !('blocks' in data) || data.blocks.length === 0) {
          throw new Error(
            ('error' in data && data.error) ||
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

  // Trigger article + quiz load whenever activeItem, level, or UI language changes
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

  const completedInCurrentFeed = useMemo(() => {
    if (!feed) return 0;
    return feed.items.filter((item) => Boolean(progressMap[item.id])).length;
  }, [feed, progressMap]);

  // 2-Zone In-App Reading & Comprehension Quiz Desk
  if (activeItem) {
    const activeIdx = feed?.items.findIndex((it) => it.id === activeItem.id) ?? -1;
    const nextItem =
      feed && activeIdx >= 0 && activeIdx + 1 < feed.items.length
        ? feed.items[activeIdx + 1]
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
        aria-label={`${t('Berita', 'News')}: ${activeItem.titlePlain}`}
        className="space-y-5"
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3.5">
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
            <span>{t('Daftar Berita', 'News List')}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {activeItem.hasFurigana && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setShowFurigana((prev) => !prev);
                }}
                aria-pressed={showFurigana}
                className={`m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  showFurigana
                    ? 'border-primary bg-primary-container/60 text-on-surface'
                    : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline'
                }`}
              >
                {showFurigana ? (
                  <Eye
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {showFurigana
                    ? t('Furigana Aktif', 'Furigana On')
                    : t('Furigana Mati', 'Furigana Off')}
                </span>
              </button>
            )}
            <QuickSpeechRateToggle />
          </div>
        </div>

        {/* 2-Zone Reading & Quiz Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Zone: Full In-App Japanese Article + Summary + Key Vocab */}
          <article className="space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-7 lg:col-span-7">
            <header className="space-y-1.5 border-b border-outline-variant pb-4">
              <p className="text-xs text-on-surface-variant">
                {activeItem.publisher}
                {activeItem.categoryPlain ? ` · ${activeItem.categoryPlain}` : ''}
                {' · '}
                {activeItem.publishedLabelId}
              </p>
              <h3 className="font-kanji text-xl font-extrabold leading-[1.9] text-on-surface sm:text-2xl">
                <RubySegmentsText
                  segments={activeItem.titleSegments}
                  showFurigana={showFurigana}
                />
              </h3>
            </header>

            {/* Audio & Summary Controls (All In-App, Zero External Redirects) */}
            <div className="flex flex-wrap items-center gap-2.5">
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
                    <span>{t('Dengarkan Berita', 'Listen to Article')}</span>
                  </>
                )}
              </button>

              {studyPack?.summary && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setShowSummary((prev) => !prev);
                  }}
                  className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface hover:border-outline"
                >
                  {showSummary ? (
                    <EyeOff
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                  ) : (
                    <Eye
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {showSummary
                      ? t('Sembunyikan Ringkasan', 'Hide Summary')
                      : t('Lihat Ringkasan', 'Show Summary')}
                  </span>
                </button>
              )}
            </div>

            {/* Full In-App Article Body */}
            {isLoadingArticle ? (
              <div
                role="status"
                aria-label={t('Memuat isi lengkap berita', 'Loading full article')}
                className="space-y-3 rounded-xl bg-surface p-5"
              >
                <div className="h-4 w-5/6 rounded bg-surface-container-high" />
                <div className="h-4 w-full rounded bg-surface-container-high" />
                <div className="h-4 w-11/12 rounded bg-surface-container-high" />
                <div className="h-4 w-4/5 rounded bg-surface-container-high" />
                <p className="pt-2 text-xs text-on-surface-variant">
                  {t(
                    'Mengambil teks lengkap berita dari sumber internet…',
                    'Loading full article text inside the app…',
                  )}
                </p>
              </div>
            ) : articleError ? (
              <div className="rounded-xl bg-surface p-5 text-center">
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
              <div className="space-y-4 rounded-xl bg-surface p-4 sm:p-5">
                {articleBlocks.map((block, bIdx) => {
                  if (block.kind === 'heading') {
                    return (
                      <h4
                        key={bIdx}
                        className="pt-2 font-kanji text-base font-extrabold leading-[1.9] text-on-surface"
                      >
                        <RubySegmentsText
                          segments={block.segments}
                          showFurigana={showFurigana && activeItem.hasFurigana}
                        />
                      </h4>
                    );
                  }
                  if (block.kind === 'li') {
                    return (
                      <p
                        key={bIdx}
                        className="flex gap-2 font-kanji text-base leading-[2.2] tracking-wide text-on-surface sm:text-[17px]"
                      >
                        <span className="text-primary" aria-hidden="true">
                          •
                        </span>
                        <span>
                          <RubySegmentsText
                            segments={block.segments}
                            showFurigana={showFurigana && activeItem.hasFurigana}
                          />
                        </span>
                      </p>
                    );
                  }
                  return (
                    <p
                      key={bIdx}
                      className="font-kanji text-base leading-[2.2] tracking-wide text-on-surface sm:text-[17px]"
                    >
                      <RubySegmentsText
                        segments={block.segments}
                        showFurigana={showFurigana && activeItem.hasFurigana}
                      />
                    </p>
                  );
                })}
              </div>
            )}

            {/* Collapsible Summary */}
            {showSummary && studyPack?.summary && (
              <div className="space-y-1 border-t border-outline-variant pt-4">
                <p className="text-xs font-bold text-primary">
                  {t('Ringkasan Isi Berita', 'Article Summary')}
                </p>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  {studyPack.summary}
                </p>
              </div>
            )}

            {/* Key Vocabulary Extracted from the Live Article */}
            {studyPack && studyPack.keyVocab.length > 0 && (
              <div className="space-y-2.5 border-t border-outline-variant pt-4">
                <p className="font-display text-sm font-bold text-on-surface">
                  {t('Kosakata Kunci Berita', 'Key Vocabulary')}
                </p>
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
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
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

            <p className="border-t border-outline-variant pt-3 text-xs text-on-surface-variant">
              {t('Sumber berita', 'News source')}:{' '}
              <span className="font-semibold text-on-surface">
                {activeItem.publisher}
              </span>
            </p>
          </article>

          {/* Right Zone: Comprehension Questions for This Article */}
          <aside className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
              <h4 className="font-display text-sm font-bold text-on-surface">
                {t('Soal Pemahaman Bacaan', 'Comprehension Questions')}
                {questions.length > 0
                  ? ` (${questions.length} ${t('soal', 'items')})`
                  : ''}
              </h4>
              {allQuestionsAnswered && (
                <span className="font-mono text-xs font-bold tabular-nums text-success">
                  {t('Skor', 'Score')} {currentScore}/{questions.length}
                </span>
              )}
            </div>

            {(isLoadingArticle || isLoadingQuiz) && (
              <div
                role="status"
                aria-label={t('Menyusun soal pemahaman', 'Generating questions')}
                className="space-y-4 py-2"
              >
                <p className="text-xs text-on-surface-variant">
                  {isLoadingArticle
                    ? t(
                        'Menunggu teks berita dimuat sebelum menyusun soal…',
                        'Waiting for article text before building questions…',
                      )
                    : t(
                        `Menyusun soal pemahaman level ${selectedLevel} dari isi berita ini…`,
                        `Building ${selectedLevel} comprehension questions from this article…`,
                      )}
                </p>
                {[0, 1, 2].map((slot) => (
                  <div
                    key={slot}
                    className="space-y-2 rounded-xl border border-outline-variant/60 bg-surface p-3.5"
                  >
                    <div className="h-3.5 w-4/5 rounded bg-surface-container-high" />
                    <div className="h-9 w-full rounded-lg bg-surface-container" />
                    <div className="h-9 w-full rounded-lg bg-surface-container" />
                  </div>
                ))}
              </div>
            )}

            {!isLoadingArticle && !isLoadingQuiz && quizError && (
              <div className="rounded-xl bg-surface p-4 text-center">
                <AlertCircle
                  className="mx-auto h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <p className="mt-2 text-xs font-bold text-on-surface">
                  {quizError}
                </p>
                {articlePlainBody && (
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      void fetchStudyPack(activeItem, articlePlainBody);
                    }}
                    className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('Coba Buat Soal Lagi', 'Retry Questions')}</span>
                  </button>
                )}
              </div>
            )}

            {!isLoadingArticle && !isLoadingQuiz && questions.length > 0 && (
              <div className="space-y-6">
                {questions.map((q, qIdx) => {
                  const picked = answers[q.id];
                  const isDone = picked !== undefined;
                  const isCorrect = picked === q.correctIndex;

                  return (
                    <div key={q.id} className="space-y-2.5">
                      <div className="space-y-0.5">
                        <p className="font-kanji text-sm font-bold leading-relaxed text-on-surface">
                          {qIdx + 1}. {q.questionJa}
                        </p>
                        {q.questionTranslation && (
                          <p className="text-xs text-on-surface-variant">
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
                              className={`m3-tactile flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left font-kanji text-xs font-semibold transition-colors sm:text-sm ${tone}`}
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
                          className={`text-xs leading-relaxed ${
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
                              : t('Pembahasan · ', 'Note · ')}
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
              <div className="flex flex-col gap-2 border-t border-outline-variant pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="m3-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Ulangi Soal', 'Retry Quiz')}</span>
                </button>

                {nextItem && (
                  <button
                    type="button"
                    onClick={() => handleOpenItem(nextItem)}
                    className="m3-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                  >
                    <span>{t('Berita Berikutnya', 'Next Article')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t(
        'Latihan Membaca Berita Jepang Asli',
        'Real Japanese News Reading Practice',
      )}
      className="space-y-4"
    >
      {/* Source Selector: Pemula (Yasashii Asahi) vs N3-N1 Full In-App Sources */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label={t('Pilih sumber berita Jepang', 'Choose Japanese news source')}
          className="grid w-full grid-cols-1 gap-1 rounded-xl bg-surface-container p-1 sm:grid-cols-3 lg:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sourceId === 'yasashii'}
            onClick={() => {
              vibrateTap();
              setSourceId('yasashii');
            }}
            className={`m3-tactile flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              sourceId === 'yasashii'
                ? 'bg-surface-container-low text-on-surface shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Newspaper
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{t('Pemula · Yasashii Asahi', 'Beginner · Yasashii Asahi')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceId === 'nippon-ja'}
            onClick={() => {
              vibrateTap();
              setSourceId('nippon-ja');
            }}
            className={`m3-tactile flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              sourceId === 'nippon-ja'
                ? 'bg-surface-container-low text-on-surface shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Globe
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>N3–N1 · Nippon.com</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceId === 'bbc-ja'}
            onClick={() => {
              vibrateTap();
              setSourceId('bbc-ja');
            }}
            className={`m3-tactile flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              sourceId === 'bbc-ja'
                ? 'bg-surface-container-low text-on-surface shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Globe
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>N3–N1 · BBC Japan</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {sourceId === 'yasashii' && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowFurigana((prev) => !prev);
              }}
              aria-pressed={showFurigana}
              className={`m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                showFurigana
                  ? 'border-primary bg-primary-container/60 text-on-surface'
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
                  ? t('Furigana Aktif', 'Furigana On')
                  : t('Furigana Mati', 'Furigana Off')}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isLoadingFeed}
            onClick={() => {
              vibrateTap();
              void fetchFeed(sourceId, true);
            }}
            className="m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-bold text-on-surface-variant hover:border-outline hover:text-on-surface disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingFeed ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{t('Muat Ulang', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* Source Description + Progress */}
      <div className="flex flex-col gap-1.5 border-b border-outline-variant pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-on-surface-variant">
          {sourceId === 'yasashii' ? (
            <>
              {t('Berita berbahasa Jepang sederhana dari ', 'Easy Japanese news from ')}
              <strong className="font-semibold text-on-surface">
                yasashii.asahi.com
              </strong>
              {t(
                ', lengkap dengan Furigana, audio bacaan, dan soal pemahaman untuk N5–N4.',
                ', with Furigana, read-aloud audio, and comprehension questions for N5–N4.',
              )}
            </>
          ) : sourceId === 'nippon-ja' ? (
            <>
              {t('Artikel Jepang penuh tentang budaya, masyarakat, dan ekonomi dari ', 'Full Japanese articles on society, culture, and economy from ')}
              <strong className="font-semibold text-on-surface">
                nippon.com
              </strong>
              {t(
                ', dibaca langsung di aplikasi lengkap dengan soal pemahaman level N3–N1.',
                ', read directly in-app with N3–N1 comprehension questions.',
              )}
            </>
          ) : (
            <>
              {t('Berita internasional dan sains berbahasa Jepang dari ', 'International and science news in Japanese from ')}
              <strong className="font-semibold text-on-surface">
                BBC News Japan
              </strong>
              {t(
                ', dibaca penuh di dalam aplikasi lengkap dengan kosakata kunci dan soal.',
                ', read completely in-app with key vocabulary and comprehension quiz.',
              )}
            </>
          )}
        </p>

        {feed && feed.items.length > 0 && (
          <p className="shrink-0 font-mono text-xs tabular-nums text-on-surface-variant">
            <strong className="font-bold text-on-surface">
              {completedInCurrentFeed}/{feed.items.length}
            </strong>{' '}
            {t('soal selesai', 'quizzes done')}
          </p>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoadingFeed && (
        <NewsFeedSkeleton
          label={t('Memuat berita Jepang…', 'Loading Japanese news…')}
        />
      )}

      {/* Error State */}
      {!isLoadingFeed && feedError && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 text-center">
          <AlertCircle
            className="mx-auto h-6 w-6 text-primary"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-bold text-on-surface">{feedError}</p>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              void fetchFeed(sourceId, true);
            }}
            className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('Coba Lagi', 'Try Again')}</span>
          </button>
        </div>
      )}

      {/* Live News Cards Grid */}
      {!isLoadingFeed && !feedError && feed && feed.items.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {feed.items.map((item) => {
            const record = progressMap[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleOpenItem(item)}
                className="m3-tactile group flex min-h-[152px] w-full flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-left transition-colors hover:border-outline sm:p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                    <span className="truncate">
                      {item.categoryPlain ?? item.publisher} ·{' '}
                      {item.publishedLabelId}
                    </span>
                    {record && (
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono font-bold tabular-nums text-success">
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>
                          {record.bestScore}/{record.total}
                        </span>
                      </span>
                    )}
                  </div>

                  <p className="font-kanji text-base font-extrabold leading-[1.85] text-on-surface group-hover:text-primary">
                    <RubySegmentsText
                      segments={item.titleSegments}
                      showFurigana={showFurigana && item.hasFurigana}
                    />
                  </p>

                  {item.excerptPlain && (
                    <p className="line-clamp-2 font-kanji text-xs leading-relaxed text-on-surface-variant">
                      {item.excerptPlain}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-outline-variant pt-3 text-xs font-bold text-primary">
                  <span>
                    {record
                      ? t('Baca & Latih Soal Lagi', 'Read & Practice Again')
                      : t('Baca & Kerjakan Soal', 'Read & Take Quiz')}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!isLoadingFeed && !feedError && feed && feed.items.length === 0 && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center text-xs text-on-surface-variant">
          {t(
            'Belum ada berita terbaru yang tersedia saat ini. Coba muat ulang sebentar lagi.',
            'No recent news articles available right now. Try refreshing in a moment.',
          )}
        </div>
      )}
    </section>
  );
}
