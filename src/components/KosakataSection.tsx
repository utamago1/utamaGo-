import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Headphones,
  Layers,
  Play,
  Search,
  SlidersHorizontal,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { ChallengeStage } from '../data/challengeLevels';
import type { JlptLevel } from '../data/utamagoContent';
import type { AnkiSrsMap } from '../utils/ankiSrs';
import {
  countChapterLearnedItems,
  ITEM_STATUS_LABEL,
  markBeginnerItemStatus,
  resolveItemStatus,
  type BeginnerProgressObject,
} from '../utils/beginnerProgress';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  isJapaneseSpeechSupported,
  resolveWordSpeechText,
  speakJapanese,
  stopJapaneseSpeech,
} from '../utils/japaneseSpeech';
import {
  buildKanjiCharMap,
  findKanjiEntriesInWord,
  getCachedAllKanjiLevels,
  getKanjiShortMeaning,
  kanaToRomaji,
  loadAllKanjiLevels,
  type KanjiEntry,
} from '../utils/kanjiData';
import {
  addKosakataBatchToAnkiQueue,
  isKosakataInAnkiQueue,
  loadKosakataAnkiQueue,
  subscribeKosakataAnkiQueue,
  toggleKosakataInAnkiQueue,
  type KosakataAnkiQueueStore,
} from '../utils/kosakataAnkiQueue';
import {
  chunkKosakataIntoChapters,
  extractUniqueKanjiFromWord,
  filterKosakataEntries,
  getCachedKosakataLevel,
  KOSAKATA_POS_FILTERS,
  loadAllKosakataLevels,
  loadKosakataLevel,
  makeKosakataLessonId,
  type KosakataEntry,
  type KosakataPosFilter,
} from '../utils/kosakataData';
import { JLPT_LEVELS_ASC } from '../utils/levelProgression';
import {
  countSavedStudyItems,
  extractSavedItemIdSet,
  getStudyNoteEntry,
  loadStudyNotes,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import {
  buildLastVisitedStudy,
  saveLastVisitedStudy,
} from '../utils/lastVisitedStudy';
import { generateKosakataChapterQuiz } from '../utils/practiceGenerators';
import { ChallengeRunnerModal } from './ChallengeRunnerModal';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';
import { TermInfoButton } from './TermInfoButton';

export interface ExternalKosakataTarget {
  id: string;
  level: JlptLevel;
  chapterNumber?: number | null;
  nonce: number;
  fromKanji?: boolean;
  fromKanjiChar?: string;
}

export interface ExternalKosakataChapterTarget {
  chapterNumber: number;
  level: JlptLevel;
  nonce: number;
}

const LazyAudioListeningDrillModal = lazy(() =>
  import('./AudioListeningDrillModal').then((m) => ({
    default: m.AudioListeningDrillModal,
  })),
);

interface KosakataSectionProps {
  selectedLevel: JlptLevel;
  onSelectLevel: (level: JlptLevel) => void;
  reviewedLessonIds: string[];
  onMarkLessonReviewed?: (lessonId: string) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
  mobileDetailOpen: boolean;
  onMobileDetailOpenChange: (open: boolean) => void;
  onOpenKanjiByChar?: (
    kanjiChar: string,
    context: {
      wordId: string;
      wordText?: string;
      level: JlptLevel;
      chapterNumber: number | null;
    },
  ) => Promise<{ found: boolean }>;
  onReturnToKanji?: () => void;
  externalOpenWord?: ExternalKosakataTarget | null;
  externalOpenChapter?: ExternalKosakataChapterTarget | null;
  beginnerProgress?: BeginnerProgressObject;
  modeMahir?: boolean;
  recommendedChapterNumber?: number;
  ankiSrs?: AnkiSrsMap;
}

const SEARCH_PAGE_SIZE = 60;

export function KosakataSection({
  selectedLevel,
  onSelectLevel,
  reviewedLessonIds,
  onMarkLessonReviewed,
  onAwardPracticeXp,
  mobileDetailOpen,
  onMobileDetailOpenChange,
  onOpenKanjiByChar,
  onReturnToKanji,
  externalOpenWord,
  externalOpenChapter,
  beginnerProgress,
  modeMahir = false,
  recommendedChapterNumber,
  ankiSrs,
}: KosakataSectionProps) {
  const chapterTopRef = useRef<HTMLDivElement | null>(null);
  const detailTopRef = useRef<HTMLDivElement | null>(null);
  const prevLevelRef = useRef<JlptLevel>(selectedLevel);
  const handledExternalNonceRef = useRef<number>(0);
  const handledChapterNonceRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [fromKanjiActive, setFromKanjiActive] = useState(false);
  const [fromKanjiChar, setFromKanjiChar] = useState<string>('');
  const [allKanjiItems, setAllKanjiItems] = useState<KanjiEntry[] | null>(() =>
    getCachedAllKanjiLevels(),
  );

  const [levelItems, setLevelItems] = useState<KosakataEntry[]>(
    () => getCachedKosakataLevel(selectedLevel) ?? [],
  );
  const [loadingLevel, setLoadingLevel] = useState<boolean>(
    () => getCachedKosakataLevel(selectedLevel) === null,
  );
  const [loadError, setLoadError] = useState<string>('');

  const [allVocabItems, setAllVocabItems] = useState<KosakataEntry[] | null>(
    null,
  );
  const [loadingAll, setLoadingAll] = useState(false);

  const [openedChapterNumber, setOpenedChapterNumber] = useState<number | null>(
    null,
  );
  const [selectedId, setSelectedId] = useState<string>('');
  const [visibleSearchCount, setVisibleSearchCount] =
    useState<number>(SEARCH_PAGE_SIZE);

  // Search & filter state
  const [query, setQuery] = useState('');
  const [dictLevelFilter, setDictLevelFilter] = useState<'ALL' | JlptLevel>(
    'ALL',
  );
  const [posFilter, setPosFilter] = useState<KosakataPosFilter>('ALL');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [listeningDrillOpen, setListeningDrillOpen] = useState(false);
  const [autoPlayActive, setAutoPlayActive] = useState(false);
  const [autoPlayIndex, setAutoPlayIndex] = useState(0);
  const [autoPlayMeaningVisible, setAutoPlayMeaningVisible] = useState(false);
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedMeaningIds, setRevealedMeaningIds] = useState<
    Record<string, boolean>
  >({});
  const [activeChapterQuiz, setActiveChapterQuiz] = useState<{
    stage: ChallengeStage;
    seed: number;
    chapterTitle: string;
    chapterItems: KosakataEntry[];
  } | null>(null);
  const autoPlayTimerRef = useRef<number | null>(null);

  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );
  const [ankiQueue, setAnkiQueue] = useState<KosakataAnkiQueueStore>(() =>
    loadKosakataAnkiQueue(),
  );
  const [batchFeedback, setBatchFeedback] = useState<string>('');
  const [kanjiTapNotice, setKanjiTapNotice] = useState<string>('');
  const [openingKanjiChar, setOpeningKanjiChar] = useState<string | null>(null);

  const canSpeakJapanese = isJapaneseSpeechSupported();

  const isSearchMode =
    query.trim().length > 0 ||
    dictLevelFilter !== 'ALL' ||
    posFilter !== 'ALL' ||
    favoritesOnly;

  const activeFilterCount =
    (dictLevelFilter !== 'ALL' ? 1 : 0) + (posFilter !== 'ALL' ? 1 : 0);

  useEffect(() => {
    const unsubNotes = subscribeStudyNotes(setStudyNotes);
    const unsubQueue = subscribeKosakataAnkiQueue(setAnkiQueue);
    return () => {
      unsubNotes();
      unsubQueue();
      stopJapaneseSpeech();
    };
  }, []);

  // Lazy load selected level JSON
  useEffect(() => {
    let cancelled = false;
    const cached = getCachedKosakataLevel(selectedLevel);
    if (cached) {
      setLevelItems(cached);
      setLoadingLevel(false);
      setLoadError('');
      return;
    }

    setLoadingLevel(true);
    setLoadError('');
    loadKosakataLevel(selectedLevel)
      .then((items) => {
        if (cancelled) return;
        setLevelItems(items);
        setLoadingLevel(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLevelItems([]);
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data Kosakata.',
        );
        setLoadingLevel(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLevel]);

  // Lazy load all levels on demand when user searches or opens cross-level filters
  useEffect(() => {
    if ((!isSearchMode && !filterSheetOpen) || allVocabItems !== null) {
      return;
    }
    let cancelled = false;
    setLoadingAll(true);
    loadAllKosakataLevels()
      .then((items) => {
        if (cancelled) return;
        setAllVocabItems(items);
        setLoadingAll(false);
      })
      .catch(() => {
        if (cancelled) return;
        setAllVocabItems(levelItems);
        setLoadingAll(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isSearchMode, filterSheetOpen, allVocabItems, levelItems]);

  // Lazy load Kanji index when viewing Kosakata detail so "Kanji dalam kata ini" shows Indonesian meanings
  useEffect(() => {
    if (
      (openedChapterNumber === null && !isSearchMode) ||
      allKanjiItems !== null
    ) {
      return;
    }
    let cancelled = false;
    loadAllKanjiLevels()
      .then((items) => {
        if (cancelled) return;
        setAllKanjiItems(items);
      })
      .catch(() => {
        if (cancelled) return;
        setAllKanjiItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [openedChapterNumber, isSearchMode, allKanjiItems]);

  // Reset chapter & detail when sticky level changes manually
  useEffect(() => {
    if (prevLevelRef.current === selectedLevel) return;
    prevLevelRef.current = selectedLevel;
    setOpenedChapterNumber(null);
    setSelectedId('');
    setBatchFeedback('');
    setKanjiTapNotice('');
    setFromKanjiActive(false);
    setFromKanjiChar('');
    onMobileDetailOpenChange(false);
  }, [selectedLevel, onMobileDetailOpenChange]);

  useEffect(() => {
    if (!filterSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filterSheetOpen]);

  const favoriteIds = useMemo(
    () => extractSavedItemIdSet(studyNotes, 'vocab'),
    [studyNotes],
  );
  const totalFavoriteCount = useMemo(
    () => countSavedStudyItems(studyNotes, 'vocab'),
    [studyNotes],
  );
  const reviewedSet = useMemo(
    () => new Set(reviewedLessonIds),
    [reviewedLessonIds],
  );

  const queuedVocabIdSet = useMemo(
    () => new Set(Object.keys(ankiQueue)),
    [ankiQueue],
  );

  const chapters = useMemo(() => {
    const base = chunkKosakataIntoChapters(
      levelItems,
      selectedLevel,
      reviewedLessonIds,
    );
    if (!beginnerProgress) return base;
    return base.map((ch) => ({
      ...ch,
      reviewedCount: countChapterLearnedItems(
        ch.items.map((w) => makeKosakataLessonId(w.id)),
        beginnerProgress,
        reviewedSet,
        queuedVocabIdSet,
        ankiSrs,
      ),
    }));
  }, [
    levelItems,
    selectedLevel,
    reviewedLessonIds,
    beginnerProgress,
    reviewedSet,
    queuedVocabIdSet,
    ankiSrs,
  ]);

  // Open specific chapter when navigated from Home CTA or Jalur Bab
  useEffect(() => {
    if (
      !externalOpenChapter ||
      externalOpenChapter.nonce === handledChapterNonceRef.current ||
      externalOpenChapter.level !== selectedLevel ||
      chapters.length === 0
    ) {
      return;
    }
    const target =
      chapters.find(
        (ch) => ch.chapterNumber === externalOpenChapter.chapterNumber,
      ) ?? chapters[0];
    if (!target) return;
    handledChapterNonceRef.current = externalOpenChapter.nonce;
    setQuery('');
    setDictLevelFilter('ALL');
    setPosFilter('ALL');
    setFavoritesOnly(false);
    setOpenedChapterNumber(target.chapterNumber);
    setSelectedId('');
    setBatchFeedback('');
    onMobileDetailOpenChange(false);
  }, [externalOpenChapter, selectedLevel, chapters, onMobileDetailOpenChange]);

  // Restore exact word & chapter when returning from Kanji detail
  useEffect(() => {
    if (
      !externalOpenWord ||
      externalOpenWord.nonce === handledExternalNonceRef.current ||
      externalOpenWord.level !== selectedLevel ||
      chapters.length === 0
    ) {
      return;
    }
    const targetChapter =
      (externalOpenWord.chapterNumber != null
        ? chapters.find(
            (ch) => ch.chapterNumber === externalOpenWord.chapterNumber,
          )
        : null) ??
      chapters.find((ch) =>
        ch.items.some((item) => item.id === externalOpenWord.id),
      );
    if (!targetChapter) return;
    handledExternalNonceRef.current = externalOpenWord.nonce;
    setQuery('');
    setDictLevelFilter('ALL');
    setPosFilter('ALL');
    setFavoritesOnly(false);
    setOpenedChapterNumber(targetChapter.chapterNumber);
    setSelectedId(externalOpenWord.id);
    setKanjiTapNotice('');
    setFromKanjiActive(Boolean(externalOpenWord.fromKanji));
    setFromKanjiChar(externalOpenWord.fromKanjiChar ?? '');
    markBeginnerItemStatus(makeKosakataLessonId(externalOpenWord.id), 'dilihat', {
      kind: 'kosakata',
    });
    onMobileDetailOpenChange(true);
    window.requestAnimationFrame(() => {
      detailTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }, [externalOpenWord, selectedLevel, chapters, onMobileDetailOpenChange]);

  const activeChapter = useMemo(() => {
    if (openedChapterNumber === null) return null;
    return (
      chapters.find((ch) => ch.chapterNumber === openedChapterNumber) ?? null
    );
  }, [chapters, openedChapterNumber]);

  const activeChapterIdx = useMemo(() => {
    if (!activeChapter) return -1;
    return chapters.findIndex(
      (ch) => ch.chapterNumber === activeChapter.chapterNumber,
    );
  }, [chapters, activeChapter]);

  const searchPool = useMemo(
    () => allVocabItems ?? levelItems,
    [allVocabItems, levelItems],
  );

  const deferredQuery = useDeferredValue(query);

  const searchResults = useMemo(() => {
    if (!isSearchMode) return [];
    return filterKosakataEntries(searchPool, {
      query: deferredQuery,
      levelFilter: dictLevelFilter,
      posFilter,
      favoritesOnly,
      favoriteIds,
    });
  }, [
    isSearchMode,
    searchPool,
    deferredQuery,
    dictLevelFilter,
    posFilter,
    favoritesOnly,
    favoriteIds,
  ]);

  const displayedItems = useMemo(() => {
    if (isSearchMode) return searchResults;
    if (activeChapter) return activeChapter.items;
    return [];
  }, [isSearchMode, searchResults, activeChapter]);

  const visibleListItems = useMemo(() => {
    if (isSearchMode) {
      return displayedItems.slice(0, visibleSearchCount);
    }
    return displayedItems;
  }, [isSearchMode, displayedItems, visibleSearchCount]);

  const activeWord = useMemo(() => {
    if (displayedItems.length === 0) return null;
    if (selectedId) {
      const found = displayedItems.find((w) => w.id === selectedId);
      if (found) return found;
    }
    return displayedItems[0];
  }, [displayedItems, selectedId]);

  const activePos = useMemo(() => {
    if (!activeWord) return 0;
    const idx = displayedItems.findIndex((w) => w.id === activeWord.id);
    return idx >= 0 ? idx : 0;
  }, [displayedItems, activeWord]);

  const kanjiByCharMap = useMemo(
    () => buildKanjiCharMap(allKanjiItems ?? []),
    [allKanjiItems],
  );

  const stopAutoPlay = () => {
    if (autoPlayTimerRef.current !== null) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
    stopJapaneseSpeech();
    setAutoPlayActive(false);
    setAutoPlayMeaningVisible(false);
  };

  useEffect(() => {
    if (!autoPlayActive || !activeChapter || activeChapter.items.length === 0) {
      return;
    }
    const items = activeChapter.items;
    const currentItem = items[autoPlayIndex];
    if (!currentItem) {
      setAutoPlayActive(false);
      return;
    }

    let cancelled = false;
    setAutoPlayMeaningVisible(false);

    const scheduleAdvance = () => {
      if (cancelled) return;
      setAutoPlayMeaningVisible(true);
      autoPlayTimerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        if (autoPlayIndex + 1 < items.length) {
          setAutoPlayIndex((idx) => idx + 1);
        } else {
          setAutoPlayActive(false);
          setAutoPlayMeaningVisible(false);
        }
      }, 2100);
    };

    const ok = speakJapanese(
      resolveWordSpeechText(currentItem.kata, currentItem.baca),
      {
      onEnd: () => {
        if (!cancelled) {
          scheduleAdvance();
        }
      },
    });
    if (!ok) {
      scheduleAdvance();
    }

    return () => {
      cancelled = true;
      if (autoPlayTimerRef.current !== null) {
        window.clearTimeout(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
      stopJapaneseSpeech();
    };
  }, [autoPlayActive, autoPlayIndex, activeChapter]);

  const openChapter = (chapterNumber: number) => {
    vibrateTap();
    stopAutoPlay();
    setOpenedChapterNumber(chapterNumber);
    setSelectedId('');
    setBatchFeedback('');
    setKanjiTapNotice('');
    setRevealedMeaningIds({});
    saveLastVisitedStudy(
      buildLastVisitedStudy({
        tab: 'kosakata',
        level: selectedLevel,
        chapterNumber,
      }),
    );
    onMobileDetailOpenChange(false);
    window.requestAnimationFrame(() => {
      chapterTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const closeChapter = () => {
    vibrateTap();
    stopAutoPlay();
    setOpenedChapterNumber(null);
    setSelectedId('');
    setBatchFeedback('');
    setKanjiTapNotice('');
    setHideMeanings(false);
    setRevealedMeaningIds({});
    onMobileDetailOpenChange(false);
  };

  const stepChapter = (delta: -1 | 1) => {
    if (activeChapterIdx < 0) return;
    const next = chapters[activeChapterIdx + delta];
    if (!next) return;
    openChapter(next.chapterNumber);
  };

  const openWordDetail = (wordId: string) => {
    vibrateTap();
    setSelectedId(wordId);
    setKanjiTapNotice('');
    markBeginnerItemStatus(makeKosakataLessonId(wordId), 'dilihat', {
      kind: 'kosakata',
    });
    onMobileDetailOpenChange(true);
    window.requestAnimationFrame(() => {
      detailTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const stepWord = (delta: -1 | 1) => {
    if (displayedItems.length <= 1) return;
    vibrateTap();
    const nextIdx =
      (activePos + delta + displayedItems.length) % displayedItems.length;
    const nextId = displayedItems[nextIdx].id;
    setSelectedId(nextId);
    markBeginnerItemStatus(makeKosakataLessonId(nextId), 'dilihat', {
      kind: 'kosakata',
    });
    setKanjiTapNotice('');
  };

  const handleDetailTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleDetailTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        stepWord(1);
      } else {
        stepWord(-1);
      }
    }
  };

  const resetSearchAndFilters = () => {
    vibrateTap();
    setQuery('');
    setDictLevelFilter('ALL');
    setPosFilter('ALL');
    setFavoritesOnly(false);
    setSelectedId('');
    setVisibleSearchCount(SEARCH_PAGE_SIZE);
    setKanjiTapNotice('');
    onMobileDetailOpenChange(false);
  };

  const handleAddChapterToAnki = () => {
    if (!activeChapter) return;
    vibrateSuccess();
    const res = addKosakataBatchToAnkiQueue(activeChapter.items);
    for (const w of activeChapter.items) {
      markBeginnerItemStatus(makeKosakataLessonId(w.id), 'di_anki', {
        kind: 'kosakata',
      });
    }
    if (res.addedCount === 0) {
      setBatchFeedback(
        `Semua ${activeChapter.items.length} kata bab ini sudah ada di antrean Hafalan.`,
      );
    } else {
      setBatchFeedback(
        `${res.addedCount} kata ditambahkan ke antrean Hafalan (total ${res.totalQueued} kata).`,
      );
    }
  };

  const handleStartChapterQuiz = () => {
    if (!activeChapter || activeChapter.items.length === 0) return;
    vibrateTap();
    stopAutoPlay();
    stopJapaneseSpeech();
    const seed = 1;
    const stage = generateKosakataChapterQuiz({
      chapterItems: activeChapter.items,
      allItems: levelItems.length >= 4 ? levelItems : activeChapter.items,
      levelLabel: selectedLevel,
      chapterTitle: activeChapter.title,
      count: Math.min(5, activeChapter.items.length),
      seed,
    });
    if (!stage) return;
    setActiveChapterQuiz({
      stage,
      seed,
      chapterTitle: activeChapter.title,
      chapterItems: activeChapter.items,
    });
  };

  const handleTapKanji = async (kanjiChar: string, word: KosakataEntry) => {
    if (!onOpenKanjiByChar) return;
    vibrateTap();
    setOpeningKanjiChar(kanjiChar);
    setKanjiTapNotice('');
    try {
      const result = await onOpenKanjiByChar(kanjiChar, {
        wordId: word.id,
        wordText: word.kata,
        level: word.level,
        chapterNumber: activeChapter?.chapterNumber ?? null,
      });
      if (!result.found) {
        setKanjiTapNotice(
          `Kanji 「${kanjiChar}」 belum tersedia di berkas data Kanji saat ini.`,
        );
      }
    } finally {
      setOpeningKanjiChar(null);
    }
  };

  const renderWordList = (
    items: readonly KosakataEntry[],
    showLevelBadge: boolean,
  ) => (
    <ul
      aria-label="Daftar Kosakata"
      className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
    >
      {items.map((item) => {
        const selected = activeWord?.id === item.id;
        const learned = reviewedSet.has(makeKosakataLessonId(item.id));
        const fav = getStudyNoteEntry(studyNotes, 'vocab', item.id).bookmarked;
        const queued = isKosakataInAnkiQueue(ankiQueue, item.id);
        const showReading = item.baca.trim() !== item.kata.trim();

        return (
          <li
            key={item.id}
            className={`flex min-w-0 items-center gap-1.5 transition-colors ${
              selected ? 'bg-surface lg:ring-1 lg:ring-inset lg:ring-primary/40' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => openWordDetail(item.id)}
              aria-current={selected ? 'true' : undefined}
              className="flex min-h-[64px] min-w-0 flex-1 items-center justify-between gap-2.5 py-3 pl-3.5 pr-1 text-left transition-colors hover:bg-surface"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span
                    lang="ja"
                    className="font-kanji text-base font-bold text-on-surface"
                  >
                    {item.kata}
                  </span>
                  {showReading && (
                    <span
                      lang="ja"
                      className="font-kanji text-xs text-on-surface-variant"
                    >
                      {item.baca}
                    </span>
                  )}
                  {showLevelBadge && (
                    <span className="text-[11px] font-semibold text-primary tabular-nums">
                      {item.level}
                    </span>
                  )}
                  {learned && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-success"
                      aria-label="Sudah dipelajari"
                    />
                  )}
                </div>
                {hideMeanings && !revealedMeaningIds[item.id] ? (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      vibrateTap();
                      setRevealedMeaningIds((prev) => ({
                        ...prev,
                        [item.id]: true,
                      }));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        vibrateTap();
                        setRevealedMeaningIds((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }));
                      }
                    }}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-outline bg-surface px-2.5 py-1 text-xs font-medium text-on-surface-variant transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Ketuk untuk intip arti</span>
                  </span>
                ) : (
                  <p className="mt-0.5 line-clamp-2 text-sm text-on-surface-variant">
                    {item.arti}
                  </p>
                )}
              </div>
            </button>

            <div className="flex shrink-0 items-center pr-1.5">
              <button
                type="button"
                aria-pressed={fav}
                aria-label={
                  fav
                    ? `Hapus ${item.kata} dari favorit`
                    : `Favoritkan ${item.kata}`
                }
                onClick={() => {
                  vibrateTap();
                  toggleStudyBookmark('vocab', item.id);
                }}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                  fav
                    ? 'text-warning'
                    : 'text-on-surface-variant hover:bg-surface hover:text-on-surface'
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${fav ? 'fill-warning text-warning' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                aria-pressed={queued}
                aria-label={
                  queued
                    ? `Hapus ${item.kata} dari antrean Hafalan`
                    : `Tambah ${item.kata} ke Hafalan`
                }
                onClick={() => {
                  vibrateTap();
                  const wasQueued = queued;
                  toggleKosakataInAnkiQueue(item);
                  if (!wasQueued) {
                    markBeginnerItemStatus(makeKosakataLessonId(item.id), 'di_anki', {
                      kind: 'kosakata',
                    });
                  }
                }}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                  queued
                    ? 'text-success'
                    : 'text-on-surface-variant hover:bg-surface hover:text-primary'
                }`}
              >
                {queued ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Layers className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );

  const renderDetailPanel = () => {
    if (!activeWord) return null;
    const lessonId = makeKosakataLessonId(activeWord.id);
    const learned = reviewedSet.has(lessonId);
    const fav = getStudyNoteEntry(studyNotes, 'vocab', activeWord.id).bookmarked;
    const queued = isKosakataInAnkiQueue(ankiQueue, activeWord.id);
    const kanjiChars = extractUniqueKanjiFromWord(activeWord.kata);
    const showReading = activeWord.baca.trim() !== activeWord.kata.trim();
    const itemStatus = beginnerProgress
      ? resolveItemStatus(lessonId, beginnerProgress, {
          reviewedLessonIds: reviewedSet,
          inAnkiQueue: queued,
          ankiIntervalDays:
            ankiSrs?.[lessonId]?.intervalDays ??
            ankiSrs?.[activeWord.id]?.intervalDays,
        })
      : learned
        ? 'dipelajari'
        : queued
          ? 'di_anki'
          : 'dilihat';

    return (
      <article
        ref={detailTopRef}
        aria-label={`Detail kosakata ${activeWord.kata}`}
        onTouchStart={handleDetailTouchStart}
        onTouchEnd={handleDetailTouchEnd}
        className="w-full min-w-0 scroll-mt-40 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6 lg:scroll-mt-32"
      >
        {fromKanjiActive && onReturnToKanji && (
          <div className="mb-3">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setFromKanjiActive(false);
                setFromKanjiChar('');
                onReturnToKanji();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-primary/30 bg-surface px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:border-primary"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {fromKanjiChar
                  ? `Kembali ke Kanji 「${fromKanjiChar}」`
                  : 'Kembali ke Kanji'}
              </span>
            </button>
          </div>
        )}

        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setFromKanjiActive(false);
              setFromKanjiChar('');
              onMobileDetailOpenChange(false);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface lg:hidden"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kembali</span>
          </button>

          <div className="min-w-0 text-xs font-medium text-on-surface-variant tabular-nums">
            <span className="font-semibold text-primary">
              JLPT {activeWord.level}
            </span>
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            <span>{ITEM_STATUS_LABEL[itemStatus]}</span>
          </div>

          <span className="shrink-0 text-xs font-medium tabular-nums text-on-surface-variant">
            {activePos + 1} / {displayedItems.length}
          </span>
        </div>

        {/* Hero Word + Furigana (i) + default romaji in Mode Pemula */}
        <div className="mt-5 rounded-2xl border border-outline-variant bg-surface px-4 py-5 text-center">
          {showReading && (
            <div className="flex items-center justify-center gap-0.5">
              <p
                lang="ja"
                className="font-kanji text-sm font-medium text-on-surface-variant"
              >
                {activeWord.baca}
              </p>
              <TermInfoButton term="furigana" />
            </div>
          )}
          <div
            lang="ja"
            className="mt-1 font-kanji text-3xl font-bold leading-snug text-on-surface select-text sm:text-4xl"
          >
            {activeWord.kata}
          </div>
          {!modeMahir && (
            <p className="mt-1 text-xs font-medium text-on-surface-variant">
              {kanaToRomaji(activeWord.baca)}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {activeWord.jenis && (
              <span className="text-xs font-medium text-on-surface-variant">
                {activeWord.jenis}
              </span>
            )}
            {canSpeakJapanese && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(
                    resolveWordSpeechText(activeWord.kata, activeWord.baca),
                  );
                }}
                aria-label={`Dengarkan pelafalan ${activeWord.kata}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-outline"
              >
                <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Dengar</span>
              </button>
            )}
          </div>
        </div>

        {/* Arti */}
        <div className="mt-5 space-y-1">
          <p className="text-xs font-medium text-on-surface-variant">Arti</p>
          <p className="text-base font-bold leading-snug text-on-surface sm:text-lg">
            {activeWord.arti}
          </p>
        </div>

        {/* Tappable Kanji inside word -> Rich info from Materi Kanji & Jump to Kanji Detail */}
        {kanjiChars.length > 0 && onOpenKanjiByChar && (
          <div className="mt-5 space-y-2.5 border-t border-outline-variant pt-5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-medium text-on-surface-variant">
                Kanji dalam kata ini
              </p>
              <p className="text-xs text-on-surface-variant">
                Ketuk untuk detail Kanji
              </p>
            </div>
            <div
              className={`grid gap-2 ${
                kanjiChars.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {findKanjiEntriesInWord(activeWord.kata, kanjiByCharMap).map(
                ({ char: ch, entry }) => {
                  const busy = openingKanjiChar === ch;
                  const shortArti = entry ? getKanjiShortMeaning(entry) : '';
                  const firstReading =
                    entry?.onyomi[0] || entry?.kunyomi[0] || '';
                  return (
                    <button
                      key={ch}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleTapKanji(ch, activeWord)}
                      aria-label={
                        shortArti
                          ? `Buka detail Kanji ${ch} (${shortArti})`
                          : `Buka detail Kanji ${ch}`
                      }
                      className="m3-tactile group flex min-h-[58px] w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface px-3 py-2.5 text-left text-on-surface transition-colors hover:border-primary disabled:opacity-60"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          lang="ja"
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-low font-kanji text-2xl font-normal leading-none text-on-surface group-hover:text-primary"
                        >
                          {ch}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-1.5">
                            <span className="truncate text-sm font-semibold text-on-surface">
                              {shortArti || 'Buka detail Kanji'}
                            </span>
                            {entry && (
                              <span className="shrink-0 text-[11px] font-semibold text-primary tabular-nums">
                                {entry.level}
                              </span>
                            )}
                          </div>
                          {firstReading && (
                            <p
                              lang="ja"
                              className="mt-0.5 truncate font-kanji text-xs text-on-surface-variant"
                            >
                              {firstReading}
                              {!modeMahir ? ` · ${kanaToRomaji(firstReading)}` : ''}
                            </p>
                          )}
                        </div>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </button>
                  );
                },
              )}
            </div>
            {kanjiTapNotice && (
              <p
                role="status"
                className="rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs text-on-surface-variant"
              >
                {kanjiTapNotice}
              </p>
            )}
          </div>
        )}

        {/* Contoh Kalimat */}
        {activeWord.contoh && activeWord.contoh.length > 0 && (
          <div className="mt-5 space-y-2.5 border-t border-outline-variant pt-5">
            <p className="text-xs font-medium text-on-surface-variant">
              Contoh Kalimat
            </p>
            <ul className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface">
              {activeWord.contoh.slice(0, 3).map((ex, idx) => (
                <li key={`${ex.jp}-${idx}`} className="space-y-1 px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      lang="ja"
                      className="font-kanji text-sm font-medium leading-relaxed text-on-surface sm:text-[15px]"
                    >
                      {ex.jp}
                    </p>
                    {canSpeakJapanese && (
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          speakJapanese(ex.jp);
                        }}
                        aria-label="Dengarkan contoh kalimat"
                        className="-mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant hover:text-primary"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {ex.id && (
                    <p className="text-sm leading-relaxed text-on-surface-variant">
                      {ex.id}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-6 space-y-2.5 border-t border-outline-variant pt-5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={fav}
              onClick={() => {
                vibrateTap();
                toggleStudyBookmark('vocab', activeWord.id);
              }}
              className={`m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                fav
                  ? 'border-warning bg-warning-container text-on-warning-container'
                  : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 shrink-0 ${fav ? 'fill-warning text-warning' : ''}`}
                aria-hidden="true"
              />
              <span>{fav ? 'Difavoritkan' : 'Favorit'}</span>
            </button>

            <button
              type="button"
              aria-pressed={queued}
              onClick={() => {
                vibrateTap();
                const res = toggleKosakataInAnkiQueue(activeWord);
                if (res.added) {
                  markBeginnerItemStatus(lessonId, 'di_anki', {
                    kind: 'kosakata',
                  });
                }
              }}
              className={`m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                queued
                  ? 'border-success bg-success-container text-on-success-container'
                  : 'border-primary bg-primary text-on-primary hover:bg-primary-hover'
              }`}
            >
              {queued ? (
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{queued ? 'Di Hafalan' : 'Tambah ke Hafalan'}</span>
            </button>
          </div>

          {onMarkLessonReviewed && (
            <button
              type="button"
              disabled={learned}
              onClick={() => {
                vibrateSuccess();
                markBeginnerItemStatus(lessonId, 'dipelajari', {
                  kind: 'kosakata',
                });
                onMarkLessonReviewed(lessonId);
              }}
              className={`m3-tactile inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                learned
                  ? 'bg-success-container text-on-success-container'
                  : 'border border-outline-variant bg-surface text-on-surface hover:border-outline'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {learned ? 'Sudah Dipelajari' : 'Tandai Dipelajari (+5 XP)'}
              </span>
            </button>
          )}

          {!isSearchMode &&
            activeChapter &&
            activeChapter.items.length >= 2 && (
              <button
                type="button"
                onClick={handleStartChapterQuiz}
                className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary-container/45 px-4 py-2 text-sm font-semibold text-on-surface transition-colors hover:border-primary"
              >
                <Play
                  className="h-4 w-4 shrink-0 fill-current text-primary"
                  aria-hidden="true"
                />
                <span>
                  Kuis Cepat Bab Ini ({Math.min(5, activeChapter.items.length)}{' '}
                  soal)
                </span>
              </button>
            )}

          {displayedItems.length > 1 && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => stepWord(-1)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                onClick={() => stepWord(1)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline"
              >
                <span>Berikutnya</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <section
      aria-label={`Materi Kosakata ${selectedLevel}`}
      className="w-full min-w-0 space-y-5 font-sans"
    >
      <div
        ref={chapterTopRef}
        className="w-full min-w-0 scroll-mt-40 space-y-5 lg:scroll-mt-32"
      >
        {/* Search + Labeled Favorit & Filter controls */}
        <div
          className={
            mobileDetailOpen
              ? 'hidden min-w-0 space-y-2.5 lg:block'
              : 'min-w-0 space-y-2.5'
          }
        >
          <div className="flex w-full min-w-0 items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="kosakata-search-input" className="sr-only">
                Cari kata, cara baca, atau arti kosakata lintas level
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              />
              <input
                id="kosakata-search-input"
                type="text"
                inputMode="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedId('');
                  setVisibleSearchCount(SEARCH_PAGE_SIZE);
                  onMobileDetailOpenChange(false);
                }}
                placeholder="Cari kata, baca, arti..."
                className="min-h-[44px] w-full min-w-0 rounded-xl border border-outline-variant bg-surface-container-low py-2.5 pr-11 pl-10 text-sm text-on-surface placeholder:text-on-surface-variant transition-colors focus:border-primary focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setQuery('');
                    setSelectedId('');
                    setVisibleSearchCount(SEARCH_PAGE_SIZE);
                  }}
                  aria-label="Hapus pencarian kosakata"
                  className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {canSpeakJapanese && levelItems.length >= 2 && (
                <button
                  type="button"
                  disabled={loadingLevel}
                  onClick={() => {
                    vibrateTap();
                    setListeningDrillOpen(true);
                  }}
                  aria-label={
                    activeChapter
                      ? `Tebak Suara ${selectedLevel} Bab ${activeChapter.chapterNumber}`
                      : `Tebak Suara Kosakata ${selectedLevel}`
                  }
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-primary/35 bg-primary-container/60 px-3 py-2 text-sm font-semibold text-on-primary-container transition-colors hover:border-primary hover:bg-primary-container disabled:opacity-50"
                >
                  <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Tebak Suara</span>
                </button>
              )}

              <button
                type="button"
                aria-pressed={favoritesOnly}
                aria-label={`Favorit (${totalFavoriteCount})`}
                onClick={() => {
                  vibrateTap();
                  setFavoritesOnly((prev) => !prev);
                  setSelectedId('');
                  setVisibleSearchCount(SEARCH_PAGE_SIZE);
                  onMobileDetailOpenChange(false);
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  favoritesOnly
                    ? 'border-warning bg-warning-container text-on-warning-container'
                    : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-outline'
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 shrink-0 ${
                    favoritesOnly ? 'fill-warning text-warning' : ''
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Favorit</span>
                {totalFavoriteCount > 0 && (
                  <span className="text-xs font-bold tabular-nums">
                    {totalFavoriteCount}
                  </span>
                )}
              </button>

              {modeMahir && (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={filterSheetOpen}
                  aria-label="Filter kosakata"
                  onClick={() => {
                    vibrateTap();
                    setFilterSheetOpen(true);
                  }}
                  className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                    activeFilterCount > 0
                      ? 'border-primary bg-surface-container-low font-semibold text-primary'
                      : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-outline'
                  }`}
                >
                  <SlidersHorizontal
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">
                    Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </span>
                  {activeFilterCount > 0 && (
                    <span className="text-xs font-bold tabular-nums sm:hidden">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>

          {isSearchMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-on-surface-variant">
              <p className="min-w-0 truncate">
                {loadingAll ? (
                  'Memuat Kosakata N5–N1...'
                ) : (
                  <>
                    Hasil:{' '}
                    <span className="font-semibold text-on-surface tabular-nums">
                      {searchResults.length.toLocaleString('id-ID')}
                    </span>{' '}
                    kata ditemukan
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={resetSearchAndFilters}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-2.5 text-sm font-semibold text-primary hover:underline"
              >
                Reset
              </button>
            </div>
          )}
        </div>

        {/* Content body */}
        {loadingLevel && !isSearchMode ? (
          <div className="py-12 text-center">
            <p className="text-sm text-on-surface-variant">
              Memuat data Kosakata {selectedLevel}...
            </p>
          </div>
        ) : loadError && !isSearchMode ? (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
            <p className="text-base font-semibold text-on-surface">
              Data Kosakata {selectedLevel} gagal dimuat
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">{loadError}</p>
            <button
              type="button"
              onClick={() => onSelectLevel('N5')}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Buka Kosakata N5
            </button>
          </div>
        ) : !isSearchMode && !activeChapter ? (
          /* STEP 1: DAFTAR BAB KOSAKATA (20-30 kata) */
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm text-on-surface-variant">
                Pilih bab Kosakata {selectedLevel} (
                <span className="font-semibold text-on-surface tabular-nums">
                  {levelItems.length.toLocaleString('id-ID')}
                </span>{' '}
                kata ·{' '}
                <span className="font-semibold text-on-surface tabular-nums">
                  {chapters.length}
                </span>{' '}
                bab)
              </p>
            </div>

            <ul
              aria-label={`Daftar Bab Kosakata ${selectedLevel}`}
              className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
            >
              {chapters.map((chapter) => {
                const totalCount = chapter.items.length;
                const reviewedCount = Math.min(
                  chapter.reviewedCount,
                  totalCount,
                );
                const progressPct =
                  totalCount > 0
                    ? Math.round((reviewedCount / totalCount) * 100)
                    : 0;
                const allDone = totalCount > 0 && reviewedCount >= totalCount;

                return (
                  <li key={chapter.chapterNumber} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => openChapter(chapter.chapterNumber)}
                      className="group flex min-h-[88px] w-full min-w-0 items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-surface"
                    >
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-2 font-semibold text-primary tabular-nums">
                              <span>{chapter.shortLabel}</span>
                              {recommendedChapterNumber ===
                                chapter.chapterNumber && (
                                <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-bold text-on-primary">
                                  Lanjut di sini
                                </span>
                              )}
                            </span>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 tabular-nums ${
                                allDone
                                  ? 'font-semibold text-success'
                                  : 'font-medium text-on-surface-variant'
                              }`}
                            >
                              {allDone && (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                {reviewedCount}/{totalCount} dipelajari
                              </span>
                            </span>
                          </div>

                          <p className="text-[15px] font-bold leading-snug text-on-surface sm:text-base">
                            {chapter.title}
                          </p>

                          <p
                            lang="ja"
                            className="truncate font-kanji text-sm text-on-surface-variant"
                          >
                            {chapter.previewWords.join(' · ')}
                            {totalCount > chapter.previewWords.length
                              ? ' …'
                              : ''}
                          </p>
                        </div>

                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high"
                          aria-hidden="true"
                        >
                          <div
                            className={`h-full rounded-full transition-[width] duration-200 ${
                              allDone ? 'bg-success' : 'bg-primary'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-on-surface-variant transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
            <p className="text-base font-semibold text-on-surface">
              {favoritesOnly && !query.trim()
                ? 'Belum ada Kosakata di Favorit'
                : 'Kosakata tidak ditemukan'}
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">
              {favoritesOnly && !query.trim()
                ? 'Ketuk ikon Favorit pada kata untuk menyimpannya di sini.'
                : 'Coba kata kunci lain (kanji, hiragana, romaji, atau arti) atau ubah filter.'}
            </p>
            <button
              type="button"
              onClick={resetSearchAndFilters}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Reset Pencarian &amp; Filter
            </button>
          </div>
        ) : (
          /* STEP 2 & 3: DAFTAR KATA + DETAIL KATA */
          <div className="space-y-4">
            {!isSearchMode && activeChapter && !mobileDetailOpen && (
              <div className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={closeChapter}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-outline"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Daftar Bab</span>
                    </button>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-on-surface sm:text-base">
                        {activeChapter.title}
                      </p>
                      <p className="text-xs text-on-surface-variant tabular-nums">
                        {activeChapter.reviewedCount}/
                        {activeChapter.items.length} dipelajari
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {activeChapter.items.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleStartChapterQuiz}
                      className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-primary/40 bg-primary-container/45 px-3 py-2.5 text-xs font-semibold text-on-surface transition-colors hover:border-primary sm:text-sm"
                    >
                      <Play
                        className="h-4 w-4 shrink-0 fill-current text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        Kuis Cepat ({Math.min(5, activeChapter.items.length)}{' '}
                        soal)
                      </span>
                    </button>
                  )}

                  {canSpeakJapanese && activeChapter.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        if (autoPlayActive) {
                          stopAutoPlay();
                        } else {
                          setAutoPlayIndex(0);
                          setAutoPlayActive(true);
                        }
                      }}
                      className={`m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                        autoPlayActive
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                      }`}
                    >
                      {autoPlayActive ? (
                        <>
                          <Square className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                          <span>Hentikan Dengar</span>
                        </>
                      ) : (
                        <>
                          <Headphones className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>Dengar Otomatis</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    aria-pressed={hideMeanings}
                    onClick={() => {
                      vibrateTap();
                      setHideMeanings((prev) => {
                        const next = !prev;
                        if (next) setRevealedMeaningIds({});
                        return next;
                      });
                    }}
                    className={`m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                      hideMeanings
                        ? 'border-warning bg-warning-container text-on-warning-container'
                        : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                    }`}
                  >
                    {hideMeanings ? (
                      <>
                        <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Tampilkan Arti</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Sembunyikan Arti</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleAddChapterToAnki}
                    className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover sm:text-sm"
                  >
                    <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Tambah ke Hafalan</span>
                  </button>
                </div>

                {hideMeanings && (
                  <p className="text-xs text-on-surface-variant">
                    Mode uji hafal aktif: coba ingat arti tiap kata, lalu ketuk
                    &ldquo;Ketuk untuk intip arti&rdquo; untuk mengecek.
                  </p>
                )}

                {autoPlayActive && activeChapter.items[autoPlayIndex] && (
                  <div
                    role="region"
                    aria-label="Pemutar Dengar Otomatis"
                    className="space-y-3 border-t border-outline-variant pt-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-primary">
                        Sedang memutar ·{' '}
                        <span className="font-mono tabular-nums">
                          {autoPlayIndex + 1}/{activeChapter.items.length}
                        </span>
                      </p>
                      <QuickSpeechRateToggle compact />
                    </div>

                    <div className="space-y-1 py-1 text-center">
                      <p
                        lang="ja"
                        className="font-jp text-2xl font-extrabold text-on-surface sm:text-3xl"
                      >
                        {activeChapter.items[autoPlayIndex].kata}
                      </p>
                      {activeChapter.items[autoPlayIndex].baca &&
                        activeChapter.items[autoPlayIndex].baca !==
                          activeChapter.items[autoPlayIndex].kata && (
                          <p
                            lang="ja"
                            className="font-jp text-sm text-on-surface-variant"
                          >
                            {activeChapter.items[autoPlayIndex].baca}
                            {!modeMahir &&
                              ` · ${kanaToRomaji(activeChapter.items[autoPlayIndex].baca)}`}
                          </p>
                        )}
                      <p
                        className={`pt-1 text-base font-bold transition-opacity duration-200 ${
                          autoPlayMeaningVisible
                            ? 'text-primary opacity-100'
                            : 'text-on-surface-variant opacity-50'
                        }`}
                      >
                        {autoPlayMeaningVisible
                          ? activeChapter.items[autoPlayIndex].arti
                          : 'Dengarkan & coba ingat artinya…'}
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={autoPlayIndex <= 0}
                        onClick={() => {
                          vibrateTap();
                          setAutoPlayIndex((i) => Math.max(0, i - 1));
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface disabled:opacity-40"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sebelumnya</span>
                      </button>
                      <button
                        type="button"
                        disabled={autoPlayIndex >= activeChapter.items.length - 1}
                        onClick={() => {
                          vibrateTap();
                          setAutoPlayIndex((i) =>
                            Math.min(activeChapter.items.length - 1, i + 1),
                          );
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface disabled:opacity-40"
                      >
                        <span>Berikutnya</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          stopAutoPlay();
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:text-primary"
                      >
                        <span>Berhenti</span>
                      </button>
                    </div>
                  </div>
                )}

                {batchFeedback && (
                  <p
                    role="status"
                    className="text-xs font-medium text-success"
                  >
                    {batchFeedback}
                  </p>
                )}
              </div>
            )}

            <div className="grid w-full min-w-0 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              <div
                className={`min-w-0 space-y-4 lg:col-span-6 ${
                  mobileDetailOpen ? 'hidden lg:block' : 'block'
                }`}
              >
                {renderWordList(visibleListItems, isSearchMode)}

                {isSearchMode && visibleListItems.length < displayedItems.length && (
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setVisibleSearchCount((c) => c + SEARCH_PAGE_SIZE);
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:border-outline"
                  >
                    Tampilkan lebih banyak (
                    {displayedItems.length - visibleListItems.length} tersisa)
                  </button>
                )}

                {!isSearchMode && activeChapter && chapters.length > 1 && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={activeChapterIdx <= 0}
                      onClick={() => stepChapter(-1)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline disabled:cursor-not-allowed disabled:bg-surface disabled:text-on-surface-variant"
                    >
                      <ArrowLeft
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Bab Sebelumnya</span>
                    </button>
                    <button
                      type="button"
                      disabled={activeChapterIdx >= chapters.length - 1}
                      onClick={() => stepChapter(1)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline disabled:cursor-not-allowed disabled:bg-surface disabled:text-on-surface-variant"
                    >
                      <span>Bab Berikutnya</span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}
              </div>

              <div
                className={`min-w-0 lg:col-span-6 lg:sticky lg:top-32 ${
                  mobileDetailOpen ? 'block' : 'hidden lg:block'
                }`}
              >
                {renderDetailPanel()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Filter Bottom Sheet (Level + Jenis Kata + Favorit) */}
      {filterSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kosakata-filter-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45-[2px] sm:items-center sm:p-4"
          onClick={() => setFilterSheetOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl border border-outline-variant bg-surface-container-low p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl sm:rounded-2xl sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3.5">
              <h3
                id="kosakata-filter-title"
                className="text-base font-bold text-on-surface"
              >
                Filter Kosakata
              </h3>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                aria-label="Tutup filter kosakata"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface hover:text-on-surface"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              {/* Filter Level JLPT */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Level JLPT
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  <button
                    type="button"
                    aria-pressed={dictLevelFilter === 'ALL'}
                    onClick={() => {
                      vibrateTap();
                      setDictLevelFilter('ALL');
                      setVisibleSearchCount(SEARCH_PAGE_SIZE);
                    }}
                    className={`min-h-[44px] rounded-xl border px-2.5 text-sm font-semibold transition-colors ${
                      dictLevelFilter === 'ALL'
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                    }`}
                  >
                    Semua
                  </button>
                  {JLPT_LEVELS_ASC.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={dictLevelFilter === lvl}
                      onClick={() => {
                        vibrateTap();
                        setDictLevelFilter(lvl);
                        setVisibleSearchCount(SEARCH_PAGE_SIZE);
                      }}
                      className={`min-h-[44px] rounded-xl border px-2.5 text-sm font-semibold tabular-nums transition-colors ${
                        dictLevelFilter === lvl
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter Jenis Kata */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Jenis Kata
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {KOSAKATA_POS_FILTERS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={posFilter === opt.id}
                      onClick={() => {
                        vibrateTap();
                        setPosFilter(opt.id);
                        setVisibleSearchCount(SEARCH_PAGE_SIZE);
                      }}
                      className={`min-h-[44px] rounded-xl border px-3 text-sm font-semibold transition-colors ${
                        posFilter === opt.id
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Favorit Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-surface">
                    Hanya Favorit
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Tampilkan kosakata yang sudah kamu tandai.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={favoritesOnly}
                  onClick={() => {
                    vibrateTap();
                    setFavoritesOnly((prev) => !prev);
                    setVisibleSearchCount(SEARCH_PAGE_SIZE);
                  }}
                  className={`inline-flex min-h-[44px] min-w-[72px] shrink-0 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-colors ${
                    favoritesOnly
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {favoritesOnly ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  resetSearchAndFilters();
                  setFilterSheetOpen(false);
                }}
                className="min-h-[44px] rounded-xl border border-outline-variant bg-surface px-4 text-sm font-semibold text-on-surface hover:border-outline"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setFilterSheetOpen(false);
                }}
                className="min-h-[44px] rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}
      {listeningDrillOpen && levelItems.length >= 2 && (
        <Suspense fallback={null}>
          <LazyAudioListeningDrillModal
            title={
              activeChapter
                ? `Tebak Suara · ${selectedLevel} Bab ${activeChapter.chapterNumber}`
                : `Tebak Suara · Kosakata ${selectedLevel}`
            }
            sourceEntries={
              activeChapter && activeChapter.items.length >= 2
                ? activeChapter.items
                : levelItems
            }
            distractorPool={levelItems}
            showRomaji={!modeMahir}
            onClose={() => setListeningDrillOpen(false)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        </Suspense>
      )}
      {activeChapterQuiz && (
        <ChallengeRunnerModal
          key={activeChapterQuiz.stage.id}
          stage={activeChapterQuiz.stage}
          previousBestStars={0}
          hasNextStage={false}
          unlimitedHearts
          useFormattedExplanation
          headerLabel={`Kuis Cepat · Kosakata ${selectedLevel}`}
          closeButtonLabel="Kembali ke Kosakata"
          onShuffleNewSet={() => {
            const nextSeed = activeChapterQuiz.seed + 1;
            const nextStage = generateKosakataChapterQuiz({
              chapterItems: activeChapterQuiz.chapterItems,
              allItems:
                levelItems.length >= 4
                  ? levelItems
                  : activeChapterQuiz.chapterItems,
              levelLabel: selectedLevel,
              chapterTitle: activeChapterQuiz.chapterTitle,
              count: Math.min(5, activeChapterQuiz.chapterItems.length),
              seed: nextSeed,
            });
            if (nextStage) {
              setActiveChapterQuiz({
                ...activeChapterQuiz,
                stage: nextStage,
                seed: nextSeed,
              });
            }
          }}
          onComplete={(_stage, evaluation) => {
            if (evaluation.xpAwarded > 0) {
              onAwardPracticeXp?.(evaluation.xpAwarded, 'learn');
            }
          }}
          onNextStage={() => {}}
          onClose={() => setActiveChapterQuiz(null)}
        />
      )}
    </section>
  );
}
