import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCheck,
  Flame,
  Layers,
  PenTool,
  Play,
  RotateCcw,
  Search,
  Trophy,
  Volume2,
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
import {
  isJapaneseSpeechSupported,
  resolveAnkiCardSpeechText,
  speakJapanese,
} from '../utils/japaneseSpeech';
import type { ComputedTryOutReport } from '../utils/jlptReport';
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
import type { EquivalentJlptEstimate } from '../utils/tryOutAnalytics';
import type {
  JlptWeaknessReport,
  WeaknessActionTarget,
} from '../utils/weaknessDetector';
import type { JlptExamSessionPreference } from '../utils/jlptCountdown';
import {
  getDaysSinceLastStudy,
  getTopWrongItems,
  shouldOfferFiveMinuteReturn,
  type BeginnerProgressObject,
  type ChapterPathRecommendation,
} from '../utils/beginnerProgress';
import type { AppTab } from './AppShellNav';
import { ChallengeArenaView } from './ChallengeArenaView';
import { HomeGreetingCard } from './HomeGreetingCard';
import { JlptCountdownCard } from './JlptCountdownCard';
import { WeaknessDetectorCard } from './WeaknessDetectorCard';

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
  ankiSrs?: AnkiSrsMap;
  againIds?: string[];
  bunpouN5Items?: BunpouN2Item[];
  bunpouN4Items?: BunpouN2Item[];
  bunpouN3Items?: BunpouN2Item[];
  bunpouN2Items?: BunpouN2Item[];
  bunpouN1Items?: BunpouN2Item[];
  showChallengesView: boolean;
  dailyDrillDoneToday?: boolean;
  weaknessReport?: JlptWeaknessReport;
  onExecuteWeaknessAction?: (action: WeaknessActionTarget) => void;
  onOpenWritingStudio?: () => void;
  onOpenChallenges: () => void;
  onCloseChallenges: () => void;
  onOpenTryOut: () => void;
  onOpenDictionary: () => void;
  onStartDifficultDrill: () => void;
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
  completedPacketCount,
  latestReport,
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
  ankiSrs = {},
  againIds = [],
  bunpouN5Items = [],
  bunpouN4Items = [],
  bunpouN3Items = [],
  bunpouN2Items = [],
  bunpouN1Items = [],
  showChallengesView,
  dailyDrillDoneToday = false,
  weaknessReport,
  onExecuteWeaknessAction,
  onOpenWritingStudio,
  onOpenChallenges,
  onCloseChallenges,
  onOpenTryOut,
  onOpenDictionary,
  onStartDifficultDrill,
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
  const speechSupported = useMemo(() => isJapaneseSpeechSupported(), []);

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
  const topWrongItems = useMemo(
    () => (beginnerProgress ? getTopWrongItems(beginnerProgress, 3) : []),
    [beginnerProgress],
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
      <ChallengeArenaView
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
      />
    );
  }

  if (showDifficultView) {
    return (
      <div className="mx-auto w-full max-w-[480px] space-y-4 px-4 lg:max-w-4xl lg:px-8">
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowDifficultView(false);
              }}
              className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface-container-low px-3.5 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t('Kembali', 'Back')}</span>
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold tracking-tight text-on-surface">
                {t('Kata Sulit', 'Difficult Words')}
              </h2>
              <p className="text-[13px] text-on-surface-variant">
                <span className="font-mono tabular-nums">
                  {difficultCards.length}
                </span>{' '}
                {t('kartu perlu perhatian ekstra', 'cards need extra review')}
              </p>
            </div>
          </div>
        </div>

        {difficultCards.length === 0 ? (
          <section
            aria-label={t('Daftar Kata Sulit Kosong', 'Empty Difficult Words List')}
            className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 text-center"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-primary">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-on-surface">
              {t('Belum ada kata sulit', 'No difficult words yet')}
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-on-surface-variant">
              {t(
                'Kartu yang kamu tandai "Ulangi" di Anki atau disimpan di Kamus akan muncul di sini.',
                'Cards marked "Again" in Anki or bookmarked in the Dictionary appear here.',
              )}
            </p>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setShowDifficultView(false);
                  onNavigate('anki');
                }}
                className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center rounded-2xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
              >
                {t('Mulai Latihan Anki', 'Start Anki Practice')}
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onOpenDictionary();
                }}
                className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-outline bg-surface px-4 py-2.5 text-sm font-bold text-on-surface hover:bg-surface-container"
              >
                <Search className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{t('Cari & Tandai di Kamus', 'Search & Bookmark in Dictionary')}</span>
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onStartDifficultDrill();
              }}
              className="m3-tactile flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-on-primary hover:bg-primary-hover"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>
                {t(
                  `Mulai Drill Kata Sulit (${Math.min(difficultCards.length, 15)} kartu)`,
                  `Start Difficult Words Drill (${Math.min(difficultCards.length, 15)} cards)`,
                )}
              </span>
            </button>

            <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
              {difficultCards.slice(0, 30).map(({ card, lapses }) => (
                <div
                  key={card.id}
                  className="flex items-start justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-display text-base font-bold text-on-surface break-words">
                        {card.word}
                      </span>
                      {card.furigana && card.furigana !== card.word && (
                        <span className="text-[13px] text-on-surface-variant">
                          {card.furigana}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-on-surface-variant break-words">
                      {card.meaning}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      <span className="font-mono font-semibold text-primary">
                        {card.jlptLevel ?? 'JLPT'}
                      </span>{' '}
                      · {t('diulang', 'repeated')}{' '}
                      <span className="font-mono tabular-nums">{lapses}x</span>
                    </p>
                  </div>

                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        speakJapanese(resolveAnkiCardSpeechText(card));
                      }}
                      aria-label={t(
                        `Dengarkan pelafalan ${card.word}`,
                        `Listen to pronunciation of ${card.word}`,
                      )}
                      className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary hover:opacity-90"
                    >
                      <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowDifficultView(false);
                onNavigate('anki');
              }}
              className="m3-tactile flex min-h-[44px] w-full items-center justify-center rounded-2xl border border-outline bg-surface-container-low px-5 py-2.5 text-sm font-bold text-on-surface hover:bg-surface-container"
            >
              {t('Buka Deck Anki Reguler', 'Open Regular Anki Decks')}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[480px] space-y-4 px-4 lg:grid lg:max-w-5xl lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0 lg:px-8">
      <div className="min-w-0 space-y-4 lg:col-span-7">
      {/* 2. Kartu Sapaan Ringkas + Maskot Interaktif + Bubble Dialog + Progres XP */}
      <HomeGreetingCard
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

      {/* 2b. Tawaran kembali belajar 5 menit jika >= 2 hari tidak aktif */}
      {showFiveMinuteOffer && (
        <section
          aria-label="Kembali belajar ringan"
          className="w-full min-w-0 rounded-2xl border border-primary/30 bg-primary-container/35 p-4"
        >
          <p className="text-xs font-bold text-primary">
            Sudah {daysInactive} hari tidak belajar
          </p>
          <h3 className="mt-0.5 font-display text-base font-bold text-on-surface">
            Pemanasan singkat dulu biar ringan?
          </h3>
          <p className="mt-1 text-[13px] leading-snug text-on-surface-variant">
            Cukup 5 soal cepat untuk mengembalikan ritme belajarmu hari ini.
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
            className="m3-tactile mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
          >
            <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
            <span>Mulai 5 menit saja</span>
          </button>
        </section>
      )}

      {/* 3. Satu Kartu Fokus Utama: "Langkah Berikutnya" */}
      <section
        aria-label={t('Aksi Utama Hari Ini', "Today's Main Action")}
        className="w-full min-w-0 rounded-2xl border border-primary/25 bg-surface-container-low p-4 shadow-xs sm:p-5"
      >
        <p className="text-xs font-bold text-primary">
          {t(`Langkah Berikutnya · Target ${targetLevel}`, `Next Step · Target ${targetLevel}`)}
        </p>
        <h3 className="mt-1 font-display text-lg font-extrabold leading-snug text-on-surface sm:text-xl">
          {chapterRecommendation
            ? chapterRecommendation.ctaLabel.replace(/^Lanjutkan:\s*/i, '')
            : continueLearning.title}
        </h3>
        <p className="mt-0.5 text-xs text-on-surface-variant">
          {chapterRecommendation
            ? t(
                'Kanji → Kosakata → Bunpou → Mini Kuis',
                'Kanji → Vocab → Grammar → Mini Quiz',
              )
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
          className="m3-tactile mt-4 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-primary px-5 py-3 text-[15px] font-bold text-on-primary shadow-xs hover:bg-primary-hover"
        >
          <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
          <span className="truncate">
            {chapterRecommendation
              ? chapterRecommendation.ctaLabel
              : t(`Mulai Belajar ${targetLevel}`, `Start Learning ${targetLevel}`)}
          </span>
        </button>

        {dueAnkiCount > 0 && (
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onNavigate('anki');
            }}
            className="mt-3 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-left transition-colors hover:border-primary/50"
          >
            <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-on-surface">
              <Layers className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">
                {t(
                  `${dueAnkiCount} kartu Anki siap diulang hari ini`,
                  `${dueAnkiCount} Anki cards due today`,
                )}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-primary">
              <span>{t('Buka Anki', 'Review')}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        )}
      </section>

      {/* 4. Target Hari Ini (kanji baru, kata baru, review Anki) + Streak */}
      <section
        aria-label="Checklist hari ini dan streak"
        className="w-full min-w-0 space-y-3.5 rounded-2xl border border-outline-variant bg-surface-container-low p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-on-surface">
            {t('Target Hari Ini', "Today's Goal")}
          </h3>
          <span className="shrink-0 font-mono text-xs font-semibold text-primary tabular-nums">
            {[
              todayKanjiCount >= targetHarian,
              todayKataCount >= targetHarian,
              todayReviewCount >= targetHarian,
            ].filter(Boolean).length}
            /3 {t('selesai', 'done')}
          </span>
        </div>

        <div className="space-y-2" role="list" aria-label="Checklist belajar hari ini">
          {[
            {
              id: 'kanji',
              label: 'Kanji baru',
              doneCount: todayKanjiCount,
              goal: targetHarian,
              onTap: () => {
                if (onContinueRecommendedPath) onContinueRecommendedPath();
                else onNavigate('learn');
              },
            },
            {
              id: 'kata',
              label: 'Kata baru',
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
                  ? `Review Anki (${dueAnkiCount} jatuh tempo)`
                  : 'Review Anki',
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
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-left transition-colors hover:border-outline"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      completed
                        ? 'border-success bg-success text-white'
                        : 'border-outline bg-transparent'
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
                    completed ? 'text-success' : 'text-primary'
                  }`}
                >
                  {row.doneCount}/{row.goal}
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-outline-variant pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-on-surface">
              <Flame
                className="h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{t('Streak', 'Streak')}</span>
            </span>
            <span className="shrink-0 text-[13px] text-[#4b4b53] dark:text-[#b4b4c0]">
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
                  className={`text-xs leading-none ${
                    dot.isToday
                      ? 'font-bold text-primary'
                      : dot.active
                        ? 'font-semibold text-on-surface'
                        : 'text-[#4b4b53] dark:text-[#b4b4c0]'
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

      {/* 4c. Perlu diulang (3 item paling sering salah di Mini Kuis) */}
      {topWrongItems.length > 0 && (
        <section
          aria-label="Perlu diulang"
          className="w-full min-w-0 space-y-2.5 rounded-2xl border border-outline-variant bg-surface-container-low p-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-on-surface">
              Perlu diulang
            </h3>
            <span className="text-xs text-on-surface-variant">
              Paling sering salah
            </span>
          </div>
          <ul className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface">
            {topWrongItems.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-kanji text-sm font-bold text-on-surface">
                    {item.label}
                  </p>
                  <p className="truncate text-xs text-on-surface-variant">
                    {item.sublabel}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-primary">
                  {item.jumlahSalah}x salah
                </span>
              </li>
            ))}
          </ul>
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
            className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
          >
            Ulangi di Materi
          </button>
        </section>
      )}

      {/* 5b. Detektor Kelemahan JLPT & Rekomendasi Latihan Otomatis */}
      {weaknessReport && onExecuteWeaknessAction && (
        <WeaknessDetectorCard
          report={weaknessReport}
          onExecuteAction={onExecuteWeaknessAction}
        />
      )}
      </div>

      <div className="min-w-0 space-y-5 lg:col-span-5">
      {/* 5. Alat Belajar Utama (2x2 rapi tanpa duplikasi tombol Lanjutkan) */}
      <section
        aria-label={t('Alat Belajar', 'Study Tools')}
        className="w-full min-w-0 space-y-2.5"
      >
        <h3 className="px-0.5 text-sm font-bold text-on-surface">
          {t('Alat Belajar', 'Study Tools')}
        </h3>

        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onNavigate('learn');
            }}
            className="m3-tactile flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 text-left transition-colors hover:border-primary/50"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
              <BookOpen className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="mt-2.5 min-w-0">
              <p className="font-display text-sm font-bold leading-snug text-on-surface">
                {t('Materi Belajar', 'Study Notes')}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-on-surface-variant">
                {t('Kanji, Kosakata & Bunpou per bab', 'Kanji, Vocab & Grammar chapters')}
              </p>
            </div>
          </button>

          {onOpenWritingStudio ? (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenWritingStudio();
              }}
              className="m3-tactile flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 text-left transition-colors hover:border-primary/50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
                <PenTool className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="mt-2.5 min-w-0">
                <p className="font-display text-sm font-bold leading-snug text-on-surface">
                  {t('Latihan Menulis', 'Writing Studio')}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-on-surface-variant">
                  {t('Urutan goresan Kanji & Kana', 'Stroke order for Kanji & Kana')}
                </p>
              </div>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onOpenDictionary();
            }}
            className="m3-tactile flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 text-left transition-colors hover:border-primary/50"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
              <Search className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="mt-2.5 min-w-0">
              <p className="font-display text-sm font-bold leading-snug text-on-surface">
                {t('Kamus N5–N1', 'Dictionary N5–N1')}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-on-surface-variant">
                {t('Cari arti & cara baca kata', 'Look up meanings & readings')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setShowDifficultView(true);
            }}
            className="m3-tactile flex min-h-[112px] w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 text-left transition-colors hover:border-primary/50"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
              <RotateCcw className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="mt-2.5 min-w-0">
              <p className="font-display text-sm font-bold leading-snug text-on-surface">
                {t('Kata Sulit', 'Difficult Words')}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-on-surface-variant">
                {difficultCards.length > 0 ? (
                  <>
                    <span className="font-mono font-semibold tabular-nums text-on-surface">
                      {difficultCards.length}
                    </span>{' '}
                    {t('kata perlu diulang', 'words to review')}
                  </>
                ) : (
                  t('Kumpulan kata yang sering lupa', 'Words you often forget')
                )}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 6. Latihan & Simulasi Ujian (Daftar ringkas & jelas) */}
      <section
        aria-label={t('Uji Kemampuan', 'Test Your Skills')}
        className="w-full min-w-0 space-y-2.5"
      >
        <h3 className="px-0.5 text-sm font-bold text-on-surface">
          {t('Uji Kemampuan', 'Test Your Skills')}
        </h3>

        <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onOpenChallenges();
            }}
            className="m3-tactile group flex min-h-[64px] w-full min-w-0 items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-primary">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-on-surface">
                  {t('Arena Tantangan', 'Challenge Arena')}
                </p>
                <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                  <span className="font-mono tabular-nums">
                    {completedStagesCount}/{CHALLENGE_STAGES.length}
                  </span>{' '}
                  {t('stage · Kuis cepat, Blitz & Survival', 'stages · Quick quiz, Blitz & Survival')}
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4.5 w-4.5 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onOpenTryOut();
            }}
            className="m3-tactile group flex min-h-[64px] w-full min-w-0 items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-primary">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-on-surface">
                  Try Out JLPT
                </p>
                <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                  {latestReport ? (
                    <>
                      {t('Skor terakhir', 'Latest score')}{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {latestReport.average}%
                      </span>
                    </>
                  ) : completedPacketCount > 0 ? (
                    <>
                      <span className="font-mono font-semibold tabular-nums">
                        {completedPacketCount}/3
                      </span>{' '}
                      {t('bagian selesai', 'parts done')}
                    </>
                  ) : (
                    t('Simulasi ujian N3, N2 & N1', 'N3, N2 & N1 mock exams')
                  )}
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4.5 w-4.5 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      {/* 7. Hitung Mundur Ujian JLPT */}
      <JlptCountdownCard
        targetLevel={targetLevel}
        dailyMinutes={dailyMinutes}
        sessionPreference={jlptExamSession}
        onChangeSessionPreference={(next) => onChangeJlptExamSession?.(next)}
      />
      </div>
    </div>
  );
}
