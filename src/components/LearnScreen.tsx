import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import {
  FONDASI_LEVEL_DESCRIPTIONS,
} from '../data/jlptLevelFoundationsData';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import type { AnkiSrsMap } from '../utils/ankiSrs';
import {
  countChapterLearnedItems,
  createDefaultBeginnerProgress,
  resolveChapterPathRecommendation,
  setBeginnerModeMahir,
  type BeginnerProgressObject,
  type ChapterPathStep,
} from '../utils/beginnerProgress';
import type { BunpouN2Item } from '../utils/bunpouN2Parser';
import {
  buildChapterMiniQuiz,
  type ChapterMiniQuizQuestion,
} from '../utils/chapterMiniQuiz';
import { vibrateTap } from '../utils/haptics';
import {
  loadKanjiAnkiQueue,
  subscribeKanjiAnkiQueue,
  type KanjiAnkiQueueStore,
} from '../utils/kanjiAnkiQueue';
import {
  chunkKanjiIntoChapters,
  getCachedKanjiLevel,
  KANJI_LEVELS,
  loadAllKanjiLevels,
  loadKanjiLevel,
  makeKanjiLessonId,
  type KanjiEntry,
  type KanjiLevel,
} from '../utils/kanjiData';
import {
  loadKosakataAnkiQueue,
  subscribeKosakataAnkiQueue,
  type KosakataAnkiQueueStore,
} from '../utils/kosakataAnkiQueue';
import {
  chunkKosakataIntoChapters,
  getCachedKosakataLevel,
  loadKosakataLevel,
  makeKosakataLessonId,
  type KosakataEntry,
} from '../utils/kosakataData';
import { JLPT_LEVELS_ASC } from '../utils/levelProgression';
import {
  buildLastVisitedStudy,
  saveLastVisitedStudy,
} from '../utils/lastVisitedStudy';
import {
  loadMateriLevel,
  loadMateriTab,
  saveMateriLevel,
  saveMateriTab,
  type MateriTab,
} from '../utils/materiPrefs';
import type { KanaScript } from '../data/kanaCompleteData';
import type { AppTab } from './AppShellNav';
import type { ExternalKanjiTarget } from './KanjiSection';
import type { ExternalKosakataTarget } from './KosakataSection';
import { ModalLoadingFallback, ScreenSectionSkeleton } from './SkeletonLoaders';
import { TermInfoButton } from './TermInfoButton';

const LazyBunpouSection = lazy(() =>
  import('./BunpouSection').then((m) => ({ default: m.BunpouSection })),
);
const LazyChapterMiniQuizModal = lazy(() =>
  import('./ChapterMiniQuizModal').then((m) => ({
    default: m.ChapterMiniQuizModal,
  })),
);
const LazyDokkaiGradedSection = lazy(() =>
  import('./DokkaiGradedSection').then((m) => ({
    default: m.DokkaiGradedSection,
  })),
);
const LazyFondasiSection = lazy(() =>
  import('./FondasiSection').then((m) => ({ default: m.FondasiSection })),
);
const LazyKanaSection = lazy(() =>
  import('./KanaSection').then((m) => ({ default: m.KanaSection })),
);
const LazyKanjiSection = lazy(() =>
  import('./KanjiSection').then((m) => ({ default: m.KanjiSection })),
);
const LazyKosakataSection = lazy(() =>
  import('./KosakataSection').then((m) => ({ default: m.KosakataSection })),
);

export interface ExternalLessonTarget {
  tab: MateriTab | 'quiz';
  level: JlptLevel;
  chapterNumber: number;
  nonce: number;
}

interface LearnScreenProps {
  userId?: string;
  unlockedLevel: JlptLevel;
  bunpouN5Items: BunpouN2Item[];
  bunpouN4Items: BunpouN2Item[];
  bunpouN3Items: BunpouN2Item[];
  bunpouN2Items: BunpouN2Item[];
  bunpouN1Items: BunpouN2Item[];
  reviewedLessonIds?: string[];
  ankiSrs?: AnkiSrsMap;
  beginnerProgress?: BeginnerProgressObject;
  externalLessonTarget?: ExternalLessonTarget | null;
  onMarkLessonReviewed?: (lessonId: string) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
  onOpenDictionary?: () => void;
  onOpenKanjiWriting?: (
    entries: KanjiEntry[],
    startIndex?: number,
    label?: string,
  ) => void;
  onOpenKanaWriting?: (mode: KanaScript) => void;
  onNavigateProfile: () => void;
  onOpenTryOut: () => void;
  onOpenParticleConjugation?: (level: JlptLevel) => void;
  onNavigate?: (tab: AppTab) => void;
  urlSync?: { sub?: MateriTab; level?: JlptLevel; nonce: number } | null;
  onRouteChange?: (
    sub: MateriTab,
    level: JlptLevel,
    mode: 'push' | 'replace',
  ) => void;
}

const MATERI_TAB_ITEMS: ReadonlyArray<{
  id: MateriTab;
  labelId: string;
  labelEn: string;
}> = [
  { id: 'kana', labelId: 'Kana', labelEn: 'Kana' },
  { id: 'kanji', labelId: 'Kanji', labelEn: 'Kanji' },
  { id: 'kosakata', labelId: 'Kosakata', labelEn: 'Vocab' },
  { id: 'bunpou', labelId: 'Bunpou', labelEn: 'Grammar' },
  { id: 'dokkai', labelId: 'Bacaan', labelEn: 'Reading' },
  { id: 'fondasi', labelId: 'Fondasi', labelEn: 'Basics' },
];

const LEVEL_FRIENDLY_NAME: Record<KanjiLevel, { id: string; en: string }> = {
  N5: { id: 'Pemula', en: 'Beginner' },
  N4: { id: 'Dasar', en: 'Elementary' },
  N3: { id: 'Menengah', en: 'Intermediate' },
  N2: { id: 'Lanjut', en: 'Upper-Int.' },
  N1: { id: 'Mahir', en: 'Advanced' },
  N0: { id: 'Non-JLPT', en: 'Non-JLPT' },
};

export function LearnScreen({
  userId,
  unlockedLevel,
  bunpouN5Items,
  bunpouN4Items,
  bunpouN3Items,
  bunpouN2Items,
  bunpouN1Items,
  reviewedLessonIds = [],
  ankiSrs,
  beginnerProgress,
  externalLessonTarget,
  onMarkLessonReviewed,
  onAwardPracticeXp,
  onOpenDictionary,
  onOpenKanjiWriting,
  onOpenKanaWriting,
  onNavigateProfile,
  onOpenParticleConjugation,
  urlSync,
  onRouteChange,
}: LearnScreenProps) {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState<MateriTab>(() => loadMateriTab());
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel>(() =>
    loadMateriLevel(),
  );
  const [kanjiLevel, setKanjiLevel] = useState<KanjiLevel>(() =>
    loadMateriLevel(),
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [pendingKanjiFocus, setPendingKanjiFocus] =
    useState<ExternalKanjiTarget | null>(null);
  const [pendingKosakataFocus, setPendingKosakataFocus] =
    useState<ExternalKosakataTarget | null>(null);
  const [pendingChapterOpen, setPendingChapterOpen] = useState<{
    chapterNumber: number;
    level: JlptLevel;
    nonce: number;
  } | null>(null);
  const [pendingQuizChapter, setPendingQuizChapter] = useState<{
    level: JlptLevel;
    chapterNumber: number;
    nonce: number;
  } | null>(null);
  const [activeMiniQuiz, setActiveMiniQuiz] = useState<{
    level: JlptLevel;
    chapterNumber: number;
    questions: ChapterMiniQuizQuestion[];
    kanjiItems: KanjiEntry[];
  } | null>(null);
  const [quizNotice, setQuizNotice] = useState<string>('');

  const [levelKanjiEntries, setLevelKanjiEntries] = useState<KanjiEntry[]>(
    () => getCachedKanjiLevel(loadMateriLevel()) ?? [],
  );
  const [levelKosakataEntries, setLevelKosakataEntries] = useState<
    KosakataEntry[]
  >(() => getCachedKosakataLevel(loadMateriLevel()) ?? []);
  const [levelDataReadyFor, setLevelDataReadyFor] = useState<JlptLevel | null>(
    null,
  );
  const [kanjiQueue, setKanjiQueue] = useState<KanjiAnkiQueueStore>(() =>
    loadKanjiAnkiQueue(),
  );
  const [kosakataQueue, setKosakataQueue] = useState<KosakataAnkiQueueStore>(
    () => loadKosakataAnkiQueue(),
  );

  const handledTargetNonceRef = useRef<number>(0);
  const handledUrlSyncNonceRef = useRef<number>(0);
  const kosakataReturnRef = useRef<{
    wordId: string;
    wordText?: string;
    level: JlptLevel;
    chapterNumber: number | null;
  } | null>(null);
  const kanjiReturnRef = useRef<{
    kanjiId: string;
    kanjiChar: string;
    level: KanjiLevel;
    chapterNumber: number | null;
  } | null>(null);
  const tabListRef = useRef<HTMLElement | null>(null);
  const [tabCanScrollLeft, setTabCanScrollLeft] = useState(false);
  const [tabCanScrollRight, setTabCanScrollRight] = useState(false);

  const updateTabScrollHints = useCallback(() => {
    const el = tabListRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 4) {
      setTabCanScrollLeft(false);
      setTabCanScrollRight(false);
      return;
    }
    setTabCanScrollLeft(el.scrollLeft > 6);
    setTabCanScrollRight(el.scrollLeft < maxScroll - 6);
  }, []);

  useEffect(() => {
    updateTabScrollHints();
    window.addEventListener('resize', updateTabScrollHints);
    return () => window.removeEventListener('resize', updateTabScrollHints);
  }, [updateTabScrollHints]);

  useEffect(() => {
    const el = tabListRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>('[aria-selected="true"]');
    if (activeBtn && el.scrollWidth > el.clientWidth + 4) {
      activeBtn.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
    const timer = window.setTimeout(updateTabScrollHints, 180);
    return () => window.clearTimeout(timer);
  }, [subTab, updateTabScrollHints]);

  useEffect(() => {
    if (!urlSync || urlSync.nonce === handledUrlSyncNonceRef.current) return;
    handledUrlSyncNonceRef.current = urlSync.nonce;
    if (urlSync.sub && urlSync.sub !== subTab) {
      setSubTab(urlSync.sub);
      saveMateriTab(urlSync.sub);
      setMobileDetailOpen(false);
    }
    if (urlSync.level && urlSync.level !== selectedLevel) {
      setSelectedLevel(urlSync.level);
      setKanjiLevel(urlSync.level);
      saveMateriLevel(urlSync.level);
    }
  }, [urlSync, subTab, selectedLevel]);

  // Remember exact last-visited Materi tab & level for 1-tap Resume on HomeScreen
  useEffect(() => {
    saveLastVisitedStudy(
      buildLastVisitedStudy({
        tab: subTab,
        level: selectedLevel,
        chapterNumber: pendingChapterOpen?.chapterNumber ?? null,
      }),
    );
  }, [subTab, selectedLevel, pendingChapterOpen]);

  const activeProgress = useMemo(
    () => beginnerProgress ?? createDefaultBeginnerProgress(),
    [beginnerProgress],
  );
  const modeMahir = activeProgress.modeMahir;

  useEffect(() => {
    const unsubKanji = subscribeKanjiAnkiQueue(setKanjiQueue);
    const unsubKosakata = subscribeKosakataAnkiQueue(setKosakataQueue);
    return () => {
      unsubKanji();
      unsubKosakata();
    };
  }, []);

  // Lazy-load Kanji & Kosakata for selected level to compute chapter path & mini quiz
  useEffect(() => {
    let cancelled = false;
    const cachedK = getCachedKanjiLevel(selectedLevel);
    const cachedV = getCachedKosakataLevel(selectedLevel);
    if (cachedK && cachedV) {
      setLevelKanjiEntries(cachedK);
      setLevelKosakataEntries(cachedV);
      setLevelDataReadyFor(selectedLevel);
      return;
    }

    void Promise.all([
      loadKanjiLevel(selectedLevel).catch(() => [] as KanjiEntry[]),
      loadKosakataLevel(selectedLevel).catch(() => [] as KosakataEntry[]),
    ]).then(([kEntries, vEntries]) => {
      if (cancelled) return;
      setLevelKanjiEntries(kEntries);
      setLevelKosakataEntries(vEntries);
      setLevelDataReadyFor(selectedLevel);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedLevel]);

  const activeBunpouItems = useMemo(() => {
    if (selectedLevel === 'N5') return bunpouN5Items;
    if (selectedLevel === 'N4') return bunpouN4Items;
    if (selectedLevel === 'N3') return bunpouN3Items;
    if (selectedLevel === 'N2') return bunpouN2Items;
    return bunpouN1Items;
  }, [
    selectedLevel,
    bunpouN5Items,
    bunpouN4Items,
    bunpouN3Items,
    bunpouN2Items,
    bunpouN1Items,
  ]);

  const kanjiChapters = useMemo(
    () => chunkKanjiIntoChapters(levelKanjiEntries, selectedLevel),
    [levelKanjiEntries, selectedLevel],
  );

  const kosakataChapters = useMemo(
    () => chunkKosakataIntoChapters(levelKosakataEntries, selectedLevel),
    [levelKosakataEntries, selectedLevel],
  );

  const bunpouChapters = useMemo(() => {
    const map = new Map<number, BunpouN2Item[]>();
    for (const item of activeBunpouItems) {
      const list = map.get(item.lessonNumber);
      if (list) list.push(item);
      else map.set(item.lessonNumber, [item]);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([lessonNumber, items]) => ({ lessonNumber, items }));
  }, [activeBunpouItems]);

  const reviewedSet = useMemo(
    () => new Set(reviewedLessonIds),
    [reviewedLessonIds],
  );
  const kanjiQueueIds = useMemo(
    () => new Set(Object.keys(kanjiQueue)),
    [kanjiQueue],
  );
  const kosakataQueueIds = useMemo(
    () => new Set(Object.keys(kosakataQueue)),
    [kosakataQueue],
  );

  const totalPathChapters = Math.max(
    kanjiChapters.length,
    kosakataChapters.length,
    bunpouChapters.length,
    1,
  );

  const chapterRecommendation = useMemo(
    () =>
      resolveChapterPathRecommendation({
        level: selectedLevel,
        chapterCount: totalPathChapters,
        progress: activeProgress,
        kanjiChapterDone: (ch) => {
          const target = kanjiChapters[ch - 1];
          if (!target || target.items.length === 0) return true;
          const learned = countChapterLearnedItems(
            target.items.map((k) => makeKanjiLessonId(k.id)),
            activeProgress,
            reviewedSet,
            kanjiQueueIds,
            ankiSrs,
          );
          return learned >= target.items.length;
        },
        kosakataChapterDone: (ch) => {
          const target = kosakataChapters[ch - 1];
          if (!target || target.items.length === 0) return true;
          const learned = countChapterLearnedItems(
            target.items.map((w) => makeKosakataLessonId(w.id)),
            activeProgress,
            reviewedSet,
            kosakataQueueIds,
            ankiSrs,
          );
          return learned >= target.items.length;
        },
        bunpouChapterDone: (ch) => {
          const target =
            bunpouChapters.find((b) => b.lessonNumber === ch) ??
            bunpouChapters[ch - 1];
          if (!target || target.items.length === 0) return true;
          const learned = countChapterLearnedItems(
            target.items.map((b) => b.id),
            activeProgress,
            reviewedSet,
            undefined,
            ankiSrs,
          );
          return learned >= target.items.length;
        },
      }),
    [
      selectedLevel,
      totalPathChapters,
      activeProgress,
      kanjiChapters,
      kosakataChapters,
      bunpouChapters,
      reviewedSet,
      kanjiQueueIds,
      kosakataQueueIds,
      ankiSrs,
    ],
  );

  const launchMiniQuizForChapter = useCallback(
    (chapterNumber: number) => {
      const kChap = kanjiChapters[chapterNumber - 1]?.items ?? [];
      const vChap = kosakataChapters[chapterNumber - 1]?.items ?? [];
      const bChap =
        (
          bunpouChapters.find((b) => b.lessonNumber === chapterNumber) ??
          bunpouChapters[chapterNumber - 1]
        )?.items ?? [];

      const questions = buildChapterMiniQuiz({
        level: selectedLevel,
        chapterNumber,
        kanjiChapterItems: kChap,
        kosakataChapterItems: vChap,
        bunpouChapterItems: bChap,
        allKanjiPool: levelKanjiEntries,
        allKosakataPool: levelKosakataEntries,
        allBunpouPool: activeBunpouItems,
        maxQuestions: 8,
      });

      if (questions.length === 0) {
        setQuizNotice(
          `Soal Mini Kuis ${selectedLevel} Bab ${chapterNumber} belum tersedia untuk level ini.`,
        );
        return;
      }

      setQuizNotice('');
      setActiveMiniQuiz({
        level: selectedLevel,
        chapterNumber,
        questions,
        kanjiItems: kChap,
      });
    },
    [
      activeBunpouItems,
      bunpouChapters,
      kanjiChapters,
      kosakataChapters,
      levelKanjiEntries,
      levelKosakataEntries,
      selectedLevel,
    ],
  );

  // Handle deep-link navigation from HomeScreen or Onboarding
  useEffect(() => {
    if (!externalLessonTarget) return;
    if (externalLessonTarget.nonce === handledTargetNonceRef.current) return;
    handledTargetNonceRef.current = externalLessonTarget.nonce;

    setSelectedLevel(externalLessonTarget.level);
    setKanjiLevel(externalLessonTarget.level);
    saveMateriLevel(externalLessonTarget.level);
    setMobileDetailOpen(false);
    setQuizNotice('');

    if (externalLessonTarget.tab === 'quiz') {
      setPendingQuizChapter({
        level: externalLessonTarget.level,
        chapterNumber: externalLessonTarget.chapterNumber,
        nonce: externalLessonTarget.nonce,
      });
    } else {
      setSubTab(externalLessonTarget.tab);
      saveMateriTab(externalLessonTarget.tab);
      setPendingChapterOpen({
        chapterNumber: externalLessonTarget.chapterNumber,
        level: externalLessonTarget.level,
        nonce: externalLessonTarget.nonce,
      });
    }
  }, [externalLessonTarget]);

  // Trigger deferred quiz open once selectedLevel's data finishes loading
  useEffect(() => {
    if (!pendingQuizChapter) return;
    if (
      pendingQuizChapter.level !== selectedLevel ||
      levelDataReadyFor !== selectedLevel
    ) {
      return;
    }
    const targetChapter = pendingQuizChapter.chapterNumber;
    setPendingQuizChapter(null);
    launchMiniQuizForChapter(targetChapter);
  }, [
    launchMiniQuizForChapter,
    levelDataReadyFor,
    pendingQuizChapter,
    selectedLevel,
  ]);

  const handleSelectTab = (tab: MateriTab) => {
    vibrateTap();
    setSubTab(tab);
    saveMateriTab(tab);
    setMobileDetailOpen(false);
    setQuizNotice('');
    onRouteChange?.(tab, selectedLevel, 'push');
  };

  const handleSelectLevel = (level: JlptLevel) => {
    vibrateTap();
    setSelectedLevel(level);
    setKanjiLevel(level);
    saveMateriLevel(level);
    setMobileDetailOpen(false);
    setQuizNotice('');
    onRouteChange?.(subTab, level, 'replace');
  };

  const handleSelectKanjiLevel = (level: KanjiLevel) => {
    vibrateTap();
    setKanjiLevel(level);
    if (level !== 'N0') {
      setSelectedLevel(level);
      saveMateriLevel(level);
      onRouteChange?.(subTab, level, 'replace');
    }
    setMobileDetailOpen(false);
    setQuizNotice('');
  };

  const handleTapPathStep = (step: ChapterPathStep) => {
    vibrateTap();
    setQuizNotice('');
    if (step === 'quiz') {
      launchMiniQuizForChapter(chapterRecommendation.chapterNumber);
      return;
    }
    setSubTab(step);
    saveMateriTab(step);
    setMobileDetailOpen(false);
    setPendingChapterOpen({
      chapterNumber: chapterRecommendation.chapterNumber,
      level: selectedLevel,
      nonce: Date.now(),
    });
  };

  const handleOpenKanjiFromKosakata = useCallback(
    async (
      kanjiChar: string,
      context: {
        wordId: string;
        wordText?: string;
        level: JlptLevel;
        chapterNumber: number | null;
      },
    ): Promise<{ found: boolean }> => {
      const allKanji = await loadAllKanjiLevels();
      const matched = allKanji.find((entry) => entry.kanji === kanjiChar);
      if (!matched) {
        return { found: false };
      }
      kosakataReturnRef.current = context;
      setKanjiLevel(matched.level);
      if (matched.level !== 'N0') {
        setSelectedLevel(matched.level);
        saveMateriLevel(matched.level);
      }
      setSubTab('kanji');
      saveMateriTab('kanji');
      setPendingKanjiFocus({
        id: matched.id,
        level: matched.level,
        nonce: Date.now(),
        fromKosakata: true,
        fromKosakataWord: context.wordText,
      });
      setMobileDetailOpen(true);
      return { found: true };
    },
    [],
  );

  const handleReturnToKosakata = useCallback(() => {
    const ctx = kosakataReturnRef.current;
    setSubTab('kosakata');
    saveMateriTab('kosakata');
    if (ctx) {
      setSelectedLevel(ctx.level);
      saveMateriLevel(ctx.level);
      setPendingKosakataFocus({
        id: ctx.wordId,
        level: ctx.level,
        chapterNumber: ctx.chapterNumber,
        nonce: Date.now(),
        fromKanji: false,
      });
      setMobileDetailOpen(true);
    } else {
      setMobileDetailOpen(false);
    }
  }, []);

  const handleOpenKosakataFromKanji = useCallback(
    (
      target: { id: string; level: JlptLevel },
      context: {
        kanjiId: string;
        kanjiChar: string;
        level: KanjiLevel;
        chapterNumber: number | null;
      },
    ) => {
      kanjiReturnRef.current = context;
      setSelectedLevel(target.level);
      saveMateriLevel(target.level);
      setSubTab('kosakata');
      saveMateriTab('kosakata');
      setPendingKosakataFocus({
        id: target.id,
        level: target.level,
        chapterNumber: null,
        nonce: Date.now(),
        fromKanji: true,
        fromKanjiChar: context.kanjiChar,
      });
      setMobileDetailOpen(true);
    },
    [],
  );

  const handleReturnToKanji = useCallback(() => {
    const ctx = kanjiReturnRef.current;
    setSubTab('kanji');
    saveMateriTab('kanji');
    if (ctx) {
      setKanjiLevel(ctx.level);
      if (ctx.level !== 'N0') {
        setSelectedLevel(ctx.level);
        saveMateriLevel(ctx.level);
      }
      setPendingKanjiFocus({
        id: ctx.kanjiId,
        level: ctx.level,
        nonce: Date.now(),
        fromKosakata: false,
      });
      setMobileDetailOpen(true);
    } else {
      setMobileDetailOpen(false);
    }
  }, []);

  const pathSteps: ReadonlyArray<{
    id: ChapterPathStep;
    label: string;
    done: boolean;
  }> = [
    { id: 'kanji', label: 'Kanji', done: chapterRecommendation.kanjiDone },
    {
      id: 'kosakata',
      label: 'Kosakata',
      done: chapterRecommendation.kosakataDone,
    },
    { id: 'bunpou', label: 'Bunpou', done: chapterRecommendation.bunpouDone },
    { id: 'quiz', label: 'Kuis', done: chapterRecommendation.quizPassed },
  ];

  return (
    <div className="w-full min-w-0 space-y-3.5 pb-8 font-sans lg:space-y-4 lg:pb-10">
      {/* Row 1: Compact Editorial Header + Mobile Level Picker + Romaji + Kamus */}
      <header className="flex w-full min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <h2 className="font-display text-xl font-extrabold leading-tight tracking-tight text-on-surface sm:text-2xl">
          {t('Materi Belajar', 'Study Materials')}
        </h2>

        <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0 sm:gap-1.5">
          {/* Compact Level Picker on Mobile so there are no stacked tab bars */}
          {subTab !== 'kana' && (
            <div className="relative min-w-0 flex-1 sm:hidden">
              <select
                aria-label={t('Pilih Level JLPT', 'Select JLPT Level')}
                value={subTab === 'kanji' ? kanjiLevel : selectedLevel}
                onChange={(e) => {
                  const val = e.target.value as KanjiLevel;
                  if (subTab === 'kanji') {
                    handleSelectKanjiLevel(val);
                  } else if (val !== 'N0') {
                    handleSelectLevel(val);
                  }
                }}
                className="min-h-[44px] w-full appearance-none rounded-xl border border-primary/40 bg-primary-container/35 py-2 pr-8 pl-3 font-mono text-xs font-extrabold text-primary focus:border-primary focus:outline-none"
              >
                {(subTab === 'kanji' ? KANJI_LEVELS : JLPT_LEVELS_ASC).map(
                  (lvl) => {
                    const friendly = t(
                      LEVEL_FRIENDLY_NAME[lvl].id,
                      LEVEL_FRIENDLY_NAME[lvl].en,
                    );
                    return (
                      <option key={lvl} value={lvl}>
                        {lvl} · {friendly}
                      </option>
                    );
                  },
                )}
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-primary"
                aria-hidden="true"
              />
            </div>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={!modeMahir}
            onClick={() => {
              vibrateTap();
              setBeginnerModeMahir(!modeMahir);
            }}
            title={
              modeMahir
                ? 'Bacaan latin (Romaji) mati. Ketuk untuk menyalakan.'
                : 'Bacaan latin (Romaji) menyala agar huruf Jepang mudah dibaca.'
            }
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              subTab === 'kana' ? 'w-full sm:w-auto' : ''
            } ${
              !modeMahir
                ? 'border-primary/35 bg-primary-container/40 text-on-surface hover:border-primary'
                : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-outline hover:text-on-surface'
            }`}
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{modeMahir ? 'Latin: OFF' : 'Latin: ON'}</span>
          </button>

          {onOpenDictionary && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenDictionary();
              }}
              aria-label={t(
                'Buka Kamus: Cari Kanji, Kosakata & Bunpou',
                'Open Dictionary: Search Kanji, Vocab & Grammar',
              )}
              title={t(
                'Buka Kamus: Cari Kanji, Kosakata & Bunpou',
                'Open Dictionary: Search Kanji, Vocab & Grammar',
              )}
              className="m3-tactile hidden min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-outline hover:bg-surface-container sm:inline-flex"
            >
              <Search className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
              <span>{t('Kamus', 'Dictionary')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Category Tabs: flows naturally on mobile to maximize reading area, frosted sticky on desktop */}
      <div className="relative -mx-4 border-b border-outline-variant bg-surface/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 lg:sticky lg:top-0 lg:z-30 lg:mx-0 lg:px-0">
        {tabCanScrollLeft && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={t('Geser kategori ke kiri', 'Scroll categories left')}
            onClick={() => {
              tabListRef.current?.scrollBy({ left: -140, behavior: 'smooth' });
            }}
            className="absolute inset-y-0 left-0 z-10 flex w-9 items-center justify-start bg-gradient-to-r from-surface via-surface/90 to-transparent pl-1.5 text-on-surface-variant hover:text-on-surface sm:hidden"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        )}

        <nav
          ref={tabListRef}
          onScroll={updateTabScrollHints}
          role="tablist"
          aria-label={t('Kategori Materi', 'Study Categories')}
          className="no-scrollbar flex w-full overflow-x-auto sm:grid sm:grid-cols-6"
        >
          {MATERI_TAB_ITEMS.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(tab.id)}
                className={`-mb-px inline-flex min-h-[46px] shrink-0 items-center justify-center whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs transition-colors sm:min-w-0 sm:px-2 sm:text-sm ${
                  active
                    ? 'border-primary font-bold text-on-surface'
                    : 'border-transparent font-medium text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span>{t(tab.labelId, tab.labelEn)}</span>
              </button>
            );
          })}
        </nav>

        {tabCanScrollRight && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={t('Geser kategori ke kanan', 'Scroll categories right')}
            onClick={() => {
              tabListRef.current?.scrollBy({ left: 140, behavior: 'smooth' });
            }}
            className="absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-end bg-gradient-to-l from-surface via-surface/90 to-transparent pr-1.5 text-on-surface-variant hover:text-on-surface sm:hidden"
          >
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 1-Line Plain-Indonesian Helper for the Active Category (compact on tablet/desktop to keep mobile content high) */}
      <div
        className={`hidden items-center gap-1 text-xs font-normal leading-relaxed text-on-surface-variant sm:flex ${
          mobileDetailOpen ? 'sm:hidden lg:flex' : ''
        }`}
      >
        <span>
          {subTab === 'kana'
            ? t(
                'Huruf dasar Hiragana & Katakana dengan suara dan latihan baca.',
                'Basic Hiragana & Katakana scripts with audio and reading drills.',
              )
            : subTab === 'kanji'
              ? t(
                  'Huruf Kanji per bab beserta arti, cara baca, dan contoh kata.',
                  'Kanji by chapter with meanings, readings, and example words.',
                )
              : subTab === 'kosakata'
                ? t(
                    'Kosakata penting per bab dengan suara dan contoh kalimat.',
                    'Essential vocabulary by chapter with audio and example sentences.',
                  )
                : subTab === 'bunpou'
                  ? t(
                      'Tata bahasa (Bunpou) untuk menyusun kalimat bahasa Jepang.',
                      'Grammar patterns (Bunpou) for building Japanese sentences.',
                    )
                  : subTab === 'dokkai'
                    ? t(
                        'Bacaan pendek bertingkat N5–N1 dengan toggle Furigana, suara, dan soal pemahaman.',
                        'Graded N5–N1 short reading passages with Furigana toggle, audio, and comprehension checks.',
                      )
                    : t(
                        FONDASI_LEVEL_DESCRIPTIONS[selectedLevel].id,
                        FONDASI_LEVEL_DESCRIPTIONS[selectedLevel].en,
                      )}
        </span>
        {subTab === 'kana' && <TermInfoButton term="seion" />}
        {subTab === 'kanji' && <TermInfoButton term="onyomi" />}
        {subTab === 'bunpou' && <TermInfoButton term="bunpou" />}
        {subTab === 'fondasi' && selectedLevel !== 'N5' && (
          <TermInfoButton term="keigo" />
        )}
      </div>

      {/* Row 2: Calm Segmented Level Selector + 1-Line Editorial Progress Strip */}
      {subTab !== 'kana' && (
        <div
          className={
            mobileDetailOpen
              ? 'hidden space-y-3 lg:block'
              : subTab === 'fondasi'
                ? 'hidden space-y-3 sm:block'
                : 'space-y-3'
          }
        >
          {subTab === 'kanji' ? (
          <div
            role="tablist"
            aria-label={t('Pilih Level Kanji', 'Select Kanji Level')}
            className="hidden w-full grid-cols-6 gap-1 rounded-xl bg-surface-container p-1 sm:grid"
          >
            {KANJI_LEVELS.map((lvl) => {
              const selected = kanjiLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={
                    lvl === 'N0' ? 'Kanji Non-JLPT (N0)' : `JLPT ${lvl}`
                  }
                  onClick={() => handleSelectKanjiLevel(lvl)}
                  className={`inline-flex min-h-[44px] min-w-0 items-center justify-center whitespace-nowrap rounded-lg px-1 py-2 font-mono text-xs font-bold tabular-nums transition-colors sm:text-[13px] ${
                    selected
                      ? 'bg-surface-container-low text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span>{lvl}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div
            role="tablist"
            aria-label={t('Pilih Level JLPT', 'Select JLPT Level')}
            className="hidden w-full grid-cols-5 gap-1 rounded-xl bg-surface-container p-1 sm:grid"
          >
            {JLPT_LEVELS_ASC.map((lvl) => {
              const selected = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`JLPT ${lvl}`}
                  onClick={() => handleSelectLevel(lvl)}
                  className={`inline-flex min-h-[44px] min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1 py-2 font-mono text-xs font-bold tabular-nums transition-colors sm:text-[13px] ${
                    selected
                      ? 'bg-surface-container-low text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span>{lvl}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Slim 1-Line Editorial Chapter Path Strip */}
        {subTab === 'fondasi' || subTab === 'dokkai' ? null : subTab === 'kanji' && kanjiLevel === 'N0' ? (
          <p className="border-b border-outline-variant pb-2 text-xs text-on-surface-variant">
            <span className="font-mono font-bold text-on-surface">N0</span> · Kanji tambahan di luar JLPT N5–N1
          </p>
        ) : (
          <div
            aria-label="Jalur belajar bab"
            className="rounded-xl border border-outline-variant/80 bg-surface-container-low/75 px-3 py-1.5"
          >
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              <span className="mr-1.5 shrink-0 font-mono text-xs font-bold tabular-nums text-on-surface">
                {selectedLevel} Bab {chapterRecommendation.chapterNumber}
              </span>
              {pathSteps.map((step, index) => {
                const isNext = chapterRecommendation.nextStep === step.id;
                return (
                  <div key={step.id} className="inline-flex shrink-0 items-center gap-1">
                    {index > 0 && (
                      <ChevronRight
                        className="h-3 w-3 shrink-0 text-on-surface-variant/50"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => handleTapPathStep(step.id)}
                      className={`m3-tactile inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs transition-colors ${
                        isNext
                          ? 'bg-primary-container font-bold text-primary ring-1 ring-primary/20'
                          : step.done
                            ? 'font-semibold text-success hover:bg-surface-container'
                            : 'font-medium text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                      }`}
                    >
                      {step.done ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <span className="font-mono tabular-nums">{index + 1}.</span>
                      )}
                      <span>{step.label}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {quizNotice && (
              <p
                role="status"
                className="mt-1.5 text-xs font-medium text-on-surface-variant"
              >
                {quizNotice}
              </p>
            )}
          </div>
        )}
        </div>
      )}

      {/* 0. KANA */}
      {subTab === 'kana' && (
        <Suspense fallback={<ScreenSectionSkeleton label="Memuat materi Kana" />}>
          <LazyKanaSection
            onAwardPracticeXp={onAwardPracticeXp}
            onOpenKanaWriting={onOpenKanaWriting}
          />
        </Suspense>
      )}

      {/* 1. KANJI */}
      {subTab === 'kanji' && (
        <Suspense fallback={<ScreenSectionSkeleton label="Memuat materi Kanji" />}>
          <LazyKanjiSection
            selectedLevel={kanjiLevel}
            onSelectLevel={handleSelectKanjiLevel}
            reviewedLessonIds={reviewedLessonIds}
            onMarkLessonReviewed={onMarkLessonReviewed}
            onAwardPracticeXp={onAwardPracticeXp}
            mobileDetailOpen={mobileDetailOpen}
            onMobileDetailOpenChange={setMobileDetailOpen}
            externalOpenKanji={pendingKanjiFocus}
            onReturnToKosakata={handleReturnToKosakata}
            onOpenKosakataWord={handleOpenKosakataFromKanji}
            onOpenKanjiWriting={onOpenKanjiWriting}
            beginnerProgress={activeProgress}
            modeMahir={modeMahir}
            recommendedChapterNumber={
              kanjiLevel === 'N0'
                ? undefined
                : chapterRecommendation.chapterNumber
            }
            ankiSrs={ankiSrs}
            externalOpenChapter={pendingChapterOpen}
          />
        </Suspense>
      )}

      {/* 2. KOSAKATA */}
      {subTab === 'kosakata' && (
        <Suspense fallback={<ScreenSectionSkeleton label="Memuat materi Kosakata" />}>
          <LazyKosakataSection
            selectedLevel={selectedLevel}
            onSelectLevel={handleSelectLevel}
            reviewedLessonIds={reviewedLessonIds}
            onMarkLessonReviewed={onMarkLessonReviewed}
            onAwardPracticeXp={onAwardPracticeXp}
            mobileDetailOpen={mobileDetailOpen}
            onMobileDetailOpenChange={setMobileDetailOpen}
            onOpenKanjiByChar={handleOpenKanjiFromKosakata}
            onReturnToKanji={handleReturnToKanji}
            externalOpenWord={pendingKosakataFocus}
            beginnerProgress={activeProgress}
            modeMahir={modeMahir}
            recommendedChapterNumber={chapterRecommendation.chapterNumber}
            ankiSrs={ankiSrs}
            externalOpenChapter={pendingChapterOpen}
          />
        </Suspense>
      )}

      {/* 3. BUNPOU */}
      {subTab === 'bunpou' && (
        <Suspense fallback={<ScreenSectionSkeleton label="Memuat materi Bunpou" />}>
          <LazyBunpouSection
            selectedLevel={selectedLevel}
            unlockedLevel={unlockedLevel}
            bunpouN5Items={bunpouN5Items}
            bunpouN4Items={bunpouN4Items}
            bunpouN3Items={bunpouN3Items}
            bunpouN2Items={bunpouN2Items}
            bunpouN1Items={bunpouN1Items}
            reviewedLessonIds={reviewedLessonIds}
            onMarkLessonReviewed={onMarkLessonReviewed}
            onAwardPracticeXp={onAwardPracticeXp}
            onNavigateProfile={onNavigateProfile}
            mobileDetailOpen={mobileDetailOpen}
            onMobileDetailOpenChange={setMobileDetailOpen}
            beginnerProgress={activeProgress}
            modeMahir={modeMahir}
            recommendedChapterNumber={chapterRecommendation.chapterNumber}
            ankiSrs={ankiSrs}
            externalOpenChapter={pendingChapterOpen}
          />
        </Suspense>
      )}

      {/* 4. BACAAN (DOKKAI) */}
      {subTab === 'dokkai' && (
        <Suspense
          fallback={<ScreenSectionSkeleton label="Memuat Bacaan Dokkai" />}
        >
          <LazyDokkaiGradedSection
            selectedLevel={selectedLevel}
            userId={userId}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        </Suspense>
      )}

      {/* 5. FONDASI */}
      {subTab === 'fondasi' && (
        <div className="space-y-4">
          {onOpenParticleConjugation && (
            <div className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-on-surface">
                  Studio Latihan Cepat: Partikel &amp; Konjugasi {selectedLevel}
                </p>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Latih isian partikel kontekstual &amp; perubahan kata kerja acak tanpa batas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onOpenParticleConjugation(selectedLevel);
                }}
                className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-primary-solid px-4 py-2 text-xs font-bold text-on-primary-solid shadow-xs hover:bg-primary-solid-hover"
              >
                Mulai Latihan Inti
              </button>
            </div>
          )}
          <Suspense fallback={<ScreenSectionSkeleton label="Memuat materi Fondasi" />}>
            <LazyFondasiSection
              selectedLevel={selectedLevel}
              onSelectLevel={handleSelectLevel}
              onAwardPracticeXp={onAwardPracticeXp}
            />
          </Suspense>
        </div>
      )}

      {/* Mini Kuis Bab Modal */}
      {activeMiniQuiz && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyChapterMiniQuizModal
            level={activeMiniQuiz.level}
            chapterNumber={activeMiniQuiz.chapterNumber}
            questions={activeMiniQuiz.questions}
            chapterKanjiItems={activeMiniQuiz.kanjiItems}
            showRomaji={!modeMahir}
            onClose={() => setActiveMiniQuiz(null)}
            onNextChapter={
              activeMiniQuiz.chapterNumber < totalPathChapters
                ? () => {
                    const nextCh = activeMiniQuiz.chapterNumber + 1;
                    setActiveMiniQuiz(null);
                    const nextTab: MateriTab =
                      kanjiChapters.length >= nextCh ? 'kanji' : 'bunpou';
                    setSubTab(nextTab);
                    saveMateriTab(nextTab);
                    setPendingChapterOpen({
                      chapterNumber: nextCh,
                      level: selectedLevel,
                      nonce: Date.now(),
                    });
                  }
                : undefined
            }
          />
        </Suspense>
      )}
    </div>
  );
}
