import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  PenTool,
  Play,
  Search,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import type { ChallengeStage } from '../data/challengeLevels';
import { getSimilarKanjiFor } from '../data/similarKanji';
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
  findKosakataForKanji,
  getCachedAllKosakataLevels,
  loadAllKosakataLevels,
  type KosakataEntry,
} from '../utils/kosakataData';
import {
  addKanjiBatchToAnkiQueue,
  isKanjiInAnkiQueue,
  loadKanjiAnkiQueue,
  subscribeKanjiAnkiQueue,
  toggleKanjiInAnkiQueue,
  type KanjiAnkiQueueStore,
} from '../utils/kanjiAnkiQueue';
import {
  chunkKanjiIntoChapters,
  filterKanjiEntries,
  formatKanjiLevelLabel,
  getCachedKanjiLevel,
  getKanjiDisplayMeaning,
  getKanjiShortMeaning,
  isKanjiMeaningFallbackEn,
  kanaToRomaji,
  KANJI_LEVELS,
  KANJI_STROKE_FILTERS,
  loadAllKanjiLevels,
  loadKanjiLevel,
  makeKanjiLessonId,
  type KanjiEntry,
  type KanjiLevel,
  type KanjiStrokeFilter,
} from '../utils/kanjiData';
import {
  countSavedStudyItems,
  extractSavedItemIdSet,
  getStudyNoteEntry,
  loadStudyNotes,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import { generateKanjiChapterQuiz } from '../utils/practiceGenerators';
import { prefetchCharacterStrokeData } from '../utils/strokeOrder';
import { ChallengeRunnerModal } from './ChallengeRunnerModal';
import { StrokeOrderPlayer } from './StrokeOrderPlayer';
import { TermInfoButton } from './TermInfoButton';

export interface ExternalKanjiTarget {
  id: string;
  level: KanjiLevel;
  nonce: number;
  fromKosakata?: boolean;
  fromKosakataWord?: string;
}

export interface ExternalChapterTarget {
  chapterNumber: number;
  level: KanjiLevel;
  nonce: number;
}

interface KanjiSectionProps {
  selectedLevel: KanjiLevel;
  onSelectLevel: (level: KanjiLevel) => void;
  reviewedLessonIds: string[];
  onMarkLessonReviewed?: (lessonId: string) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
  mobileDetailOpen: boolean;
  onMobileDetailOpenChange: (open: boolean) => void;
  externalOpenKanji?: ExternalKanjiTarget | null;
  externalOpenChapter?: ExternalChapterTarget | null;
  onReturnToKosakata?: () => void;
  onOpenKosakataWord?: (
    target: { id: string; level: JlptLevel },
    context: {
      kanjiId: string;
      kanjiChar: string;
      level: KanjiLevel;
      chapterNumber: number | null;
    },
  ) => void;
  onOpenKanjiWriting?: (
    entries: KanjiEntry[],
    startIndex?: number,
    label?: string,
  ) => void;
  beginnerProgress?: BeginnerProgressObject;
  modeMahir?: boolean;
  recommendedChapterNumber?: number;
  ankiSrs?: AnkiSrsMap;
}

const DICTIONARY_PAGE_SIZE = 80;

function cleanReadingForSpeech(raw: string): string {
  return raw.replace(/[-.・()（）\s]/g, '').trim();
}

export function KanjiSection({
  selectedLevel,
  onSelectLevel,
  reviewedLessonIds,
  onMarkLessonReviewed,
  onAwardPracticeXp,
  mobileDetailOpen,
  onMobileDetailOpenChange,
  externalOpenKanji,
  externalOpenChapter,
  onReturnToKosakata,
  onOpenKosakataWord,
  onOpenKanjiWriting,
  beginnerProgress,
  modeMahir = false,
  recommendedChapterNumber,
  ankiSrs,
}: KanjiSectionProps) {
  const chapterTopRef = useRef<HTMLDivElement | null>(null);
  const detailTopRef = useRef<HTMLDivElement | null>(null);
  const prevLevelRef = useRef<KanjiLevel>(selectedLevel);
  const handledExternalNonceRef = useRef<number>(0);
  const handledChapterNonceRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [fromKosakataActive, setFromKosakataActive] = useState(false);
  const [fromKosakataWord, setFromKosakataWord] = useState<string>('');
  const [allKosakataItems, setAllKosakataItems] = useState<
    KosakataEntry[] | null
  >(() => getCachedAllKosakataLevels());
  const [showMoreKosakata, setShowMoreKosakata] = useState(false);
  const canSpeakJapanese = isJapaneseSpeechSupported();

  const [levelItems, setLevelItems] = useState<KanjiEntry[]>(
    () => getCachedKanjiLevel(selectedLevel) ?? [],
  );
  const [loadingLevel, setLoadingLevel] = useState<boolean>(
    () => getCachedKanjiLevel(selectedLevel) === null,
  );
  const [loadError, setLoadError] = useState<string>('');

  const [allKanjiItems, setAllKanjiItems] = useState<KanjiEntry[] | null>(null);
  const [loadingAll, setLoadingAll] = useState(false);

  const [openedChapterNumber, setOpenedChapterNumber] = useState<number | null>(
    null,
  );
  const [selectedId, setSelectedId] = useState<string>('');
  const [kakijunPlayNonce, setKakijunPlayNonce] = useState<number>(0);
  const [hideMeanings, setHideMeanings] = useState(false);
  const [activeChapterQuiz, setActiveChapterQuiz] = useState<{
    stage: ChallengeStage;
    seed: number;
    chapterTitle: string;
    chapterItems: KanjiEntry[];
  } | null>(null);

  // Cross-level Kamus Kanji search & filter state
  const [query, setQuery] = useState('');
  const [dictLevelFilter, setDictLevelFilter] = useState<'ALL' | KanjiLevel>(
    'ALL',
  );
  const [strokeFilter, setStrokeFilter] = useState<KanjiStrokeFilter>('ALL');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [visibleDictCount, setVisibleDictCount] =
    useState<number>(DICTIONARY_PAGE_SIZE);

  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );
  const [ankiQueue, setAnkiQueue] = useState<KanjiAnkiQueueStore>(() =>
    loadKanjiAnkiQueue(),
  );
  const [batchFeedback, setBatchFeedback] = useState<string>('');

  const isDictionaryMode =
    query.trim().length > 0 ||
    dictLevelFilter !== 'ALL' ||
    strokeFilter !== 'ALL' ||
    favoritesOnly;

  const activeFilterCount =
    (dictLevelFilter !== 'ALL' ? 1 : 0) + (strokeFilter !== 'ALL' ? 1 : 0);

  useEffect(() => {
    const unsubNotes = subscribeStudyNotes(setStudyNotes);
    const unsubQueue = subscribeKanjiAnkiQueue(setAnkiQueue);
    return () => {
      unsubNotes();
      unsubQueue();
      stopJapaneseSpeech();
    };
  }, []);

  // Lazy load selected level JSON
  useEffect(() => {
    let cancelled = false;
    const cached = getCachedKanjiLevel(selectedLevel);
    if (cached) {
      setLevelItems(cached);
      setLoadingLevel(false);
      setLoadError('');
      return;
    }

    setLoadingLevel(true);
    setLoadError('');
    loadKanjiLevel(selectedLevel)
      .then((items) => {
        if (cancelled) return;
        setLevelItems(items);
        setLoadingLevel(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLevelItems([]);
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data Kanji.',
        );
        setLoadingLevel(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLevel]);

  // Lazy load all levels on demand when user searches or opens cross-level filters
  useEffect(() => {
    if ((!isDictionaryMode && !filterSheetOpen) || allKanjiItems !== null) {
      return;
    }
    let cancelled = false;
    setLoadingAll(true);
    loadAllKanjiLevels()
      .then((items) => {
        if (cancelled) return;
        setAllKanjiItems(items);
        setLoadingAll(false);
      })
      .catch(() => {
        if (cancelled) return;
        setAllKanjiItems(levelItems);
        setLoadingAll(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDictionaryMode, filterSheetOpen, allKanjiItems, levelItems]);

  // Lazy load all Kosakata levels when viewing a Kanji chapter/detail to show related vocab
  useEffect(() => {
    if (
      (openedChapterNumber === null && !isDictionaryMode) ||
      allKosakataItems !== null
    ) {
      return;
    }
    let cancelled = false;
    loadAllKosakataLevels()
      .then((items) => {
        if (cancelled) return;
        setAllKosakataItems(items);
      })
      .catch(() => {
        if (cancelled) return;
        setAllKosakataItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [openedChapterNumber, isDictionaryMode, allKosakataItems]);

  // Reset chapter & detail when top sticky level changes
  useEffect(() => {
    if (prevLevelRef.current === selectedLevel) return;
    prevLevelRef.current = selectedLevel;
    setOpenedChapterNumber(null);
    setSelectedId('');
    setBatchFeedback('');
    setFromKosakataActive(false);
    setFromKosakataWord('');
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
    () => extractSavedItemIdSet(studyNotes, 'kanji'),
    [studyNotes],
  );
  const totalFavoriteCount = useMemo(
    () => countSavedStudyItems(studyNotes, 'kanji'),
    [studyNotes],
  );
  const reviewedSet = useMemo(
    () => new Set(reviewedLessonIds),
    [reviewedLessonIds],
  );

  const queuedKanjiIdSet = useMemo(
    () => new Set(Object.keys(ankiQueue)),
    [ankiQueue],
  );

  const chapters = useMemo(() => {
    const base = chunkKanjiIntoChapters(
      levelItems,
      selectedLevel,
      reviewedLessonIds,
    );
    if (!beginnerProgress) return base;
    return base.map((ch) => ({
      ...ch,
      reviewedCount: countChapterLearnedItems(
        ch.items.map((k) => makeKanjiLessonId(k.id)),
        beginnerProgress,
        reviewedSet,
        queuedKanjiIdSet,
        ankiSrs,
      ),
    }));
  }, [
    levelItems,
    selectedLevel,
    reviewedLessonIds,
    beginnerProgress,
    reviewedSet,
    queuedKanjiIdSet,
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
    setStrokeFilter('ALL');
    setFavoritesOnly(false);
    setOpenedChapterNumber(target.chapterNumber);
    setSelectedId('');
    setBatchFeedback('');
    onMobileDetailOpenChange(false);
  }, [externalOpenChapter, selectedLevel, chapters, onMobileDetailOpenChange]);

  // Open specific kanji detail when navigated from a tapped Kanji inside Kosakata
  useEffect(() => {
    if (
      !externalOpenKanji ||
      externalOpenKanji.nonce === handledExternalNonceRef.current ||
      externalOpenKanji.level !== selectedLevel ||
      chapters.length === 0
    ) {
      return;
    }
    const targetChapter = chapters.find((ch) =>
      ch.items.some((item) => item.id === externalOpenKanji.id),
    );
    if (!targetChapter) return;
    handledExternalNonceRef.current = externalOpenKanji.nonce;
    setQuery('');
    setDictLevelFilter('ALL');
    setStrokeFilter('ALL');
    setFavoritesOnly(false);
    setOpenedChapterNumber(targetChapter.chapterNumber);
    setSelectedId(externalOpenKanji.id);
    setKakijunPlayNonce((n) => n + 1);
    setFromKosakataActive(Boolean(externalOpenKanji.fromKosakata));
    setFromKosakataWord(externalOpenKanji.fromKosakataWord ?? '');
    markBeginnerItemStatus(makeKanjiLessonId(externalOpenKanji.id), 'dilihat', {
      kind: 'kanji',
    });
    onMobileDetailOpenChange(true);
    window.requestAnimationFrame(() => {
      detailTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }, [externalOpenKanji, selectedLevel, chapters, onMobileDetailOpenChange]);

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

  const dictionaryPool = useMemo(
    () => allKanjiItems ?? levelItems,
    [allKanjiItems, levelItems],
  );

  const deferredQuery = useDeferredValue(query);

  const dictionaryResults = useMemo(() => {
    if (!isDictionaryMode) return [];
    return filterKanjiEntries(dictionaryPool, {
      query: deferredQuery,
      levelFilter: dictLevelFilter,
      strokeFilter,
      favoritesOnly,
      favoriteIds,
    });
  }, [
    isDictionaryMode,
    dictionaryPool,
    deferredQuery,
    dictLevelFilter,
    strokeFilter,
    favoritesOnly,
    favoriteIds,
  ]);

  const displayedItems = useMemo(() => {
    if (isDictionaryMode) return dictionaryResults;
    if (activeChapter) return activeChapter.items;
    return [];
  }, [isDictionaryMode, dictionaryResults, activeChapter]);

  const visibleGridItems = useMemo(() => {
    if (isDictionaryMode) {
      return displayedItems.slice(0, visibleDictCount);
    }
    return displayedItems;
  }, [isDictionaryMode, displayedItems, visibleDictCount]);

  useEffect(() => {
    setVisibleDictCount(DICTIONARY_PAGE_SIZE);
  }, [query, dictLevelFilter, strokeFilter, favoritesOnly]);

  const activeKanji = useMemo(() => {
    if (displayedItems.length === 0) return null;
    if (selectedId) {
      const found = displayedItems.find((k) => k.id === selectedId);
      if (found) return found;
    }
    return displayedItems[0];
  }, [displayedItems, selectedId]);

  const activePos = useMemo(() => {
    if (!activeKanji) return 0;
    const idx = displayedItems.findIndex((k) => k.id === activeKanji.id);
    return idx >= 0 ? idx : 0;
  }, [displayedItems, activeKanji]);

  useEffect(() => {
    setShowMoreKosakata(false);
  }, [activeKanji?.id]);

  // Prefetch next Kanji's stroke order so stepping feels instant
  useEffect(() => {
    if (!activeKanji || displayedItems.length <= 1) return;
    const nextItem = displayedItems[(activePos + 1) % displayedItems.length];
    if (nextItem?.kanji) {
      prefetchCharacterStrokeData(nextItem.kanji);
    }
  }, [activeKanji, activePos, displayedItems]);

  const relatedKosakata = useMemo(() => {
    if (!activeKanji || !allKosakataItems || allKosakataItems.length === 0) {
      return [];
    }
    const excludeIds = new Set<string>();
    const excludeKata = new Set<string>();
    for (const ex of activeKanji.contoh ?? []) {
      if (ex.kosakataId) excludeIds.add(ex.kosakataId);
      excludeKata.add(ex.kata);
    }
    return findKosakataForKanji(activeKanji.kanji, allKosakataItems, {
      preferredLevel: activeKanji.level,
      excludeIds,
      excludeKata,
    });
  }, [activeKanji, allKosakataItems]);

  const openChapter = (chapterNumber: number) => {
    vibrateTap();
    setOpenedChapterNumber(chapterNumber);
    setSelectedId('');
    setBatchFeedback('');
    setHideMeanings(false);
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
    setOpenedChapterNumber(null);
    setSelectedId('');
    setBatchFeedback('');
    setHideMeanings(false);
    onMobileDetailOpenChange(false);
  };

  const stepChapter = (delta: -1 | 1) => {
    if (activeChapterIdx < 0) return;
    const next = chapters[activeChapterIdx + delta];
    if (!next) return;
    openChapter(next.chapterNumber);
  };

  const openKanjiDetail = (kanjiId: string) => {
    vibrateTap();
    setSelectedId(kanjiId);
    setKakijunPlayNonce((n) => n + 1);
    markBeginnerItemStatus(makeKanjiLessonId(kanjiId), 'dilihat', {
      kind: 'kanji',
    });
    onMobileDetailOpenChange(true);
    window.requestAnimationFrame(() => {
      detailTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const stepKanji = (delta: -1 | 1) => {
    if (displayedItems.length <= 1) return;
    vibrateTap();
    const nextIdx =
      (activePos + delta + displayedItems.length) % displayedItems.length;
    const nextId = displayedItems[nextIdx].id;
    setSelectedId(nextId);
    setKakijunPlayNonce((n) => n + 1);
    markBeginnerItemStatus(makeKanjiLessonId(nextId), 'dilihat', {
      kind: 'kanji',
    });
  };

  const handleOpenSimilarKanji = (targetChar: string) => {
    vibrateTap();
    const inDisplayed = displayedItems.find((k) => k.kanji === targetChar);
    if (inDisplayed) {
      openKanjiDetail(inDisplayed.id);
      return;
    }
    const inLevel = levelItems.find((k) => k.kanji === targetChar);
    if (inLevel) {
      const targetChapter = chapters.find((ch) =>
        ch.items.some((k) => k.id === inLevel.id),
      );
      if (targetChapter) {
        setOpenedChapterNumber(targetChapter.chapterNumber);
      }
      openKanjiDetail(inLevel.id);
      return;
    }
    // Cross-level jump via Kamus Kanji search mode
    setQuery(targetChar);
    setDictLevelFilter('ALL');
    setStrokeFilter('ALL');
    setFavoritesOnly(false);
    setKakijunPlayNonce((n) => n + 1);
    onMobileDetailOpenChange(true);
    window.requestAnimationFrame(() => {
      detailTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  // Keyboard arrow navigation when detail is open
  useEffect(() => {
    if (!mobileDetailOpen || displayedItems.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepKanji(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepKanji(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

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
        stepKanji(1);
      } else {
        stepKanji(-1);
      }
    }
  };

  const resetSearchAndFilters = () => {
    vibrateTap();
    setQuery('');
    setDictLevelFilter('ALL');
    setStrokeFilter('ALL');
    setFavoritesOnly(false);
    setSelectedId('');
    onMobileDetailOpenChange(false);
  };

  const handleAddChapterToAnki = () => {
    if (!activeChapter) return;
    vibrateSuccess();
    const res = addKanjiBatchToAnkiQueue(activeChapter.items);
    for (const k of activeChapter.items) {
      markBeginnerItemStatus(makeKanjiLessonId(k.id), 'di_anki', {
        kind: 'kanji',
      });
    }
    if (res.addedCount === 0) {
      setBatchFeedback(
        `Semua ${activeChapter.items.length} kanji bab ini sudah ada di antrean Hafalan.`,
      );
    } else {
      setBatchFeedback(
        `${res.addedCount} kanji ditambahkan ke antrean Hafalan (total ${res.totalQueued} kanji).`,
      );
    }
  };

  const handleStartChapterQuiz = () => {
    if (!activeChapter || activeChapter.items.length === 0) return;
    vibrateTap();
    stopJapaneseSpeech();
    const seed = 1;
    const stage = generateKanjiChapterQuiz({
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

  const renderKanjiGrid = (items: readonly KanjiEntry[], showLevelBadge: boolean) => (
    <div
      role="list"
      aria-label="Grid Kanji 4 kolom"
      className="grid grid-cols-4 gap-2 sm:gap-2.5"
    >
      {items.map((item) => {
        const selected = activeKanji?.id === item.id;
        const learned = reviewedSet.has(makeKanjiLessonId(item.id));
        const fav = getStudyNoteEntry(studyNotes, 'kanji', item.id).bookmarked;
        const queued = isKanjiInAnkiQueue(ankiQueue, item.id);

        return (
          <button
            key={item.id}
            type="button"
            role="listitem"
            onClick={() => openKanjiDetail(item.id)}
            aria-current={selected ? 'true' : undefined}
            aria-label={
              item.goresan > 0
                ? `Kanji ${item.kanji}, ${getKanjiShortMeaning(item)}, ${item.goresan} goresan`
                : `Kanji ${item.kanji}, ${getKanjiShortMeaning(item)}`
            }
            className={`m3-tactile relative flex min-h-[90px] min-w-0 flex-col items-center justify-center rounded-xl border px-1.5 py-2.5 text-center transition-colors ${
              selected
                ? 'border-primary bg-surface-container-low lg:ring-2 lg:ring-primary/30'
                : 'border-outline-variant bg-surface-container-low hover:border-outline hover:bg-surface'
            }`}
          >
            {showLevelBadge && (
              <span className="absolute top-1.5 left-1.5 text-[10px] font-semibold text-on-surface-variant tabular-nums">
                {item.level}
              </span>
            )}

            {(learned || fav || queued) && (
              <span
                className="absolute top-1.5 right-1.5 flex items-center gap-0.5"
                aria-hidden="true"
              >
                {learned && (
                  <CheckCircle2 className="h-3 w-3 text-success" />
                )}
                {fav && (
                  <Bookmark className="h-3 w-3 fill-warning text-warning" />
                )}
                {!learned && !fav && queued && (
                  <Layers className="h-3 w-3 text-primary" />
                )}
              </span>
            )}

            <span
              lang="ja"
              className="font-kanji text-[32px] leading-none font-normal text-on-surface"
            >
              {item.kanji}
            </span>
            <span
              className={`mt-1.5 w-full truncate text-[11px] font-medium ${
                hideMeanings && !showLevelBadge
                  ? 'tracking-widest text-on-surface-variant/60'
                  : 'text-on-surface-variant'
              }`}
            >
              {hideMeanings && !showLevelBadge
                ? '•••'
                : getKanjiShortMeaning(item)}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderDetailPanel = () => {
    if (!activeKanji) return null;
    const lessonId = makeKanjiLessonId(activeKanji.id);
    const learned = reviewedSet.has(lessonId);
    const fav = getStudyNoteEntry(studyNotes, 'kanji', activeKanji.id).bookmarked;
    const queued = isKanjiInAnkiQueue(ankiQueue, activeKanji.id);
    const displayMeaning = getKanjiDisplayMeaning(activeKanji);
    const isFallbackEn = isKanjiMeaningFallbackEn(activeKanji);
    const itemStatus = beginnerProgress
      ? resolveItemStatus(lessonId, beginnerProgress, {
          reviewedLessonIds: reviewedSet,
          inAnkiQueue: queued,
          ankiIntervalDays:
            ankiSrs?.[lessonId]?.intervalDays ??
            ankiSrs?.[activeKanji.id]?.intervalDays,
        })
      : learned
        ? 'dipelajari'
        : queued
          ? 'di_anki'
          : 'dilihat';

    return (
      <article
        ref={detailTopRef}
        aria-label={`Detail kanji ${activeKanji.kanji}`}
        onTouchStart={handleDetailTouchStart}
        onTouchEnd={handleDetailTouchEnd}
        className="w-full min-w-0 scroll-mt-40 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6 lg:scroll-mt-32"
      >
        {fromKosakataActive && onReturnToKosakata && (
          <div className="mb-3">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setFromKosakataActive(false);
                setFromKosakataWord('');
                onReturnToKosakata();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-primary/30 bg-surface px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:border-primary"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {fromKosakataWord
                  ? `Kembali ke Kosakata 「${fromKosakataWord}」`
                  : 'Kembali ke Kosakata'}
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
              setFromKosakataActive(false);
              onMobileDetailOpenChange(false);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface lg:hidden"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kembali</span>
          </button>

          <div className="min-w-0 text-xs font-medium text-on-surface-variant tabular-nums">
            <span className="font-semibold text-primary">
              {formatKanjiLevelLabel(activeKanji.level)}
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

        {/* Hero Kanji dengan Animasi Urutan Goresan (Kakijun) */}
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-outline-variant bg-surface px-4 py-5 text-center">
          <StrokeOrderPlayer
            character={activeKanji.kanji}
            expectedStrokes={activeKanji.goresan}
            autoPlay
            playNonce={kakijunPlayNonce}
          />

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-on-surface-variant tabular-nums">
            <span>
              {activeKanji.goresan > 0 ? (
                <>
                  <strong className="font-semibold text-on-surface">
                    {activeKanji.goresan}
                  </strong>{' '}
                  goresan
                </>
              ) : (
                'Goresan: —'
              )}
            </span>
            {activeKanji.radikal && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Radikal:{' '}
                  <strong
                    lang="ja"
                    className="font-kanji font-semibold text-on-surface"
                  >
                    {activeKanji.radikal}
                  </strong>
                </span>
              </>
            )}
          </div>

          {onOpenKanjiWriting && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                const practiceList =
                  activeChapter && !isDictionaryMode
                    ? activeChapter.items
                    : [activeKanji];
                const startIdx = Math.max(
                  0,
                  practiceList.findIndex((item) => item.id === activeKanji.id),
                );
                const contextLabel =
                  activeChapter && !isDictionaryMode
                    ? `${formatKanjiLevelLabel(activeKanji.level)} · ${activeChapter.shortLabel}`
                    : `Kanji 「${activeKanji.kanji}」`;
                onOpenKanjiWriting(practiceList, startIdx, contextLabel);
              }}
              className="m3-tactile mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <PenTool className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Latih Menulis 「{activeKanji.kanji}」</span>
            </button>
          )}
        </div>

        {/* Arti */}
        <div className="mt-5 space-y-1">
          <p className="text-xs font-medium text-on-surface-variant">Arti</p>
          <p className="text-base font-bold leading-snug text-on-surface sm:text-lg">
            {displayMeaning}
          </p>
          {isFallbackEn && (
            <p className="text-xs text-on-surface-variant">
              Arti bahasa Indonesia belum tersedia di berkas sumber (menampilkan
              glosarium Inggris asli).
            </p>
          )}
        </div>

        {/* On'yomi & Kun'yomi terpisah dengan ikon info (i), tombol suara, & romaji di Mode Pemula */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-outline-variant pt-5 sm:grid-cols-2">
          <div className="rounded-xl border border-outline-variant bg-surface p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <p className="text-xs font-semibold text-primary">
                  On&apos;yomi
                </p>
                <TermInfoButton term="onyomi" />
              </div>
              {canSpeakJapanese && activeKanji.onyomi.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    const spoken = activeKanji.onyomi
                      .slice(0, 3)
                      .map(cleanReadingForSpeech)
                      .filter(Boolean)
                      .join('、');
                    if (spoken) speakJapanese(spoken);
                  }}
                  aria-label={`Dengarkan bacaan On'yomi ${activeKanji.kanji}`}
                  className="m3-tactile inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary-container/75 text-primary transition-colors hover:bg-primary-container"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            {activeKanji.onyomi.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {activeKanji.onyomi.map((reading, idx) => {
                  const clean = cleanReadingForSpeech(reading);
                  return (
                    <button
                      key={`on-${reading}-${idx}`}
                      type="button"
                      disabled={!canSpeakJapanese || !clean}
                      onClick={() => {
                        vibrateTap();
                        if (clean) speakJapanese(clean);
                      }}
                      className="m3-tactile inline-flex flex-col items-start rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1.5 text-left transition-colors hover:border-primary/40 disabled:cursor-default"
                    >
                      <span
                        lang="ja"
                        className="font-kanji text-sm font-semibold leading-snug text-on-surface"
                      >
                        {reading}
                      </span>
                      {!modeMahir && (
                        <span className="text-[11px] text-on-surface-variant">
                          {kanaToRomaji(reading)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1.5 text-base font-medium text-on-surface-variant">
                —
              </p>
            )}
          </div>

          <div className="rounded-xl border border-outline-variant bg-surface p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Kun&apos;yomi
                </p>
                <TermInfoButton term="kunyomi" />
              </div>
              {canSpeakJapanese && activeKanji.kunyomi.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    const spoken = activeKanji.kunyomi
                      .slice(0, 3)
                      .map(cleanReadingForSpeech)
                      .filter(Boolean)
                      .join('、');
                    if (spoken) speakJapanese(spoken);
                  }}
                  aria-label={`Dengarkan bacaan Kun'yomi ${activeKanji.kanji}`}
                  className="m3-tactile inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-low text-on-surface-variant transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            {activeKanji.kunyomi.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {activeKanji.kunyomi.map((reading, idx) => {
                  const clean = cleanReadingForSpeech(reading);
                  return (
                    <button
                      key={`kun-${reading}-${idx}`}
                      type="button"
                      disabled={!canSpeakJapanese || !clean}
                      onClick={() => {
                        vibrateTap();
                        if (clean) speakJapanese(clean);
                      }}
                      className="m3-tactile inline-flex flex-col items-start rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1.5 text-left transition-colors hover:border-primary/40 disabled:cursor-default"
                    >
                      <span
                        lang="ja"
                        className="font-kanji text-sm font-semibold leading-snug text-on-surface"
                      >
                        {reading}
                      </span>
                      {!modeMahir && (
                        <span className="text-[11px] text-on-surface-variant">
                          {kanaToRomaji(reading)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1.5 text-base font-medium text-on-surface-variant">
                —
              </p>
            )}
          </div>
        </div>

        {/* Awas Tertukar: Kanji yang bentuknya mirip */}
        {(() => {
          const similarInfo = getSimilarKanjiFor(activeKanji.kanji);
          if (!similarInfo) return null;
          return (
            <div className="mt-5 space-y-2.5 border-t border-outline-variant pt-5">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-on-surface">
                    Awas Tertukar (Kanji Mirip)
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                    {similarInfo.tipId}
                  </p>
                </div>
              </div>

              {similarInfo.currentCueId && (
                <p className="rounded-xl border border-warning/35 bg-warning-container/45 px-3 py-2 text-xs text-on-surface">
                  Ciri{' '}
                  <strong lang="ja" className="font-kanji text-sm">
                    「{activeKanji.kanji}」
                  </strong>
                  : {similarInfo.currentCueId}
                </p>
              )}

              <ul className="divide-y divide-outline-variant overflow-hidden rounded-xl border border-outline-variant bg-surface">
                {similarInfo.others.map((other) => (
                  <li key={other.kanji}>
                    <button
                      type="button"
                      onClick={() => handleOpenSimilarKanji(other.kanji)}
                      className="group flex min-h-[54px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container-low"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          lang="ja"
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-low font-kanji text-xl font-normal text-on-surface group-hover:border-primary/40 group-hover:text-primary"
                        >
                          {other.kanji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-on-surface group-hover:text-primary">
                            {other.meaningId}
                          </p>
                          <p className="text-xs text-on-surface-variant">
                            {other.cueId}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-on-surface-variant group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })()}

        {/* Contoh Kosakata (terintegrasi dengan Materi Kosakata) */}
        {((activeKanji.contoh && activeKanji.contoh.length > 0) ||
          relatedKosakata.length > 0) && (
          <div className="mt-5 space-y-2.5 border-t border-outline-variant pt-5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-medium text-on-surface-variant">
                Contoh Kosakata
              </p>
              {onOpenKosakataWord &&
                ((activeKanji.contoh ?? []).some(
                  (ex) => Boolean(ex.kosakataId && ex.kosakataLevel),
                ) ||
                  relatedKosakata.length > 0) && (
                  <p className="text-xs text-on-surface-variant">
                    Ketuk kata untuk buka di Kosakata
                  </p>
                )}
            </div>

            {activeKanji.contoh && activeKanji.contoh.length > 0 && (
              <ul className="divide-y divide-outline-variant overflow-hidden rounded-xl border border-outline-variant bg-surface">
                {activeKanji.contoh.slice(0, 3).map((ex, idx) => {
                  const canJump = Boolean(
                    ex.kosakataId && ex.kosakataLevel && onOpenKosakataWord,
                  );
                  const meaningText =
                    ex.arti.trim() || ex.artiEn?.trim() || '—';
                  const showReading = ex.baca.trim() !== ex.kata.trim();

                  return (
                    <li
                      key={`${ex.kata}-${idx}`}
                      className="flex min-w-0 items-center"
                    >
                      {canJump ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              !ex.kosakataId ||
                              !ex.kosakataLevel ||
                              !onOpenKosakataWord
                            ) {
                              return;
                            }
                            vibrateTap();
                            onOpenKosakataWord(
                              { id: ex.kosakataId, level: ex.kosakataLevel },
                              {
                                kanjiId: activeKanji.id,
                                kanjiChar: activeKanji.kanji,
                                level: activeKanji.level,
                                chapterNumber:
                                  activeChapter?.chapterNumber ?? null,
                              },
                            );
                          }}
                          aria-label={`Buka kosakata ${ex.kata} (${meaningText}) di materi Kosakata`}
                          className="group flex min-h-[58px] min-w-0 flex-1 items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-surface-container-low"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span
                                lang="ja"
                                className="font-kanji text-base font-bold text-on-surface group-hover:text-primary"
                              >
                                {ex.kata}
                              </span>
                              {showReading && (
                                <span
                                  lang="ja"
                                  className="font-kanji text-xs text-on-surface-variant"
                                >
                                  {ex.baca}
                                </span>
                              )}
                              {ex.kosakataLevel && (
                                <span className="text-[11px] font-semibold text-primary tabular-nums">
                                  {ex.kosakataLevel}
                                </span>
                              )}
                            </div>
                            {!modeMahir && ex.baca && (
                              <p className="mt-0.5 text-[11px] text-on-surface-variant">
                                {kanaToRomaji(ex.baca)}
                              </p>
                            )}
                          </div>

                          <div className="flex min-w-0 max-w-[52%] items-center gap-1.5">
                            <p className="min-w-0 flex-1 text-right text-sm text-on-surface-variant line-clamp-2">
                              {meaningText}
                            </p>
                            <ChevronRight
                              className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      ) : (
                        <div className="flex min-h-[56px] min-w-0 flex-1 items-center justify-between gap-3 px-3.5 py-3">
                          <div className="min-w-0">
                            <p
                              lang="ja"
                              className="font-kanji text-base font-bold text-on-surface"
                            >
                              {ex.kata}
                            </p>
                            {showReading && (
                              <p
                                lang="ja"
                                className="font-kanji text-xs text-on-surface-variant"
                              >
                                {ex.baca}
                              </p>
                            )}
                            {!modeMahir && ex.baca && (
                              <p className="mt-0.5 text-[11px] text-on-surface-variant">
                                {kanaToRomaji(ex.baca)}
                              </p>
                            )}
                          </div>
                          <p className="min-w-0 flex-1 text-right text-sm text-on-surface-variant">
                            {meaningText}
                          </p>
                        </div>
                      )}

                      {canSpeakJapanese && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            speakJapanese(
                              resolveWordSpeechText(ex.kata, ex.baca),
                            );
                          }}
                          aria-label={`Dengarkan pelafalan ${ex.kata}`}
                          className="mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {relatedKosakata.length > 0 && onOpenKosakataWord && (
              <div className="space-y-2 pt-0.5">
                <button
                  type="button"
                  aria-expanded={showMoreKosakata}
                  onClick={() => {
                    vibrateTap();
                    setShowMoreKosakata((prev) => !prev);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-left text-xs font-semibold text-on-surface transition-colors hover:border-outline"
                >
                  <span>
                    Kosakata lain yang memakai{' '}
                    <span lang="ja" className="font-kanji text-primary">
                      「{activeKanji.kanji}」
                    </span>{' '}
                    <span className="font-medium text-on-surface-variant tabular-nums">
                      ({relatedKosakata.length} kata)
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-on-surface-variant transition-transform ${
                      showMoreKosakata ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {showMoreKosakata && (
                  <ul
                    aria-label={`Kosakata lain memakai kanji ${activeKanji.kanji}`}
                    className="divide-y divide-outline-variant overflow-hidden rounded-xl border border-outline-variant bg-surface"
                  >
                    {relatedKosakata.slice(0, 12).map((word) => {
                      const showReading =
                        word.baca.trim() !== word.kata.trim();
                      return (
                        <li
                          key={word.id}
                          className="flex min-w-0 items-center"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              vibrateTap();
                              onOpenKosakataWord(
                                { id: word.id, level: word.level },
                                {
                                  kanjiId: activeKanji.id,
                                  kanjiChar: activeKanji.kanji,
                                  level: activeKanji.level,
                                  chapterNumber:
                                    activeChapter?.chapterNumber ?? null,
                                },
                              );
                            }}
                            className="group flex min-h-[52px] min-w-0 flex-1 items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container-low"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span
                                  lang="ja"
                                  className="font-kanji text-sm font-bold text-on-surface group-hover:text-primary"
                                >
                                  {word.kata}
                                </span>
                                {showReading && (
                                  <span
                                    lang="ja"
                                    className="font-kanji text-xs text-on-surface-variant"
                                  >
                                    {word.baca}
                                  </span>
                                )}
                                <span className="text-[11px] font-semibold text-primary tabular-nums">
                                  {word.level}
                                </span>
                              </div>
                            </div>
                            <div className="flex min-w-0 max-w-[52%] items-center gap-1.5">
                              <span className="min-w-0 flex-1 truncate text-right text-xs text-on-surface-variant">
                                {word.arti}
                              </span>
                              <ChevronRight
                                className="h-3.5 w-3.5 shrink-0 text-on-surface-variant group-hover:text-primary"
                                aria-hidden="true"
                              />
                            </div>
                          </button>

                          {canSpeakJapanese && (
                            <button
                              type="button"
                              onClick={() => {
                                vibrateTap();
                                speakJapanese(
                                  resolveWordSpeechText(word.kata, word.baca),
                                );
                              }}
                              aria-label={`Dengarkan pelafalan ${word.kata}`}
                              className="mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                            >
                              <Volume2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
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
                toggleStudyBookmark('kanji', activeKanji.id);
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
                const res = toggleKanjiInAnkiQueue(activeKanji);
                if (res.added) {
                  markBeginnerItemStatus(lessonId, 'di_anki', { kind: 'kanji' });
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
                  kind: 'kanji',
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

          {!isDictionaryMode &&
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
            <>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => stepKanji(-1)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepKanji(1)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline"
                >
                  <span>Berikutnya</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
              <p className="text-center text-xs text-on-surface-variant">
                Geser kiri atau kanan pada kartu untuk pindah kanji.
              </p>
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <section
      aria-label={`Materi Kanji ${selectedLevel}`}
      className="w-full min-w-0 space-y-5 font-sans"
    >
      <div
        ref={chapterTopRef}
        className="w-full min-w-0 scroll-mt-40 space-y-5 lg:scroll-mt-32"
      >
        {/* Kamus Kanji Search + Labeled Favorit & Filter controls */}
        <div
          className={
            mobileDetailOpen
              ? 'hidden min-w-0 space-y-2.5 lg:block'
              : 'min-w-0 space-y-2.5'
          }
        >
          <div className="flex w-full min-w-0 items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="kanji-search-input" className="sr-only">
                Cari kanji, cara baca, atau arti lintas level
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              />
              <input
                id="kanji-search-input"
                type="text"
                inputMode="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedId('');
                  onMobileDetailOpenChange(false);
                }}
                placeholder="Cari kanji, baca, arti..."
                className="min-h-[44px] w-full min-w-0 rounded-xl border border-outline-variant bg-surface-container-low py-2.5 pr-11 pl-10 text-sm text-on-surface placeholder:text-on-surface-variant transition-colors focus:border-primary focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setQuery('');
                    setSelectedId('');
                  }}
                  aria-label="Hapus pencarian kanji"
                  className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-pressed={favoritesOnly}
                aria-label={`Favorit (${totalFavoriteCount})`}
                onClick={() => {
                  vibrateTap();
                  setFavoritesOnly((prev) => !prev);
                  setSelectedId('');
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
                  aria-label="Filter kanji"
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

          {isDictionaryMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-on-surface-variant">
              <p className="min-w-0 truncate">
                {loadingAll ? (
                  'Memuat Kamus Kanji N5–N1 & N0...'
                ) : (
                  <>
                    Kamus Kanji:{' '}
                    <span className="font-semibold text-on-surface tabular-nums">
                      {dictionaryResults.length}
                    </span>{' '}
                    kanji ditemukan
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
        {loadingLevel && !isDictionaryMode ? (
          <div className="py-12 text-center">
            <p className="text-sm text-on-surface-variant">
              Memuat data Kanji {selectedLevel}...
            </p>
          </div>
        ) : loadError && !isDictionaryMode ? (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
            <p className="text-base font-semibold text-on-surface">
              Data Kanji {selectedLevel} gagal dimuat
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">{loadError}</p>
            <button
              type="button"
              onClick={() => onSelectLevel('N5')}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Buka Kanji N5
            </button>
          </div>
        ) : !isDictionaryMode && levelItems.length === 0 ? (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
            <p className="text-base font-semibold text-on-surface">
              Belum ada data Kanji {selectedLevel}
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">
              Berkas sumber saat ini belum memuat kanji untuk level{' '}
              {selectedLevel}. Kamu bisa mulai dari Kanji N5 terlebih dulu.
            </p>
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onSelectLevel('N5');
              }}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Mulai dari Kanji N5
            </button>
          </div>
        ) : !isDictionaryMode && !activeChapter ? (
          /* STEP 1: DAFTAR BAB KANJI */
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm text-on-surface-variant">
                Pilih bab Kanji{' '}
                {selectedLevel === 'N0' ? 'Non-JLPT (N0)' : selectedLevel} (
                <span className="font-semibold text-on-surface tabular-nums">
                  {levelItems.length.toLocaleString('id-ID')}
                </span>{' '}
                kanji ·{' '}
                <span className="font-semibold text-on-surface tabular-nums">
                  {chapters.length}
                </span>{' '}
                bab)
              </p>
            </div>

            <ul
              aria-label={`Daftar Bab Kanji ${selectedLevel}`}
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
                            className="truncate font-kanji text-sm tracking-wider text-on-surface-variant"
                          >
                            {chapter.previewKanji.join('  ')}
                            {totalCount > chapter.previewKanji.length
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
                ? 'Belum ada Kanji di Favorit'
                : 'Kanji tidak ditemukan'}
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">
              {favoritesOnly && !query.trim()
                ? 'Buka detail kanji lalu ketuk Favorit untuk menyimpannya di sini.'
                : 'Coba kata kunci kanji, cara baca (hiragana/katakana/romaji), atau ubah filter.'}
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
          /* STEP 2 & 3: GRID 4 KOLOM + DETAIL KANJI */
          <div className="space-y-4">
            {!isDictionaryMode && activeChapter && !mobileDetailOpen && (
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
                        {activeChapter.reviewedCount}/{activeChapter.items.length}{' '}
                        dipelajari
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

                  <button
                    type="button"
                    aria-pressed={hideMeanings}
                    onClick={() => {
                      vibrateTap();
                      setHideMeanings((prev) => !prev);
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

                  {onOpenKanjiWriting && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        stopJapaneseSpeech();
                        onOpenKanjiWriting(
                          activeChapter.items,
                          0,
                          `${formatKanjiLevelLabel(selectedLevel)} · ${activeChapter.shortLabel}`,
                        );
                      }}
                      className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2.5 text-xs font-semibold text-on-surface transition-colors hover:border-outline sm:text-sm"
                    >
                      <PenTool className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>Latih Menulis</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleAddChapterToAnki}
                    className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover sm:text-sm"
                  >
                    <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {activeChapter.reviewedCount >= activeChapter.items.length
                        ? 'Bab Selesai · Hafalan'
                        : 'Tambah ke Hafalan'}
                    </span>
                  </button>
                </div>

                {hideMeanings && (
                  <p className="text-xs text-on-surface-variant">
                    Mode uji hafal aktif: coba tebak arti &amp; bacaan tiap Kanji,
                    lalu ketuk Kanji untuk mengecek jawabannya.
                  </p>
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
                {renderKanjiGrid(visibleGridItems, isDictionaryMode)}

                {isDictionaryMode &&
                  displayedItems.length > visibleGridItems.length && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setVisibleDictCount((prev) => prev + DICTIONARY_PAGE_SIZE);
                      }}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:border-outline"
                    >
                      Tampilkan {Math.min(DICTIONARY_PAGE_SIZE, displayedItems.length - visibleGridItems.length)} kanji lagi (tersisa{' '}
                      {(displayedItems.length - visibleGridItems.length).toLocaleString('id-ID')})
                    </button>
                  )}

                {!isDictionaryMode && activeChapter && chapters.length > 1 && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={activeChapterIdx <= 0}
                      onClick={() => stepChapter(-1)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline disabled:cursor-not-allowed disabled:bg-surface disabled:text-on-surface-variant"
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Bab Sebelumnya</span>
                    </button>
                    <button
                      type="button"
                      disabled={activeChapterIdx >= chapters.length - 1}
                      onClick={() => stepChapter(1)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline disabled:cursor-not-allowed disabled:bg-surface disabled:text-on-surface-variant"
                    >
                      <span>Bab Berikutnya</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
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

        {/* Attribution footer for KANJIDIC2 / KanjiVG */}
        <footer className="border-t border-outline-variant pt-4 text-xs leading-relaxed text-on-surface-variant">
          Atribusi data: pembacaan, radikal, dan metadata goresan kanji mengacu
          pada KANJIDIC2 (EDRDG, CC BY-SA 4.0) dan KanjiVG (Ulrich Apel, CC
          BY-SA 3.0).
        </footer>
      </div>

      {/* Filter Bottom Sheet (Level + Goresan + Favorit) */}
      {filterSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kanji-filter-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45-[2px] sm:items-center sm:p-4"
          onClick={() => setFilterSheetOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl border border-outline-variant bg-surface-container-low p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-4 h-1 w-10 rounded-full bg-outline sm:hidden"
            />

            <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3.5">
              <div>
                <h3
                  id="kanji-filter-title"
                  className="text-base font-bold text-on-surface"
                >
                  Filter Kamus Kanji
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Saring kanji lintas level berdasarkan level JLPT, goresan,
                  atau favorit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setFilterSheetOpen(false);
                }}
                aria-label="Tutup panel filter kanji"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface hover:text-on-surface"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 max-h-[60vh] space-y-5 overflow-y-auto pr-0.5">
              {/* Filter Level */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Level JLPT &amp; Non-JLPT
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['ALL', ...KANJI_LEVELS] as const).map((lvl) => {
                    const active = dictLevelFilter === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          vibrateTap();
                          setDictLevelFilter(lvl);
                          setSelectedId('');
                          onMobileDetailOpenChange(false);
                        }}
                        className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-sm font-semibold tabular-nums transition-colors ${
                          lvl === 'ALL' ? 'col-span-3' : ''
                        } ${
                          active
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                        }`}
                      >
                        {lvl === 'ALL'
                          ? 'Semua Level'
                          : lvl === 'N0'
                            ? 'N0 · Non-JLPT'
                            : lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Goresan */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Jumlah Goresan
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {KANJI_STROKE_FILTERS.map((bucket) => {
                    const active = strokeFilter === bucket.id;
                    return (
                      <button
                        key={bucket.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          vibrateTap();
                          setStrokeFilter(bucket.id);
                          setSelectedId('');
                          onMobileDetailOpenChange(false);
                        }}
                        className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? 'border-primary bg-primary font-semibold text-on-primary'
                            : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                        }`}
                      >
                        {bucket.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Favorit */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Koleksi
                </p>
                <button
                  type="button"
                  aria-pressed={favoritesOnly}
                  onClick={() => {
                    vibrateTap();
                    setFavoritesOnly((prev) => !prev);
                    setSelectedId('');
                    onMobileDetailOpenChange(false);
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    favoritesOnly
                      ? 'border-warning bg-warning-container text-on-warning-container'
                      : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Bookmark
                      className={`h-4 w-4 ${favoritesOnly ? 'fill-warning text-warning' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Hanya Kanji Favorit ({totalFavoriteCount})</span>
                  </span>
                  {favoritesOnly && (
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2.5 border-t border-outline-variant pt-4">
              {isDictionaryMode && (
                <button
                  type="button"
                  onClick={resetSearchAndFilters}
                  className="inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-sm font-medium text-on-surface transition-colors hover:border-outline"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setFilterSheetOpen(false);
                }}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                {isDictionaryMode
                  ? `Tampilkan ${dictionaryResults.length} Kanji`
                  : 'Tutup'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeChapterQuiz && (
        <ChallengeRunnerModal
          key={activeChapterQuiz.stage.id}
          stage={activeChapterQuiz.stage}
          previousBestStars={0}
          hasNextStage={false}
          unlimitedHearts
          useFormattedExplanation
          headerLabel={`Kuis Cepat · Kanji ${selectedLevel}`}
          closeButtonLabel="Kembali ke Kanji"
          onShuffleNewSet={() => {
            const nextSeed = activeChapterQuiz.seed + 1;
            const nextStage = generateKanjiChapterQuiz({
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
