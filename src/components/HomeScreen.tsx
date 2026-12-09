import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Coins,
  Flame,
  History,
  Layers,
  PenTool,
  Play,
  RefreshCw,
  Search,
  Trophy,
} from 'lucide-react';
import {
  CHALLENGE_STAGES,
  type ChallengeStage,
} from '../data/challengeLevels';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import type { AnkiCard } from '../utils/ankiParser';
import type { AnkiSrsMap } from '../utils/ankiSrs';
import type { BunpouN2Item } from '../utils/bunpouN2Parser';
import { vibrateTap } from '../utils/haptics';
import {
  getCurrentWeekStreakDots,
  getDailyCardGoalSummary,
  getDifficultAnkiCards,
  getShortRankName,
  resolveContinueLearning,
} from '../utils/homeSummary';
import type { ComputedTryOutReport } from '../utils/jlptReport';
import {
  loadLastVisitedStudy,
  subscribeLastVisitedStudy,
  type LastVisitedStudy,
} from '../utils/lastVisitedStudy';
import type {
  ArcadeRecords,
  CompletedLevelRecord,
  LearnerGender,
  LevelProgressInfo,
} from '../utils/levelProgression';
import {
  getDailyStreak,
  getLocalDateKey,
  type StudyActivityLog,
} from '../utils/studyAnalytics';
import {
  loadStudyNotes,
  subscribeStudyNotes,
  type StudyNotesStore,
} from '../utils/studyNotes';
import type { EquivalentJlptEstimate } from '../utils/tryOutAnalytics';
import type {
  JlptWeaknessReport,
  WeaknessActionTarget,
} from '../utils/weaknessDetector';
import type { JlptExamSessionPreference } from '../utils/jlptCountdown';
import {
  getDaysSinceLastStudy,
  shouldOfferFiveMinuteReturn,
  type BeginnerProgressObject,
  type ChapterPathRecommendation,
} from '../utils/beginnerProgress';
import type { AppTab } from './AppShellNav';
import { HomeGreetingCard } from './HomeGreetingCard';
import { JlptCountdownCard } from './JlptCountdownCard';
import { ScreenSectionSkeleton } from './SkeletonLoaders';
import { WeaknessDetectorCard } from './WeaknessDetectorCard';

const LazyChallengeArenaView = lazy(() =>
  import('./ChallengeArenaView').then((m) => ({
    default: m.ChallengeArenaView,
  })),
);

const LazyUnifiedReviewHubView = lazy(() =>
  import('./UnifiedReviewHubView').then((m) => ({
    default: m.UnifiedReviewHubView,
  })),
);

const LazyWorkInterviewView = lazy(() =>
  import('./WorkInterviewView').then((m) => ({
    default: m.WorkInterviewView,
  })),
);

const LazyJapaneseNumberHelperView = lazy(() =>
  import('./JapaneseNumberHelperView').then((m) => ({
    default: m.JapaneseNumberHelperView,
  })),
);

const LazyParticleConjugationStudio = lazy(() =>
  import('./ParticleConjugationStudio').then((m) => ({
    default: m.ParticleConjugationStudio,
  })),
);

interface HomeScreenProps {
  levelProgress: LevelProgressInfo;
  completedLevels: Record<string, CompletedLevelRecord>;
  arcadeRecords?: ArcadeRecords;
  studiedAnkiCount: number;
  dueAnkiCount: number;
  totalAnkiDeckCount: number;
  completedPacketCount: number;
  latestReport: ComputedTryOutReport | null;
  activityLog: StudyActivityLog;
  targetLevel: JlptLevel;
  unlockedLevel: JlptLevel;
  arenaUnlockedLevel?: JlptLevel;
  equivalentEstimate: EquivalentJlptEstimate;
  dailyMinutes: number;
  learnerName?: string;
  gender?: LearnerGender;
  isHomeLoading?: boolean;
  hasHomeError?: boolean;
  justCompletedSession?: boolean;
  unlockedAnkiCards?: AnkiCard[];
  allVocabCards?: AnkiCard[];
  ankiSrs?: AnkiSrsMap;
  againIds?: string[];
  bunpouN5Items?: BunpouN2Item[];
  bunpouN4Items?: BunpouN2Item[];
  bunpouN3Items?: BunpouN2Item[];
  bunpouN2Items?: BunpouN2Item[];
  bunpouN1Items?: BunpouN2Item[];
  showChallengesView: boolean;
  showWorkView?: boolean;
  showNumbersView?: boolean;
  showParticleConjugationView?: boolean;
  particleStudioInitialLevel?: JlptLevel;
  dailyDrillDoneToday?: boolean;
  weaknessReport?: JlptWeaknessReport;
  onExecuteWeaknessAction?: (action: WeaknessActionTarget) => void;
  onOpenWritingStudio?: () => void;
  onOpenChallenges: () => void;
  onCloseChallenges: () => void;
  onOpenWorkInterview?: () => void;
  onCloseWorkInterview?: () => void;
  onOpenNumberHelper?: () => void;
  onCloseNumberHelper?: () => void;
  onOpenParticleConjugation?: (level?: JlptLevel) => void;
  onCloseParticleConjugation?: () => void;
  onOpenDokkai?: () => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
  onOpenTryOut: () => void;
  onOpenDictionary: () => void;
  onStartDifficultDrill: () => void;
  onMarkDifficultRemembered?: (card: AnkiCard) => void;
  onResumeLastVisited?: (entry: LastVisitedStudy) => void;
  onStartDailyDrill: (count: 5 | 10, shuffleIndex: number) => void;
  onStartBlitz?: (level: JlptLevel) => void;
  onStartSurvival?: (level: JlptLevel) => void;
  jlptExamSession?: JlptExamSessionPreference;
  onChangeJlptExamSession?: (next: JlptExamSessionPreference) => void;
  onStartStage: (stage: ChallengeStage) => void;
  onNavigate: (tab: Exclude<AppTab, 'home'>) => void;
  beginnerProgress?: BeginnerProgressObject;
  chapterRecommendation?: ChapterPathRecommendation;
  onContinueRecommendedPath?: () => void;
  onStartFiveMinuteSession?: () => void;
}

export function HomeScreen({
  levelProgress,
  completedLevels,
  arcadeRecords,
  dueAnkiCount,
  activityLog,
  targetLevel,
  unlockedLevel,
  arenaUnlockedLevel,
  dailyMinutes,
  learnerName,
  gender = 'cowok',
  isHomeLoading = false,
  hasHomeError = false,
  justCompletedSession = false,
  unlockedAnkiCards = [],
  allVocabCards,
  ankiSrs = {},
  againIds = [],
  bunpouN5Items = [],
  bunpouN4Items = [],
  bunpouN3Items = [],
  bunpouN2Items = [],
  bunpouN1Items = [],
  showChallengesView,
  showWorkView = false,
  showNumbersView = false,
  showParticleConjugationView = false,
  particleStudioInitialLevel,
  dailyDrillDoneToday = false,
  weaknessReport,
  onExecuteWeaknessAction,
  onOpenWritingStudio,
  onOpenChallenges,
  onCloseChallenges,
  onOpenWorkInterview,
  onCloseWorkInterview,
  onOpenNumberHelper,
  onCloseNumberHelper,
  onOpenParticleConjugation,
  onCloseParticleConjugation,
  onOpenDokkai,
  onAwardPracticeXp,
  onOpenDictionary,
  onStartDifficultDrill,
  onMarkDifficultRemembered,
  onResumeLastVisited,
  onStartDailyDrill,
  onStartBlitz,
  onStartSurvival,
  jlptExamSession = 'auto',
  onChangeJlptExamSession,
  onStartStage,
  onNavigate,
  beginnerProgress,
  chapterRecommendation,
  onContinueRecommendedPath,
  onStartFiveMinuteSession,
}: HomeScreenProps) {
  const { lang, t } = useLanguage();
  const [showDifficultView, setShowDifficultView] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [lastVisited, setLastVisited] = useState<LastVisitedStudy | null>(() =>
    loadLastVisitedStudy(),
  );
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );

  useEffect(() => {
    const unsubLast = subscribeLastVisitedStudy(setLastVisited);
    const unsubNotes = subscribeStudyNotes(setStudyNotes);
    return () => {
      unsubLast();
      unsubNotes();
    };
  }, []);

  const completedStagesCount = useMemo(
    () => CHALLENGE_STAGES.filter((s) => Boolean(completedLevels[s.id])).length,
    [completedLevels],
  );

  const todayKey = getLocalDateKey();
  const dailyGoal = useMemo(
    () => getDailyCardGoalSummary(activityLog, dailyMinutes, todayKey),
    [activityLog, dailyMinutes, todayKey],
  );
  const streakDays = useMemo(
    () => getDailyStreak(activityLog, todayKey),
    [activityLog, todayKey],
  );
  const effectiveStreakDays = Math.max(
    streakDays,
    beginnerProgress?.streak.hariBeruntun ?? 0,
  );
  const daysInactive = useMemo(
    () =>
      beginnerProgress ? getDaysSinceLastStudy(beginnerProgress, todayKey) : null,
    [beginnerProgress, todayKey],
  );
  const showFiveMinuteOffer = useMemo(
    () =>
      beginnerProgress
        ? shouldOfferFiveMinuteReturn(beginnerProgress, todayKey)
        : false,
    [beginnerProgress, todayKey],
  );
  const savedBookmarksCount = useMemo(
    () => Object.values(studyNotes).filter((entry) => entry.bookmarked).length,
    [studyNotes],
  );
  const allBunpouItems = useMemo(
    () => [
      ...bunpouN5Items,
      ...bunpouN4Items,
      ...bunpouN3Items,
      ...bunpouN2Items,
      ...bunpouN1Items,
    ],
    [bunpouN5Items, bunpouN4Items, bunpouN3Items, bunpouN2Items, bunpouN1Items],
  );
  const targetHarian = beginnerProgress?.targetHarian ?? 10;
  const todayKanjiCount = beginnerProgress?.harian.kanjiBaru ?? 0;
  const todayKataCount = beginnerProgress?.harian.kataBaru ?? 0;
  const todayReviewCount = Math.max(
    beginnerProgress?.harian.reviewAnki ?? 0,
    dailyGoal.doneCards,
  );
  const weekDots = useMemo(
    () => getCurrentWeekStreakDots(activityLog, todayKey),
    [activityLog, todayKey],
  );
  const shortRankName = getShortRankName(levelProgress.rank.title);

  const continueLearning = useMemo(
    () =>
      resolveContinueLearning({
        reviewedLessonIds: activityLog.reviewedLessonIds,
        unlockedLevel,
        bunpouN5Items,
        bunpouN4Items,
        bunpouN3Items,
        bunpouN2Items,
        bunpouN1Items,
      }),
    [
      activityLog.reviewedLessonIds,
      unlockedLevel,
      bunpouN5Items,
      bunpouN4Items,
      bunpouN3Items,
      bunpouN2Items,
      bunpouN1Items,
    ],
  );

  const difficultCards = useMemo(
    () => getDifficultAnkiCards(unlockedAnkiCards, ankiSrs, againIds),
    [unlockedAnkiCards, ankiSrs, againIds],
  );

  if (showChallengesView) {
    return (
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-[520px] px-4 lg:max-w-5xl lg:px-10">
            <ScreenSectionSkeleton label="Memuat Arena Tantangan" />
          </div>
        }
      >
        <LazyChallengeArenaView
          completedLevels={completedLevels}
          arcadeRecords={arcadeRecords}
          unlockedLevel={unlockedLevel}
          arenaUnlockedLevel={arenaUnlockedLevel}
          dailyDrillDoneToday={dailyDrillDoneToday}
          onClose={onCloseChallenges}
          onStartStage={onStartStage}
          onStartDailyDrill={onStartDailyDrill}
          onStartBlitz={onStartBlitz}
          onStartSurvival={onStartSurvival}
          onOpenParticleConjugation={
            onOpenParticleConjugation
              ? (lvl) => onOpenParticleConjugation(lvl)
              : undefined
          }
        />
      </Suspense>
    );
  }

  if (showParticleConjugationView) {
    return (
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-[520px] px-4 lg:max-w-5xl lg:px-10">
            <ScreenSectionSkeleton label="Memuat Latihan Partikel & Konjugasi" />
          </div>
        }
      >
        <LazyParticleConjugationStudio
          initialLevel={particleStudioInitialLevel ?? targetLevel}
          onBack={() => onCloseParticleConjugation?.()}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      </Suspense>
    );
  }

  if (showWorkView) {
    return (
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-[520px] px-4 lg:max-w-5xl lg:px-10">
            <ScreenSectionSkeleton label="Memuat Bahasa Kerja & Wawancara" />
          </div>
        }
      >
        <LazyWorkInterviewView
          onBack={() => onCloseWorkInterview?.()}
          learnerName={learnerName}
        />
      </Suspense>
    );
  }

  if (showNumbersView) {
    return (
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-[520px] px-4 lg:max-w-5xl lg:px-10">
            <ScreenSectionSkeleton label="Memuat Konverter Angka & Yen" />
          </div>
        }
      >
        <LazyJapaneseNumberHelperView onBack={() => onCloseNumberHelper?.()} />
      </Suspense>
    );
  }

  if (showDifficultView) {
    return (
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-[520px] px-4 lg:max-w-5xl lg:px-10">
            <ScreenSectionSkeleton label="Memuat Tersimpan & Perlu Diulang" />
          </div>
        }
      >
        <LazyUnifiedReviewHubView
          difficultCards={difficultCards}
          allVocabCards={allVocabCards ?? unlockedAnkiCards}
          allBunpouItems={allBunpouItems}
          onBack={() => setShowDifficultView(false)}
          onStartDifficultDrill={onStartDifficultDrill}
          onOpenFlashcards={() => {
            setShowDifficultView(false);
            onNavigate('anki');
          }}
          onOpenDictionary={onOpenDictionary}
          onMarkDifficultRemembered={onMarkDifficultRemembered}
        />
      </Suspense>
    );
  }

  const combinedReviewCount = difficultCards.length + savedBookmarksCount;

  const dailyGoalsDoneCount = [
    todayKanjiCount >= targetHarian,
    todayKataCount >= targetHarian,
    todayReviewCount >= targetHarian,
  ].filter(Boolean).length;

  const activeWeaknessCount = weaknessReport?.insights.length ?? 0;

  return (
    <div className="mx-auto w-full max-w-[560px] space-y-6 px-4 sm:max-w-2xl sm:px-6 md:max-w-3xl md:px-8 lg:grid lg:max-w-5xl lg:grid-cols-12 lg:items-start lg:gap-x-8 lg:gap-y-6 lg:space-y-0 lg:px-10 xl:max-w-6xl">
      {/* Kolom Utama: Fokus Belajar Pertama (Above the Fold) + Progres Harian */}
      <div className="min-w-0 space-y-6 lg:col-span-7">
        {/* Tawaran pemanasan 5 menit (kontekstual jika >= 2 hari tidak aktif) */}
        {showFiveMinuteOffer && (
          <section
            aria-label={t('Kembali belajar ringan', 'Light warm-up return')}
            className="w-full min-w-0 rounded-2xl border border-primary/25 bg-primary-container/35 p-4 sm:p-5"
          >
            <p className="text-xs font-medium text-primary">
              {t(
                `Sudah ${daysInactive} hari tidak belajar`,
                `It has been ${daysInactive} days since your last session`,
              )}
            </p>
            <h2 className="mt-0.5 font-display text-base font-bold text-on-surface">
              {t('Pemanasan singkat 5 menit?', 'Quick 5-minute warm-up?')}
            </h2>
            <p className="mt-1 text-xs font-normal leading-relaxed text-on-surface-variant">
              {t(
                '5 soal ringan untuk mengembalikan ritme belajarmu hari ini.',
                '5 light questions to get your study rhythm back today.',
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                if (onStartFiveMinuteSession) {
                  onStartFiveMinuteSession();
                } else {
                  onStartDailyDrill(5, 0);
                }
              }}
              className="m3-tactile mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary-solid px-4 py-2.5 text-sm font-bold text-on-primary-solid shadow-xs hover:bg-primary-solid-hover sm:w-auto"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
              <span>{t('Mulai 5 menit', 'Start 5 minutes')}</span>
            </button>
          </section>
        )}

        {/* BLOK 1: Hero Fokus Hari Ini (Single dominant focal anchor) */}
        <section
          aria-label={t('Aksi Utama Hari Ini', "Today's Main Action")}
          className="utamago-hero-surface w-full min-w-0 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-6"
        >
          <HomeGreetingCard
            embedded
            levelProgress={levelProgress}
            shortRankName={shortRankName}
            learnerName={learnerName}
            gender={gender}
            activityLog={activityLog}
            dailyDoneCards={dailyGoal.doneCards}
            isTargetReached={dailyGoal.isTargetReached}
            dueAnkiCount={dueAnkiCount}
            streakDays={effectiveStreakDays}
            isLoading={isHomeLoading}
            hasError={hasHomeError}
            justCompletedSession={justCompletedSession}
          />

          <div className="mt-5 border-t border-outline-variant pt-5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-primary">
                {t(`Langkah Berikutnya · ${targetLevel}`, `Next Step · ${targetLevel}`)}
              </p>
              <p className="hidden text-xs text-on-surface-variant sm:block">
                {t('Kanji → Kosakata → Bunpou → Kuis', 'Kanji → Vocab → Grammar → Quiz')}
              </p>
            </div>

            <h2 className="mt-1.5 font-display text-xl font-extrabold leading-snug tracking-tight text-on-surface sm:text-2xl">
              {chapterRecommendation
                ? chapterRecommendation.ctaLabel.replace(/^Lanjutkan:\s*/i, '')
                : continueLearning.title}
            </h2>
            <p className="mt-1 text-xs text-on-surface-variant sm:hidden">
              {chapterRecommendation
                ? t('Kanji → Kosakata → Bunpou → Kuis', 'Kanji → Vocab → Grammar → Quiz')
                : continueLearning.subtitle}
            </p>

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                if (onContinueRecommendedPath) {
                  onContinueRecommendedPath();
                } else {
                  onNavigate('learn');
                }
              }}
              className="m3-tactile mt-4 flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-primary-solid px-5 py-3 text-[15px] font-bold text-on-primary-solid shadow-sm hover:bg-primary-solid-hover"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
              <span className="truncate">
                {chapterRecommendation
                  ? chapterRecommendation.ctaLabel
                  : t(`Mulai Belajar ${targetLevel}`, `Start Learning ${targetLevel}`)}
              </span>
            </button>

            {lastVisited && onResumeLastVisited ? (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onResumeLastVisited(lastVisited);
                }}
                className="group mt-3 flex min-h-[44px] w-full items-center justify-between gap-2 border-t border-outline-variant pt-3 text-left transition-colors hover:text-primary"
              >
                <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-on-surface-variant group-hover:text-on-surface">
                  <History className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">
                    {t('Terakhir dibuka:', 'Last opened:')}{' '}
                    <span className="font-semibold text-on-surface">
                      {lastVisited.title}
                    </span>
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-primary">
                  <span>{t('Lanjutkan', 'Resume')}</span>
                  <ChevronRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </button>
            ) : dueAnkiCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onNavigate('anki');
                }}
                className="group mt-3 flex min-h-[44px] w-full items-center justify-between gap-2 border-t border-outline-variant pt-3 text-left transition-colors hover:text-primary"
              >
                <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-on-surface-variant group-hover:text-on-surface">
                  <Layers className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">
                    <span className="font-mono font-bold tabular-nums text-on-surface">
                      {dueAnkiCount}
                    </span>{' '}
                    {t('kartu hafalan siap diulang hari ini', 'flashcards due today')}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-primary">
                  <span>{t('Ulangi', 'Review')}</span>
                  <ChevronRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </button>
            ) : null}
          </div>
        </section>

        {/* BLOK 2: Target Hari Ini & Streak (Daftar hairline bersih tanpa kotak bersarang) */}
        <section
          aria-label="Checklist hari ini dan streak"
          className="utamago-elevated-card w-full min-w-0 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <h2 className="font-display text-sm font-bold text-on-surface">
              {t('Target Hari Ini', "Today's Goal")}
            </h2>
            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-on-surface-variant">
              <span className={dailyGoalsDoneCount === 3 ? 'text-success' : 'text-on-surface'}>
                {dailyGoalsDoneCount}/3
              </span>{' '}
              {t('selesai', 'done')}
            </span>
          </div>

          <div
            className="mb-3 grid grid-cols-3 gap-1.5"
            aria-hidden="true"
          >
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-colors ${
                  idx < dailyGoalsDoneCount
                    ? 'bg-success'
                    : 'bg-surface-container-high'
                }`}
              />
            ))}
          </div>

          <div
            className="divide-y divide-outline-variant border-t border-outline-variant"
            role="list"
            aria-label="Checklist belajar hari ini"
          >
            {[
              {
                id: 'kanji',
                label: t('Kanji baru', 'New kanji'),
                doneCount: todayKanjiCount,
                goal: targetHarian,
                onTap: () => {
                  if (onContinueRecommendedPath) onContinueRecommendedPath();
                  else onNavigate('learn');
                },
              },
              {
                id: 'kata',
                label: t('Kosakata baru', 'New vocabulary'),
                doneCount: todayKataCount,
                goal: targetHarian,
                onTap: () => {
                  if (onContinueRecommendedPath) onContinueRecommendedPath();
                  else onNavigate('learn');
                },
              },
              {
                id: 'anki',
                label:
                  dueAnkiCount > 0
                    ? t(`Ulangi hafalan (${dueAnkiCount} siap)`, `Review flashcards (${dueAnkiCount} due)`)
                    : t('Ulangi hafalan', 'Review flashcards'),
                doneCount: todayReviewCount,
                goal: targetHarian,
                onTap: () => onNavigate('anki'),
              },
            ].map((row) => {
              const completed = row.doneCount >= row.goal;
              return (
                <button
                  key={row.id}
                  type="button"
                  role="listitem"
                  onClick={() => {
                    vibrateTap();
                    row.onTap();
                  }}
                  className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:text-primary"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        completed
                          ? 'border-success bg-success text-white'
                          : 'border-outline bg-transparent group-hover:border-primary'
                      }`}
                    >
                      {completed && (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                    </span>
                    <span
                      className={`truncate text-sm font-medium ${
                        completed
                          ? 'text-on-surface-variant line-through'
                          : 'text-on-surface'
                      }`}
                    >
                      {row.label}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                      completed ? 'text-success' : 'text-on-surface-variant'
                    }`}
                  >
                    {row.doneCount}/{row.goal}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 border-t border-outline-variant pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface">
                <Flame
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{t('Rutin Mingguan', 'Weekly Streak')}</span>
              </span>
              <span className="shrink-0 text-xs text-on-surface-variant">
                <span className="font-mono font-bold tabular-nums text-on-surface">
                  {effectiveStreakDays}
                </span>{' '}
                {t('hari', 'days')}
              </span>
            </div>

            <div
              className="mt-3 grid grid-cols-7 gap-1"
              role="list"
              aria-label={t('Aktivitas belajar Senin sampai Minggu', 'Study activity Monday to Sunday')}
            >
              {weekDots.map((dot, dotIndex) => {
                const enDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
                const displayDay =
                  lang === 'en' ? (enDays[dotIndex] ?? dot.label) : dot.label;
                return (
                  <div
                    key={dot.dateKey}
                    role="listitem"
                    aria-label={`${displayDay}: ${dot.active ? t('Aktif belajar', 'Active') : t('Belum belajar', 'Not yet')}`}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                        dot.active
                          ? 'bg-primary text-on-primary'
                          : dot.isToday
                            ? 'border-2 border-primary bg-primary-container/40'
                            : dot.isFuture
                              ? 'border border-outline-variant bg-transparent'
                              : 'bg-surface-container-high'
                      }`}
                    >
                      {dot.active && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <span
                      className={`text-[11px] leading-none ${
                        dot.isToday
                          ? 'font-bold text-primary'
                          : dot.active
                            ? 'font-semibold text-on-surface'
                            : 'text-on-surface-variant'
                      }`}
                    >
                      {displayDay}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Kolom Kanan: 4 Latihan & Alat Inti + 1 Panel Lipat Alat Lainnya & Evaluasi */}
      <div className="min-w-0 space-y-6 lg:col-span-5">
        {/* BLOK 3: 4 Akses Inti (Kartu taktil terpisah dengan tonal icon well yang tenang) */}
        <section
          aria-label={t('Latihan dan Alat Inti', 'Core Study Tools')}
          className="w-full min-w-0 space-y-2.5"
        >
          <h2 className="px-0.5 font-display text-sm font-bold text-on-surface">
            {t('Latihan & Alat Inti', 'Core Practice & Tools')}
          </h2>

          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenParticleConjugation?.(targetLevel);
              }}
              className="m3-tactile utamago-elevated-card group flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/35"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container text-primary transition-transform group-hover:scale-105">
                <RefreshCw className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="mt-3 min-w-0">
                <p className="font-display text-sm font-bold leading-snug text-on-surface">
                  {t('Partikel & Konjugasi', 'Particles & Verbs')}
                </p>
                <p className="mt-0.5 text-xs font-normal leading-snug text-on-surface-variant">
                  {t('Latihan inti N5–N1', 'Core drills N5–N1')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                if (onOpenDokkai) {
                  onOpenDokkai();
                } else {
                  onNavigate('learn');
                }
              }}
              className="m3-tactile utamago-elevated-card group flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-left transition-all hover:-translate-y-0.5 hover:border-sky-500/40"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/12 text-sky-700 transition-transform group-hover:scale-105 dark:bg-sky-400/15 dark:text-sky-300">
                <BookOpen className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="mt-3 min-w-0">
                <p className="font-display text-sm font-bold leading-snug text-on-surface">
                  {t('Bacaan & Berita', 'Reading & News')}
                </p>
                <p className="mt-0.5 text-xs font-normal leading-snug text-on-surface-variant">
                  {t('Berita Jepang + Soal', 'Live News + Quiz')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenDictionary();
              }}
              className="m3-tactile utamago-elevated-card group flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-left transition-all hover:-translate-y-0.5 hover:border-success/40"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-success-container text-success transition-transform group-hover:scale-105">
                <Search className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="mt-3 min-w-0">
                <p className="font-display text-sm font-bold leading-snug text-on-surface">
                  {t('Kamus N5–N1', 'Dictionary')}
                </p>
                <p className="mt-0.5 text-xs font-normal leading-snug text-on-surface-variant">
                  {t('Arti & cara baca', 'Meanings & readings')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenChallenges();
              }}
              className="m3-tactile utamago-elevated-card group flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-left transition-all hover:-translate-y-0.5 hover:border-warning/40"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-warning-container text-warning transition-transform group-hover:scale-105">
                <Trophy className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="mt-3 min-w-0">
                <p className="font-display text-sm font-bold leading-snug text-on-surface">
                  {t('Arena Tantangan', 'Challenge Arena')}
                </p>
                <p className="mt-0.5 text-xs font-normal leading-snug text-on-surface-variant">
                  <span className="font-mono font-semibold tabular-nums text-on-surface">
                    {completedStagesCount}/{CHALLENGE_STAGES.length}
                  </span>{' '}
                  {t('babak · kuis cepat', 'stages · quick quiz')}
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* BLOK 3B: Hitung Mundur JLPT (ringkas, tidak mendorong CTA utama di layar pertama) */}
        <JlptCountdownCard
          variant="card"
          targetLevel={targetLevel}
          dailyMinutes={dailyMinutes}
          sessionPreference={jlptExamSession}
          onChangeSessionPreference={(next) =>
            onChangeJlptExamSession?.(next)
          }
        />

        {/* BLOK 4: Alat Bantu Praktis (Secara visual lebih tenang dari Latihan Inti) */}
        <section
          aria-label={t('Alat Bantu Praktis', 'Practical Study Tools')}
          className="w-full min-w-0 space-y-2"
        >
          <h2 className="px-0.5 font-display text-xs font-bold tracking-wide text-on-surface-variant">
            {t('Alat Bantu Praktis', 'Practical Study Tools')}
          </h2>

          <div className="divide-y divide-outline-variant/80 overflow-hidden rounded-2xl border border-outline-variant/80 bg-surface-container/45">
            {onOpenWritingStudio && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onOpenWritingStudio();
                }}
                className="m3-tactile group flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-container-low sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <PenTool
                    className="h-4 w-4 shrink-0 text-on-surface-variant transition-colors group-hover:text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-on-surface group-hover:text-primary">
                      {t('Latihan Menulis', 'Writing Studio')}
                    </p>
                    <p className="truncate text-xs font-normal text-on-surface-variant">
                      {t('Goresan Kanji & Kana', 'Kanji & Kana strokes')}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-on-surface-variant group-hover:text-primary"
                  aria-hidden="true"
                />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowDifficultView(true);
              }}
              className="m3-tactile group flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-container-low sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Bookmark
                  className="h-4 w-4 shrink-0 text-on-surface-variant transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-on-surface group-hover:text-primary">
                    {t('Tersimpan & Perlu Diulang', 'Saved & Review')}
                  </p>
                  <p className="truncate text-xs font-normal text-on-surface-variant">
                    {combinedReviewCount > 0 ? (
                      <>
                        <span className="font-mono font-semibold tabular-nums text-on-surface">
                          {combinedReviewCount}
                        </span>{' '}
                        {t('materi & kata disimpan', 'saved & missed items')}
                      </>
                    ) : (
                      t('Kumpulan kata & materi disimpan', 'Saved words & notes')
                    )}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-on-surface-variant group-hover:text-primary"
                aria-hidden="true"
              />
            </button>

            {onOpenWorkInterview && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onOpenWorkInterview();
                }}
                className="m3-tactile group flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-container-low sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Briefcase
                    className="h-4 w-4 shrink-0 text-on-surface-variant transition-colors group-hover:text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-on-surface group-hover:text-primary">
                      {t('Bahasa Kerja & Wawancara', 'Japan Work & Interview')}
                    </p>
                    <p className="truncate text-xs font-normal text-on-surface-variant">
                      {t(
                        'Perkenalan · Mensetsu · Tempat Kerja · CV & KK',
                        'Intro · Interview Q&A · Workplace · CV & KK',
                      )}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-on-surface-variant group-hover:text-primary"
                  aria-hidden="true"
                />
              </button>
            )}

            {onOpenNumberHelper && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onOpenNumberHelper();
                }}
                className="m3-tactile group flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-container-low sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Coins
                    className="h-4 w-4 shrink-0 text-on-surface-variant transition-colors group-hover:text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-on-surface group-hover:text-primary">
                      {t('Angka, Jam, Tanggal & Yen', 'Numbers, Time, Date & Yen')}
                    </p>
                    <p className="truncate text-xs font-normal text-on-surface-variant">
                      {t(
                        'Konverter harga ¥, jam, tanggal + suara',
                        'Convert ¥ prices, times & dates with audio',
                      )}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-on-surface-variant group-hover:text-primary"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        </section>

        {/* BLOK 5: Evaluasi & Rekomendasi Fokus JLPT (khusus diagnostik kelemahan) */}
        {weaknessReport && onExecuteWeaknessAction && (
          <section
            aria-label={t('Evaluasi dan Fokus JLPT', 'JLPT Evaluation and Focus')}
            className="w-full min-w-0 overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
          >
            <button
              type="button"
              aria-expanded={insightsOpen}
              onClick={() => {
                vibrateTap();
                setInsightsOpen((prev) => !prev);
              }}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface sm:px-5"
            >
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-on-surface">
                  {t('Evaluasi & Fokus JLPT', 'JLPT Focus & Evaluation')}
                </p>
                <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                  {activeWeaknessCount > 0
                    ? t(
                        `${Math.min(activeWeaknessCount, 3)} saran fokus latihan berdasarkan progresmu`,
                        `${Math.min(activeWeaknessCount, 3)} focus recommendations from your progress`,
                      )
                    : t(
                        'Ringkasan kekuatan & area yang perlu ditingkatkan',
                        'Summary of strengths & areas to improve',
                      )}
                </p>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-on-surface-variant transition-transform duration-200 ${
                  insightsOpen ? 'rotate-180 text-primary' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {insightsOpen && (
              <div className="border-t border-outline-variant px-4 py-4 sm:px-5">
                <WeaknessDetectorCard
                  embedded
                  report={weaknessReport}
                  onExecuteAction={onExecuteWeaknessAction}
                />
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
