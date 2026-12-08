import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Play,
  Search,
  Shuffle,
  SlidersHorizontal,
  StickyNote,
  X,
} from 'lucide-react';
import type { ChallengeStage } from '../data/challengeLevels';
import type { JlptLevel } from '../data/utamagoContent';
import {
  buildCrossLevelBunpouComparisonGroups,
  getEntriesForFilterLevel,
  getTopicLevelAvailability,
  resolvePartnerIdOnLeftChange,
  selectDefaultComparisonPair,
  sortComparisonOptionsForPartner,
  type BunpouComparisonEntry,
  type ComparisonRelevanceTier,
  type RankedComparisonOption,
} from '../utils/bunpouComparison';
import {
  filterBunpouN2Items,
  formatBunpouLessonLabel,
  getBunpouGroupsForLevel,
  type BunpouN2GroupFilter,
  type BunpouN2Item,
} from '../utils/bunpouN2Parser';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  generateBunpouChapterQuiz,
  generateBunpouComparisonQuiz,
  generateFavoriteBunpouQuiz,
} from '../utils/practiceGenerators';
import {
  countSavedStudyItems,
  getStudyNoteEntry,
  isStudyItemSaved,
  loadStudyNotes,
  saveStudyNoteText,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import { BunpouExplanation } from './BunpouExplanation';
import { BunpouFormula } from './BunpouFormula';
import { ChallengeRunnerModal } from './ChallengeRunnerModal';
import { HighlightedJapaneseText } from './HighlightedJapaneseText';
import { resolveBunpouSpeechText } from '../utils/japaneseSpeech';
import type { AnkiSrsMap } from '../utils/ankiSrs';
import {
  countChapterLearnedItems,
  ITEM_STATUS_LABEL,
  markBeginnerItemStatus,
  resolveItemStatus,
  type BeginnerProgressObject,
} from '../utils/beginnerProgress';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';
import { SpeechControlBar } from './SpeechControlBar';
import { StudyNotePanel } from './StudyNotePanel';
import { TermInfoButton } from './TermInfoButton';

interface BunpouSectionProps {
  selectedLevel: JlptLevel;
  unlockedLevel: JlptLevel;
  bunpouN5Items: BunpouN2Item[];
  bunpouN4Items: BunpouN2Item[];
  bunpouN3Items: BunpouN2Item[];
  bunpouN2Items: BunpouN2Item[];
  bunpouN1Items: BunpouN2Item[];
  reviewedLessonIds: string[];
  onMarkLessonReviewed?: (lessonId: string) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
  onNavigateProfile: () => void;
  mobileDetailOpen: boolean;
  onMobileDetailOpenChange: (open: boolean) => void;
  beginnerProgress?: BeginnerProgressObject;
  modeMahir?: boolean;
  recommendedChapterNumber?: number;
  ankiSrs?: AnkiSrsMap;
  externalOpenChapter?: {
    chapterNumber: number;
    level: JlptLevel;
    nonce: number;
  } | null;
}

type ComparisonLevelFilter = 'ALL' | JlptLevel;

interface BunpouChapterSummary {
  lessonNumber: number;
  title: string;
  titleId: string;
  titleJp: string;
  shortLabel: string;
  groupId: string;
  items: BunpouN2Item[];
  reviewedCount: number;
  previewPatterns: string[];
}

function getLevelTagClasses(level: JlptLevel): string {
  switch (level) {
    case 'N5':
      return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'N4':
      return 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'N3':
      return 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'N2':
      return 'bg-orange-500/12 text-orange-800 dark:text-orange-300 border-orange-500/30';
    case 'N1':
      return 'bg-primary-container text-on-primary-container border-primary/30';
  }
}

export function BunpouSection({
  selectedLevel,
  unlockedLevel,
  bunpouN5Items,
  bunpouN4Items,
  bunpouN3Items,
  bunpouN2Items,
  bunpouN1Items,
  reviewedLessonIds,
  onMarkLessonReviewed,
  onAwardPracticeXp,
  onNavigateProfile,
  mobileDetailOpen,
  onMobileDetailOpenChange,
  beginnerProgress,
  modeMahir = false,
  recommendedChapterNumber,
  ankiSrs,
  externalOpenChapter,
}: BunpouSectionProps) {
  const handledChapterNonceRef = useRef<number>(0);
  const [activeCompareQuiz, setActiveCompareQuiz] = useState<{
    stage: ChallengeStage;
    mode: 'topic' | 'mixed' | 'favorite' | 'chapter';
    seed: number;
    chapterTitle?: string;
    chapterItems?: BunpouN2Item[];
  } | null>(null);
  const detailTopRef = useRef<HTMLDivElement | null>(null);
  const chapterTopRef = useRef<HTMLDivElement | null>(null);
  const prevLevelRef = useRef<JlptLevel>(selectedLevel);

  const bunpouLevel = selectedLevel;
  const [groupFilter, setGroupFilter] = useState<BunpouN2GroupFilter>('Semua');
  const [openedLessonNumber, setOpenedLessonNumber] = useState<number | null>(
    null,
  );
  const [query, setQuery] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('');
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );

  // Cross-level comparison state (ID-based & taxonomy-aware)
  const [compareTopicId, setCompareTopicId] = useState<string>('');
  const [compareLevelFilter, setCompareLevelFilter] =
    useState<ComparisonLevelFilter>('ALL');
  const [compareLeftId, setCompareLeftId] = useState<string>('');
  const [compareRightId, setCompareRightId] = useState<string>('');

  useEffect(() => {
    return subscribeStudyNotes(setStudyNotes);
  }, []);

  useEffect(() => {
    if (prevLevelRef.current === selectedLevel) return;
    prevLevelRef.current = selectedLevel;
    setQuery('');
    setSavedOnly(false);
    setGroupFilter('Semua');
    setOpenedLessonNumber(null);
    setSelectedId('');
    setFilterSheetOpen(false);
    onMobileDetailOpenChange(false);
  }, [selectedLevel, onMobileDetailOpenChange]);

  useEffect(() => {
    if (!filterSheetOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFilterSheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filterSheetOpen]);

  const isReviewed = (id: string) => reviewedLessonIds.includes(id);

  const activeBunpouItems = useMemo(() => {
    if (bunpouLevel === 'N5') return bunpouN5Items;
    if (bunpouLevel === 'N4') return bunpouN4Items;
    if (bunpouLevel === 'N3') return bunpouN3Items;
    if (bunpouLevel === 'N2') return bunpouN2Items;
    return bunpouN1Items;
  }, [
    bunpouLevel,
    bunpouN5Items,
    bunpouN4Items,
    bunpouN3Items,
    bunpouN2Items,
    bunpouN1Items,
  ]);

  const activeBunpouGroups = useMemo(
    () => getBunpouGroupsForLevel(bunpouLevel, activeBunpouItems.length),
    [bunpouLevel, activeBunpouItems.length],
  );

  // Build chapter list for N3, N2, N1 (filtered by groupFilter)
  const chapters = useMemo<BunpouChapterSummary[]>(() => {
    const map = new Map<number, BunpouN2Item[]>();
    for (const item of activeBunpouItems) {
      if (groupFilter !== 'Semua' && item.groupId !== groupFilter) continue;
      const list = map.get(item.lessonNumber);
      if (list) list.push(item);
      else map.set(item.lessonNumber, [item]);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([lessonNumber, items]) => {
        const first = items[0];
        const reviewedCount = items.filter((it) =>
          reviewedLessonIds.includes(it.id),
        ).length;
        return {
          lessonNumber,
          title: first.lessonFullTitle,
          titleId: first.lessonTitleId || first.lessonTitle,
          titleJp: first.lessonTitleJp || '',
          shortLabel: formatBunpouLessonLabel(first),
          groupId: first.groupId,
          items,
          reviewedCount,
          previewPatterns: items.slice(0, 3).map((it) => it.pattern),
        };
      });
  }, [activeBunpouItems, groupFilter, reviewedLessonIds]);

  const activeChapter = useMemo(
    () => chapters.find((ch) => ch.lessonNumber === openedLessonNumber) ?? null,
    [chapters, openedLessonNumber],
  );

  const activeChapterIdx = activeChapter
    ? chapters.findIndex((ch) => ch.lessonNumber === activeChapter.lessonNumber)
    : -1;

  useEffect(() => {
    if (!externalOpenChapter) return;
    if (externalOpenChapter.nonce === handledChapterNonceRef.current) return;
    if (externalOpenChapter.level !== selectedLevel) return;
    if (chapters.length === 0) return;
    handledChapterNonceRef.current = externalOpenChapter.nonce;
    const target =
      chapters.find(
        (ch) => ch.lessonNumber === externalOpenChapter.chapterNumber,
      ) ??
      chapters[externalOpenChapter.chapterNumber - 1] ??
      chapters[0];
    if (target) {
      setQuery('');
      setSavedOnly(false);
      setGroupFilter('Semua');
      setOpenedLessonNumber(target.lessonNumber);
      setSelectedId(target.items[0]?.id ?? '');
      onMobileDetailOpenChange(false);
    }
  }, [externalOpenChapter, selectedLevel, chapters, onMobileDetailOpenChange]);

  const isSearching = query.trim().length > 0;
  const isFlatListMode = isSearching || savedOnly;

  const savedLevelCount = useMemo(
    () =>
      countSavedStudyItems(
        studyNotes,
        'bunpou',
        activeBunpouItems.map((it) => it.id),
      ),
    [studyNotes, activeBunpouItems],
  );

  // Items displayed inside opened chapter, saved-only filter, or search results
  const displayedItems = useMemo(() => {
    const basePool = savedOnly
      ? activeBunpouItems.filter((item) =>
          isStudyItemSaved(studyNotes, 'bunpou', item.id),
        )
      : activeBunpouItems;

    if (isSearching) {
      const qLower = query.trim().toLowerCase();
      const matched = filterBunpouN2Items(basePool, query, groupFilter, 'all');
      const matchedIds = new Set(matched.map((m) => m.id));
      // Also match items whose personal study note contains the search query
      const noteMatched = basePool.filter((item) => {
        if (matchedIds.has(item.id)) return false;
        if (groupFilter !== 'Semua' && item.groupId !== groupFilter) {
          return false;
        }
        const entry = getStudyNoteEntry(studyNotes, 'bunpou', item.id);
        return entry.note.toLowerCase().includes(qLower);
      });
      return [...matched, ...noteMatched];
    }

    if (savedOnly) {
      return groupFilter === 'Semua'
        ? basePool
        : basePool.filter((item) => item.groupId === groupFilter);
    }

    if (activeChapter) {
      return activeChapter.items;
    }
    return [];
  }, [
    savedOnly,
    activeBunpouItems,
    studyNotes,
    isSearching,
    query,
    groupFilter,
    activeChapter,
  ]);

  const activeItem = useMemo(
    () =>
      displayedItems.find((item) => item.id === selectedId) ??
      displayedItems[0] ??
      null,
    [displayedItems, selectedId],
  );

  const activePos = activeItem
    ? displayedItems.findIndex((item) => item.id === activeItem.id)
    : -1;

  const activeGroupLabel = useMemo(
    () => activeBunpouGroups.find((g) => g.id === groupFilter)?.shortLabel ?? '',
    [activeBunpouGroups, groupFilter],
  );

  // Unified cross-level comparison groups across ALL levels (N5–N1)
  // Classified strictly by Core Syntactic & Semantic Function with 2-tier sub-clusters
  const allCrossLevelGroups = useMemo(
    () =>
      buildCrossLevelBunpouComparisonGroups({
        n5Items: bunpouN5Items,
        n4Items: bunpouN4Items,
        n3Items: bunpouN3Items,
        n2Items: bunpouN2Items,
        n1Items: bunpouN1Items,
      }),
    [bunpouN5Items, bunpouN4Items, bunpouN3Items, bunpouN2Items, bunpouN1Items],
  );

  const activeCompareGroupIdx = useMemo(() => {
    if (allCrossLevelGroups.length === 0) return 0;
    const found = allCrossLevelGroups.findIndex((g) => g.id === compareTopicId);
    return found >= 0 ? found : 0;
  }, [allCrossLevelGroups, compareTopicId]);

  const activeComparisonGroup =
    allCrossLevelGroups[activeCompareGroupIdx] ?? null;

  // Rule #2: Dynamic Level Availability — NEVER show empty levels (count === 0)
  const activeTopicLevelAvailability = useMemo(
    () => getTopicLevelAvailability(activeComparisonGroup),
    [activeComparisonGroup],
  );

  const availableTopicLevels = useMemo(
    () => activeTopicLevelAvailability.filter((item) => item.isAvailable),
    [activeTopicLevelAvailability],
  );

  // If the current level filter is unavailable or has < 2 entries for the active topic, fall back cleanly to 'ALL'
  const effectiveCompareLevelFilter: ComparisonLevelFilter = useMemo(() => {
    if (compareLevelFilter === 'ALL') return 'ALL';
    const meta = activeTopicLevelAvailability.find(
      (item) => item.level === compareLevelFilter,
    );
    return meta && meta.canFilterStandalone ? compareLevelFilter : 'ALL';
  }, [activeTopicLevelAvailability, compareLevelFilter]);

  const comparisonEntries = useMemo(
    () =>
      getEntriesForFilterLevel(
        activeComparisonGroup,
        effectiveCompareLevelFilter,
      ),
    [activeComparisonGroup, effectiveCompareLevelFilter],
  );

  // Rule #3 & #4: Default pair selection (same sub-cluster / confusable, cross-level in ALL mode)
  const defaultPair = useMemo(
    () =>
      selectDefaultComparisonPair(
        comparisonEntries,
        effectiveCompareLevelFilter,
      ),
    [comparisonEntries, effectiveCompareLevelFilter],
  );

  const leftComparisonEntry: BunpouComparisonEntry | null = useMemo(() => {
    if (comparisonEntries.length === 0) return null;
    const found = comparisonEntries.find((e) => e.id === compareLeftId);
    return found ?? defaultPair?.[0] ?? comparisonEntries[0] ?? null;
  }, [comparisonEntries, compareLeftId, defaultPair]);

  // Rule #4.4: Sort Dropdown B options by semantic relevance & exclude Pola A strictly
  const rankedRightOptions: RankedComparisonOption[] = useMemo(
    () =>
      sortComparisonOptionsForPartner(
        comparisonEntries,
        leftComparisonEntry,
        effectiveCompareLevelFilter,
      ),
    [comparisonEntries, leftComparisonEntry, effectiveCompareLevelFilter],
  );

  const rightComparisonEntry: BunpouComparisonEntry | null = useMemo(() => {
    if (rankedRightOptions.length === 0) return null;
    const found = rankedRightOptions.find(
      (opt) => opt.entry.id === compareRightId,
    );
    if (found) return found.entry;
    if (
      defaultPair &&
      leftComparisonEntry &&
      defaultPair[0].id === leftComparisonEntry.id &&
      defaultPair[1].id !== leftComparisonEntry.id
    ) {
      return defaultPair[1];
    }
    return rankedRightOptions[0]?.entry ?? null;
  }, [rankedRightOptions, compareRightId, defaultPair, leftComparisonEntry]);

  // Synchronize default pair whenever topic or effective level filter changes
  useEffect(() => {
    if (!activeComparisonGroup || !defaultPair) return;
    setCompareLeftId(defaultPair[0].id);
    setCompareRightId(defaultPair[1].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeComparisonGroup?.id, effectiveCompareLevelFilter]);

  const selectComparisonTopicByIndex = (nextIndex: number) => {
    if (allCrossLevelGroups.length === 0) return;
    vibrateTap();
    const wrapped =
      (nextIndex + allCrossLevelGroups.length) % allCrossLevelGroups.length;
    const nextGroup = allCrossLevelGroups[wrapped];
    if (!nextGroup) return;
    setCompareTopicId(nextGroup.id);

    // Check if current level filter still has >= 2 valid entries on nextGroup; otherwise reset to ALL
    const nextAvailability = getTopicLevelAvailability(nextGroup);
    const keepCurrentLevel =
      compareLevelFilter !== 'ALL' &&
      Boolean(
        nextAvailability.find(
          (a) => a.level === compareLevelFilter && a.canFilterStandalone,
        ),
      );
    const nextFilter: ComparisonLevelFilter = keepCurrentLevel
      ? compareLevelFilter
      : 'ALL';
    if (!keepCurrentLevel && compareLevelFilter !== 'ALL') {
      setCompareLevelFilter('ALL');
    }

    const nextEntries = getEntriesForFilterLevel(nextGroup, nextFilter);
    const nextPair = selectDefaultComparisonPair(nextEntries, nextFilter);
    if (nextPair) {
      setCompareLeftId(nextPair[0].id);
      setCompareRightId(nextPair[1].id);
    }
  };

  const handleSelectCompareLevelFilter = (nextLevel: ComparisonLevelFilter) => {
    vibrateTap();
    setCompareLevelFilter(nextLevel);
    if (!activeComparisonGroup) return;
    const nextEntries = getEntriesForFilterLevel(
      activeComparisonGroup,
      nextLevel,
    );
    const nextPair = selectDefaultComparisonPair(nextEntries, nextLevel);
    if (nextPair) {
      setCompareLeftId(nextPair[0].id);
      setCompareRightId(nextPair[1].id);
    }
  };

  const handleChangeCompareLeft = (nextLeftId: string) => {
    vibrateTap();
    const nextLeft = comparisonEntries.find((e) => e.id === nextLeftId);
    if (!nextLeft) return;
    setCompareLeftId(nextLeft.id);
    const nextRightId = resolvePartnerIdOnLeftChange(
      comparisonEntries,
      nextLeft,
      rightComparisonEntry?.id ?? null,
      effectiveCompareLevelFilter,
    );
    if (nextRightId) {
      setCompareRightId(nextRightId);
    }
  };

  const handleChangeCompareRight = (nextRightId: string) => {
    vibrateTap();
    if (leftComparisonEntry && nextRightId === leftComparisonEntry.id) return;
    setCompareRightId(nextRightId);
  };

  const openChapter = (lessonNumber: number) => {
    vibrateTap();
    setOpenedLessonNumber(lessonNumber);
    setSelectedId('');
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
    setOpenedLessonNumber(null);
    setSelectedId('');
    onMobileDetailOpenChange(false);
  };

  const handleStartChapterQuiz = () => {
    if (!activeChapter || activeChapter.items.length === 0) return;
    vibrateTap();
    const seed = Date.now() % 10000;
    const quiz = generateBunpouChapterQuiz({
      chapterItems: activeChapter.items,
      allItems: activeBunpouItems,
      levelLabel: bunpouLevel,
      chapterTitle: activeChapter.title,
      count: Math.min(5, activeChapter.items.length),
      seed,
    });
    if (quiz) {
      setActiveCompareQuiz({
        stage: quiz,
        mode: 'chapter',
        seed,
        chapterTitle: activeChapter.title,
        chapterItems: activeChapter.items,
      });
    }
  };

  const stepChapter = (delta: -1 | 1) => {
    if (chapters.length === 0 || activeChapterIdx < 0) return;
    const nextIdx = activeChapterIdx + delta;
    if (nextIdx < 0 || nextIdx >= chapters.length) return;
    openChapter(chapters[nextIdx].lessonNumber);
  };

  const openItem = (id: string) => {
    vibrateTap();
    setSelectedId(id);
    markBeginnerItemStatus(id, 'dilihat', { kind: 'bunpou' });
    onMobileDetailOpenChange(true);
    window.requestAnimationFrame(() => {
      detailTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const stepActiveItem = (delta: -1 | 1) => {
    if (displayedItems.length === 0) return;
    vibrateTap();
    const baseIdx = activePos >= 0 ? activePos : 0;
    const nextIdx =
      (baseIdx + delta + displayedItems.length) % displayedItems.length;
    setSelectedId(displayedItems[nextIdx].id);
    window.requestAnimationFrame(() => {
      detailTopRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const resetSearchAndFilters = () => {
    vibrateTap();
    setQuery('');
    setSavedOnly(false);
    setGroupFilter('Semua');
    setOpenedLessonNumber(null);
    setSelectedId('');
    onMobileDetailOpenChange(false);
  };

  const renderDetailPanel = () => {
    if (!activeItem) return null;
    const reviewed = isReviewed(activeItem.id);
    const itemStatus = beginnerProgress
      ? resolveItemStatus(activeItem.id, beginnerProgress, {
          reviewedLessonIds: reviewedLessonIds,
          ankiIntervalDays: ankiSrs?.[activeItem.id]?.intervalDays,
        })
      : reviewed
        ? 'dipelajari'
        : 'dilihat';

    return (
      <article
        ref={detailTopRef}
        aria-label={`Detail pola ${activeItem.pattern}`}
        className="w-full min-w-0 scroll-mt-40 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6 lg:scroll-mt-32"
      >
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-4">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onMobileDetailOpenChange(false);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface lg:hidden"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kembali</span>
          </button>

          <div className="min-w-0 text-xs text-on-surface-variant tabular-nums">
            <span className="font-semibold text-primary">
              No. {activeItem.code}
            </span>
            <span aria-hidden="true" className="mx-1.5 text-on-surface-variant">
              ·
            </span>
            <span>{ITEM_STATUS_LABEL[itemStatus]}</span>
            <span aria-hidden="true" className="mx-1.5 hidden text-on-surface-variant sm:inline">
              ·
            </span>
            <span className="hidden sm:inline">
              {activeItem.lessonFullTitle}
            </span>
          </div>

          <span className="shrink-0 text-xs font-medium tabular-nums text-on-surface-variant">
            {activePos + 1} / {displayedItems.length}
          </span>
        </div>

        <div className="mt-6 space-y-6">
          <div>
            <h3 className="text-2xl font-bold leading-snug text-on-surface sm:text-[28px]">
              {activeItem.pattern}
            </h3>
            {(activeItem.romaji || activeItem.register) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-on-surface-variant">
                {activeItem.romaji && <span>{activeItem.romaji}</span>}
                {activeItem.romaji && activeItem.register && (
                  <span aria-hidden="true">·</span>
                )}
                {activeItem.register && (
                  <span className="text-xs font-medium text-warning">
                    {activeItem.register}
                  </span>
                )}
              </div>
            )}
            <div className="mt-4 space-y-2.5">
              <SpeechControlBar
                text={
                  activeItem.examples[0]?.jp ||
                  resolveBunpouSpeechText(activeItem)
                }
                compact
                align="left"
                showQuickSettings
              />
              <StudyNotePanel
                itemId={activeItem.id}
                entry={getStudyNoteEntry(studyNotes, 'bunpou', activeItem.id)}
                onToggleBookmark={() =>
                  toggleStudyBookmark('bunpou', activeItem.id)
                }
                onSaveNote={(noteText) =>
                  saveStudyNoteText('bunpou', activeItem.id, noteText)
                }
                compact
                placeholder="Contoh: bedanya dengan pola mirip, konteks formal/kasual, atau trik ingat..."
              />
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-on-surface-variant">Arti</p>
            <p className="text-base font-semibold leading-relaxed text-on-surface sm:text-lg">
              {activeItem.meaning}
            </p>
          </div>

          {activeItem.formula && (
            <div className="space-y-1.5 border-t border-outline-variant pt-5">
              <p className="text-xs font-medium text-on-surface-variant">
                Rumus Bunpou
              </p>
              <BunpouFormula formula={activeItem.formula} />
            </div>
          )}

          {activeItem.note && (
            <div className="space-y-2 border-t border-outline-variant pt-5">
              <p className="text-xs font-medium text-on-surface-variant">
                Penjelasan &amp; Nuansa
              </p>
              <BunpouExplanation
                text={activeItem.note}
                className="sm:text-[15px]"
              />
            </div>
          )}

          {activeItem.examples.length > 0 && (
            <div className="space-y-3 border-t border-outline-variant pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-on-surface-variant">
                    Contoh Kalimat
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    Sorotan merah menandai pola
                  </p>
                </div>
                <QuickSpeechRateToggle compact />
              </div>
              <ol className="divide-y divide-outline-variant">
                {activeItem.examples.map((ex, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 py-3.5 first:pt-1 last:pb-0"
                  >
                    <span className="mt-[3px] w-5 shrink-0 text-xs font-semibold tabular-nums text-on-surface-variant">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <HighlightedJapaneseText
                        sentence={ex.jp}
                        target={activeItem.pattern}
                        kind="bunpou"
                        showSpeakButton
                        className="w-full text-[15px] font-medium leading-relaxed text-on-surface"
                      />
                      <p className="text-sm leading-relaxed text-on-surface-variant">
                        {ex.id}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="mt-7 space-y-3 border-t border-outline-variant pt-5">
          {onMarkLessonReviewed && (
            <button
              type="button"
              onClick={() => {
                vibrateSuccess();
                markBeginnerItemStatus(activeItem.id, 'dipelajari', {
                  kind: 'bunpou',
                });
                onMarkLessonReviewed(activeItem.id);
              }}
              disabled={reviewed}
              className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                reviewed
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-primary text-on-primary hover:bg-primary-hover'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {reviewed ? 'Sudah Dipelajari' : 'Tandai Paham (+5 XP)'}
              </span>
            </button>
          )}

          {activeChapter && activeChapter.items.length > 0 && (
            <button
              type="button"
              onClick={handleStartChapterQuiz}
              className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary-container/45 px-4 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:border-primary"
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

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => stepActiveItem(-1)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline hover:bg-surface"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              onClick={() => stepActiveItem(1)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline hover:bg-surface"
            >
              <span>Berikutnya</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderComparisonSection = () => {
    if (!activeComparisonGroup) return null;

    const isCrossLevelPair =
      leftComparisonEntry &&
      rightComparisonEntry &&
      leftComparisonEntry.level !== rightComparisonEntry.level;

    const isSameSubClusterPair =
      leftComparisonEntry &&
      rightComparisonEntry &&
      leftComparisonEntry.subClusterId === rightComparisonEntry.subClusterId;

    const groupedRightOptions: Record<
      ComparisonRelevanceTier,
      RankedComparisonOption[]
    > = {
      direct_similar: [],
      same_sub_cluster: [],
      other_sub_cluster: [],
    };
    for (const opt of rankedRightOptions) {
      groupedRightOptions[opt.tier].push(opt);
    }

    const semanticGroups = allCrossLevelGroups.filter(
      (g) => g.categoryType === 'semantic',
    );
    const structuralGroups = allCrossLevelGroups.filter(
      (g) => g.categoryType === 'structural_base',
    );

    return (
      <section
        aria-label="Komparasi Pola Mirip Semua Level"
        className="w-full min-w-0 border-t border-outline-variant pt-6"
      >
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-on-surface sm:text-lg">
                Komparasi Pola Mirip · Lintas Level (N5–N1)
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-on-surface-variant sm:text-sm">
                Bandingkan pola bunpou berdasarkan fungsi gramatikal &amp;
                sub-nuansa yang benar-benar sepadan.
              </p>
            </div>
            <span className="text-xs font-medium tabular-nums text-on-surface-variant">
              Topik {activeCompareGroupIdx + 1} / {allCrossLevelGroups.length}
            </span>
          </div>

          {/* Topic selector + prev/next buttons */}
          <div className="flex min-w-0 items-center gap-2">
            <label htmlFor="bunpou-compare-topic" className="sr-only">
              Pilih topik perbandingan pola mirip
            </label>
            <select
              id="bunpou-compare-topic"
              value={activeCompareGroupIdx}
              onChange={(e) =>
                selectComparisonTopicByIndex(Number(e.target.value))
              }
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-sm font-medium text-on-surface focus:border-primary focus:outline-none"
            >
              <optgroup label="Topik Semantik & Fungsi Gramatikal">
                {semanticGroups.map((group) => {
                  const idx = allCrossLevelGroups.findIndex(
                    (g) => g.id === group.id,
                  );
                  return (
                    <option key={group.id} value={idx}>
                      {group.label} ({group.levels.join('·')} ·{' '}
                      {group.entries.length} pola)
                    </option>
                  );
                })}
              </optgroup>
              {structuralGroups.length > 0 && (
                <optgroup label="Kategori Dasar & Struktural (Terpisah)">
                  {structuralGroups.map((group) => {
                    const idx = allCrossLevelGroups.findIndex(
                      (g) => g.id === group.id,
                    );
                    return (
                      <option key={group.id} value={idx}>
                        {group.label} ({group.levels.join('·')} ·{' '}
                        {group.entries.length} pola)
                      </option>
                    );
                  })}
                </optgroup>
              )}
            </select>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  selectComparisonTopicByIndex(activeCompareGroupIdx - 1)
                }
                aria-label="Topik perbandingan sebelumnya"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface transition-colors hover:border-outline hover:bg-surface"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  selectComparisonTopicByIndex(activeCompareGroupIdx + 1)
                }
                aria-label="Topik perbandingan berikutnya"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface transition-colors hover:border-outline hover:bg-surface"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Dynamic Level Filter: ONLY displays levels that actually exist in this topic (count > 0) */}
          <div
            role="group"
            aria-label="Filter level tersedia pada topik ini"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              aria-pressed={effectiveCompareLevelFilter === 'ALL'}
              onClick={() => handleSelectCompareLevelFilter('ALL')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition-colors ${
                effectiveCompareLevelFilter === 'ALL'
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-outline hover:text-on-surface'
              }`}
            >
              <span>Semua Level</span>
              <span>({activeComparisonGroup.entries.length})</span>
            </button>

            {availableTopicLevels.map(({ level, count, canFilterStandalone }) => {
              const active = effectiveCompareLevelFilter === level;
              return (
                <button
                  key={level}
                  type="button"
                  disabled={!canFilterStandalone}
                  aria-pressed={active}
                  title={
                    canFilterStandalone
                      ? `Bandingkan pola sesama level ${level} (${count} pola)`
                      : `Hanya tersedia 1 pola di ${level} — gunakan Semua Level untuk perbandingan lintas level`
                  }
                  onClick={() => handleSelectCompareLevelFilter(level)}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition-colors ${
                    active
                      ? 'border-primary bg-primary text-on-primary'
                      : canFilterStandalone
                        ? 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-outline hover:text-on-surface'
                        : 'cursor-not-allowed border-outline-variant bg-surface text-on-surface-variant'
                  }`}
                >
                  <span>{level}</span>
                  <span>({count})</span>
                </button>
              );
            })}
          </div>

          {/* Pair context banner (Cross-level / Same-level + Sub-cluster nuance) */}
          {leftComparisonEntry && rightComparisonEntry && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-on-surface-variant">
              <span>
                {isCrossLevelPair ? 'Lintas level:' : 'Sesama level:'}{' '}
                <span className="font-bold text-on-surface tabular-nums">
                  Bunpou {leftComparisonEntry.level}
                </span>{' '}
                vs{' '}
                <span className="font-bold text-on-surface tabular-nums">
                  Bunpou {rightComparisonEntry.level}
                </span>
              </span>
              {isSameSubClusterPair && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Sub-nuansa:{' '}
                    <span className="font-semibold text-on-surface">
                      {leftComparisonEntry.subClusterLabel}
                    </span>
                  </span>
                </>
              )}
            </div>
          )}

          {/* Side-by-side comparison container */}
          <div className="grid w-full grid-cols-1 divide-y divide-outline-variant rounded-2xl border border-outline-variant bg-surface-container-low md:grid-cols-[repeat(2,minmax(0,1fr))] md:divide-x md:divide-y-0">
            {(
              [
                {
                  slot: 'Pola A',
                  selectId: 'bunpou-compare-left',
                  entry: leftComparisonEntry,
                },
                {
                  slot: 'Pola B',
                  selectId: 'bunpou-compare-right',
                  entry: rightComparisonEntry,
                },
              ] as const
            ).map(({ slot, selectId, entry }) => {
              if (!entry) return null;
              const isRightSlot = slot === 'Pola B';
              return (
                <div key={slot} className="min-w-0 space-y-4 p-4 sm:p-6">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={selectId}
                        className="text-[13px] font-medium text-on-surface-variant"
                      >
                        {slot}
                      </label>
                      <span
                        className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${getLevelTagClasses(entry.level)}`}
                      >
                        Bunpou {entry.level}
                        {entry.lessonLabel ? ` · ${entry.lessonLabel}` : ''}
                      </span>
                    </div>

                    {isRightSlot ? (
                      <select
                        id={selectId}
                        value={entry.id}
                        onChange={(e) =>
                          handleChangeCompareRight(e.target.value)
                        }
                        className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
                      >
                        {groupedRightOptions.direct_similar.length > 0 && (
                          <optgroup label="Paling Mirip / Sering Tertukar">
                            {groupedRightOptions.direct_similar.map(
                              ({ entry: opt }) => (
                                <option key={opt.id} value={opt.id}>
                                  [{opt.level}] {opt.pattern}
                                </option>
                              ),
                            )}
                          </optgroup>
                        )}
                        {groupedRightOptions.same_sub_cluster.length > 0 && (
                          <optgroup
                            label={`Sub-Nuansa Sama (${leftComparisonEntry?.subClusterLabel ?? ''})`}
                          >
                            {groupedRightOptions.same_sub_cluster.map(
                              ({ entry: opt }) => (
                                <option key={opt.id} value={opt.id}>
                                  [{opt.level}] {opt.pattern}
                                </option>
                              ),
                            )}
                          </optgroup>
                        )}
                        {groupedRightOptions.other_sub_cluster.length > 0 && (
                          <optgroup label="Sub-Nuansa Lain di Topik Ini">
                            {groupedRightOptions.other_sub_cluster.map(
                              ({ entry: opt }) => (
                                <option key={opt.id} value={opt.id}>
                                  [{opt.level}] {opt.pattern} ·{' '}
                                  {opt.subClusterLabel}
                                </option>
                              ),
                            )}
                          </optgroup>
                        )}
                      </select>
                    ) : (
                      <select
                        id={selectId}
                        value={entry.id}
                        onChange={(e) =>
                          handleChangeCompareLeft(e.target.value)
                        }
                        className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
                      >
                        {activeComparisonGroup.subClusters.map((cluster) => {
                          const clusterItems = comparisonEntries.filter(
                            (opt) => opt.subClusterId === cluster.id,
                          );
                          if (clusterItems.length === 0) return null;
                          return (
                            <optgroup key={cluster.id} label={cluster.label}>
                              {clusterItems.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  [{opt.level}] {opt.pattern}
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-lg font-bold leading-snug text-primary sm:text-xl">
                        {entry.pattern}
                      </h4>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-on-surface-variant">
                      {entry.subClusterLabel}
                    </p>
                    {(entry.romaji || entry.register) && (
                      <p className="mt-0.5 text-xs text-on-surface-variant">
                        {entry.romaji}
                        {entry.romaji && entry.register ? ' · ' : ''}
                        {entry.register && (
                          <span className="font-medium text-warning">
                            {entry.register}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-on-surface-variant">
                      Arti
                    </p>
                    <p className="text-sm font-semibold leading-relaxed text-on-surface">
                      {entry.meaning}
                    </p>
                  </div>

                  {entry.nuance && entry.nuance !== entry.meaning && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-on-surface-variant">
                        Perbedaan Nuansa
                      </p>
                      <BunpouExplanation text={entry.nuance} />
                    </div>
                  )}

                  {entry.formula && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-on-surface-variant">
                        Rumus Bunpou
                      </p>
                      <BunpouFormula formula={entry.formula} compact />
                    </div>
                  )}

                  {entry.exampleJp && (
                    <div className="space-y-1.5 border-t border-outline-variant pt-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-on-surface-variant">
                          Contoh Kalimat
                        </p>
                        <QuickSpeechRateToggle compact />
                      </div>
                      <HighlightedJapaneseText
                        sentence={entry.exampleJp}
                        target={entry.pattern}
                        kind="bunpou"
                        showSpeakButton
                        className="w-full text-sm font-medium leading-relaxed text-on-surface sm:text-[15px]"
                      />
                      {entry.exampleId && (
                        <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                          {entry.exampleId}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Interactive Comparison Quiz Action Bar */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-bold text-on-surface">
                Uji Pembeda Pola Mirip
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                Latihan melengkapi kalimat dengan pengecoh dari sub-nuansa yang
                sering tertukar.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  const seed = Date.now() % 100000;
                  const quiz = generateBunpouComparisonQuiz({
                    group: activeComparisonGroup,
                    allGroups: allCrossLevelGroups,
                    mode: 'topic',
                    count: 5,
                    seed,
                  });
                  if (quiz) {
                    setActiveCompareQuiz({ stage: quiz, mode: 'topic', seed });
                  }
                }}
                className="m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Uji Pemahaman Topik Ini (5 Soal)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  const seed = Date.now() % 100000;
                  const quiz = generateBunpouComparisonQuiz({
                    group: activeComparisonGroup,
                    allGroups: allCrossLevelGroups,
                    mode: 'mixed',
                    count: 5,
                    seed,
                  });
                  if (quiz) {
                    setActiveCompareQuiz({ stage: quiz, mode: 'mixed', seed });
                  }
                }}
                className="m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
              >
                <Shuffle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Kuis Campuran Lintas Topik</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  };

  return (
    <section aria-label="Materi Bunpou" className="w-full min-w-0 space-y-5 font-sans">
      {/* Content area for selected level (semua level N5–N1 bebas dibuka) */}
      <div
        ref={chapterTopRef}
        className="w-full min-w-0 scroll-mt-40 space-y-5 lg:scroll-mt-32"
      >
          {/* Search + Labeled Favorit & Filter controls (mobile-first 2-row -> desktop 1-row) */}
          <div
            className={
              mobileDetailOpen
                ? 'hidden min-w-0 space-y-2.5 lg:block'
                : 'min-w-0 space-y-2.5'
            }
          >
            <div className="flex w-full min-w-0 items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <label htmlFor="bunpou-search-input" className="sr-only">
                  Cari pola atau arti tata bahasa
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                  aria-hidden="true"
                />
                <input
                  id="bunpou-search-input"
                  type="text"
                  inputMode="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelectedId('');
                  }}
                  placeholder="Cari pola atau arti..."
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
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={savedOnly}
                  aria-label={`Favorit (${savedLevelCount})`}
                  onClick={() => {
                    vibrateTap();
                    setSavedOnly((prev) => !prev);
                    setOpenedLessonNumber(null);
                    setSelectedId('');
                    onMobileDetailOpenChange(false);
                  }}
                  className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                    savedOnly
                      ? 'border-warning bg-warning-container text-on-warning-container'
                      : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-outline'
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 shrink-0 ${
                      savedOnly ? 'fill-warning text-warning' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Favorit</span>
                  {savedLevelCount > 0 && (
                    <span className="text-xs font-bold tabular-nums">
                      {savedLevelCount}
                    </span>
                  )}
                </button>

                {modeMahir && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={filterSheetOpen}
                    aria-label="Filter bunpou"
                    onClick={() => {
                      vibrateTap();
                      setFilterSheetOpen(true);
                    }}
                    className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                      groupFilter !== 'Semua'
                        ? 'border-primary bg-surface-container-low font-semibold text-primary'
                        : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-outline'
                    }`}
                  >
                    <SlidersHorizontal
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">
                      Filter{groupFilter !== 'Semua' ? ' (1)' : ''}
                    </span>
                    {groupFilter !== 'Semua' && (
                      <span className="text-xs font-bold tabular-nums sm:hidden">
                        1
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>

            {(groupFilter !== 'Semua' || isFlatListMode) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-on-surface-variant">
                <p className="min-w-0 truncate">
                  {isFlatListMode ? (
                    <>
                      <span className="font-semibold text-on-surface tabular-nums">
                        {displayedItems.length}
                      </span>{' '}
                      {savedOnly && !isSearching
                        ? `pola favorit di ${bunpouLevel}`
                        : 'pola ditemukan'}
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-on-surface tabular-nums">
                        {chapters.length}
                      </span>{' '}
                      bab · {activeGroupLabel}
                    </>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  {savedOnly && displayedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        const quiz = generateFavoriteBunpouQuiz({
                          favoriteItems: displayedItems,
                          allItems: activeBunpouItems,
                          levelLabel: bunpouLevel,
                          count: Math.min(10, displayedItems.length),
                          seed: 1,
                        });
                        if (quiz) {
                          setActiveCompareQuiz({
                            stage: quiz,
                            mode: 'favorite',
                            seed: 1,
                          });
                        }
                      }}
                      className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>Latih Favorit ({displayedItems.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetSearchAndFilters}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-2.5 text-sm font-semibold text-primary hover:underline"
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Primary content: Chapter List first -> Tap Bab -> Bunpou inside Bab */}
          {activeBunpouItems.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-on-surface-variant">
                Memuat daftar bab Bunpou {bunpouLevel}...
              </p>
            </div>
          ) : !isFlatListMode && !activeChapter ? (
            /* STEP 1: DAFTAR BAB */
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1 text-sm text-on-surface-variant">
                  <span>
                    Pilih bab Bunpou {bunpouLevel} (
                    <span className="font-semibold text-on-surface tabular-nums">
                      {chapters.length}
                    </span>{' '}
                    bab)
                  </span>
                  <TermInfoButton term="bunpou" />
                </p>
              </div>

              <ul
                aria-label={`Daftar Bab Bunpou ${bunpouLevel}`}
                className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
              >
                {chapters.map((chapter, chapterIdx) => {
                  const totalCount = chapter.items.length;
                  const reviewedCount = beginnerProgress
                    ? countChapterLearnedItems(
                        chapter.items.map((it) => it.id),
                        beginnerProgress,
                        new Set(reviewedLessonIds),
                        undefined,
                        ankiSrs,
                      )
                    : Math.min(chapter.reviewedCount, totalCount);
                  const progressPct =
                    totalCount > 0
                      ? Math.round((reviewedCount / totalCount) * 100)
                      : 0;
                  const allDone = totalCount > 0 && reviewedCount >= totalCount;
                  const isRecommended =
                    recommendedChapterNumber === chapterIdx + 1;

                  return (
                    <li key={chapter.lessonNumber} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openChapter(chapter.lessonNumber)}
                        className="group flex min-h-[88px] w-full min-w-0 items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-surface"
                      >
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="inline-flex items-center gap-2 font-semibold text-primary tabular-nums">
                                <span>{chapter.shortLabel}</span>
                                {isRecommended && (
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
                              {chapter.titleId}
                              {chapter.titleJp &&
                                chapter.titleJp !== chapter.titleId && (
                                  <span className="ml-1.5 text-xs font-medium text-on-surface-variant sm:text-sm">
                                    ({chapter.titleJp})
                                  </span>
                                )}
                            </p>

                            <p className="truncate text-[13px] text-on-surface-variant">
                              {chapter.previewPatterns.join(' · ')}
                              {totalCount > 3 ? ' …' : ''}
                            </p>
                          </div>

                          <div
                            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high"
                            aria-hidden="true"
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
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
                {savedOnly && !isSearching
                  ? `Belum ada Bunpou ${bunpouLevel} di Favorit`
                  : 'Pola yang dicari belum ditemukan'}
              </p>
              <p className="mt-1 text-sm text-on-surface-variant">
                {savedOnly && !isSearching
                  ? 'Ketuk ikon Bookmark di daftar pola Bunpou atau di halaman detail agar muncul di sini dan siap dilatih lewat Kuis Favorit.'
                  : `Coba kata kunci lain atau kembali ke daftar bab Bunpou ${bunpouLevel}.`}
              </p>
              <button
                type="button"
                onClick={resetSearchAndFilters}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-outline-variant bg-surface px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:border-outline"
              >
                Kembali ke Daftar Bab
              </button>
            </div>
          ) : (
            /* STEP 2: BUNPOU DALAM BAB (atau hasil pencarian / tersimpan) */
            <div className="space-y-4">
              {!isFlatListMode && activeChapter && !mobileDetailOpen && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 sm:px-4">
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

                  {activeChapter.items.length > 0 && (
                    <button
                      type="button"
                      onClick={handleStartChapterQuiz}
                      className="m3-tactile inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover sm:w-auto sm:text-sm"
                    >
                      <Play
                        className="h-3.5 w-3.5 shrink-0 fill-current"
                        aria-hidden="true"
                      />
                      <span>
                        Kuis Cepat ({Math.min(5, activeChapter.items.length)}{' '}
                        soal)
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div className="grid w-full min-w-0 grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                {/* Grammar list column */}
                <div
                  className={`min-w-0 space-y-3 lg:col-span-5 ${
                    mobileDetailOpen ? 'hidden lg:block' : 'block'
                  }`}
                >
                  <ul
                    aria-label={
                      activeChapter
                        ? `Daftar pola ${activeChapter.title}`
                        : `Hasil pencarian Bunpou ${bunpouLevel}`
                    }
                    className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low lg:max-h-[680px] lg:overflow-y-auto"
                  >
                    {displayedItems.map((item) => {
                      const selected = activeItem?.id === item.id;
                      const reviewed = isReviewed(item.id);
                      const noteEntry = getStudyNoteEntry(
                        studyNotes,
                        'bunpou',
                        item.id,
                      );
                      return (
                        <li key={item.id} className="min-w-0">
                          <div
                            className={`group flex min-h-[76px] w-full min-w-0 items-center justify-between gap-2 px-4 py-3.5 transition-colors ${
                              selected
                                ? 'lg:bg-primary-container/25'
                                : 'hover:bg-surface'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openItem(item.id)}
                              aria-current={selected ? 'true' : undefined}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5 text-[13px] text-on-surface-variant">
                                  <span className="font-semibold tabular-nums">
                                    {item.code}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">
                                    {formatBunpouLessonLabel(item)}
                                  </span>
                                  {reviewed && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-success">
                                        <Check
                                          className="h-3.5 w-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>Dipelajari</span>
                                      </span>
                                    </>
                                  )}
                                  {noteEntry.note.length > 0 && (
                                    <StickyNote
                                      className="h-3.5 w-3.5 shrink-0 text-warning"
                                      aria-label="Ada catatan pribadi"
                                    />
                                  )}
                                </div>

                                <p
                                  className={`truncate text-base font-bold leading-snug sm:text-[17px] ${
                                    selected
                                      ? 'text-on-surface lg:text-primary'
                                      : 'text-on-surface'
                                  }`}
                                >
                                  {item.pattern}
                                </p>

                                <p className="line-clamp-2 text-[13px] leading-relaxed text-on-surface-variant sm:text-sm">
                                  {item.meaning}
                                </p>

                                {noteEntry.note.length > 0 && (
                                  <p className="truncate text-xs font-medium text-warning">
                                    Catatan: {noteEntry.note}
                                  </p>
                                )}
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  vibrateTap();
                                  toggleStudyBookmark('bunpou', item.id);
                                }}
                                aria-pressed={noteEntry.bookmarked}
                                aria-label={
                                  noteEntry.bookmarked
                                    ? `Hapus ${item.pattern} dari Favorit`
                                    : `Simpan ${item.pattern} ke Favorit`
                                }
                                title={
                                  noteEntry.bookmarked
                                    ? 'Hapus dari Favorit'
                                    : 'Tandai Favorit'
                                }
                                className={`m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                                  noteEntry.bookmarked
                                    ? 'bg-warning-container text-warning'
                                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                                }`}
                              >
                                <Bookmark
                                  className={`h-4 w-4 ${
                                    noteEntry.bookmarked ? 'fill-warning' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => openItem(item.id)}
                                aria-label={`Buka detail ${item.pattern}`}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-on-surface-variant hover:text-primary"
                              >
                                <ChevronRight
                                  className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${
                                    selected ? 'lg:text-primary' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Prev / Next Bab quick navigation */}
                  {!isFlatListMode && activeChapter && chapters.length > 1 && (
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

                {/* Detail reading column */}
                <div
                  className={`min-w-0 lg:col-span-7 lg:sticky lg:top-32 ${
                    mobileDetailOpen ? 'block' : 'hidden lg:block'
                  }`}
                >
                  {renderDetailPanel()}
                </div>
              </div>
            </div>
          )}

          {/* Komparasi Pola Mirip Lintas Level */}
          {!mobileDetailOpen && renderComparisonSection()}
        </div>

      {/* Filter Bottom Sheet (Bagian / Kelompok) */}
      {filterSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bunpou-filter-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4"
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
                  id="bunpou-filter-title"
                  className="text-base font-bold text-on-surface"
                >
                  Filter Bagian Bunpou {bunpouLevel}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Pilih kelompok nuansa untuk menyaring daftar bab.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setFilterSheetOpen(false);
                }}
                aria-label="Tutup panel filter"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface hover:text-on-surface"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 max-h-[60vh] space-y-2.5 overflow-y-auto pr-0.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeBunpouGroups.map((group) => {
                  const active = groupFilter === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        vibrateTap();
                        setGroupFilter(group.id);
                        setOpenedLessonNumber(null);
                        setSelectedId('');
                      }}
                      className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? 'border-primary bg-primary font-semibold text-on-primary'
                          : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                      }`}
                    >
                      <span className="truncate">{group.shortLabel}</span>
                      {active && (
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2.5 border-t border-outline-variant pt-4">
              {groupFilter !== 'Semua' && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setGroupFilter('Semua');
                    setOpenedLessonNumber(null);
                    setSelectedId('');
                  }}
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
                Tampilkan {chapters.length} Bab
              </button>
            </div>
          </div>
        </div>
      )}

      {activeCompareQuiz && (
        <ChallengeRunnerModal
          key={activeCompareQuiz.stage.id}
          stage={activeCompareQuiz.stage}
          previousBestStars={0}
          hasNextStage={false}
          unlimitedHearts
          useFormattedExplanation
          headerLabel={
            activeCompareQuiz.mode === 'chapter'
              ? `Kuis Cepat · ${activeCompareQuiz.chapterTitle ?? `Bunpou ${bunpouLevel}`}`
              : activeCompareQuiz.mode === 'favorite'
                ? `Kuis Favorit · Bunpou ${bunpouLevel}`
                : activeCompareQuiz.mode === 'topic'
                  ? 'Kuis Pembeda · Topik Ini'
                  : 'Kuis Pembeda · Lintas Topik'
          }
          closeButtonLabel="Kembali ke Materi"
          onShuffleNewSet={() => {
            const nextSeed = activeCompareQuiz.seed + 1;
            if (activeCompareQuiz.mode === 'chapter') {
              const items = activeCompareQuiz.chapterItems;
              if (!items || items.length === 0) return;
              const nextQuiz = generateBunpouChapterQuiz({
                chapterItems: items,
                allItems: activeBunpouItems,
                levelLabel: bunpouLevel,
                chapterTitle:
                  activeCompareQuiz.chapterTitle ?? `Bunpou ${bunpouLevel}`,
                count: Math.min(5, items.length),
                seed: nextSeed,
              });
              if (nextQuiz) {
                setActiveCompareQuiz({
                  stage: nextQuiz,
                  mode: 'chapter',
                  seed: nextSeed,
                  chapterTitle: activeCompareQuiz.chapterTitle,
                  chapterItems: items,
                });
              }
              return;
            }
            if (activeCompareQuiz.mode === 'favorite') {
              const favPool = activeBunpouItems.filter((item) =>
                isStudyItemSaved(studyNotes, 'bunpou', item.id),
              );
              const nextQuiz = generateFavoriteBunpouQuiz({
                favoriteItems: favPool,
                allItems: activeBunpouItems,
                levelLabel: bunpouLevel,
                count: Math.min(10, favPool.length),
                seed: nextSeed,
              });
              if (nextQuiz) {
                setActiveCompareQuiz({
                  stage: nextQuiz,
                  mode: 'favorite',
                  seed: nextSeed,
                });
              }
              return;
            }
            if (!activeComparisonGroup) return;
            const nextQuiz = generateBunpouComparisonQuiz({
              group: activeComparisonGroup,
              allGroups: allCrossLevelGroups,
              mode: activeCompareQuiz.mode,
              count: 5,
              seed: nextSeed,
            });
            if (nextQuiz) {
              setActiveCompareQuiz({
                stage: nextQuiz,
                mode: activeCompareQuiz.mode,
                seed: nextSeed,
              });
            }
          }}
          onComplete={(_, evalResult) => {
            onAwardPracticeXp?.(evalResult.xpAwarded, 'learn');
          }}
          onNextStage={() => {}}
          onClose={() => setActiveCompareQuiz(null)}
        />
      )}
    </section>
  );
}
