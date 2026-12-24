/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  DesktopNavigationRail,
  MobileBottomNav,
  MobileTopAppBar,
  type AppTab,
} from './components/AppShellNav';
import { ConfirmDialog } from './components/ConfirmDialog';
import { HomeScreen } from './components/HomeScreen';
import type { ExternalLessonTarget } from './components/LearnScreen';
import { AppUpdatePopup } from './components/AppUpdatePopup';
import { OfflineStatusBanner } from './components/OfflineStatusBanner';
import type { ReportTab } from './components/ReportAndSimSection';
import {
  AnkiDeckSkeleton,
  ModalLoadingFallback,
  ScreenSectionSkeleton,
  TryOutSectionSkeleton,
} from './components/SkeletonLoaders';
import type { LegalModalTab } from './utils/appLegal';
import {
  BEGINNER_PROGRESS_STORAGE_KEY,
  completeBeginnerOnboarding,
  countChapterLearnedItems,
  DAILY_TARGET_OPTIONS,
  loadBeginnerProgress,
  markBeginnerItemStatus,
  recordBeginnerAnkiReview,
  resetBeginnerProgressMemoryCache,
  resolveChapterPathRecommendation,
  setBeginnerLevel,
  setBeginnerModeMahir,
  setBeginnerTargetHarian,
  skipBeginnerOnboarding,
  subscribeBeginnerProgress,
  type BeginnerProgressObject,
  type DailyTargetTier,
} from './utils/beginnerProgress';
import {
  loadKanjiAnkiQueue,
  subscribeKanjiAnkiQueue,
  type KanjiAnkiQueueStore,
} from './utils/kanjiAnkiQueue';
import {
  chunkKanjiIntoChapters,
  getCachedKanjiLevel,
  loadKanjiLevel,
  makeKanjiLessonId,
  type KanjiEntry,
} from './utils/kanjiData';
import {
  loadKosakataAnkiQueue,
  subscribeKosakataAnkiQueue,
  type KosakataAnkiQueueStore,
} from './utils/kosakataAnkiQueue';
import {
  chunkKosakataIntoChapters,
  getCachedKosakataLevel,
  loadKosakataLevel,
  makeKosakataLessonId,
  type KosakataEntry,
} from './utils/kosakataData';
import {
  loadMateriLevel,
  loadMateriTab,
  saveMateriLevel,
  saveMateriTab,
  type MateriTab,
} from './utils/materiPrefs';
import {
  buildAppUrlSearch,
  parseAppUrlRoute,
  resolveDocumentTitle,
  type AppUrlRoute,
} from './utils/urlRouting';
import { useGlobalModalScrollLock } from './hooks/useGlobalModalScrollLock';
import {
  analyzeJlptWeaknessesCore,
  type WeaknessActionTarget,
} from './utils/weaknessDetectorCore';
import type { WritingPracticeMode } from './utils/writingPractice';
import {
  CHALLENGE_STAGES,
  type ChallengeStage,
} from './data/challengeLevels';
import type { JlptLevel } from './data/utamagoContent';
import { useGlobalModalFocusTrap } from './hooks/useGlobalModalFocusTrap';
import { useTextScaleEffect } from './hooks/useTextScale';
import { useThemeMode } from './hooks/useThemeMode';
import type {
  AuthenticatedUserProfile,
  UserProgressSummary,
} from './services/accountAuth';
import {
  clearPendingAnkiWritesLazy as clearPendingAnkiWrites,
  deleteAnkiCardFromFirestoreLazy as deleteAnkiCardFromFirestore,
  FIREBASE_ADMIN_TOKEN,
  flushPendingAnkiWritesLazy as flushPendingAnkiWrites,
  initAccountAuthLazy as initAccountAuth,
  loadFoundationsProgressFromFirestoreLazy as loadFoundationsProgressFromFirestore,
  loadUserAnkiWithMergeLazy,
  logoutAccountLazy as logoutAccount,
  logoutAdminInboxLazy as logoutAdminInbox,
  resetDeckProgressInFirestoreLazy as resetDeckProgressInFirestore,
  saveAnkiDeckStateToFirestoreLazy as saveAnkiDeckStateToFirestore,
  saveAnkiReviewToFirestoreLazy as saveAnkiReviewToFirestore,
  saveFoundationsProgressToFirestoreLazy as saveFoundationsProgressToFirestore,
  syncUserProfileToFirestoreLazy as syncUserProfileToFirestore,
} from './services/firebaseLazyBridge';
import {
  hasAnyFoundationsProgress,
  loadFoundationsProgress,
  mergeFoundationsProgress,
  saveFoundationsProgress,
  subscribeFoundationsProgress,
} from './utils/foundationsProgress';
import { readCachedAnkiDeck, writeCachedAnkiDeck } from './utils/ankiCache';
import {
  ALL_ANKI_DECK_IDS,
  applyAnkiCardReview,
  computeDeckStatistics,
  createEmptyDeckDailyProgress,
  getDefaultDeckSettings,
  getEffectiveDeckSettings,
  getOrResetDeckDailyProgress,
  sanitizeDeckSettings,
  selectCardsForDeck,
  type AnkiDeckDailyProgress,
  type AnkiDeckSettings,
  type AnkiStudySession,
} from './utils/ankiEngine';
import {
  ANKI_N1_DECK_URL,
  ANKI_N2_DECK_URL,
  ANKI_N3_DECK_URL,
  ANKI_N4_DECK_URL,
  ANKI_N5_DECK_URL,
  INITIAL_ANKI_N1_SEED,
  INITIAL_ANKI_N2_SEED,
  INITIAL_ANKI_N3_SEED,
  INITIAL_ANKI_N4_SEED,
  INITIAL_ANKI_N5_SEED,
  parseAnkiTxtDeck,
  type AnkiCard,
  type AnkiDeckId,
  type AnkiRating,
} from './utils/ankiParser';
import {
  ANKI_RATING_XP,
  resolveCardState,
  suspendAnkiCard,
  unsuspendAnkiCard,
} from './utils/ankiSrs';
import {
  ankiCardToBunpouItem,
  BUNPOU_N1_TEXT_URL,
  BUNPOU_N2_TEXT_URL,
  BUNPOU_N3_TEXT_URL,
  BUNPOU_N4_TEXT_URL,
  BUNPOU_N5_TEXT_URL,
  bunpouItemToAnkiCard,
  INITIAL_BUNPOU_N1_SEED,
  INITIAL_BUNPOU_N2_SEED,
  INITIAL_BUNPOU_N3_SEED,
  INITIAL_BUNPOU_N4_SEED,
  INITIAL_BUNPOU_N5_SEED,
  parseBunpouN1Deck,
  parseBunpouN2Deck,
  parseBunpouN3Deck,
  parseBunpouN4Deck,
  parseBunpouN5Deck,
  type BunpouN2Item,
} from './utils/bunpouN2Parser';
import { attachGlobalHapticsListener } from './utils/haptics';
import { getDifficultAnkiCards } from './utils/homeSummary';
import type { ComputedTryOutReport } from './utils/jlptReport';
import {
  clearLastVisitedStudy,
  type LastVisitedStudy,
} from './utils/lastVisitedStudy';
import {
  getLevelProgress,
  getTotalStarsEarned,
  isStageUnlocked,
  JLPT_LEVELS_ASC,
  type ChallengeEvaluation,
  type CompletedLevelRecord,
  type LearnerGender,
} from './utils/levelProgression';
import {
  estimateEquivalentJlptLevelWithForms,
  hasAnySubmittedTryOutPackets,
  type TryOutFormsResolver,
} from './utils/tryOutAnalyticsCore';
import {
  getNotificationAdapter,
  shouldFireReminderNow,
} from './utils/notifications';
import {
  clearAllAppStorage,
  clearDeletedAccountLocalData,
  createDefaultAppState,
  createDefaultPacketState,
  EMPTY_FLAGGED_BY_PART,
  EMPTY_TIMERS_BY_PART,
  getPacketState,
  isValidTab,
  loadUnifiedAppState,
  saveUnifiedAppState,
  type OnboardingSettings,
  type StoredAppTab,
  type StoredTryOutPacketState,
  type TextScale,
  type UtamagoAppStateV2,
} from './utils/storage';
import {
  EMPTY_ACTIVITY_LOG,
  getDailyStreak,
  getLocalDateKey,
  recordStudyActivity,
} from './utils/studyAnalytics';
import {
  getTryOutPacketParts,
  toggleTryOutPartCompletion,
  TRYOUT_N2_PACKETS,
  type TryOutLevelOption,
  type TryOutPacketPartId,
} from './utils/tryOutPacket';

const preloadReportAndSimSection = () =>
  import('./components/ReportAndSimSection');
const preloadAnkiN5Section = () => import('./components/AnkiN5Section');
const preloadLearnScreen = () => import('./components/LearnScreen');
const preloadProfileScreen = () => import('./components/ProfileScreen');
const preloadAdminDashboardScreen = () =>
  import('./components/AdminDashboardScreen');

const LazyReportAndSimSection = lazy(() =>
  preloadReportAndSimSection().then((m) => ({
    default: m.ReportAndSimSection,
  })),
);
const LazyAnkiN5Section = lazy(() =>
  preloadAnkiN5Section().then((m) => ({
    default: m.AnkiN5Section,
  })),
);
const LazyLearnScreen = lazy(() =>
  preloadLearnScreen().then((m) => ({
    default: m.LearnScreen,
  })),
);
const LazyProfileScreen = lazy(() =>
  preloadProfileScreen().then((m) => ({
    default: m.ProfileScreen,
  })),
);
const LazyAdminDashboardScreen = lazy(() =>
  preloadAdminDashboardScreen().then((m) => ({
    default: m.AdminDashboardScreen,
  })),
);
const LazyAdminLoginModal = lazy(() =>
  import('./components/AdminLoginModal').then((m) => ({
    default: m.AdminLoginModal,
  })),
);
const LazyBeginnerHelpModal = lazy(() =>
  import('./components/BeginnerHelpModal').then((m) => ({
    default: m.BeginnerHelpModal,
  })),
);
const LazyBeginnerOnboardingModal = lazy(() =>
  import('./components/BeginnerOnboardingModal').then((m) => ({
    default: m.BeginnerOnboardingModal,
  })),
);
const LazyBetaFeedbackModal = lazy(() =>
  import('./components/BetaFeedbackModal').then((m) => ({
    default: m.BetaFeedbackModal,
  })),
);
const LazyChallengeRunnerModal = lazy(() =>
  import('./components/ChallengeRunnerModal').then((m) => ({
    default: m.ChallengeRunnerModal,
  })),
);
const LazyDeleteAccountModal = lazy(() =>
  import('./components/DeleteAccountModal').then((m) => ({
    default: m.DeleteAccountModal,
  })),
);
const LazyDifficultDrillModal = lazy(() =>
  import('./components/DifficultDrillModal').then((m) => ({
    default: m.DifficultDrillModal,
  })),
);
const LazyLegalPrivacyModal = lazy(() =>
  import('./components/LegalPrivacyModal').then((m) => ({
    default: m.LegalPrivacyModal,
  })),
);
const LazyLoginScreen = lazy(() =>
  import('./components/LoginScreen').then((m) => ({
    default: m.LoginScreen,
  })),
);
const LazyOnboardingFlow = lazy(() =>
  import('./components/OnboardingFlow').then((m) => ({
    default: m.OnboardingFlow,
  })),
);
const LazySettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({
    default: m.SettingsModal,
  })),
);
const LazyVocabDictionaryModal = lazy(() =>
  import('./components/VocabDictionaryModal').then((m) => ({
    default: m.VocabDictionaryModal,
  })),
);
const LazyWritingStudioModal = lazy(() =>
  import('./components/WritingStudioModal').then((m) => ({
    default: m.WritingStudioModal,
  })),
);

const DECK_CACHE_VERSION = '2026-11-24-v8';
const AUDIO_KEEPALIVE_STORAGE_KEY = 'utamago_catbox_keepalive_at';
const AUDIO_KEEPALIVE_INTERVAL_MS = 25 * 24 * 60 * 60 * 1000;

function resolveInitialRoute(storedLastTab: StoredAppTab): {
  tab: StoredAppTab;
  homeView: 'challenges' | null;
} {
  if (typeof window === 'undefined') {
    return { tab: storedLastTab, homeView: null };
  }
  const parsed = parseAppUrlRoute(window.location.search);
  if (parsed.sub) {
    saveMateriTab(parsed.sub);
  }
  if (parsed.level) {
    saveMateriLevel(parsed.level);
  }
  const tab =
    parsed.tab && isValidTab(parsed.tab) ? parsed.tab : storedLastTab;
  const homeView =
    tab === 'home' && parsed.view === 'challenges' ? 'challenges' : null;
  return { tab, homeView };
}

function isAutostartMode(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

const PREVIEW_PROFILE: AuthenticatedUserProfile = {
  uid: 'utamago-preview',
  username: 'pelajar_jlpt',
  email: 'pelajar@utamago.app',
  name: 'Pelajar UtamaGo',
  gender: 'cowok',
  selfAssessedLevel: 'N2',
  targetLevel: 'N1',
  dailyMinutes: 30,
  onboardingCompleted: true,
};

const GUEST_PROFILE: AuthenticatedUserProfile = {
  uid: 'utamago-guest',
  username: 'tamu',
  email: '',
  name: 'Pelajar UtamaGo',
  gender: 'cowok',
  selfAssessedLevel: 'N5',
  targetLevel: 'N5',
  dailyMinutes: 15,
  onboardingCompleted: true,
};

function isLocalOnlyUid(uid: string | null | undefined): boolean {
  return !uid || uid === PREVIEW_PROFILE.uid || uid === GUEST_PROFILE.uid;
}

const CACHED_PROFILE_STORAGE_KEY = 'utamago_cached_profile_v1';

function loadCachedAuthProfile(): AuthenticatedUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHED_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthenticatedUserProfile>;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      isLocalOnlyUid(parsed.uid)
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      username: typeof parsed.username === 'string' ? parsed.username : 'pelajar',
      email: '',
      name: typeof parsed.name === 'string' ? parsed.name : '',
      gender: parsed.gender === 'cewek' ? 'cewek' : 'cowok',
      selfAssessedLevel:
        parsed.selfAssessedLevel &&
        ['N5', 'N4', 'N3', 'N2', 'N1'].includes(parsed.selfAssessedLevel)
          ? parsed.selfAssessedLevel
          : 'N5',
      targetLevel:
        parsed.targetLevel &&
        ['N5', 'N4', 'N3', 'N2', 'N1'].includes(parsed.targetLevel)
          ? parsed.targetLevel
          : 'N5',
      dailyMinutes:
        typeof parsed.dailyMinutes === 'number' && parsed.dailyMinutes > 0
          ? parsed.dailyMinutes
          : 20,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
    };
  } catch {
    return null;
  }
}

function saveCachedAuthProfile(profile: AuthenticatedUserProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!profile || isLocalOnlyUid(profile.uid)) {
      window.localStorage.removeItem(CACHED_PROFILE_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      CACHED_PROFILE_STORAGE_KEY,
      JSON.stringify({
        uid: profile.uid,
        username: profile.username,
        name: profile.name,
        gender: profile.gender,
        selfAssessedLevel: profile.selfAssessedLevel,
        targetLevel: profile.targetLevel,
        dailyMinutes: profile.dailyMinutes,
        onboardingCompleted: profile.onboardingCompleted,
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function resolveInitialInstantProfile(
  autostart: boolean,
): AuthenticatedUserProfile | null {
  if (autostart) return PREVIEW_PROFILE;
  const cached = loadCachedAuthProfile();
  if (cached) return cached;
  const localBeginner = loadBeginnerProgress();
  if (localBeginner.onboardingCompleted) {
    return {
      ...GUEST_PROFILE,
      selfAssessedLevel: localBeginner.level,
      targetLevel: localBeginner.level,
      dailyMinutes:
        DAILY_TARGET_OPTIONS.find(
          (opt) => opt.value === localBeginner.targetHarian,
        )?.estMinutes ?? 15,
    };
  }
  return null;
}

export default function App() {
  useGlobalModalFocusTrap();
  useGlobalModalScrollLock();
  const { themeMode, isDark, setThemeMode, toggleDarkLight } = useThemeMode();
  const autostartMode = useMemo(() => isAutostartMode(), []);

  const n5SeedCards = useMemo(() => parseAnkiTxtDeck(INITIAL_ANKI_N5_SEED), []);
  const n4SeedCards = useMemo(() => parseAnkiTxtDeck(INITIAL_ANKI_N4_SEED), []);
  const n3SeedCards = useMemo(() => parseAnkiTxtDeck(INITIAL_ANKI_N3_SEED), []);
  const n2SeedCards = useMemo(() => parseAnkiTxtDeck(INITIAL_ANKI_N2_SEED), []);
  const n1SeedCards = useMemo(() => parseAnkiTxtDeck(INITIAL_ANKI_N1_SEED), []);
  const bunpouN5SeedItems = useMemo(
    () => parseBunpouN5Deck(INITIAL_BUNPOU_N5_SEED),
    [],
  );
  const bunpouN4SeedItems = useMemo(
    () => parseBunpouN4Deck(INITIAL_BUNPOU_N4_SEED),
    [],
  );
  const bunpouN3SeedItems = useMemo(
    () => parseBunpouN3Deck(INITIAL_BUNPOU_N3_SEED),
    [],
  );
  const bunpouN2SeedItems = useMemo(
    () => parseBunpouN2Deck(INITIAL_BUNPOU_N2_SEED),
    [],
  );
  const bunpouN1SeedItems = useMemo(
    () => parseBunpouN1Deck(INITIAL_BUNPOU_N1_SEED),
    [],
  );

  const [n5Cards, setN5Cards] = useState<AnkiCard[]>(n5SeedCards);
  const [n4Cards, setN4Cards] = useState<AnkiCard[]>(n4SeedCards);
  const [n3Cards, setN3Cards] = useState<AnkiCard[]>(n3SeedCards);
  const [n2Cards, setN2Cards] = useState<AnkiCard[]>(n2SeedCards);
  const [n1Cards, setN1Cards] = useState<AnkiCard[]>(n1SeedCards);
  const [bunpouN5Items, setBunpouN5Items] =
    useState<BunpouN2Item[]>(bunpouN5SeedItems);
  const [bunpouN4Items, setBunpouN4Items] =
    useState<BunpouN2Item[]>(bunpouN4SeedItems);
  const [bunpouN3Items, setBunpouN3Items] =
    useState<BunpouN2Item[]>(bunpouN3SeedItems);
  const [bunpouN2Items, setBunpouN2Items] =
    useState<BunpouN2Item[]>(bunpouN2SeedItems);
  const [bunpouN1Items, setBunpouN1Items] =
    useState<BunpouN2Item[]>(bunpouN1SeedItems);
  const [deckStatus, setDeckStatus] = useState<'loading' | 'ready' | 'fallback'>(
    'loading',
  );
  const [justCompletedSession, setJustCompletedSession] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileChangelogNonce, setProfileChangelogNonce] = useState(0);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalModalTab | null>(null);
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [accountDeletedNotice, setAccountDeletedNotice] = useState<string | null>(
    null,
  );
  // Hidden admin Pesan inbox state — strictly in React memory (never persisted to localStorage)
  const [adminLoginModalOpen, setAdminLoginModalOpen] = useState(false);
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [adminMessagesTabActive, setAdminMessagesTabActive] = useState(false);
  const [adminOpenMessagesCount, setAdminOpenMessagesCount] = useState(0);
  const [beginnerProgress, setBeginnerProgress] =
    useState<BeginnerProgressObject>(() => loadBeginnerProgress());
  const [showLoginScreen, setShowLoginScreen] = useState(false);
  const [externalLessonTarget, setExternalLessonTarget] =
    useState<ExternalLessonTarget | null>(null);
  const [homeKanjiEntries, setHomeKanjiEntries] = useState<KanjiEntry[]>(
    () => getCachedKanjiLevel(loadBeginnerProgress().level) ?? [],
  );
  const [homeKosakataEntries, setHomeKosakataEntries] = useState<
    KosakataEntry[]
  >(() => getCachedKosakataLevel(loadBeginnerProgress().level) ?? []);
  const [kanjiQueueStore, setKanjiQueueStore] = useState<KanjiAnkiQueueStore>(
    () => loadKanjiAnkiQueue(),
  );
  const [kosakataQueueStore, setKosakataQueueStore] =
    useState<KosakataAnkiQueueStore>(() => loadKosakataAnkiQueue());

  useEffect(() => {
    const unsubProgress = subscribeBeginnerProgress(setBeginnerProgress);
    const unsubKanji = subscribeKanjiAnkiQueue(setKanjiQueueStore);
    const unsubKosakata = subscribeKosakataAnkiQueue(setKosakataQueueStore);
    return () => {
      unsubProgress();
      unsubKanji();
      unsubKosakata();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const lvl = beginnerProgress.level;
    const cachedK = getCachedKanjiLevel(lvl);
    const cachedV = getCachedKosakataLevel(lvl);
    if (cachedK && cachedV) {
      setHomeKanjiEntries(cachedK);
      setHomeKosakataEntries(cachedV);
      return;
    }
    void Promise.all([
      loadKanjiLevel(lvl).catch(() => [] as KanjiEntry[]),
      loadKosakataLevel(lvl).catch(() => [] as KosakataEntry[]),
    ]).then(([kEntries, vEntries]) => {
      if (cancelled) return;
      setHomeKanjiEntries(kEntries);
      setHomeKosakataEntries(vEntries);
    });
    return () => {
      cancelled = true;
    };
  }, [beginnerProgress.level]);

  const initialInstantProfile = useMemo(
    () => resolveInitialInstantProfile(autostartMode),
    [autostartMode],
  );
  const [authReady, setAuthReady] = useState(() =>
    Boolean(initialInstantProfile),
  );
  const [needsAuth, setNeedsAuth] = useState(() => !initialInstantProfile);
  const [authProfile, setAuthProfile] =
    useState<AuthenticatedUserProfile | null>(() => initialInstantProfile);

  const initialUrlStateRef = useRef<{
    tab: StoredAppTab;
    homeView: 'challenges' | null;
  } | null>(null);

  const [appState, setAppState] = useState<UtamagoAppStateV2>(() => {
    const loaded = loadUnifiedAppState(initialInstantProfile?.uid ?? null);
    const resolved = resolveInitialRoute(loaded.lastTab);
    initialUrlStateRef.current = resolved;
    return {
      ...loaded,
      lastTab: resolved.tab,
      onboarding: autostartMode
        ? {
            ...loaded.onboarding,
            completed: true,
            name: loaded.onboarding.name || PREVIEW_PROFILE.name,
            selfAssessedLevel:
              loaded.onboarding.selfAssessedLevel === 'N5'
                ? 'N2'
                : loaded.onboarding.selfAssessedLevel,
          }
        : loaded.onboarding,
    };
  });

  useTextScaleEffect(appState.textScale);

  const activeTab: AppTab =
    adminSessionToken && adminMessagesTabActive ? 'messages' : appState.lastTab;
  const [tabHistory, setTabHistory] = useState<StoredAppTab[]>([appState.lastTab]);
  const [homeFocusView, setHomeFocusView] = useState<
    'challenges' | 'work' | 'numbers' | 'partikel-konjugasi' | null
  >(() => initialUrlStateRef.current?.homeView ?? null);
  const [particleStudioLevel, setParticleStudioLevel] = useState<
    JlptLevel | undefined
  >(undefined);
  const [learnUrlSync, setLearnUrlSync] = useState<{
    sub?: MateriTab;
    level?: JlptLevel;
    nonce: number;
  } | null>(null);
  const [activeLearnRoute, setActiveLearnRoute] = useState<{
    sub: MateriTab;
    level: JlptLevel;
  }>(() => ({
    sub: loadMateriTab(),
    level: loadMateriLevel(),
  }));
  const [activeReportTab, setActiveReportTab] =
    useState<ReportTab>('n2-official');
  const [selectedTryOutLevel, setSelectedTryOutLevel] =
    useState<TryOutLevelOption | null>(null);
  const [selectedPacketId, setSelectedPacketId] = useState<string>(
    () => TRYOUT_N2_PACKETS[0].id,
  );
  const [packetOpened, setPacketOpened] = useState(false);
  const [activeFormPartId, setActiveFormPartId] =
    useState<TryOutPacketPartId | null>(null);
  const [tryoutSheetOpen, setTryoutSheetOpen] = useState(false);
  const [closeTryoutSheetSignal, setCloseTryoutSheetSignal] = useState(0);
  const [ankiModalOpen, setAnkiModalOpen] = useState(false);
  const [closeAnkiModalSignal, setCloseAnkiModalSignal] = useState(0);
  const [activeChallengeStage, setActiveChallengeStage] =
    useState<ChallengeStage | null>(null);
  const [challengeRunNonce, setChallengeRunNonce] = useState(0);
  const [challengeHasProgress, setChallengeHasProgress] = useState(false);
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [difficultDrillOpen, setDifficultDrillOpen] = useState(false);
  const [writingStudioState, setWritingStudioState] = useState<{
    open: boolean;
    mode: WritingPracticeMode;
    seedText?: string;
    kanjiEntries?: KanjiEntry[];
    initialIndex?: number;
    contextLabel?: string;
  }>({ open: false, mode: 'kanji' });
  const [activeDailyDrill, setActiveDailyDrill] = useState<{
    stage: ChallengeStage;
    count: 5 | 10;
    shuffleIndex: number;
  } | null>(null);
  const [dailyDrillDoneDate, setDailyDrillDoneDate] = useState<string | null>(
    () => {
      try {
        return window.localStorage.getItem('utamago_daily_drill_done_date');
      } catch {
        return null;
      }
    },
  );

  const [exitConfirm, setExitConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    secondaryLabel?: string;
    cancelLabel?: string;
    onConfirm: () => void;
    onSecondary?: () => void;
  } | null>(null);

  const activeUserIdRef = useRef<string | null>(
    initialInstantProfile?.uid ?? null,
  );
  const loadedUserIdRef = useRef<string | null>(null);

  // Global quick search shortcut (Ctrl+K / Cmd+K or / outside text inputs)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setDictionaryOpen((prev) => !prev);
        return;
      }
      if (
        event.key === '/' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !dictionaryOpen
      ) {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          target?.isContentEditable
        ) {
          return;
        }
        event.preventDefault();
        setDictionaryOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dictionaryOpen]);

  // Sync unified state to user-scoped localStorage cleanly
  useEffect(() => {
    saveUnifiedAppState(appState, activeUserIdRef.current);
  }, [appState]);

  // Global tactile haptic feedback on all interactive buttons, tabs, and controls
  useEffect(() => {
    return attachGlobalHapticsListener();
  }, []);

  // Silent monthly keep-alive trigger so Catbox.moe N2 Choukai MP3s receive
  // lightweight access at least once every 25 days even on scale-to-zero hosting.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(AUDIO_KEEPALIVE_STORAGE_KEY);
      const lastPing = raw ? Number.parseInt(raw, 10) : 0;
      const now = Date.now();
      if (!Number.isFinite(lastPing) || now - lastPing >= AUDIO_KEEPALIVE_INTERVAL_MS) {
        window.localStorage.setItem(AUDIO_KEEPALIVE_STORAGE_KEY, String(now));
        void fetch('/api/audio/keepalive', { method: 'POST' }).catch(() => {});
      }
    } catch {
      // Ignore storage/network restrictions silently
    }
  }, []);

  const applyAuthenticatedProfile = useCallback(
    (profile: AuthenticatedUserProfile) => {
      const previousUid = activeUserIdRef.current;
      activeUserIdRef.current = profile.uid;
      if (!isLocalOnlyUid(profile.uid)) {
        saveCachedAuthProfile(profile);
      }
      setAuthProfile(profile);
      setNeedsAuth(false);
      setAuthReady(true);

      const shouldReloadScopedState = previousUid !== profile.uid;
      const baseStateForUser = shouldReloadScopedState
        ? loadUnifiedAppState(profile.uid)
        : null;

      setAppState((prev) => {
        const source = baseStateForUser ?? prev;
        return {
          ...source,
          lastTab: shouldReloadScopedState
            ? resolveInitialRoute(source.lastTab).tab
            : prev.lastTab,
          onboarding: profile.onboardingCompleted
            ? {
                completed: true,
                name: profile.name || source.onboarding.name,
                gender: profile.gender,
                targetLevel: profile.targetLevel,
                selfAssessedLevel: profile.selfAssessedLevel,
                dailyMinutes: profile.dailyMinutes,
              }
            : {
                ...source.onboarding,
                completed: false,
                name: profile.name,
                gender: profile.gender,
                targetLevel: profile.targetLevel,
                selfAssessedLevel: profile.selfAssessedLevel,
                dailyMinutes: profile.dailyMinutes,
              },
        };
      });

      // Hydrate per-user Anki decks & SRS cards from Firestore when signed in to a real account
      if (
        !isLocalOnlyUid(profile.uid) &&
        loadedUserIdRef.current !== profile.uid
      ) {
        loadedUserIdRef.current = profile.uid;
        void loadUserAnkiWithMergeLazy(profile.uid)
          .then(({ remote, mergeAnkiSnapshots }) => {
            if (!remote || activeUserIdRef.current !== profile.uid) return;
            setAppState((prev) => {
              const merged = mergeAnkiSnapshots(
                prev.ankiSrs,
                prev.ankiEngine,
                remote,
              );
              const studiedSet = new Set(prev.ankiProgress.studiedIds);
              const againSet = new Set(prev.ankiProgress.againIds);
              for (const [cardId, record] of Object.entries(merged.srsMap)) {
                const st = resolveCardState(record);
                if (st !== 'new' && st !== 'suspended') {
                  studiedSet.add(cardId);
                }
                if (st === 'learning' || st === 'relearning') {
                  againSet.add(cardId);
                } else {
                  againSet.delete(cardId);
                }
              }
              return {
                ...prev,
                ankiSrs: merged.srsMap,
                ankiEngine: merged.engine,
                ankiProgress: {
                  studiedIds: Array.from(studiedSet),
                  againIds: Array.from(againSet),
                },
              };
            });
          })
          .catch(() => {
            // Offline or Firestore unavailable: localStorage cache remains active
          });

        void loadFoundationsProgressFromFirestore(profile.uid)
          .then((remoteFoundations) => {
            if (activeUserIdRef.current !== profile.uid) return;
            const localFoundations = loadFoundationsProgress();
            if (remoteFoundations) {
              const merged = mergeFoundationsProgress(
                localFoundations,
                remoteFoundations,
              );
              saveFoundationsProgress(merged, null, { source: 'remote' });
              if (
                JSON.stringify(merged) !== JSON.stringify(remoteFoundations)
              ) {
                void saveFoundationsProgressToFirestore(
                  profile.uid,
                  merged,
                ).catch(() => {});
              }
            } else if (hasAnyFoundationsProgress(localFoundations)) {
              void saveFoundationsProgressToFirestore(
                profile.uid,
                localFoundations,
              ).catch(() => {});
            }
          })
          .catch(() => {
            // Offline or Firestore unavailable: localStorage cache remains active
          });
      }
    },
    [],
  );

  // Auto-sync Kana & Fondasi mastery changes to Firestore (debounced) when signed in
  useEffect(() => {
    let timerId: number | null = null;
    let pendingPayload: {
      uid: string;
      progress: ReturnType<typeof loadFoundationsProgress>;
    } | null = null;

    const flushPendingFoundations = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (!pendingPayload) return;
      const { uid, progress } = pendingPayload;
      pendingPayload = null;
      if (activeUserIdRef.current !== uid) return;
      void saveFoundationsProgressToFirestore(uid, progress).catch(() => {});
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingFoundations();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', flushPendingFoundations);

    const unsubscribe = subscribeFoundationsProgress((nextProgress, meta) => {
      if (meta?.source === 'remote') return;
      const uid = activeUserIdRef.current;
      if (!uid || isLocalOnlyUid(uid)) return;
      pendingPayload = { uid, progress: nextProgress };
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      timerId = window.setTimeout(flushPendingFoundations, 4000);
    });
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', flushPendingFoundations);
      flushPendingFoundations();
      unsubscribe();
    };
  }, []);

  // Listen to Firebase Auth state and hydrate user profile from Firestore
  useEffect(() => {
    // Safety timeout so brand-new visitors never stall on "Memeriksa sesi akun..." if network is slow
    const fallbackTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 900);

    const unsubscribe = initAccountAuth(
      (profile) => {
        window.clearTimeout(fallbackTimer);
        applyAuthenticatedProfile(profile);
      },
      () => {
        window.clearTimeout(fallbackTimer);
        saveCachedAuthProfile(null);
        if (autostartMode) {
          activeUserIdRef.current = PREVIEW_PROFILE.uid;
          setAuthProfile((prev) => prev ?? PREVIEW_PROFILE);
          setNeedsAuth(false);
          setAuthReady(true);
          return;
        }
        const localBeginner = loadBeginnerProgress();
        if (localBeginner.onboardingCompleted) {
          const guestProfile: AuthenticatedUserProfile = {
            ...GUEST_PROFILE,
            selfAssessedLevel: localBeginner.level,
            targetLevel: localBeginner.level,
            dailyMinutes:
              DAILY_TARGET_OPTIONS.find(
                (opt) => opt.value === localBeginner.targetHarian,
              )?.estMinutes ?? 15,
          };
          applyAuthenticatedProfile(guestProfile);
          return;
        }
        activeUserIdRef.current = null;
        loadedUserIdRef.current = null;
        setAuthProfile(null);
        setNeedsAuth(true);
        setAuthReady(true);
      },
    );

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, [applyAuthenticatedProfile, autostartMode]);

  // IndexedDB cache first, then background fetch fallback (Vocab N5–N1 + Bunpou N5–N1)
  useEffect(() => {
    let cancelled = false;

    async function loadDecks() {
      const [
        cachedN5,
        cachedN4,
        cachedN3,
        cachedN2,
        cachedN1,
        cachedBunpouN5,
        cachedBunpouN4,
        cachedBunpouN3,
        cachedBunpouN2,
        cachedBunpouN1,
      ] = await Promise.all([
        readCachedAnkiDeck('N5', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N4', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N3', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N2', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N1', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N5_BUNPOU', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N4_BUNPOU', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N3_BUNPOU', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N2_BUNPOU', DECK_CACHE_VERSION),
        readCachedAnkiDeck('N1_BUNPOU', DECK_CACHE_VERSION),
      ]);

      if (!cancelled && cachedN5) setN5Cards(cachedN5);
      if (!cancelled && cachedN4) setN4Cards(cachedN4);
      if (!cancelled && cachedN3) setN3Cards(cachedN3);
      if (!cancelled && cachedN2) setN2Cards(cachedN2);
      if (!cancelled && cachedN1) setN1Cards(cachedN1);
      if (!cancelled && cachedBunpouN5 && cachedBunpouN5.length > 0) {
        setBunpouN5Items(cachedBunpouN5.map(ankiCardToBunpouItem));
      }
      if (!cancelled && cachedBunpouN4 && cachedBunpouN4.length > 0) {
        setBunpouN4Items(cachedBunpouN4.map(ankiCardToBunpouItem));
      }
      if (!cancelled && cachedBunpouN3 && cachedBunpouN3.length > 0) {
        setBunpouN3Items(cachedBunpouN3.map(ankiCardToBunpouItem));
      }
      if (!cancelled && cachedBunpouN2 && cachedBunpouN2.length > 0) {
        setBunpouN2Items(cachedBunpouN2.map(ankiCardToBunpouItem));
      }
      if (!cancelled && cachedBunpouN1 && cachedBunpouN1.length > 0) {
        setBunpouN1Items(cachedBunpouN1.map(ankiCardToBunpouItem));
      }

      if (
        !cancelled &&
        cachedN5 &&
        cachedN4 &&
        cachedN3 &&
        cachedN2 &&
        cachedN1 &&
        cachedBunpouN5 &&
        cachedBunpouN5.length > 0 &&
        cachedBunpouN4 &&
        cachedBunpouN4.length > 0 &&
        cachedBunpouN3 &&
        cachedBunpouN3.length > 0 &&
        cachedBunpouN2 &&
        cachedBunpouN2.length > 0 &&
        cachedBunpouN1 &&
        cachedBunpouN1.length > 0
      ) {
        setDeckStatus('ready');
        return;
      }

      try {
        const [
          n5Res,
          n4Res,
          n3Res,
          n2Res,
          n1Res,
          bunpouN5Res,
          bunpouN4Res,
          bunpouN3Res,
          bunpouN2Res,
          bunpouN1Res,
        ] = await Promise.all([
          cachedN5 ? Promise.resolve(null) : fetch(ANKI_N5_DECK_URL),
          cachedN4 ? Promise.resolve(null) : fetch(ANKI_N4_DECK_URL),
          cachedN3 ? Promise.resolve(null) : fetch(ANKI_N3_DECK_URL),
          cachedN2 ? Promise.resolve(null) : fetch(ANKI_N2_DECK_URL),
          cachedN1 ? Promise.resolve(null) : fetch(ANKI_N1_DECK_URL),
          cachedBunpouN5 ? Promise.resolve(null) : fetch(BUNPOU_N5_TEXT_URL),
          cachedBunpouN4 ? Promise.resolve(null) : fetch(BUNPOU_N4_TEXT_URL),
          cachedBunpouN3 ? Promise.resolve(null) : fetch(BUNPOU_N3_TEXT_URL),
          cachedBunpouN2 ? Promise.resolve(null) : fetch(BUNPOU_N2_TEXT_URL),
          cachedBunpouN1 ? Promise.resolve(null) : fetch(BUNPOU_N1_TEXT_URL),
        ]);

        let allOk = true;

        const vocabTasks: Array<{
          res: Response | null;
          id: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
          setter: (cards: AnkiCard[]) => void;
        }> = [
          { res: n5Res, id: 'N5', setter: setN5Cards },
          { res: n4Res, id: 'N4', setter: setN4Cards },
          { res: n3Res, id: 'N3', setter: setN3Cards },
          { res: n2Res, id: 'N2', setter: setN2Cards },
          { res: n1Res, id: 'N1', setter: setN1Cards },
        ];

        for (const task of vocabTasks) {
          if (!task.res) continue;
          if (task.res.ok) {
            const parsed = parseAnkiTxtDeck(await task.res.text());
            if (!cancelled && parsed.length > 0) {
              task.setter(parsed);
              void writeCachedAnkiDeck(task.id, DECK_CACHE_VERSION, parsed);
            }
          } else {
            allOk = false;
          }
        }

        const bunpouTasks: Array<{
          res: Response | null;
          id:
            | 'N5_BUNPOU'
            | 'N4_BUNPOU'
            | 'N3_BUNPOU'
            | 'N2_BUNPOU'
            | 'N1_BUNPOU';
          parse: (raw: string) => BunpouN2Item[];
          setter: (items: BunpouN2Item[]) => void;
        }> = [
          {
            res: bunpouN5Res,
            id: 'N5_BUNPOU',
            parse: parseBunpouN5Deck,
            setter: setBunpouN5Items,
          },
          {
            res: bunpouN4Res,
            id: 'N4_BUNPOU',
            parse: parseBunpouN4Deck,
            setter: setBunpouN4Items,
          },
          {
            res: bunpouN3Res,
            id: 'N3_BUNPOU',
            parse: parseBunpouN3Deck,
            setter: setBunpouN3Items,
          },
          {
            res: bunpouN2Res,
            id: 'N2_BUNPOU',
            parse: parseBunpouN2Deck,
            setter: setBunpouN2Items,
          },
          {
            res: bunpouN1Res,
            id: 'N1_BUNPOU',
            parse: parseBunpouN1Deck,
            setter: setBunpouN1Items,
          },
        ];

        for (const task of bunpouTasks) {
          if (!task.res) continue;
          if (task.res.ok) {
            const parsedItems = task.parse(await task.res.text());
            if (!cancelled && parsedItems.length > 0) {
              task.setter(parsedItems);
              void writeCachedAnkiDeck(
                task.id,
                DECK_CACHE_VERSION,
                parsedItems.map(bunpouItemToAnkiCard),
              );
            }
          } else {
            allOk = false;
          }
        }

        if (!cancelled) {
          setDeckStatus(allOk ? 'ready' : 'fallback');
        }
      } catch {
        if (!cancelled) {
          setDeckStatus(
            cachedN5 ||
              cachedN4 ||
              cachedN3 ||
              cachedN2 ||
              cachedN1 ||
              cachedBunpouN5 ||
              cachedBunpouN4 ||
              cachedBunpouN3 ||
              cachedBunpouN2 ||
              cachedBunpouN1
              ? 'ready'
              : 'fallback',
          );
        }
      }
    }

    const win = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | null = null;
    let timerId: number | null = null;

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(
        () => {
          if (!cancelled) void loadDecks();
        },
        { timeout: 1200 },
      );
    } else {
      timerId = window.setTimeout(() => {
        if (!cancelled) void loadDecks();
      }, 600);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  // Periodic local reminder check (Browser Notification API fallback for Capacitor)
  useEffect(() => {
    if (!appState.reminder.enabled) return;

    const checkReminder = async () => {
      const todayKey = getLocalDateKey();
      if (!shouldFireReminderNow(appState.reminder, new Date(), todayKey)) {
        return;
      }
      const adapter = getNotificationAdapter();
      const sent = await adapter.sendImmediateNotification(
        'Saatnya Belajar JLPT di UtamaGo!',
        `Target ${appState.onboarding.dailyMinutes} menit/hari (${appState.onboarding.targetLevel}). Ayo jaga streak belajarmu!`,
      );
      if (sent) {
        setAppState((prev) => ({
          ...prev,
          reminder: { ...prev.reminder, lastNotifiedDate: todayKey },
        }));
      }
    };

    void checkReminder();
    const interval = window.setInterval(() => {
      void checkReminder();
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [appState.reminder, appState.onboarding]);

  const historyDepthRef = useRef(0);
  const suppressPopRef = useRef(0);
  const tryOutBaselineRef = useRef<{
    packetId: string;
    partId: TryOutPacketPartId;
    answers: Record<string, string>;
    flaggedIds: string[];
    elapsedSeconds: number;
    choukaiAudio: { currentTime: number; playbackRate: number };
  } | null>(null);
  const tryoutDiscardLockRef = useRef<{
    packetId: string;
    partId: TryOutPacketPartId;
  } | null>(null);

  const activePacketState = useMemo(
    () => getPacketState(appState, selectedPacketId),
    [appState, selectedPacketId],
  );
  const firstPacketState = useMemo(
    () => getPacketState(appState, 'n2-1'),
    [appState],
  );

  const updatePacketState = useCallback(
    (
      prev: UtamagoAppStateV2,
      packetId: string,
      updater: (slice: StoredTryOutPacketState) => StoredTryOutPacketState,
    ): UtamagoAppStateV2 => {
      const currentSlice = getPacketState(prev, packetId);
      const nextSlice = updater(currentSlice);
      const nextPackets = {
        ...prev.packetsProgress,
        [packetId]: nextSlice,
      };
      if (packetId === 'n2-1') {
        return {
          ...prev,
          packetProgress: nextSlice.packetProgress,
          tryoutTimers: nextSlice.tryoutTimers,
          tryoutFlaggedIds: nextSlice.tryoutFlaggedIds,
          choukaiAudio: nextSlice.choukaiAudio,
          packetsProgress: nextPackets,
        };
      }
      return {
        ...prev,
        packetsProgress: nextPackets,
      };
    },
    [],
  );

  const captureTryOutBaseline = useCallback(
    (
      packetId: string,
      partId: TryOutPacketPartId,
      slice: StoredTryOutPacketState,
    ) => {
      tryoutDiscardLockRef.current = null;
      tryOutBaselineRef.current = {
        packetId,
        partId,
        answers: { ...(slice.packetProgress.answersByPart[partId] ?? {}) },
        flaggedIds: [...(slice.tryoutFlaggedIds[partId] ?? [])],
        elapsedSeconds: slice.tryoutTimers[partId] ?? 0,
        choukaiAudio: { ...slice.choukaiAudio },
      };
    },
    [],
  );

  // Ref for Android Back button (Capacitor App + browser history/popstate)
  const navSnapshotRef = useRef({
    exitConfirm,
    settingsOpen,
    helpModalOpen,
    feedbackModalOpen,
    legalModalTab,
    deleteAccountModalOpen,
    adminLoginModalOpen,
    adminMessagesTabActive,
    tryoutSheetOpen,
    ankiModalOpen,
    activeChallengeStage,
    challengeHasProgress,
    activeTab,
    homeFocusView,
    selectedPacketId,
    activeFormPartId,
    packetOpened,
    selectedTryOutLevel,
    submittedParts: activePacketState.packetProgress.submittedIds,
    tabHistory,
  });
  navSnapshotRef.current = {
    exitConfirm,
    settingsOpen,
    helpModalOpen,
    feedbackModalOpen,
    legalModalTab,
    deleteAccountModalOpen,
    adminLoginModalOpen,
    adminMessagesTabActive,
    tryoutSheetOpen,
    ankiModalOpen,
    activeChallengeStage,
    challengeHasProgress,
    activeTab,
    homeFocusView,
    selectedPacketId,
    activeFormPartId,
    packetOpened,
    selectedTryOutLevel,
    submittedParts: activePacketState.packetProgress.submittedIds,
    tabHistory,
  };

  const pushNavHistory = useCallback(
    (tag: string, route?: AppUrlRoute) => {
      if (Capacitor.isNativePlatform() || typeof window === 'undefined') return;
      const nextUrl = route
        ? `${window.location.pathname}${buildAppUrlSearch(route)}`
        : undefined;
      window.history.pushState(
        { utamagoLayer: tag, ...(route ? { utamagoRoute: route } : {}) },
        '',
        nextUrl,
      );
      historyDepthRef.current += 1;
    },
    [],
  );

  const replaceNavRoute = useCallback((route: AppUrlRoute) => {
    if (Capacitor.isNativePlatform() || typeof window === 'undefined') return;
    const nextUrl = `${window.location.pathname}${buildAppUrlSearch(route)}`;
    const prevState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    window.history.replaceState(
      { ...prevState, utamagoRoute: route },
      '',
      nextUrl,
    );
  }, []);

  const popHistoryOnUiClose = useCallback(() => {
    if (
      Capacitor.isNativePlatform() ||
      typeof window === 'undefined' ||
      historyDepthRef.current <= 0
    ) {
      return;
    }
    historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);
    suppressPopRef.current += 1;
    window.history.back();
  }, []);

  const requestTryOutExit = useCallback(
    (
      afterExit: () => void,
      options?: { fromPopstate?: boolean },
    ): boolean => {
      const snap = navSnapshotRef.current;
      if (
        snap.activeTab !== 'tryout' ||
        !snap.activeFormPartId ||
        snap.submittedParts.includes(snap.activeFormPartId)
      ) {
        return false;
      }

      const targetPacketId = snap.selectedPacketId;
      const targetPartId = snap.activeFormPartId;

      if (options?.fromPopstate) {
        pushNavHistory('tryout-guard');
      }

      setExitConfirm({
        title: 'Keluar dari Try Out JLPT?',
        description:
          'Kamu sedang mengerjakan soal Try Out yang belum dikumpulkan. Apakah progres jawaban dan waktu pengerjaan ingin disimpan?',
        confirmLabel: 'Simpan & Keluar',
        secondaryLabel: 'Keluar Tanpa Simpan',
        cancelLabel: 'Lanjut Mengerjakan',
        onConfirm: () => {
          tryoutDiscardLockRef.current = null;
          tryOutBaselineRef.current = null;
          setExitConfirm(null);
          setActiveFormPartId(null);
          afterExit();
        },
        onSecondary: () => {
          tryoutDiscardLockRef.current = {
            packetId: targetPacketId,
            partId: targetPartId,
          };
          const baseline = tryOutBaselineRef.current;
          tryOutBaselineRef.current = null;

          if (
            baseline &&
            baseline.packetId === targetPacketId &&
            baseline.partId === targetPartId
          ) {
            setAppState((prev) =>
              updatePacketState(prev, targetPacketId, (slice) => ({
                ...slice,
                packetProgress: {
                  ...slice.packetProgress,
                  answersByPart: {
                    ...slice.packetProgress.answersByPart,
                    [targetPartId]: { ...baseline.answers },
                  },
                },
                tryoutFlaggedIds: {
                  ...slice.tryoutFlaggedIds,
                  [targetPartId]: [...baseline.flaggedIds],
                },
                tryoutTimers: {
                  ...slice.tryoutTimers,
                  [targetPartId]: baseline.elapsedSeconds,
                },
                choukaiAudio: { ...baseline.choukaiAudio },
              })),
            );
          }

          setExitConfirm(null);
          setActiveFormPartId(null);
          afterExit();
          window.setTimeout(() => {
            if (
              tryoutDiscardLockRef.current?.packetId === targetPacketId &&
              tryoutDiscardLockRef.current?.partId === targetPartId
            ) {
              tryoutDiscardLockRef.current = null;
            }
          }, 0);
        },
      });

      return true;
    },
    [pushNavHistory, updatePacketState],
  );

  const handleBackNavigation = useCallback(
    (source: 'popstate' | 'capacitor') => {
      const snap = navSnapshotRef.current;

      // 1. Close confirmation modal first if open
      if (snap.exitConfirm) {
        setExitConfirm(null);
        return;
      }

      // 1a. Close Admin Login modal if open
      if (snap.adminLoginModalOpen) {
        setAdminLoginModalOpen(false);
        return;
      }

      // 1a. Close Beta Feedback modal if open
      if (snap.feedbackModalOpen) {
        setFeedbackModalOpen(false);
        return;
      }

      // 1a-1. Close Delete Account modal if open
      if (snap.deleteAccountModalOpen) {
        setDeleteAccountModalOpen(false);
        return;
      }

      // 1a-2. Close Legal & Privacy modal if open
      if (snap.legalModalTab) {
        setLegalModalTab(null);
        return;
      }

      // 1b. Close Settings modal if open
      if (snap.settingsOpen) {
        setSettingsOpen(false);
        return;
      }

      // 1b-2. Close Beginner Help modal if open
      if (snap.helpModalOpen) {
        setHelpModalOpen(false);
        return;
      }

      // 1b. Close Try Out fullscreen sheet viewer if open
      if (snap.tryoutSheetOpen) {
        setCloseTryoutSheetSignal((n) => n + 1);
        setTryoutSheetOpen(false);
        return;
      }

      // 1c. Close Anki pop-up flashcard modal if open
      if (snap.ankiModalOpen) {
        setCloseAnkiModalSignal((n) => n + 1);
        setAnkiModalOpen(false);
        return;
      }

      // 2. If inside active Challenge modal
      if (snap.activeChallengeStage) {
        if (snap.challengeHasProgress) {
          if (source === 'popstate') {
            pushNavHistory('challenge-guard');
          }
          setExitConfirm({
            title: 'Keluar dari Tantangan?',
            description:
              'Progres soal pada level ini belum disimpan sebelum selesai. Yakin ingin keluar?',
            confirmLabel: 'Ya, Keluar',
            onConfirm: () => {
              setExitConfirm(null);
              setChallengeHasProgress(false);
              setActiveChallengeStage(null);
              popHistoryOnUiClose();
            },
          });
        } else {
          setActiveChallengeStage(null);
        }
        return;
      }

      // 3. If inside Try Out Form sub-screen
      if (snap.activeTab === 'tryout' && snap.activeFormPartId) {
        if (
          requestTryOutExit(
            () => {
              if (source === 'popstate') {
                popHistoryOnUiClose();
              }
            },
            { fromPopstate: source === 'popstate' },
          )
        ) {
          return;
        }
        setActiveFormPartId(null);
        return;
      }

      // 4. Step back from Try Out packet parts list to packet catalog
      if (snap.activeTab === 'tryout' && snap.packetOpened) {
        setPacketOpened(false);
        return;
      }

      // 5. Step back from packet catalog to Try Out level selector
      if (snap.activeTab === 'tryout' && snap.selectedTryOutLevel) {
        setSelectedTryOutLevel(null);
        return;
      }

      // 6. Step back from Home focus view (Tantangan Level) to Beranda
      if (snap.activeTab === 'home' && snap.homeFocusView !== null) {
        setHomeFocusView(null);
        return;
      }

      // 6a. Step back from hidden Admin Pesan tab to previous regular tab
      if (snap.adminMessagesTabActive) {
        setAdminMessagesTabActive(false);
        return;
      }

      // 7. Step back to previous tab if navigated across tabs
      if (snap.tabHistory.length > 1) {
        const nextHistory = snap.tabHistory.slice(0, -1);
        const prevTab = nextHistory[nextHistory.length - 1] ?? 'home';
        setTabHistory(nextHistory);
        setAppState((prev) => ({ ...prev, lastTab: prevTab }));
        return;
      }

      // 8. At root screen on Capacitor Android: exit app gracefully
      if (source === 'capacitor') {
        void CapApp.exitApp();
      }
    },
    [popHistoryOnUiClose, pushNavHistory, requestTryOutExit],
  );

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      let removed = false;
      const listenerPromise = CapApp.addListener('backButton', () => {
        handleBackNavigation('capacitor');
      });
      return () => {
        removed = true;
        void listenerPromise.then((handle) => {
          if (removed) void handle.remove();
        });
      };
    }

    if (typeof window === 'undefined') return;
    if (!window.history.state?.utamagoRoot) {
      const initialSnap = navSnapshotRef.current;
      const rootTab: StoredAppTab =
        initialSnap.activeTab === 'messages' ? 'home' : initialSnap.activeTab;
      const rootRoute: AppUrlRoute =
        rootTab === 'learn'
          ? {
              tab: 'learn',
              sub: loadMateriTab(),
              level: loadMateriLevel(),
            }
          : rootTab === 'home' && initialSnap.homeFocusView === 'challenges'
            ? { tab: 'home', view: 'challenges' }
            : { tab: rootTab };
      const rootUrl = `${window.location.pathname}${buildAppUrlSearch(rootRoute)}`;
      window.history.replaceState(
        { utamagoRoot: true, utamagoRoute: rootRoute },
        '',
        rootUrl,
      );
    }

    const handlePopState = (event: PopStateEvent) => {
      if (suppressPopRef.current > 0) {
        suppressPopRef.current -= 1;
        return;
      }
      historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);

      const snap = navSnapshotRef.current;
      const hasBlockingOverlay = Boolean(
        snap.exitConfirm ||
          snap.adminLoginModalOpen ||
          snap.feedbackModalOpen ||
          snap.deleteAccountModalOpen ||
          snap.legalModalTab ||
          snap.settingsOpen ||
          snap.helpModalOpen ||
          snap.tryoutSheetOpen ||
          snap.ankiModalOpen ||
          snap.activeChallengeStage ||
          (snap.activeTab === 'tryout' &&
            (snap.activeFormPartId ||
              snap.packetOpened ||
              snap.selectedTryOutLevel)),
      );

      if (!hasBlockingOverlay) {
        const stateRoute = (
          event.state as { utamagoRoute?: AppUrlRoute } | null
        )?.utamagoRoute;
        const parsedRoute = stateRoute ?? parseAppUrlRoute(window.location.search);
        const restoredTab: StoredAppTab =
          parsedRoute.tab && isValidTab(parsedRoute.tab)
            ? parsedRoute.tab
            : 'home';

        setAdminMessagesTabActive(false);
        setHomeFocusView(
          restoredTab === 'home' && parsedRoute.view === 'challenges'
            ? 'challenges'
            : null,
        );
        setAppState((prev) =>
          prev.lastTab === restoredTab ? prev : { ...prev, lastTab: restoredTab },
        );
        if (restoredTab === 'learn' && (parsedRoute.sub || parsedRoute.level)) {
          setActiveLearnRoute((prev) => ({
            sub: parsedRoute.sub ?? prev.sub,
            level: parsedRoute.level ?? prev.level,
          }));
          setLearnUrlSync({
            sub: parsedRoute.sub,
            level: parsedRoute.level,
            nonce: Date.now(),
          });
        }
        return;
      }

      handleBackNavigation('popstate');
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [handleBackNavigation]);

  // Keep browser document.title aligned with active route for bookmarks & history menu
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeTab === 'messages') {
      document.title = 'Kotak Pesan Admin · UtamaGo!';
      return;
    }
    const currentRoute: AppUrlRoute =
      activeTab === 'learn'
        ? {
            tab: 'learn',
            sub: activeLearnRoute.sub,
            level: activeLearnRoute.level,
          }
        : activeTab === 'home' && homeFocusView === 'challenges'
          ? { tab: 'home', view: 'challenges' }
          : { tab: activeTab };
    document.title = resolveDocumentTitle(currentRoute);
  }, [activeTab, activeLearnRoute.level, activeLearnRoute.sub, homeFocusView]);

  const levelProgress = useMemo(
    () =>
      getLevelProgress(
        appState.gameProgress.totalXp,
        appState.onboarding.gender,
      ),
    [appState.gameProgress.totalXp, appState.onboarding.gender],
  );
  const bunpouN5AnkiCards = useMemo(
    () => bunpouN5Items.map(bunpouItemToAnkiCard),
    [bunpouN5Items],
  );
  const bunpouN4AnkiCards = useMemo(
    () => bunpouN4Items.map(bunpouItemToAnkiCard),
    [bunpouN4Items],
  );
  const bunpouN3AnkiCards = useMemo(
    () => bunpouN3Items.map(bunpouItemToAnkiCard),
    [bunpouN3Items],
  );
  const bunpouAnkiCards = useMemo(
    () => bunpouN2Items.map(bunpouItemToAnkiCard),
    [bunpouN2Items],
  );
  const bunpouN1AnkiCards = useMemo(
    () => bunpouN1Items.map(bunpouItemToAnkiCard),
    [bunpouN1Items],
  );

  const unlockedAnkiCards = useMemo(
    () => [
      ...n5Cards,
      ...bunpouN5AnkiCards,
      ...n4Cards,
      ...bunpouN4AnkiCards,
      ...n3Cards,
      ...bunpouN3AnkiCards,
      ...n2Cards,
      ...bunpouAnkiCards,
      ...n1Cards,
      ...bunpouN1AnkiCards,
    ],
    [
      n5Cards,
      n4Cards,
      n3Cards,
      n2Cards,
      n1Cards,
      bunpouN5AnkiCards,
      bunpouN4AnkiCards,
      bunpouN3AnkiCards,
      bunpouAnkiCards,
      bunpouN1AnkiCards,
    ],
  );

  const allVocabCards = useMemo(
    () => [...n5Cards, ...n4Cards, ...n3Cards, ...n2Cards, ...n1Cards],
    [n5Cards, n4Cards, n3Cards, n2Cards, n1Cards],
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

  const unlockedBunpouItems = allBunpouItems;

  const difficultCards = useMemo(
    () =>
      getDifficultAnkiCards(
        unlockedAnkiCards,
        appState.ankiSrs,
        appState.ankiProgress.againIds,
      ),
    [unlockedAnkiCards, appState.ankiSrs, appState.ankiProgress.againIds],
  );

  const difficultCardIdSet = useMemo(
    () => new Set(difficultCards.map((entry) => entry.card.id)),
    [difficultCards],
  );

  const [tryOutFormsResolver, setTryOutFormsResolver] =
    useState<TryOutFormsResolver | null>(null);
  const hasSubmittedTryOut = useMemo(
    () =>
      hasAnySubmittedTryOutPackets(
        appState.packetsProgress,
        firstPacketState,
      ),
    [appState.packetsProgress, firstPacketState],
  );

  useEffect(() => {
    if (!hasSubmittedTryOut) return;
    const submittedPacketIds = new Set<string>();
    for (const [packetId, state] of Object.entries(appState.packetsProgress)) {
      if (
        (state?.packetProgress?.submittedIds?.length ?? 0) > 0 ||
        (state?.packetProgress?.completedIds?.length ?? 0) > 0
      ) {
        submittedPacketIds.add(packetId);
      }
    }
    if (
      (firstPacketState?.packetProgress?.submittedIds?.length ?? 0) > 0 ||
      (firstPacketState?.packetProgress?.completedIds?.length ?? 0) > 0
    ) {
      submittedPacketIds.add('n2-2010-07');
    }
    if (submittedPacketIds.size === 0) return;

    let cancelled = false;
    void import('./data/tryOutPacketLoader').then(async (mod) => {
      await mod.loadTryOutLevelsForPacketIds(Array.from(submittedPacketIds));
      if (!cancelled) {
        setTryOutFormsResolver(() => (packetId: string) =>
          mod.getCachedTryOutPacketForms(packetId),
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasSubmittedTryOut, appState.packetsProgress, firstPacketState]);

  const prefetchedTabsRef = useRef<Set<AppTab>>(new Set());
  const handlePrefetchTab = useCallback((tab: AppTab) => {
    if (prefetchedTabsRef.current.has(tab)) return;
    prefetchedTabsRef.current.add(tab);
    switch (tab) {
      case 'learn':
        void preloadLearnScreen();
        break;
      case 'anki':
        void preloadAnkiN5Section();
        break;
      case 'tryout':
        void preloadReportAndSimSection();
        break;
      case 'profile':
        void preloadProfileScreen();
        break;
      case 'messages':
        void preloadAdminDashboardScreen();
        break;
      default:
        break;
    }
  }, []);

  // Quietly warm up the two most common study tabs during browser idle time
  useEffect(() => {
    if (typeof window === 'undefined' || !navigator.onLine) return;
    const warmUp = () => {
      handlePrefetchTab('learn');
      handlePrefetchTab('anki');
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warmUp, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmUp, 1500);
    return () => window.clearTimeout(timer);
  }, [handlePrefetchTab]);

  const weaknessReport = useMemo(
    () =>
      analyzeJlptWeaknessesCore({
        unlockedLevel: appState.onboarding.selfAssessedLevel,
        unlockedAnkiCards,
        ankiSrs: appState.ankiSrs,
        againIds: appState.ankiProgress.againIds,
        packetsProgress: appState.packetsProgress,
        fallbackFirstPacket: firstPacketState,
        bunpouByLevel: {
          N5: bunpouN5Items,
          N4: bunpouN4Items,
          N3: bunpouN3Items,
          N2: bunpouN2Items,
          N1: bunpouN1Items,
        },
        reviewedLessonIds: appState.activityLog.reviewedLessonIds,
        getPacketForms: tryOutFormsResolver,
      }),
    [
      appState.onboarding.selfAssessedLevel,
      unlockedAnkiCards,
      appState.ankiSrs,
      appState.ankiProgress.againIds,
      appState.packetsProgress,
      firstPacketState,
      bunpouN5Items,
      bunpouN4Items,
      bunpouN3Items,
      bunpouN2Items,
      bunpouN1Items,
      appState.activityLog.reviewedLessonIds,
      tryOutFormsResolver,
    ],
  );

  const allCampaignStageIds = useMemo(
    () => CHALLENGE_STAGES.map((s) => s.id),
    [],
  );

  // Merge legacy defeatedBosses into completedLevels so prior Boss wins seamlessly unlock the next chapter
  const mergedCompletedLevels = useMemo<Record<string, CompletedLevelRecord>>(() => {
    const base = { ...appState.gameProgress.completedLevels };
    const defeatedBosses = appState.gameProgress.arcadeRecords?.defeatedBosses ?? {};
    for (const [bossId, rec] of Object.entries(defeatedBosses)) {
      const existing = base[bossId];
      if (!existing || rec.stars > existing.stars) {
        base[bossId] = rec;
      }
    }
    return base;
  }, [
    appState.gameProgress.completedLevels,
    appState.gameProgress.arcadeRecords?.defeatedBosses,
  ]);

  // Highest JLPT tier unlocked either via defeating chapter Bosses OR via profile selfAssessedLevel
  const arenaUnlockedLevel = useMemo<JlptLevel>(() => {
    let highestIdx = JLPT_LEVELS_ASC.indexOf(
      appState.onboarding.selfAssessedLevel,
    );
    CHALLENGE_STAGES.forEach((stage, idx) => {
      if (isStageUnlocked(idx, allCampaignStageIds, mergedCompletedLevels)) {
        const lvIdx = JLPT_LEVELS_ASC.indexOf(stage.jlptLevel);
        if (lvIdx > highestIdx) highestIdx = lvIdx;
      }
    });
    return JLPT_LEVELS_ASC[Math.max(0, highestIdx)] ?? 'N5';
  }, [
    allCampaignStageIds,
    appState.onboarding.selfAssessedLevel,
    mergedCompletedLevels,
  ]);

  const totalStars = useMemo(
    () => getTotalStarsEarned(mergedCompletedLevels),
    [mergedCompletedLevels],
  );
  const completedCampaignStagesCount = useMemo(
    () =>
      CHALLENGE_STAGES.filter((s) => Boolean(mergedCompletedLevels[s.id])).length,
    [mergedCompletedLevels],
  );
  const maxStars = CHALLENGE_STAGES.length * 3;
  const totalAnkiDeckCount = unlockedAnkiCards.length;

  const deckCardsById = useMemo<Record<AnkiDeckId, AnkiCard[]>>(
    () => ({
      N5: selectCardsForDeck('N5', n5Cards),
      N4: selectCardsForDeck('N4', n4Cards),
      N3: selectCardsForDeck('N3', n3Cards),
      N2: selectCardsForDeck('N2', n2Cards),
      N1: selectCardsForDeck('N1', n1Cards),
      N5_BUNPOU: selectCardsForDeck('N5_BUNPOU', bunpouN5AnkiCards),
      N4_BUNPOU: selectCardsForDeck('N4_BUNPOU', bunpouN4AnkiCards),
      N3_BUNPOU: selectCardsForDeck('N3_BUNPOU', bunpouN3AnkiCards),
      N2_BUNPOU: selectCardsForDeck('N2_BUNPOU', bunpouAnkiCards),
      N1_BUNPOU: selectCardsForDeck('N1_BUNPOU', bunpouN1AnkiCards),
    }),
    [
      n5Cards,
      n4Cards,
      n3Cards,
      n2Cards,
      n1Cards,
      bunpouN5AnkiCards,
      bunpouN4AnkiCards,
      bunpouN3AnkiCards,
      bunpouAnkiCards,
      bunpouN1AnkiCards,
    ],
  );

  const dueAnkiCount = useMemo(() => {
    let totalDue = 0;
    for (const id of ALL_ANKI_DECK_IDS) {
      const cards = deckCardsById[id];
      if (cards.length === 0) continue;
      const settings = getEffectiveDeckSettings(appState.ankiEngine, id);
      const stats = computeDeckStatistics(
        id,
        cards,
        appState.ankiSrs,
        settings,
        appState.ankiEngine.deckDaily[id],
      );
      totalDue += stats.dueTodayCount;
    }
    return totalDue;
  }, [deckCardsById, appState.ankiSrs, appState.ankiEngine]);

  const learnedAnkiCount = useMemo(() => {
    let count = 0;
    for (const card of unlockedAnkiCards) {
      const st = resolveCardState(appState.ankiSrs[card.id]);
      if (st === 'learning' || st === 'review' || st === 'relearning') {
        count += 1;
      }
    }
    return count;
  }, [unlockedAnkiCards, appState.ankiSrs]);

  const equivalentEstimate = useMemo(
    () =>
      estimateEquivalentJlptLevelWithForms({
        packetsProgress: appState.packetsProgress,
        fallbackFirstPacket: firstPacketState,
        latestReport: appState.latestReport,
        getPacketForms: tryOutFormsResolver,
      }),
    [
      appState.latestReport,
      appState.packetsProgress,
      firstPacketState,
      tryOutFormsResolver,
    ],
  );

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      if (tab === 'home' && homeFocusView !== null) {
        setHomeFocusView(null);
      }
      if (tab === activeTab) return;

      if (tab === 'messages') {
        if (!adminSessionToken) {
          setAdminLoginModalOpen(true);
          return;
        }
        const openMessagesTab = () => {
          pushNavHistory('tab-messages');
          setHomeFocusView(null);
          setAdminMessagesTabActive(true);
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
        };
        if (requestTryOutExit(openMessagesTab)) {
          return;
        }
        openMessagesTab();
        return;
      }

      const navigateToTab = () => {
        const nextRoute: AppUrlRoute =
          tab === 'learn'
            ? {
                tab: 'learn',
                sub: loadMateriTab(),
                level: loadMateriLevel(),
              }
            : { tab };
        pushNavHistory(`tab-${tab}`, nextRoute);
        setHomeFocusView(null);
        setAdminMessagesTabActive(false);
        setTabHistory((prev) => [...prev.slice(-9), tab]);
        setAppState((prev) => ({ ...prev, lastTab: tab }));
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      };

      if (requestTryOutExit(navigateToTab)) {
        return;
      }

      navigateToTab();
    },
    [
      activeTab,
      adminSessionToken,
      homeFocusView,
      pushNavHistory,
      requestTryOutExit,
    ],
  );

  const handleLearnRouteChange = useCallback(
    (sub: MateriTab, level: JlptLevel, mode: 'push' | 'replace') => {
      setActiveLearnRoute({ sub, level });
      const route: AppUrlRoute = { tab: 'learn', sub, level };
      if (mode === 'push') {
        pushNavHistory(`learn-${sub}`, route);
      } else {
        replaceNavRoute(route);
      }
    },
    [pushNavHistory, replaceNavRoute],
  );

  const handleLogoSecretTrigger = useCallback(() => {
    if (adminSessionToken) {
      handleSelectTab('messages');
      return;
    }
    setAdminLoginModalOpen(true);
  }, [adminSessionToken, handleSelectTab]);

  const handleAdminAuthenticated = useCallback((token: string) => {
    setAdminSessionToken(token);
    setAdminLoginModalOpen(false);
    setHomeFocusView(null);
    setAdminMessagesTabActive(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleLockAdmin = useCallback(() => {
    const tokenToRevoke = adminSessionToken;
    setAdminSessionToken(null);
    setAdminMessagesTabActive(false);
    setAdminOpenMessagesCount(0);
    void logoutAdminInbox(tokenToRevoke);
  }, [adminSessionToken]);

  const handleAdminSessionExpired = useCallback(() => {
    setAdminSessionToken(null);
    setAdminMessagesTabActive(false);
    setAdminOpenMessagesCount(0);
    setAdminLoginModalOpen(true);
  }, []);

  const handleOpenHomeFocus = useCallback(
    (view: 'challenges' | 'work' | 'numbers' | 'partikel-konjugasi') => {
      pushNavHistory(
        `home-${view}`,
        view === 'challenges' ? { tab: 'home', view: 'challenges' } : { tab: 'home' },
      );
      setAdminMessagesTabActive(false);
      setHomeFocusView(view);
      if (activeTab !== 'home') {
        setTabHistory((prev) => [...prev.slice(-9), 'home']);
        setAppState((prev) => ({ ...prev, lastTab: 'home' }));
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [activeTab, pushNavHistory],
  );

  const handleOpenParticleConjugation = useCallback(
    (level?: JlptLevel) => {
      setParticleStudioLevel(level);
      handleOpenHomeFocus('partikel-konjugasi');
    },
    [handleOpenHomeFocus],
  );

  const handleOpenDokkai = useCallback(() => {
    const level = appState.onboarding.targetLevel || loadMateriLevel();
    saveMateriLevel(level);
    saveMateriTab('dokkai');
    setLearnUrlSync({
      sub: 'dokkai',
      level,
      nonce: Date.now(),
    });
    handleSelectTab('learn');
  }, [appState.onboarding.targetLevel, handleSelectTab]);

  const handleCloseHomeFocus = useCallback(() => {
    setHomeFocusView(null);
    replaceNavRoute({ tab: 'home' });
    popHistoryOnUiClose();
  }, [popHistoryOnUiClose, replaceNavRoute]);

  const handleOpenTryOut = useCallback(() => {
    handleSelectTab('tryout');
  }, [handleSelectTab]);

  const handleOpenSettings = useCallback(() => {
    if (!settingsOpen) {
      pushNavHistory('settings');
      setSettingsOpen(true);
    }
  }, [pushNavHistory, settingsOpen]);

  const handleCloseSettings = useCallback(() => {
    if (settingsOpen) {
      setSettingsOpen(false);
      popHistoryOnUiClose();
    }
  }, [popHistoryOnUiClose, settingsOpen]);

  const handleOpenChangelogFromSettings = useCallback(() => {
    if (settingsOpen) {
      setSettingsOpen(false);
    }
    handleSelectTab('profile');
    setProfileChangelogNonce((n) => n + 1);
  }, [handleSelectTab, settingsOpen]);

  const handleOpenHelp = useCallback(() => {
    if (!helpModalOpen) {
      pushNavHistory('help');
      setHelpModalOpen(true);
    }
  }, [helpModalOpen, pushNavHistory]);

  const handleCloseHelp = useCallback(() => {
    if (helpModalOpen) {
      setHelpModalOpen(false);
      popHistoryOnUiClose();
    }
  }, [helpModalOpen, popHistoryOnUiClose]);

  const handleJumpToKanaFromHelp = useCallback(() => {
    saveMateriTab('kana');
    setExternalLessonTarget({
      tab: 'kana',
      level: 'N5',
      chapterNumber: 1,
      nonce: Date.now(),
    });
    handleSelectTab('learn');
  }, [handleSelectTab]);

  const handleLoginSuccess = useCallback(
    (profile: AuthenticatedUserProfile) => {
      setAccountDeletedNotice(null);
      setShowLoginScreen(false);
      applyAuthenticatedProfile(profile);
    },
    [applyAuthenticatedProfile],
  );

  const handleFinishBeginnerOnboarding = useCallback(
    (result: {
      level: JlptLevel;
      mulaiDariNol: boolean;
      targetHarian: DailyTargetTier;
      openFirstLesson: boolean;
    }) => {
      const updated = completeBeginnerOnboarding({
        level: result.level,
        mulaiDariNol: result.mulaiDariNol,
        targetHarian: result.targetHarian,
      });
      const effectiveLevel = updated.level;
      const estMinutes =
        DAILY_TARGET_OPTIONS.find((opt) => opt.value === result.targetHarian)
          ?.estMinutes ?? 15;
      saveMateriLevel(effectiveLevel);
      saveMateriTab('kanji');

      const guestProfile: AuthenticatedUserProfile = {
        ...GUEST_PROFILE,
        selfAssessedLevel: effectiveLevel,
        targetLevel: effectiveLevel,
        dailyMinutes: estMinutes,
        onboardingCompleted: true,
      };
      setShowLoginScreen(false);
      applyAuthenticatedProfile(guestProfile);

      if (result.openFirstLesson) {
        setAppState((prev) => ({
          ...prev,
          lastTab: 'learn',
          onboarding: {
            ...prev.onboarding,
            completed: true,
            selfAssessedLevel: effectiveLevel,
            targetLevel: effectiveLevel,
            dailyMinutes: estMinutes,
          },
        }));
        setExternalLessonTarget({
          tab: 'kanji',
          level: effectiveLevel,
          chapterNumber: 1,
          nonce: Date.now(),
        });
      }
    },
    [applyAuthenticatedProfile],
  );

  const handleSkipBeginnerOnboarding = useCallback(() => {
    const updated = skipBeginnerOnboarding();
    const guestProfile: AuthenticatedUserProfile = {
      ...GUEST_PROFILE,
      selfAssessedLevel: updated.level,
      targetLevel: updated.level,
      dailyMinutes:
        DAILY_TARGET_OPTIONS.find((opt) => opt.value === updated.targetHarian)
          ?.estMinutes ?? 15,
      onboardingCompleted: true,
    };
    setShowLoginScreen(false);
    applyAuthenticatedProfile(guestProfile);
  }, [applyAuthenticatedProfile]);

  const handleLogout = useCallback(() => {
    const uidBeforeLogout = activeUserIdRef.current;
    void flushPendingAnkiWrites(uidBeforeLogout ?? undefined).finally(() => {
      void logoutAccount();
    });
    void logoutAdminInbox(adminSessionToken);
    activeUserIdRef.current = null;
    loadedUserIdRef.current = null;
    setAuthProfile(null);
    setNeedsAuth(true);
    setShowLoginScreen(true);
    setSettingsOpen(false);
    setFeedbackModalOpen(false);
    setLegalModalTab(null);
    setDeleteAccountModalOpen(false);
    setAdminLoginModalOpen(false);
    setAdminSessionToken(null);
    setAdminMessagesTabActive(false);
    setAdminOpenMessagesCount(0);
    // Clear in-memory state immediately so the next account starts completely isolated
    setAppState(createDefaultAppState());
  }, [adminSessionToken]);

  const handleAccountDeleted = useCallback(
    (deletedUid: string | null) => {
      const targetUid = deletedUid ?? activeUserIdRef.current;
      clearPendingAnkiWrites(targetUid ?? undefined);
      clearDeletedAccountLocalData(targetUid);
      resetBeginnerProgressMemoryCache();
      setDailyDrillDoneDate(null);
      void logoutAdminInbox(adminSessionToken);
      activeUserIdRef.current = null;
      loadedUserIdRef.current = null;
      setAuthProfile(null);
      setNeedsAuth(true);
      setShowLoginScreen(true);
      setSettingsOpen(false);
      setFeedbackModalOpen(false);
      setLegalModalTab(null);
      setDeleteAccountModalOpen(false);
      setAdminLoginModalOpen(false);
      setAdminSessionToken(null);
      setAdminMessagesTabActive(false);
      setAdminOpenMessagesCount(0);
      setAccountDeletedNotice(
        'Akun dan seluruh data belajarmu berhasil dihapus secara permanen.',
      );
      setAppState(createDefaultAppState());
    },
    [adminSessionToken],
  );

  const arenaGeneratorRef = useRef<
    typeof import('./utils/challengeArenaGenerator') | null
  >(null);
  const loadArenaGenerator = useCallback(async () => {
    if (arenaGeneratorRef.current) return arenaGeneratorRef.current;
    const mod = await import('./utils/challengeArenaGenerator');
    arenaGeneratorRef.current = mod;
    return mod;
  }, []);

  const prepareCampaignStage = useCallback(
    async (stage: ChallengeStage): Promise<ChallengeStage> => {
      if (stage.stageKind === 'blitz-mission') {
        const { generateArenaQuestionBatch } = await loadArenaGenerator();
        const dynamicQuestions = generateArenaQuestionBatch({
          level: stage.jlptLevel,
          ankiCards: allVocabCards,
          bunpouItems: allBunpouItems,
          seedSalt: `${stage.id}-${Date.now()}`,
          count: 42,
          mode: 'blitz',
          wave: 1,
        });
        return {
          ...stage,
          questions:
            dynamicQuestions.length >= 10 ? dynamicQuestions : stage.questions,
        };
      }
      return stage;
    },
    [allBunpouItems, allVocabCards, loadArenaGenerator],
  );

  const handleStartChallenge = useCallback(
    (stage: ChallengeStage) => {
      const stageIdx = CHALLENGE_STAGES.findIndex((s) => s.id === stage.id);
      if (
        stageIdx >= 0 &&
        !isStageUnlocked(stageIdx, allCampaignStageIds, mergedCompletedLevels)
      ) {
        return;
      }
      void prepareCampaignStage(stage).then((prepared) => {
        pushNavHistory(`challenge-${prepared.id}`);
        setChallengeHasProgress(false);
        setChallengeRunNonce((n) => n + 1);
        setActiveChallengeStage(prepared);
      });
    },
    [
      allCampaignStageIds,
      mergedCompletedLevels,
      prepareCampaignStage,
      pushNavHistory,
    ],
  );

  const handleAttemptCloseChallenge = useCallback(() => {
    if (challengeHasProgress) {
      setExitConfirm({
        title: 'Keluar dari Tantangan?',
        description:
          'Progres soal pada level ini belum disimpan sebelum selesai. Yakin ingin keluar?',
        confirmLabel: 'Ya, Keluar',
        onConfirm: () => {
          setExitConfirm(null);
          setChallengeHasProgress(false);
          setActiveChallengeStage(null);
          popHistoryOnUiClose();
        },
      });
    } else {
      setActiveChallengeStage(null);
      popHistoryOnUiClose();
    }
  }, [challengeHasProgress, popHistoryOnUiClose]);

  const handleSelectedTryOutLevelChange = useCallback(
    (level: TryOutLevelOption | null) => {
      if (level && !selectedTryOutLevel) {
        pushNavHistory(`tryout-level-${level}`);
      } else if (!level && selectedTryOutLevel) {
        setPacketOpened(false);
        popHistoryOnUiClose();
      }
      setSelectedTryOutLevel(level);
    },
    [popHistoryOnUiClose, pushNavHistory, selectedTryOutLevel],
  );

  const handlePacketOpenedChange = useCallback(
    (open: boolean) => {
      if (open && !packetOpened) {
        pushNavHistory('tryout-packet');
      } else if (!open && packetOpened) {
        popHistoryOnUiClose();
      }
      setPacketOpened(open);
    },
    [packetOpened, popHistoryOnUiClose, pushNavHistory],
  );

  const handleReportTabChange = useCallback(
    (nextTab: ReportTab) => {
      if (
        requestTryOutExit(() => {
          setActiveReportTab(nextTab);
        })
      ) {
        return;
      }
      setActiveFormPartId(null);
      setActiveReportTab(nextTab);
    },
    [requestTryOutExit],
  );

  const handleActiveFormPartChange = useCallback(
    (partId: TryOutPacketPartId | null) => {
      if (partId) {
        captureTryOutBaseline(selectedPacketId, partId, activePacketState);
        if (!activeFormPartId) {
          pushNavHistory(`tryout-part-${partId}`);
        }
        setActiveFormPartId(partId);
        return;
      }

      if (
        requestTryOutExit(() => {
          popHistoryOnUiClose();
        })
      ) {
        return;
      }

      if (activeFormPartId) {
        popHistoryOnUiClose();
      }
      setActiveFormPartId(null);
    },
    [
      activeFormPartId,
      activePacketState,
      captureTryOutBaseline,
      popHistoryOnUiClose,
      pushNavHistory,
      requestTryOutExit,
      selectedPacketId,
    ],
  );

  const handleSheetViewerOpenChange = useCallback(
    (open: boolean) => {
      if (open && !tryoutSheetOpen) {
        pushNavHistory('tryout-sheet');
      } else if (!open && tryoutSheetOpen) {
        popHistoryOnUiClose();
      }
      setTryoutSheetOpen(open);
    },
    [popHistoryOnUiClose, pushNavHistory, tryoutSheetOpen],
  );

  const handleAnkiModalOpenChange = useCallback(
    (open: boolean) => {
      if (open && !ankiModalOpen) {
        pushNavHistory('anki-modal');
      } else if (!open && ankiModalOpen) {
        popHistoryOnUiClose();
      }
      setAnkiModalOpen(open);
    },
    [ankiModalOpen, popHistoryOnUiClose, pushNavHistory],
  );

  const handleCompleteOnboarding = useCallback(
    async (settings: {
      name: string;
      gender: LearnerGender;
      targetLevel: OnboardingSettings['targetLevel'];
      selfAssessedLevel: OnboardingSettings['selfAssessedLevel'];
      dailyMinutes: number;
      enableReminder: boolean;
    }) => {
      let reminderEnabled = false;
      if (settings.enableReminder) {
        const adapter = getNotificationAdapter();
        if (adapter.isSupported()) {
          const perm = await adapter.requestPermission();
          reminderEnabled = perm === 'granted';
        }
      }

      setAppState((prev) => {
        const nextReminder = {
          ...prev.reminder,
          enabled: reminderEnabled,
        };
        if (reminderEnabled) {
          void getNotificationAdapter().scheduleDailyReminder(nextReminder);
        }
        return {
          ...prev,
          onboarding: {
            completed: true,
            name: settings.name,
            gender: settings.gender,
            targetLevel: settings.targetLevel,
            selfAssessedLevel: settings.selfAssessedLevel,
            dailyMinutes: settings.dailyMinutes,
          },
          reminder: nextReminder,
        };
      });

      if (authProfile) {
        setAuthProfile((prev) =>
          prev
            ? {
                ...prev,
                name: settings.name,
                gender: settings.gender,
                targetLevel: settings.targetLevel,
                selfAssessedLevel: settings.selfAssessedLevel,
                dailyMinutes: settings.dailyMinutes,
                onboardingCompleted: true,
              }
            : prev,
        );
        if (!isLocalOnlyUid(authProfile.uid)) {
          void syncUserProfileToFirestore(authProfile.uid, {
            name: settings.name,
            gender: settings.gender,
            targetLevel: settings.targetLevel,
            selfAssessedLevel: settings.selfAssessedLevel,
            dailyMinutes: settings.dailyMinutes,
            onboardingCompleted: true,
          }).catch(() => {});
        }
      }
      completeBeginnerOnboarding({
        level: settings.selfAssessedLevel,
        mulaiDariNol: settings.selfAssessedLevel === 'N5',
        targetHarian:
          settings.dailyMinutes <= 10
            ? 5
            : settings.dailyMinutes >= 25
              ? 20
              : 10,
      });
    },
    [authProfile],
  );

  // Debounced sync when profile fields (name, gender, level) change after onboarding
  useEffect(() => {
    if (
      !authProfile ||
      isLocalOnlyUid(authProfile.uid) ||
      !appState.onboarding.completed
    ) {
      return;
    }
    const {
      name,
      gender,
      selfAssessedLevel,
      targetLevel,
      dailyMinutes,
      completed,
    } = appState.onboarding;
    if (
      authProfile.name === name &&
      authProfile.gender === gender &&
      authProfile.selfAssessedLevel === selfAssessedLevel &&
      authProfile.targetLevel === targetLevel &&
      authProfile.dailyMinutes === dailyMinutes &&
      authProfile.onboardingCompleted === completed
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void syncUserProfileToFirestore(authProfile.uid, {
        name,
        gender,
        selfAssessedLevel,
        targetLevel,
        dailyMinutes,
        onboardingCompleted: completed,
      })
        .then(() => {
          setAuthProfile((prev) =>
            prev
              ? {
                  ...prev,
                  name,
                  gender,
                  selfAssessedLevel,
                  targetLevel,
                  dailyMinutes,
                  onboardingCompleted: completed,
                }
              : prev,
          );
        })
        .catch(() => {});
    }, 500);

    return () => window.clearTimeout(timer);
  }, [authProfile, appState.onboarding]);

  // Debounced sync of learner progress summary to Firestore so Admin Dashboard sees live learner progress
  const lastSyncedProgressKeyRef = useRef<string>('');

  const computedProgressSummary = useMemo<UserProgressSummary>(() => {
    const srsEntries = Object.values(appState.ankiSrs);
    let reviewedFromSrs = 0;
    let masteredFromSrs = 0;
    for (const entry of srsEntries) {
      if (
        entry.repetitions > 0 ||
        entry.lapses > 0 ||
        Boolean(entry.lastReviewedAt)
      ) {
        reviewedFromSrs += 1;
      }
      if (
        Boolean(entry.isMastered) ||
        (resolveCardState(entry) === 'review' && entry.intervalDays >= 21)
      ) {
        masteredFromSrs += 1;
      }
    }

    const ankiReviewedTotal = Math.max(
      reviewedFromSrs,
      appState.ankiProgress.studiedIds.length,
    );

    const packetsMap = appState.packetsProgress ?? {};
    let tryOutCompletedCount = 0;
    for (const pkt of Object.values(packetsMap)) {
      const submitted = pkt?.packetProgress?.submittedIds?.length ?? 0;
      const completed = pkt?.packetProgress?.completedIds?.length ?? 0;
      if (submitted > 0 || completed > 0) {
        tryOutCompletedCount += 1;
      }
    }

    const activeDateKeys = Object.entries(appState.activityLog.days)
      .filter(([, entry]) => (entry?.total ?? 0) > 0)
      .map(([key]) => key)
      .sort();
    const lastActiveDate =
      activeDateKeys[activeDateKeys.length - 1] ??
      (appState.gameProgress.totalXp > 0 || ankiReviewedTotal > 0
        ? getLocalDateKey()
        : '');

    return {
      xp: Math.max(0, Math.round(appState.gameProgress.totalXp)),
      learnerLevel: Math.max(1, levelProgress.level),
      streakDays: Math.max(0, getDailyStreak(appState.activityLog)),
      ankiReviewedTotal,
      ankiMasteredTotal: masteredFromSrs,
      tryOutCompletedCount,
      challengeClearedCount: completedCampaignStagesCount,
      lastActiveDate,
    };
  }, [
    appState.ankiSrs,
    appState.ankiProgress.studiedIds.length,
    appState.packetsProgress,
    appState.activityLog,
    appState.gameProgress.totalXp,
    levelProgress.level,
    completedCampaignStagesCount,
  ]);

  useEffect(() => {
    if (!authProfile || isLocalOnlyUid(authProfile.uid)) {
      lastSyncedProgressKeyRef.current = '';
      return;
    }

    const serialized = `${authProfile.uid}:${JSON.stringify(computedProgressSummary)}`;
    if (lastSyncedProgressKeyRef.current === serialized) {
      return;
    }

    // Also skip write if Firestore profile already has identical summary
    if (
      authProfile.progressSummary &&
      JSON.stringify(authProfile.progressSummary) ===
        JSON.stringify(computedProgressSummary)
    ) {
      lastSyncedProgressKeyRef.current = serialized;
      return;
    }

    let committed = false;
    const commitProgress = () => {
      if (committed) return;
      committed = true;
      void syncUserProfileToFirestore(authProfile.uid, {
        progressSummary: computedProgressSummary,
      })
        .then(() => {
          lastSyncedProgressKeyRef.current = serialized;
        })
        .catch(() => {});
    };

    const timer = window.setTimeout(commitProgress, 8000);
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        window.clearTimeout(timer);
        commitProgress();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', commitProgress);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', commitProgress);
    };
  }, [authProfile, computedProgressSummary]);

  const handleRateAnkiCard = useCallback(
    (
      deckId: AnkiDeckId,
      card: AnkiCard,
      rating: AnkiRating,
      session: AnkiStudySession | null,
    ): number => {
      const nowMs = Date.now();
      const uid = activeUserIdRef.current ?? undefined;
      const xpAwarded = ANKI_RATING_XP[rating];
      setJustCompletedSession(true);

      setAppState((prev) => {
        const settings = getEffectiveDeckSettings(prev.ankiEngine, deckId);
        const result = applyAnkiCardReview({
          deckId,
          card,
          rating,
          userId: uid,
          prevCardState: prev.ankiSrs[card.id],
          settings,
          daily: prev.ankiEngine.deckDaily[deckId],
          session: prev.ankiEngine.deckSessions[deckId] ?? session,
          nowMs,
        });

        const prevStudied = prev.ankiProgress.studiedIds;
        const nextStudied = prevStudied.includes(card.id)
          ? prevStudied
          : [...prevStudied, card.id];

        const nextAgain =
          result.nextCardState.state === 'learning' ||
          result.nextCardState.state === 'relearning'
            ? prev.ankiProgress.againIds.includes(card.id)
              ? prev.ankiProgress.againIds
              : [...prev.ankiProgress.againIds, card.id]
            : prev.ankiProgress.againIds.filter((id) => id !== card.id);

        if (!isLocalOnlyUid(uid) && uid) {
          void saveAnkiReviewToFirestore({
            userId: uid,
            deckId,
            cardState: result.nextCardState,
            settings,
            daily: result.nextDaily,
            activeSession: result.nextSession,
          });
        }

        queueMicrotask(() => {
          recordBeginnerAnkiReview({
            cardId: card.id,
            intervalDays: result.nextCardState.intervalDays,
          });
        });

        return {
          ...prev,
          ankiProgress: { studiedIds: nextStudied, againIds: nextAgain },
          ankiSrs: { ...prev.ankiSrs, [card.id]: result.nextCardState },
          ankiEngine: {
            ...prev.ankiEngine,
            deckDaily: {
              ...prev.ankiEngine.deckDaily,
              [deckId]: result.nextDaily,
            },
            deckSessions: {
              ...prev.ankiEngine.deckSessions,
              [deckId]: result.nextSession,
            },
          },
          gameProgress: {
            ...prev.gameProgress,
            totalXp: prev.gameProgress.totalXp + result.xpAwarded,
          },
          activityLog: recordStudyActivity(prev.activityLog, 'anki'),
        };
      });

      return xpAwarded;
    },
    [],
  );

  const handleUpdateDeckSettings = useCallback(
    (
      deckId: AnkiDeckId,
      patch: Partial<AnkiDeckSettings>,
      applyGlobal: boolean = false,
    ) => {
      const uid = activeUserIdRef.current;
      setAppState((prev) => {
        const nextDeckSettings = { ...prev.ankiEngine.deckSettings };
        const targetDecks: readonly AnkiDeckId[] = applyGlobal
          ? ALL_ANKI_DECK_IDS
          : [deckId];

        for (const id of targetDecks) {
          const current = getEffectiveDeckSettings(prev.ankiEngine, id);
          const merged = sanitizeDeckSettings(id, { ...current, ...patch });
          nextDeckSettings[id] = merged;

          if (!isLocalOnlyUid(uid) && uid) {
            void saveAnkiDeckStateToFirestore({
              userId: uid,
              deckId: id,
              settings: merged,
              daily: getOrResetDeckDailyProgress(prev.ankiEngine.deckDaily[id]),
              activeSession: prev.ankiEngine.deckSessions[id] ?? null,
            });
          }
        }

        return {
          ...prev,
          ankiEngine: {
            ...prev.ankiEngine,
            deckSettings: nextDeckSettings,
          },
        };
      });
    },
    [],
  );

  const handleResetDeckSettings = useCallback((deckId: AnkiDeckId) => {
    const uid = activeUserIdRef.current;
    const defaults = getDefaultDeckSettings(deckId);
    setAppState((prev) => {
      if (!isLocalOnlyUid(uid) && uid) {
        void saveAnkiDeckStateToFirestore({
          userId: uid,
          deckId,
          settings: defaults,
          daily: getOrResetDeckDailyProgress(prev.ankiEngine.deckDaily[deckId]),
          activeSession: prev.ankiEngine.deckSessions[deckId] ?? null,
        });
      }
      return {
        ...prev,
        ankiEngine: {
          ...prev.ankiEngine,
          deckSettings: {
            ...prev.ankiEngine.deckSettings,
            [deckId]: defaults,
          },
        },
      };
    });
  }, []);

  const handleUpdateDeckDaily = useCallback(
    (deckId: AnkiDeckId, daily: AnkiDeckDailyProgress) => {
      const uid = activeUserIdRef.current;
      setAppState((prev) => {
        const prevDaily = prev.ankiEngine.deckDaily[deckId];
        if (
          prevDaily &&
          prevDaily.dateKey === daily.dateKey &&
          prevDaily.dailyNewOrderDateKey === daily.dailyNewOrderDateKey &&
          prevDaily.dailyNewOrderIds.length === daily.dailyNewOrderIds.length &&
          prevDaily.extraReviewQuotaToday === daily.extraReviewQuotaToday &&
          prevDaily.newCardIdsToday.length === daily.newCardIdsToday.length &&
          prevDaily.reviewCompletionsToday === daily.reviewCompletionsToday
        ) {
          return prev;
        }
        if (!isLocalOnlyUid(uid) && uid) {
          void saveAnkiDeckStateToFirestore({
            userId: uid,
            deckId,
            settings: getEffectiveDeckSettings(prev.ankiEngine, deckId),
            daily,
            activeSession: prev.ankiEngine.deckSessions[deckId] ?? null,
          });
        }
        return {
          ...prev,
          ankiEngine: {
            ...prev.ankiEngine,
            deckDaily: {
              ...prev.ankiEngine.deckDaily,
              [deckId]: daily,
            },
          },
        };
      });
    },
    [],
  );

  const handleUpdateDeckSession = useCallback(
    (deckId: AnkiDeckId, session: AnkiStudySession | null) => {
      const uid = activeUserIdRef.current;
      setAppState((prev) => {
        if (!isLocalOnlyUid(uid) && uid) {
          void saveAnkiDeckStateToFirestore({
            userId: uid,
            deckId,
            settings: getEffectiveDeckSettings(prev.ankiEngine, deckId),
            daily: getOrResetDeckDailyProgress(prev.ankiEngine.deckDaily[deckId]),
            activeSession: session,
          });
        }
        return {
          ...prev,
          ankiEngine: {
            ...prev.ankiEngine,
            deckSessions: {
              ...prev.ankiEngine.deckSessions,
              [deckId]: session,
            },
          },
        };
      });
    },
    [],
  );

  const handleExtendTodayReviewQuota = useCallback(
    (deckId: AnkiDeckId, extraCount: number) => {
      const uid = activeUserIdRef.current;
      setAppState((prev) => {
        const currentDaily = getOrResetDeckDailyProgress(
          prev.ankiEngine.deckDaily[deckId],
        );
        const nextDaily: AnkiDeckDailyProgress = {
          ...currentDaily,
          extraReviewQuotaToday: Math.min(
            1000,
            currentDaily.extraReviewQuotaToday + Math.max(1, extraCount),
          ),
        };
        if (!isLocalOnlyUid(uid) && uid) {
          void saveAnkiDeckStateToFirestore({
            userId: uid,
            deckId,
            settings: getEffectiveDeckSettings(prev.ankiEngine, deckId),
            daily: nextDaily,
            activeSession: prev.ankiEngine.deckSessions[deckId] ?? null,
          });
        }
        return {
          ...prev,
          ankiEngine: {
            ...prev.ankiEngine,
            deckDaily: {
              ...prev.ankiEngine.deckDaily,
              [deckId]: nextDaily,
            },
          },
        };
      });
    },
    [],
  );

  const handleToggleSuspendAnkiCard = useCallback(
    (deckId: AnkiDeckId, card: AnkiCard) => {
      const uid = activeUserIdRef.current;
      setAppState((prev) => {
        const existing = prev.ankiSrs[card.id];
        const currentState = resolveCardState(existing);
        const nextCardState =
          currentState === 'suspended'
            ? unsuspendAnkiCard(existing)
            : suspendAnkiCard(existing, {
                cardId: card.id,
                userId: uid ?? undefined,
                deckId,
                category:
                  card.category ??
                  (deckId.includes('BUNPOU') ? 'bunpou' : 'kosakata'),
                jlptLevel:
                  card.jlptLevel ??
                  (deckId.replace('_BUNPOU', '') as
                    | 'N5'
                    | 'N4'
                    | 'N3'
                    | 'N2'
                    | 'N1'),
              });

        // Remove newly suspended card from active session if present
        const currentSession = prev.ankiEngine.deckSessions[deckId] ?? null;
        let nextSession = currentSession;
        if (
          nextCardState?.state === 'suspended' &&
          currentSession &&
          currentSession.queueCardIds.includes(card.id)
        ) {
          const filteredQueue = currentSession.queueCardIds.filter(
            (id) => id !== card.id,
          );
          nextSession =
            filteredQueue.length > 0
              ? {
                  ...currentSession,
                  queueCardIds: filteredQueue,
                  currentIndex: Math.min(
                    currentSession.currentIndex,
                    filteredQueue.length - 1,
                  ),
                  updatedAt: new Date().toISOString(),
                }
              : null;
        }

        const settings = getEffectiveDeckSettings(prev.ankiEngine, deckId);
        const daily = getOrResetDeckDailyProgress(
          prev.ankiEngine.deckDaily[deckId],
        );

        const nextSrs = { ...prev.ankiSrs };
        if (nextCardState) {
          nextSrs[card.id] = nextCardState;
          if (!isLocalOnlyUid(uid) && uid) {
            void saveAnkiReviewToFirestore({
              userId: uid,
              deckId,
              cardState: nextCardState,
              settings,
              daily,
              activeSession: nextSession,
            });
          }
        } else {
          delete nextSrs[card.id];
          if (!isLocalOnlyUid(uid) && uid) {
            void deleteAnkiCardFromFirestore(uid, deckId, card.id);
          }
        }

        return {
          ...prev,
          ankiSrs: nextSrs,
          ankiEngine: {
            ...prev.ankiEngine,
            deckSessions: {
              ...prev.ankiEngine.deckSessions,
              [deckId]: nextSession,
            },
          },
        };
      });
    },
    [],
  );

  const handleResetDeckProgress = useCallback(
    (deckId: AnkiDeckId) => {
      const uid = activeUserIdRef.current;
      const deckCardIds = new Set(
        (deckCardsById[deckId] ?? []).map((card) => card.id),
      );
      setAppState((prev) => {
        const nextSrs = { ...prev.ankiSrs };
        const deletedIds: string[] = [];
        for (const [cardId, record] of Object.entries(nextSrs)) {
          if (deckCardIds.has(cardId) || record.deckId === deckId) {
            delete nextSrs[cardId];
            deletedIds.push(cardId);
          }
        }
        const nextStudied = prev.ankiProgress.studiedIds.filter(
          (id) => !deckCardIds.has(id),
        );
        const nextAgain = prev.ankiProgress.againIds.filter(
          (id) => !deckCardIds.has(id),
        );

        const settings = getEffectiveDeckSettings(prev.ankiEngine, deckId);
        if (!isLocalOnlyUid(uid) && uid) {
          void resetDeckProgressInFirestore({
            userId: uid,
            deckId,
            cardIds: deletedIds,
            settings,
          });
        }

        return {
          ...prev,
          ankiProgress: { studiedIds: nextStudied, againIds: nextAgain },
          ankiSrs: nextSrs,
          ankiEngine: {
            ...prev.ankiEngine,
            deckDaily: {
              ...prev.ankiEngine.deckDaily,
              [deckId]: createEmptyDeckDailyProgress(),
            },
            deckSessions: {
              ...prev.ankiEngine.deckSessions,
              [deckId]: null,
            },
          },
        };
      });
    },
    [deckCardsById],
  );

  const handleMarkLessonReviewed = useCallback((lessonId: string) => {
    const kind: 'kanji' | 'kosakata' | 'bunpou' = lessonId.startsWith('kanji:')
      ? 'kanji'
      : lessonId.startsWith('kosakata:')
        ? 'kosakata'
        : 'bunpou';
    markBeginnerItemStatus(lessonId, 'dipelajari', { kind });

    setAppState((prev) => {
      const alreadyReviewed =
        prev.activityLog.reviewedLessonIds.includes(lessonId);
      return {
        ...prev,
        gameProgress: {
          ...prev.gameProgress,
          totalXp: prev.gameProgress.totalXp + (alreadyReviewed ? 0 : 5),
        },
        activityLog: recordStudyActivity(prev.activityLog, 'learn', {
          reviewedLessonId: lessonId,
        }),
      };
    });
  }, []);

  const handleReportCompleted = useCallback((report: ComputedTryOutReport) => {
    const tryOutXp = 80 + Math.round(report.average * 0.4);
    setAppState((prev) => ({
      ...prev,
      latestReport: report,
      gameProgress: {
        ...prev.gameProgress,
        totalXp: prev.gameProgress.totalXp + tryOutXp,
      },
      activityLog: recordStudyActivity(prev.activityLog, 'tryout'),
    }));
  }, []);

  // Packet state updater is defined earlier alongside Try Out exit guard.

  const handleTogglePacketPart = useCallback(
    (partId: TryOutPacketPartId) => {
      const partMeta = getTryOutPacketParts(selectedPacketId).find(
        (p) => p.id === partId,
      );
      const xpReward = partMeta?.xpReward ?? 50;

      setAppState((prev) => {
        const currentSlice = getPacketState(prev, selectedPacketId);
        const { nextCompletedIds } = toggleTryOutPartCompletion(
          currentSlice.packetProgress.completedIds,
          partId,
          xpReward,
        );
        const isMarkingDone = nextCompletedIds.includes(partId);
        const shouldAwardXp =
          isMarkingDone &&
          !currentSlice.packetProgress.awardedIds.includes(partId);

        const nextState = updatePacketState(prev, selectedPacketId, (slice) => ({
          ...slice,
          packetProgress: {
            ...slice.packetProgress,
            completedIds: nextCompletedIds,
            awardedIds: shouldAwardXp
              ? [...slice.packetProgress.awardedIds, partId]
              : slice.packetProgress.awardedIds,
          },
        }));

        return {
          ...nextState,
          gameProgress: {
            ...nextState.gameProgress,
            totalXp:
              nextState.gameProgress.totalXp + (shouldAwardXp ? xpReward : 0),
          },
          activityLog: isMarkingDone
            ? recordStudyActivity(nextState.activityLog, 'tryout')
            : nextState.activityLog,
        };
      });
    },
    [selectedPacketId, updatePacketState],
  );

  const handleChangePartAnswer = useCallback(
    (partId: TryOutPacketPartId, fieldId: string, value: string) => {
      setAppState((prev) =>
        updatePacketState(prev, selectedPacketId, (slice) => ({
          ...slice,
          packetProgress: {
            ...slice.packetProgress,
            answersByPart: {
              ...slice.packetProgress.answersByPart,
              [partId]: {
                ...slice.packetProgress.answersByPart[partId],
                [fieldId]: value,
              },
            },
          },
        })),
      );
    },
    [selectedPacketId, updatePacketState],
  );

  const handleTogglePartFlag = useCallback(
    (partId: TryOutPacketPartId, itemId: string) => {
      setAppState((prev) =>
        updatePacketState(prev, selectedPacketId, (slice) => {
          const current = slice.tryoutFlaggedIds[partId] ?? [];
          const exists = current.includes(itemId);
          return {
            ...slice,
            tryoutFlaggedIds: {
              ...slice.tryoutFlaggedIds,
              [partId]: exists
                ? current.filter((id) => id !== itemId)
                : [...current, itemId],
            },
          };
        }),
      );
    },
    [selectedPacketId, updatePacketState],
  );

  const handlePartElapsedChange = useCallback(
    (partId: TryOutPacketPartId, seconds: number) => {
      if (
        tryoutDiscardLockRef.current?.packetId === selectedPacketId &&
        tryoutDiscardLockRef.current?.partId === partId
      ) {
        return;
      }
      setAppState((prev) => {
        const currentSlice = getPacketState(prev, selectedPacketId);
        if (currentSlice.tryoutTimers[partId] === seconds) {
          return prev;
        }
        return updatePacketState(prev, selectedPacketId, (slice) => ({
          ...slice,
          tryoutTimers: {
            ...slice.tryoutTimers,
            [partId]: seconds,
          },
        }));
      });
    },
    [selectedPacketId, updatePacketState],
  );

  const handleAudioStateChange = useCallback(
    (audioState: { currentTime: number; playbackRate: number }) => {
      if (tryoutDiscardLockRef.current?.packetId === selectedPacketId) {
        return;
      }
      setAppState((prev) =>
        updatePacketState(prev, selectedPacketId, (slice) => ({
          ...slice,
          choukaiAudio: audioState,
        })),
      );
    },
    [selectedPacketId, updatePacketState],
  );

  const handleSubmitPartForm = useCallback(
    (partId: TryOutPacketPartId) => {
      const partMeta = getTryOutPacketParts(selectedPacketId).find(
        (p) => p.id === partId,
      );
      const xpReward = partMeta?.xpReward ?? 50;

      setAppState((prev) => {
        const currentSlice = getPacketState(prev, selectedPacketId);
        const shouldAwardXp =
          !currentSlice.packetProgress.awardedIds.includes(partId);
        const nextState = updatePacketState(
          prev,
          selectedPacketId,
          (slice) => ({
            ...slice,
            packetProgress: {
              ...slice.packetProgress,
              completedIds: slice.packetProgress.completedIds.includes(partId)
                ? slice.packetProgress.completedIds
                : [...slice.packetProgress.completedIds, partId],
              submittedIds: slice.packetProgress.submittedIds.includes(partId)
                ? slice.packetProgress.submittedIds
                : [...slice.packetProgress.submittedIds, partId],
              awardedIds: shouldAwardXp
                ? [...slice.packetProgress.awardedIds, partId]
                : slice.packetProgress.awardedIds,
            },
          }),
        );

        return {
          ...nextState,
          gameProgress: {
            ...nextState.gameProgress,
            totalXp:
              nextState.gameProgress.totalXp + (shouldAwardXp ? xpReward : 0),
          },
          activityLog: recordStudyActivity(nextState.activityLog, 'tryout'),
        };
      });
    },
    [selectedPacketId, updatePacketState],
  );

  const handleReopenPartForm = useCallback(
    (partId: TryOutPacketPartId) => {
      captureTryOutBaseline(selectedPacketId, partId, activePacketState);
      setAppState((prev) =>
        updatePacketState(prev, selectedPacketId, (slice) => ({
          ...slice,
          packetProgress: {
            ...slice.packetProgress,
            submittedIds: slice.packetProgress.submittedIds.filter(
              (id) => id !== partId,
            ),
          },
        })),
      );
    },
    [activePacketState, captureTryOutBaseline, selectedPacketId, updatePacketState],
  );

  const handleResetPartForm = useCallback(
    (partId: TryOutPacketPartId) => {
      setAppState((prev) =>
        updatePacketState(prev, selectedPacketId, (slice) => ({
          ...slice,
          packetProgress: {
            ...slice.packetProgress,
            submittedIds: slice.packetProgress.submittedIds.filter(
              (id) => id !== partId,
            ),
            answersByPart: {
              ...slice.packetProgress.answersByPart,
              [partId]: {},
            },
          },
          tryoutTimers: {
            ...slice.tryoutTimers,
            [partId]: 0,
          },
          tryoutFlaggedIds: {
            ...slice.tryoutFlaggedIds,
            [partId]: [],
          },
        })),
      );
    },
    [selectedPacketId, updatePacketState],
  );

  const handleCompleteChallenge = useCallback(
    (stage: ChallengeStage, evaluation: ChallengeEvaluation) => {
      const mode = stage.mode ?? 'stage';
      const isCampaign = Boolean(stage.isCampaignStage);

      // 1. Free-play Blitz or Campaign Blitz Mission
      if (mode === 'blitz') {
        setJustCompletedSession(true);
        setAppState((prev) => {
          const prevArcade = prev.gameProgress.arcadeRecords ?? {
            blitzBestByLevel: {},
            survivalBestByLevel: {},
            defeatedBosses: {},
          };
          const prevBest = prevArcade.blitzBestByLevel[stage.jlptLevel];
          const nextScore = evaluation.score ?? 0;
          const nextCombo = evaluation.maxCombo ?? 0;
          const nextBest = {
            bestScore: Math.max(prevBest?.bestScore ?? 0, nextScore),
            bestCombo: Math.max(prevBest?.bestCombo ?? 0, nextCombo),
            bestCorrect: Math.max(
              prevBest?.bestCorrect ?? 0,
              evaluation.correctCount,
            ),
          };

          let nextCompletedLevels = prev.gameProgress.completedLevels;
          if (isCampaign && evaluation.passed && evaluation.stars > 0) {
            const earnedStars = evaluation.stars as 1 | 2 | 3;
            const existing = prev.gameProgress.completedLevels[stage.id];
            nextCompletedLevels = {
              ...prev.gameProgress.completedLevels,
              [stage.id]: {
                stars: existing
                  ? (Math.max(existing.stars, earnedStars) as 1 | 2 | 3)
                  : earnedStars,
                bestAccuracy: existing
                  ? Math.max(existing.bestAccuracy, evaluation.accuracy)
                  : evaluation.accuracy,
                xpEarned: (existing?.xpEarned ?? 0) + evaluation.xpAwarded,
              },
            };
          }

          return {
            ...prev,
            gameProgress: {
              ...prev.gameProgress,
              totalXp: prev.gameProgress.totalXp + evaluation.xpAwarded,
              completedLevels: nextCompletedLevels,
              arcadeRecords: {
                ...prevArcade,
                blitzBestByLevel: {
                  ...prevArcade.blitzBestByLevel,
                  [stage.jlptLevel]: nextBest,
                },
              },
            },
            activityLog: recordStudyActivity(prev.activityLog, 'challenge'),
          };
        });
        return;
      }

      // 2. Free-play Endless Survival
      if (mode === 'survival') {
        setJustCompletedSession(true);
        setAppState((prev) => {
          const prevArcade = prev.gameProgress.arcadeRecords ?? {
            blitzBestByLevel: {},
            survivalBestByLevel: {},
            defeatedBosses: {},
          };
          const prevBest = prevArcade.survivalBestByLevel[stage.jlptLevel];
          const nextScore = evaluation.score ?? 0;
          const nextCombo = evaluation.maxCombo ?? 0;
          const nextBest = {
            bestCleared: Math.max(
              prevBest?.bestCleared ?? 0,
              evaluation.correctCount,
            ),
            bestScore: Math.max(prevBest?.bestScore ?? 0, nextScore),
            bestCombo: Math.max(prevBest?.bestCombo ?? 0, nextCombo),
          };
          return {
            ...prev,
            gameProgress: {
              ...prev.gameProgress,
              totalXp: prev.gameProgress.totalXp + evaluation.xpAwarded,
              arcadeRecords: {
                ...prevArcade,
                survivalBestByLevel: {
                  ...prevArcade.survivalBestByLevel,
                  [stage.jlptLevel]: nextBest,
                },
              },
            },
            activityLog: recordStudyActivity(prev.activityLog, 'challenge'),
          };
        });
        return;
      }

      if (!evaluation.passed || evaluation.stars === 0) return;

      const earnedStars = evaluation.stars as 1 | 2 | 3;
      setJustCompletedSession(true);

      // 3. Chapter Boss Stage — saves to BOTH completedLevels (unlocks next chapter!) AND defeatedBosses
      if (mode === 'boss') {
        setAppState((prev) => {
          const prevArcade = prev.gameProgress.arcadeRecords ?? {
            blitzBestByLevel: {},
            survivalBestByLevel: {},
            defeatedBosses: {},
          };
          const existing =
            prev.gameProgress.completedLevels[stage.id] ??
            prevArcade.defeatedBosses[stage.id];
          const nextRecord: CompletedLevelRecord = {
            stars: existing
              ? (Math.max(existing.stars, earnedStars) as 1 | 2 | 3)
              : earnedStars,
            bestAccuracy: existing
              ? Math.max(existing.bestAccuracy, evaluation.accuracy)
              : evaluation.accuracy,
            xpEarned: (existing?.xpEarned ?? 0) + evaluation.xpAwarded,
          };
          return {
            ...prev,
            gameProgress: {
              ...prev.gameProgress,
              totalXp: prev.gameProgress.totalXp + evaluation.xpAwarded,
              completedLevels: {
                ...prev.gameProgress.completedLevels,
                [stage.id]: nextRecord,
              },
              arcadeRecords: {
                ...prevArcade,
                defeatedBosses: {
                  ...prevArcade.defeatedBosses,
                  [stage.id]: nextRecord,
                },
              },
            },
            activityLog: recordStudyActivity(prev.activityLog, 'challenge'),
          };
        });
        return;
      }

      // 4. Standard Campaign Stages (core, audio, sentence, survival-mission)
      setAppState((prev) => {
        const existing = prev.gameProgress.completedLevels[stage.id];
        const nextRecord: CompletedLevelRecord = {
          stars: existing
            ? (Math.max(existing.stars, earnedStars) as 1 | 2 | 3)
            : earnedStars,
          bestAccuracy: existing
            ? Math.max(existing.bestAccuracy, evaluation.accuracy)
            : evaluation.accuracy,
          xpEarned: (existing?.xpEarned ?? 0) + evaluation.xpAwarded,
        };

        return {
          ...prev,
          gameProgress: {
            ...prev.gameProgress,
            totalXp: prev.gameProgress.totalXp + evaluation.xpAwarded,
            completedLevels: {
              ...prev.gameProgress.completedLevels,
              [stage.id]: nextRecord,
            },
          },
          activityLog: recordStudyActivity(prev.activityLog, 'challenge'),
        };
      });
    },
    [],
  );

  const handleNextChallengeStage = useCallback(() => {
    if (!activeChallengeStage) return;
    const currentIdx = CHALLENGE_STAGES.findIndex(
      (s) => s.id === activeChallengeStage.id,
    );
    const candidate =
      currentIdx >= 0 ? CHALLENGE_STAGES[currentIdx + 1] ?? null : null;
    if (!candidate) {
      setChallengeHasProgress(false);
      setChallengeRunNonce((n) => n + 1);
      setActiveChallengeStage(null);
      return;
    }
    void prepareCampaignStage(candidate).then((nextStage) => {
      setChallengeHasProgress(false);
      setChallengeRunNonce((n) => n + 1);
      setActiveChallengeStage(nextStage);
    });
  }, [activeChallengeStage, prepareCampaignStage]);

  const handleAwardPracticeXp = useCallback(
    (xp: number, category: 'learn' | 'challenge') => {
      if (xp <= 0) return;
      setJustCompletedSession(true);
      setAppState((prev) => ({
        ...prev,
        gameProgress: {
          ...prev.gameProgress,
          totalXp: prev.gameProgress.totalXp + xp,
        },
        activityLog: recordStudyActivity(prev.activityLog, category),
      }));
    },
    [],
  );

  const handleToggleDifficultCard = useCallback((cardId: string) => {
    setAppState((prev) => {
      const inAgain = prev.ankiProgress.againIds.includes(cardId);
      const srsRec = prev.ankiSrs[cardId];
      const hasSrsDifficult =
        Boolean(srsRec) &&
        (srsRec.state === 'relearning' || (srsRec.lapses ?? 0) >= 1);
      const currentlyDifficult = inAgain || hasSrsDifficult;

      if (currentlyDifficult) {
        const nextSrs = { ...prev.ankiSrs };
        if (srsRec && hasSrsDifficult) {
          nextSrs[cardId] = {
            ...srsRec,
            state: srsRec.state === 'relearning' ? 'review' : srsRec.state,
            lapses: 0,
          };
        }
        return {
          ...prev,
          ankiProgress: {
            ...prev.ankiProgress,
            againIds: prev.ankiProgress.againIds.filter((id) => id !== cardId),
          },
          ankiSrs: nextSrs,
        };
      }

      return {
        ...prev,
        ankiProgress: {
          ...prev.ankiProgress,
          againIds: [...prev.ankiProgress.againIds, cardId],
        },
      };
    });
  }, []);

  const handleMarkDifficultDrillRemembered = useCallback(
    (card: AnkiCard): number => {
      const deckId = (card.deckId ?? card.jlptLevel ?? 'N5') as AnkiDeckId;
      const xp = handleRateAnkiCard(deckId, card, 'good', null);
      // Clear card from difficult/leech queue immediately after user confirms mastery
      setAppState((prev) => {
        const srsRec = prev.ankiSrs[card.id];
        const nextSrs = srsRec
          ? {
              ...prev.ankiSrs,
              [card.id]: {
                ...srsRec,
                state:
                  srsRec.state === 'relearning' ? ('review' as const) : srsRec.state,
                lapses: 0,
              },
            }
          : prev.ankiSrs;
        return {
          ...prev,
          ankiProgress: {
            ...prev.ankiProgress,
            againIds: prev.ankiProgress.againIds.filter((id) => id !== card.id),
          },
          ankiSrs: nextSrs,
        };
      });
      return xp;
    },
    [handleRateAnkiCard],
  );

  const handleStartDailyDrill = useCallback(
    (count: 5 | 10, shuffleIndex: number) => {
      const todayKey = getLocalDateKey();
      const unlockedLevel = appState.onboarding.selfAssessedLevel;
      void import('./utils/practiceGenerators').then(
        ({ generateDailyDrillStage }) => {
          const stage = generateDailyDrillStage({
            dateKey: todayKey,
            shuffleIndex,
            unlockedLevel,
            difficultCards,
            unlockedAnkiCards,
            unlockedBunpouItems,
            count,
          });
          if (!stage) return;
          setActiveDailyDrill({ stage, count, shuffleIndex });
        },
      );
    },
    [
      appState.onboarding.selfAssessedLevel,
      difficultCards,
      unlockedAnkiCards,
      unlockedBunpouItems,
    ],
  );

  const handleStartBlitz = useCallback(
    (level: JlptLevel) => {
      void loadArenaGenerator().then(({ generateBlitzStage }) => {
        const blitzStage = generateBlitzStage({
          level,
          ankiCards: allVocabCards,
          bunpouItems: allBunpouItems,
          seedSalt: `${Date.now()}`,
        });
        if (blitzStage.questions.length === 0) return;
        pushNavHistory(`challenge-${blitzStage.id}`);
        setChallengeHasProgress(false);
        setChallengeRunNonce((n) => n + 1);
        setActiveChallengeStage(blitzStage);
      });
    },
    [
      allBunpouItems,
      allVocabCards,
      loadArenaGenerator,
      pushNavHistory,
    ],
  );

  const handleStartSurvival = useCallback(
    (level: JlptLevel) => {
      void loadArenaGenerator().then(({ generateSurvivalStage }) => {
        const survivalStage = generateSurvivalStage({
          level,
          ankiCards: allVocabCards,
          bunpouItems: allBunpouItems,
          seedSalt: `${Date.now()}`,
        });
        if (survivalStage.questions.length === 0) return;
        pushNavHistory(`challenge-${survivalStage.id}`);
        setChallengeHasProgress(false);
        setChallengeRunNonce((n) => n + 1);
        setActiveChallengeStage(survivalStage);
      });
    },
    [
      allBunpouItems,
      allVocabCards,
      loadArenaGenerator,
      pushNavHistory,
    ],
  );

  const handleCompleteDailyDrill = useCallback(
    (_stage: ChallengeStage, evaluation: ChallengeEvaluation) => {
      const todayKey = getLocalDateKey();
      setDailyDrillDoneDate(todayKey);
      try {
        window.localStorage.setItem('utamago_daily_drill_done_date', todayKey);
      } catch {
        // Ignore storage restrictions
      }
      handleAwardPracticeXp(evaluation.xpAwarded, 'challenge');
    },
    [handleAwardPracticeXp],
  );

  const handleResetAllProgress = useCallback(() => {
    clearAllAppStorage(activeUserIdRef.current);
    clearLastVisitedStudy();
    try {
      window.localStorage.removeItem(BEGINNER_PROGRESS_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    resetBeginnerProgressMemoryCache();
    setBeginnerProgress(skipBeginnerOnboarding());
    const initialFirst = createDefaultPacketState();
    setAppState((prev) => ({
      ...createDefaultAppState(),
      onboarding: { ...prev.onboarding, completed: true },
      textScale: prev.textScale,
      lastTab: prev.lastTab,
      ankiProgress: { studiedIds: [], againIds: [] },
      ankiSrs: {},
      gameProgress: { totalXp: 0, completedLevels: {} },
      packetProgress: initialFirst.packetProgress,
      tryoutTimers: { ...EMPTY_TIMERS_BY_PART },
      tryoutFlaggedIds: { ...EMPTY_FLAGGED_BY_PART },
      packetsProgress: { 'n2-1': initialFirst },
      latestReport: null,
      activityLog: EMPTY_ACTIVITY_LOG,
    }));
  }, []);

  const homeChapterRecommendation = useMemo(() => {
    const level = beginnerProgress.level;
    const kChapters = chunkKanjiIntoChapters(homeKanjiEntries, level);
    const vChapters = chunkKosakataIntoChapters(homeKosakataEntries, level);
    const levelBunpou =
      level === 'N5'
        ? bunpouN5Items
        : level === 'N4'
          ? bunpouN4Items
          : level === 'N3'
            ? bunpouN3Items
            : level === 'N2'
              ? bunpouN2Items
              : bunpouN1Items;
    const bMap = new Map<number, BunpouN2Item[]>();
    for (const item of levelBunpou) {
      const list = bMap.get(item.lessonNumber);
      if (list) list.push(item);
      else bMap.set(item.lessonNumber, [item]);
    }
    const bChapters = Array.from(bMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([lessonNumber, items]) => ({ lessonNumber, items }));

    const reviewedSet = new Set(appState.activityLog.reviewedLessonIds);
    const kQueueSet = new Set(Object.keys(kanjiQueueStore));
    const vQueueSet = new Set(Object.keys(kosakataQueueStore));
    const totalChapters = Math.max(
      kChapters.length,
      vChapters.length,
      bChapters.length,
      1,
    );

    return resolveChapterPathRecommendation({
      level,
      chapterCount: totalChapters,
      progress: beginnerProgress,
      kanjiChapterDone: (ch) => {
        const target = kChapters[ch - 1];
        if (!target || target.items.length === 0) return true;
        return (
          countChapterLearnedItems(
            target.items.map((k) => makeKanjiLessonId(k.id)),
            beginnerProgress,
            reviewedSet,
            kQueueSet,
            appState.ankiSrs,
          ) >= target.items.length
        );
      },
      kosakataChapterDone: (ch) => {
        const target = vChapters[ch - 1];
        if (!target || target.items.length === 0) return true;
        return (
          countChapterLearnedItems(
            target.items.map((w) => makeKosakataLessonId(w.id)),
            beginnerProgress,
            reviewedSet,
            vQueueSet,
            appState.ankiSrs,
          ) >= target.items.length
        );
      },
      bunpouChapterDone: (ch) => {
        const target =
          bChapters.find((b) => b.lessonNumber === ch) ?? bChapters[ch - 1];
        if (!target || target.items.length === 0) return true;
        return (
          countChapterLearnedItems(
            target.items.map((b) => b.id),
            beginnerProgress,
            reviewedSet,
            undefined,
            appState.ankiSrs,
          ) >= target.items.length
        );
      },
    });
  }, [
    appState.activityLog.reviewedLessonIds,
    appState.ankiSrs,
    beginnerProgress,
    bunpouN1Items,
    bunpouN2Items,
    bunpouN3Items,
    bunpouN4Items,
    bunpouN5Items,
    homeKanjiEntries,
    homeKosakataEntries,
    kanjiQueueStore,
    kosakataQueueStore,
  ]);

  const handleContinueRecommendedPath = useCallback(() => {
    const rec = homeChapterRecommendation;
    const level = beginnerProgress.level;
    saveMateriLevel(level);
    if (rec.nextStep !== 'quiz') {
      saveMateriTab(rec.nextStep);
    }
    setExternalLessonTarget({
      tab: rec.nextStep,
      level,
      chapterNumber: rec.chapterNumber,
      nonce: Date.now(),
    });
    handleSelectTab('learn');
  }, [beginnerProgress.level, handleSelectTab, homeChapterRecommendation]);

  const handleResumeLastVisited = useCallback(
    (entry: LastVisitedStudy) => {
      saveMateriLevel(entry.level);
      saveMateriTab(entry.tab);
      setExternalLessonTarget({
        tab: entry.tab,
        level: entry.level,
        chapterNumber: entry.chapterNumber ?? 1,
        nonce: Date.now(),
      });
      handleSelectTab('learn');
    },
    [handleSelectTab],
  );

  const activeStageIndex = activeChallengeStage
    ? CHALLENGE_STAGES.findIndex((s) => s.id === activeChallengeStage.id)
    : -1;
  const hasNextStage = Boolean(
    activeChallengeStage?.isCampaignStage &&
      activeStageIndex >= 0 &&
      activeStageIndex + 1 < CHALLENGE_STAGES.length,
  );

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface text-on-surface pt-safe pb-safe">
        <p className="font-display text-sm font-bold text-on-surface-variant">
          Memeriksa sesi akun...
        </p>
      </div>
    );
  }

  if (needsAuth || !authProfile) {
    if (showLoginScreen) {
      return (
        <div className="min-h-dvh bg-surface">
          <OfflineStatusBanner />
          <div className="mx-auto flex max-w-md justify-end px-4 pt-3">
            <button
              type="button"
              onClick={() => setShowLoginScreen(false)}
              className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
            >
              Lanjut tanpa login
            </button>
          </div>
          <Suspense
            fallback={
              <div className="mx-auto max-w-md px-4 pt-8">
                <ScreenSectionSkeleton label="Memuat halaman masuk" />
              </div>
            }
          >
            <LazyLoginScreen
              onLoginSuccess={handleLoginSuccess}
              onOpenLegal={(tab) => setLegalModalTab(tab)}
              noticeMessage={accountDeletedNotice}
            />
          </Suspense>
          {legalModalTab !== null && (
            <Suspense fallback={<ModalLoadingFallback />}>
              <LazyLegalPrivacyModal
                open={legalModalTab !== null}
                initialTab={legalModalTab ?? 'privacy'}
                isSignedIn={false}
                onClose={() => setLegalModalTab(null)}
              />
            </Suspense>
          )}
        </div>
      );
    }
    return (
      <>
        <OfflineStatusBanner />
        <Suspense
          fallback={
            <div className="mx-auto max-w-md px-4 pt-12">
              <ScreenSectionSkeleton label="Memuat panduan awal" />
            </div>
          }
        >
          <LazyBeginnerOnboardingModal
            initialLevel={beginnerProgress.level}
            initialTargetHarian={beginnerProgress.targetHarian}
            onFinish={handleFinishBeginnerOnboarding}
            onSkip={handleSkipBeginnerOnboarding}
            onOpenLogin={() => setShowLoginScreen(true)}
          />
        </Suspense>
      </>
    );
  }

  if (!appState.onboarding.completed && !(adminMessagesTabActive && adminSessionToken)) {
    return (
      <>
        <OfflineStatusBanner />
        <Suspense
          fallback={
            <div className="mx-auto max-w-md px-4 pt-12">
              <ScreenSectionSkeleton label="Memuat pengaturan awal" />
            </div>
          }
        >
          <LazyOnboardingFlow
            initialName={appState.onboarding.name || authProfile.name || ''}
            initialGender={appState.onboarding.gender}
            initialTargetLevel={appState.onboarding.targetLevel}
            initialSelfAssessedLevel={appState.onboarding.selfAssessedLevel}
            initialDailyMinutes={appState.onboarding.dailyMinutes}
            onComplete={(settings) => void handleCompleteOnboarding(settings)}
          />
        </Suspense>
      </>
    );
  }

  const canDeleteFirebaseAccount = !isLocalOnlyUid(authProfile.uid);

  const activePageHeading =
    activeTab === 'home'
      ? 'Beranda UtamaGo!'
      : activeTab === 'anki'
        ? 'Kartu Hafalan Anki'
        : activeTab === 'learn'
          ? 'Materi Belajar JLPT'
          : activeTab === 'tryout'
            ? 'Tryout JLPT'
            : activeTab === 'profile'
              ? 'Profil dan Progres Belajar'
              : 'Halaman Admin';

  return (
    <div className="min-h-dvh bg-surface text-on-surface lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-on-primary focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <DesktopNavigationRail
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onPrefetchTab={handlePrefetchTab}
        levelProgress={levelProgress}
        totalStars={totalStars}
        maxStars={maxStars}
        totalDeckCards={totalAnkiDeckCount}
        dueAnkiCount={dueAnkiCount}
        isDark={isDark}
        onToggleDarkLight={toggleDarkLight}
        onOpenSettings={handleOpenSettings}
        onOpenHelp={handleOpenHelp}
        onOpenSearch={() => setDictionaryOpen(true)}
        onLogoSecretTrigger={handleLogoSecretTrigger}
        adminUnlocked={Boolean(adminSessionToken)}
        unreadMessagesCount={adminOpenMessagesCount}
      />

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <AppUpdatePopup />
        <OfflineStatusBanner />
        <MobileTopAppBar
          activeTab={activeTab}
          levelProgress={levelProgress}
          isDark={isDark}
          onToggleDarkLight={toggleDarkLight}
          onOpenSettings={handleOpenSettings}
          onOpenHelp={handleOpenHelp}
          onOpenSearch={() => setDictionaryOpen(true)}
          onLogoSecretTrigger={handleLogoSecretTrigger}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className={
            activeTab === 'home'
              ? 'w-full min-w-0 flex-1 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] focus:outline-none lg:py-8'
              : 'mx-auto w-full max-w-[560px] min-w-0 flex-1 px-4 pt-5 pb-[calc(3.5rem+2rem+env(safe-area-inset-bottom,0px))] focus:outline-none sm:max-w-2xl sm:px-6 md:max-w-3xl md:px-8 lg:max-w-5xl lg:px-10 lg:py-8 xl:max-w-6xl'
          }
        >
          <h1 className="sr-only">{activePageHeading}</h1>
          <div
            key={
              activeTab === 'home' && homeFocusView
                ? `home-${homeFocusView}`
                : activeTab
            }
            className="utamago-fade-up w-full min-w-0"
          >
              {activeTab === 'home' && (
                <HomeScreen
                  levelProgress={levelProgress}
                  completedLevels={mergedCompletedLevels}
                  arcadeRecords={appState.gameProgress.arcadeRecords}
                  studiedAnkiCount={learnedAnkiCount}
                  dueAnkiCount={dueAnkiCount}
                  totalAnkiDeckCount={totalAnkiDeckCount}
                  completedPacketCount={
                    appState.packetProgress.completedIds.length
                  }
                  latestReport={appState.latestReport}
                  activityLog={appState.activityLog}
                  targetLevel={appState.onboarding.targetLevel}
                  unlockedLevel={appState.onboarding.selfAssessedLevel}
                  arenaUnlockedLevel={arenaUnlockedLevel}
                  equivalentEstimate={equivalentEstimate}
                  dailyMinutes={appState.onboarding.dailyMinutes}
                  learnerName={appState.onboarding.name || authProfile.username}
                  gender={appState.onboarding.gender}
                  isHomeLoading={deckStatus === 'loading'}
                  hasHomeError={deckStatus === 'fallback'}
                  justCompletedSession={justCompletedSession}
                  unlockedAnkiCards={unlockedAnkiCards}
                  allVocabCards={allVocabCards}
                  ankiSrs={appState.ankiSrs}
                  againIds={appState.ankiProgress.againIds}
                  bunpouN5Items={bunpouN5Items}
                  bunpouN4Items={bunpouN4Items}
                  bunpouN3Items={bunpouN3Items}
                  bunpouN2Items={bunpouN2Items}
                  bunpouN1Items={bunpouN1Items}
                  showChallengesView={homeFocusView === 'challenges'}
                  showWorkView={homeFocusView === 'work'}
                  showNumbersView={homeFocusView === 'numbers'}
                  showParticleConjugationView={
                    homeFocusView === 'partikel-konjugasi'
                  }
                  particleStudioInitialLevel={particleStudioLevel}
                  dailyDrillDoneToday={dailyDrillDoneDate === getLocalDateKey()}
                  weaknessReport={weaknessReport}
                  onExecuteWeaknessAction={(action: WeaknessActionTarget) => {
                    if (action.type === 'difficult-drill') {
                      setDifficultDrillOpen(true);
                      return;
                    }
                    if (action.type === 'writing-studio') {
                      setWritingStudioState({ open: true, mode: action.mode });
                      return;
                    }
                    if (action.type === 'bunpou') {
                      handleSelectTab('learn');
                      return;
                    }
                    if (action.type === 'anki') {
                      handleSelectTab('anki');
                      return;
                    }
                    if (action.type === 'tryout-packet') {
                      setSelectedPacketId(action.packetId);
                      setSelectedTryOutLevel('N2');
                      setPacketOpened(true);
                      setActiveFormPartId(action.partId ?? null);
                      setActiveReportTab('n2-official');
                      handleSelectTab('tryout');
                    }
                  }}
                  onOpenWritingStudio={() =>
                    setWritingStudioState({ open: true, mode: 'kanji' })
                  }
                  onOpenChallenges={() => handleOpenHomeFocus('challenges')}
                  onCloseChallenges={handleCloseHomeFocus}
                  onOpenWorkInterview={() => handleOpenHomeFocus('work')}
                  onCloseWorkInterview={handleCloseHomeFocus}
                  onOpenNumberHelper={() => handleOpenHomeFocus('numbers')}
                  onCloseNumberHelper={handleCloseHomeFocus}
                  onOpenParticleConjugation={handleOpenParticleConjugation}
                  onCloseParticleConjugation={handleCloseHomeFocus}
                  onOpenDokkai={handleOpenDokkai}
                  onAwardPracticeXp={handleAwardPracticeXp}
                  onOpenTryOut={handleOpenTryOut}
                  onOpenDictionary={() => setDictionaryOpen(true)}
                  onStartDifficultDrill={() => setDifficultDrillOpen(true)}
                  onMarkDifficultRemembered={(card) => {
                    handleMarkDifficultDrillRemembered(card);
                  }}
                  onResumeLastVisited={handleResumeLastVisited}
                  onStartDailyDrill={handleStartDailyDrill}
                  onStartBlitz={handleStartBlitz}
                  onStartSurvival={handleStartSurvival}
                  jlptExamSession={appState.jlptExamSession}
                  onChangeJlptExamSession={(next) =>
                    setAppState((prev) => ({ ...prev, jlptExamSession: next }))
                  }
                  onStartStage={handleStartChallenge}
                  onNavigate={(tab) => handleSelectTab(tab)}
                  beginnerProgress={beginnerProgress}
                  chapterRecommendation={homeChapterRecommendation}
                  onContinueRecommendedPath={handleContinueRecommendedPath}
                  onStartFiveMinuteSession={() => handleStartDailyDrill(5, 0)}
                />
              )}

              {activeTab === 'anki' && (
                <Suspense fallback={<AnkiDeckSkeleton />}>
                  <LazyAnkiN5Section
                    userId={authProfile.uid}
                    n5Cards={n5Cards}
                    n4Cards={n4Cards}
                    n3Cards={n3Cards}
                    n2Cards={n2Cards}
                    n1Cards={n1Cards}
                    bunpouN5Cards={bunpouN5AnkiCards}
                    bunpouN4Cards={bunpouN4AnkiCards}
                    bunpouN3Cards={bunpouN3AnkiCards}
                    bunpouCards={bunpouAnkiCards}
                    bunpouN1Cards={bunpouN1AnkiCards}
                    closeModalSignal={closeAnkiModalSignal}
                    onStudyModalOpenChange={handleAnkiModalOpenChange}
                    initialDeckId={appState.onboarding.targetLevel}
                    unlockedLevel="N1"
                    deckStatus={deckStatus}
                    ankiSrs={appState.ankiSrs}
                    ankiEngine={appState.ankiEngine}
                    onRateCard={handleRateAnkiCard}
                    onUpdateDeckSettings={handleUpdateDeckSettings}
                    onResetDeckSettings={handleResetDeckSettings}
                    onUpdateDeckDaily={handleUpdateDeckDaily}
                    onUpdateDeckSession={handleUpdateDeckSession}
                    onExtendTodayReviewQuota={handleExtendTodayReviewQuota}
                    onToggleSuspendCard={handleToggleSuspendAnkiCard}
                    onResetDeckProgress={handleResetDeckProgress}
                    onOpenProfile={() => handleSelectTab('profile')}
                    onOpenWritingForWord={(word) =>
                      setWritingStudioState({
                        open: true,
                        mode: 'kanji',
                        seedText: word,
                      })
                    }
                    beginnerTargetHarian={beginnerProgress.targetHarian}
                    modeMahir={beginnerProgress.modeMahir}
                  />
                </Suspense>
              )}

              {activeTab === 'tryout' && (
                <Suspense fallback={<TryOutSectionSkeleton />}>
                  <LazyReportAndSimSection
                    activeTab={activeReportTab}
                    onTabChange={handleReportTabChange}
                    selectedLevel={selectedTryOutLevel}
                    onSelectedLevelChange={handleSelectedTryOutLevelChange}
                    selectedPacketId={selectedPacketId}
                    onSelectPacket={setSelectedPacketId}
                    packetOpened={packetOpened}
                    onPacketOpenedChange={handlePacketOpenedChange}
                    activeFormPartId={activeFormPartId}
                    onActiveFormPartChange={handleActiveFormPartChange}
                    completedFirstPacketParts={
                      firstPacketState.packetProgress.completedIds
                    }
                    packetsProgress={appState.packetsProgress}
                    completedPacketParts={
                      activePacketState.packetProgress.completedIds
                    }
                    formAnswersByPart={
                      activePacketState.packetProgress.answersByPart
                    }
                    submittedParts={
                      activePacketState.packetProgress.submittedIds
                    }
                    tryoutTimers={activePacketState.tryoutTimers}
                    tryoutFlaggedIds={activePacketState.tryoutFlaggedIds}
                    choukaiAudio={activePacketState.choukaiAudio}
                    closeSheetSignal={closeTryoutSheetSignal}
                    onSheetViewerOpenChange={handleSheetViewerOpenChange}
                    latestReport={appState.latestReport}
                    equivalentEstimate={equivalentEstimate}
                    fallbackFirstPacket={firstPacketState}
                    onChangePartAnswer={handleChangePartAnswer}
                    onTogglePartFlag={handleTogglePartFlag}
                    onPartElapsedChange={handlePartElapsedChange}
                    onAudioStateChange={handleAudioStateChange}
                    onSubmitPartForm={handleSubmitPartForm}
                    onReopenPartForm={handleReopenPartForm}
                    onResetPartForm={handleResetPartForm}
                    onTogglePacketPart={handleTogglePacketPart}
                    onReportCompleted={handleReportCompleted}
                    onNavigateLearn={() => handleSelectTab('learn')}
                    beginnerProgress={beginnerProgress}
                    onStartFiveMinuteSession={() => handleStartDailyDrill(5, 0)}
                    learnerName={
                      appState.onboarding.name ||
                      authProfile.name ||
                      authProfile.username
                    }
                  />
                </Suspense>
              )}

              {activeTab === 'learn' && (
                <Suspense fallback={<ScreenSectionSkeleton label="Memuat halaman Materi" />}>
                  <LazyLearnScreen
                    userId={authProfile.uid}
                    unlockedLevel={appState.onboarding.selfAssessedLevel}
                    bunpouN5Items={bunpouN5Items}
                    bunpouN4Items={bunpouN4Items}
                    bunpouN3Items={bunpouN3Items}
                    bunpouN2Items={bunpouN2Items}
                    bunpouN1Items={bunpouN1Items}
                    reviewedLessonIds={appState.activityLog.reviewedLessonIds}
                    ankiSrs={appState.ankiSrs}
                    beginnerProgress={beginnerProgress}
                    externalLessonTarget={externalLessonTarget}
                    onMarkLessonReviewed={handleMarkLessonReviewed}
                    onAwardPracticeXp={handleAwardPracticeXp}
                    onOpenDictionary={() => setDictionaryOpen(true)}
                    onOpenKanjiWriting={(entries, startIndex, label) =>
                      setWritingStudioState({
                        open: true,
                        mode: 'kanji',
                        kanjiEntries: entries,
                        initialIndex: startIndex ?? 0,
                        contextLabel: label,
                      })
                    }
                    onOpenKanaWriting={(mode) =>
                      setWritingStudioState({
                        open: true,
                        mode,
                      })
                    }
                    onNavigateProfile={() => handleSelectTab('profile')}
                    onOpenTryOut={handleOpenTryOut}
                    onOpenParticleConjugation={handleOpenParticleConjugation}
                    onNavigate={handleSelectTab}
                    urlSync={learnUrlSync}
                    onRouteChange={handleLearnRouteChange}
                  />
                </Suspense>
              )}

              {activeTab === 'profile' && (
                <Suspense fallback={<ScreenSectionSkeleton label="Memuat halaman Profil" />}>
                  <LazyProfileScreen
                    levelProgress={levelProgress}
                    totalStars={totalStars}
                    completedStagesCount={completedCampaignStagesCount}
                    studiedAnkiCount={learnedAnkiCount}
                    dueAnkiCount={dueAnkiCount}
                    totalAnkiDeckCount={totalAnkiDeckCount}
                    activityLog={appState.activityLog}
                    equivalentEstimate={equivalentEstimate}
                    onboarding={appState.onboarding}
                    account={{
                      username: authProfile.username,
                      email: authProfile.email,
                    }}
                    onUpdateOnboarding={(next) => {
                      if (next.targetLevel) {
                        setBeginnerLevel(next.targetLevel);
                      }
                      setAppState((prev) => ({
                        ...prev,
                        onboarding: { ...prev.onboarding, ...next },
                      }));
                    }}
                    onNavigateTryOut={handleOpenTryOut}
                    onOpenWorkInterview={() => handleOpenHomeFocus('work')}
                    onOpenSettings={handleOpenSettings}
                    onOpenFeedback={() => setFeedbackModalOpen(true)}
                    onOpenLegal={(tab) => setLegalModalTab(tab)}
                    onOpenDeleteAccount={
                      canDeleteFirebaseAccount
                        ? () => setDeleteAccountModalOpen(true)
                        : undefined
                    }
                    onLogout={handleLogout}
                    openChangelogNonce={profileChangelogNonce}
                  />
                </Suspense>
              )}

              {activeTab === 'messages' && adminSessionToken && (
                <Suspense fallback={<ScreenSectionSkeleton label="Memuat kotak pesan admin" />}>
                  <LazyAdminDashboardScreen
                    adminToken={adminSessionToken}
                    onLockAdmin={handleLockAdmin}
                    onSessionExpired={handleAdminSessionExpired}
                    onSummaryChange={(nextSummary) =>
                      setAdminOpenMessagesCount(nextSummary.open)
                    }
                    onUpgradeToFirebaseAdmin={() =>
                      setAdminSessionToken(FIREBASE_ADMIN_TOKEN)
                    }
                  />
                </Suspense>
              )}
          </div>
        </main>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        dueAnkiCount={dueAnkiCount}
        onSelectTab={handleSelectTab}
        onPrefetchTab={handlePrefetchTab}
        adminUnlocked={Boolean(adminSessionToken)}
        unreadMessagesCount={adminOpenMessagesCount}
      />

      {settingsOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazySettingsModal
            open={settingsOpen}
            onClose={handleCloseSettings}
            themeMode={themeMode}
            textScale={appState.textScale}
            onboarding={appState.onboarding}
            reminder={appState.reminder}
            onChangeThemeMode={setThemeMode}
            onChangeTextScale={(scale: TextScale) =>
              setAppState((prev) => ({ ...prev, textScale: scale }))
            }
            onUpdateOnboarding={(next) => {
              if (next.targetLevel) {
                setBeginnerLevel(next.targetLevel);
              }
              setAppState((prev) => ({
                ...prev,
                onboarding: { ...prev.onboarding, ...next },
              }));
            }}
            onUpdateReminder={(next) =>
              setAppState((prev) => ({ ...prev, reminder: next }))
            }
            onResetAllProgress={handleResetAllProgress}
            accountUsername={authProfile.username}
            accountEmail={authProfile.email}
            onOpenFeedback={() => setFeedbackModalOpen(true)}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onOpenDeleteAccount={
              canDeleteFirebaseAccount
                ? () => setDeleteAccountModalOpen(true)
                : undefined
            }
            onOpenChangelog={handleOpenChangelogFromSettings}
            onLogout={handleLogout}
            beginnerProgress={beginnerProgress}
            onChangeModeMahir={(nextMode) => setBeginnerModeMahir(nextMode)}
            onChangeTargetHarian={(nextTarget) => {
              setBeginnerTargetHarian(nextTarget);
              const mins =
                DAILY_TARGET_OPTIONS.find((opt) => opt.value === nextTarget)
                  ?.estMinutes ?? 15;
              setAppState((prev) => ({
                ...prev,
                onboarding: { ...prev.onboarding, dailyMinutes: mins },
              }));
            }}
          />
        </Suspense>
      )}

      {feedbackModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyBetaFeedbackModal
            open={feedbackModalOpen}
            onClose={() => setFeedbackModalOpen(false)}
            userId={authProfile.uid}
            username={authProfile.username}
            accountEmail={authProfile.email}
            jlptLevel={appState.onboarding.targetLevel}
            defaultScreen={
              activeTab === 'home' && homeFocusView === 'challenges'
                ? 'challenge'
                : activeTab === 'home' &&
                    (homeFocusView === 'work' || homeFocusView === 'numbers')
                  ? 'tools'
                  : activeTab === 'home' &&
                      homeFocusView === 'partikel-konjugasi'
                    ? 'fondasi'
                    : activeTab === 'learn'
                      ? activeLearnRoute.sub === 'dokkai'
                        ? 'reading'
                        : activeLearnRoute.sub === 'kana' ||
                            activeLearnRoute.sub === 'fondasi' ||
                            activeLearnRoute.sub === 'kanji' ||
                            activeLearnRoute.sub === 'kosakata' ||
                            activeLearnRoute.sub === 'bunpou'
                          ? activeLearnRoute.sub
                          : 'learn'
                      : activeTab === 'messages'
                        ? 'other'
                        : activeTab
            }
            onSubmitted={() => {
              if (adminSessionToken) {
                setAdminOpenMessagesCount((c) => c + 1);
              }
            }}
          />
        </Suspense>
      )}

      {adminLoginModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyAdminLoginModal
            open={adminLoginModalOpen}
            onClose={() => setAdminLoginModalOpen(false)}
            onAuthenticated={handleAdminAuthenticated}
          />
        </Suspense>
      )}

      {legalModalTab !== null && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyLegalPrivacyModal
            open={legalModalTab !== null}
            initialTab={legalModalTab ?? 'privacy'}
            isSignedIn={canDeleteFirebaseAccount}
            onClose={() => setLegalModalTab(null)}
            onRequestDeleteAccount={
              canDeleteFirebaseAccount
                ? () => setDeleteAccountModalOpen(true)
                : undefined
            }
          />
        </Suspense>
      )}

      {deleteAccountModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyDeleteAccountModal
            open={deleteAccountModalOpen}
            uid={authProfile.uid}
            username={authProfile.username}
            email={authProfile.email}
            onClose={() => setDeleteAccountModalOpen(false)}
            onDeleted={handleAccountDeleted}
          />
        </Suspense>
      )}

      {helpModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyBeginnerHelpModal
            open={helpModalOpen}
            onClose={handleCloseHelp}
            onJumpToKana={handleJumpToKanaFromHelp}
            onJumpToAnki={() => handleSelectTab('anki')}
            onJumpToLearn={() => handleSelectTab('learn')}
            onJumpToDokkai={handleOpenDokkai}
            onJumpToTryOut={() => handleSelectTab('tryout')}
            onOpenDictionary={() => setDictionaryOpen(true)}
            onOpenWorkInterview={() => {
              handleSelectTab('home');
              handleOpenHomeFocus('work');
            }}
            onOpenNumberHelper={() => {
              handleSelectTab('home');
              handleOpenHomeFocus('numbers');
            }}
            onOpenSettings={() => {
              setHelpModalOpen(false);
              setSettingsOpen(true);
            }}
          />
        </Suspense>
      )}

      {activeChallengeStage && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyChallengeRunnerModal
            key={`${activeChallengeStage.id}-${challengeRunNonce}`}
            stage={activeChallengeStage}
            mascotLevel={levelProgress.level}
            mascotGender={appState.onboarding.gender}
            previousBestStars={
              mergedCompletedLevels[activeChallengeStage.id]?.stars ?? 0
            }
            previousBestScore={
              activeChallengeStage.mode === 'blitz'
                ? appState.gameProgress.arcadeRecords?.blitzBestByLevel[
                    activeChallengeStage.jlptLevel
                  ]?.bestScore ?? 0
                : activeChallengeStage.mode === 'survival'
                  ? appState.gameProgress.arcadeRecords?.survivalBestByLevel[
                      activeChallengeStage.jlptLevel
                    ]?.bestScore ?? 0
                  : 0
            }
            previousBestCleared={
              activeChallengeStage.mode === 'survival'
                ? appState.gameProgress.arcadeRecords?.survivalBestByLevel[
                    activeChallengeStage.jlptLevel
                  ]?.bestCleared ?? 0
                : 0
            }
            hasNextStage={hasNextStage}
            onRequestMoreQuestions={
              activeChallengeStage.mode === 'survival' ||
              activeChallengeStage.mode === 'blitz'
                ? (wave) =>
                    arenaGeneratorRef.current
                      ? arenaGeneratorRef.current.generateArenaQuestionBatch({
                          level: activeChallengeStage.jlptLevel,
                          ankiCards: allVocabCards,
                          bunpouItems: allBunpouItems,
                          seedSalt: `${activeChallengeStage.id}-${Date.now()}`,
                          count: 16,
                          mode: activeChallengeStage.mode as
                            | 'blitz'
                            | 'survival',
                          wave,
                        })
                      : []
                : undefined
            }
            onShuffleNewSet={
              activeChallengeStage.stageKind === 'blitz-mission'
                ? () => {
                    const baseStage =
                      CHALLENGE_STAGES.find(
                        (s) => s.id === activeChallengeStage.id,
                      ) ?? activeChallengeStage;
                    void prepareCampaignStage(baseStage).then((prepared) => {
                      setChallengeHasProgress(false);
                      setChallengeRunNonce((n) => n + 1);
                      setActiveChallengeStage(prepared);
                    });
                  }
                : activeChallengeStage.mode === 'blitz'
                  ? () => handleStartBlitz(activeChallengeStage.jlptLevel)
                  : activeChallengeStage.mode === 'survival'
                    ? () => handleStartSurvival(activeChallengeStage.jlptLevel)
                    : undefined
            }
            onComplete={handleCompleteChallenge}
            onProgressChange={setChallengeHasProgress}
            onNextStage={handleNextChallengeStage}
            onClose={handleAttemptCloseChallenge}
          />
        </Suspense>
      )}

      {activeDailyDrill && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyChallengeRunnerModal
            key={activeDailyDrill.stage.id}
            stage={activeDailyDrill.stage}
            mascotLevel={levelProgress.level}
            mascotGender={appState.onboarding.gender}
            previousBestStars={0}
            hasNextStage={false}
            unlimitedHearts
            headerLabel={`Daily Drill · ${activeDailyDrill.stage.jlptLevel}`}
            closeButtonLabel="Kembali ke Arena Tantangan"
            onShuffleNewSet={() =>
              handleStartDailyDrill(
                activeDailyDrill.count,
                activeDailyDrill.shuffleIndex + 1,
              )
            }
            onComplete={handleCompleteDailyDrill}
            onNextStage={() => {}}
            onClose={() => setActiveDailyDrill(null)}
          />
        </Suspense>
      )}

      {difficultDrillOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyDifficultDrillModal
            cards={difficultCards}
            onMarkRemembered={handleMarkDifficultDrillRemembered}
            onClose={() => setDifficultDrillOpen(false)}
          />
        </Suspense>
      )}

      {dictionaryOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyVocabDictionaryModal
            open={dictionaryOpen}
            cards={allVocabCards}
            bunpouItems={allBunpouItems}
            ankiSrs={appState.ankiSrs}
            againIds={appState.ankiProgress.againIds}
            onToggleDifficultCard={handleToggleDifficultCard}
            onOpenWritingForWord={(word) => {
              setDictionaryOpen(false);
              setWritingStudioState({
                open: true,
                mode: 'kanji',
                seedText: word,
              });
            }}
            onOpenKanjiWriting={(entries, startIndex, label) => {
              setDictionaryOpen(false);
              setWritingStudioState({
                open: true,
                mode: 'kanji',
                kanjiEntries: entries,
                initialIndex: startIndex ?? 0,
                contextLabel: label,
              });
            }}
            onClose={() => setDictionaryOpen(false)}
          />
        </Suspense>
      )}

      {writingStudioState.open && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LazyWritingStudioModal
            open={writingStudioState.open}
            cards={allVocabCards}
            difficultCardIds={difficultCardIdSet}
            unlockedLevel={appState.onboarding.selfAssessedLevel}
            initialMode={writingStudioState.mode}
            initialSeedText={writingStudioState.seedText}
            initialKanjiEntries={writingStudioState.kanjiEntries}
            initialIndex={writingStudioState.initialIndex}
            initialContextLabel={writingStudioState.contextLabel}
            onCompletePractice={(practicedCount) => {
              if (practicedCount >= 1) {
                handleAwardPracticeXp(Math.min(30, practicedCount * 5), 'learn');
              }
            }}
            onClose={() =>
              setWritingStudioState((prev) => ({
                ...prev,
                open: false,
                seedText: undefined,
                kanjiEntries: undefined,
                initialIndex: undefined,
                contextLabel: undefined,
              }))
            }
          />
        </Suspense>
      )}

      <ConfirmDialog
        open={exitConfirm !== null}
        title={exitConfirm?.title ?? ''}
        description={exitConfirm?.description ?? ''}
        confirmLabel={exitConfirm?.confirmLabel}
        secondaryLabel={exitConfirm?.secondaryLabel}
        cancelLabel={exitConfirm?.cancelLabel}
        onConfirm={() => exitConfirm?.onConfirm()}
        onSecondary={
          exitConfirm?.onSecondary
            ? () => exitConfirm.onSecondary?.()
            : undefined
        }
        onCancel={() => setExitConfirm(null)}
      />
    </div>
  );
}
