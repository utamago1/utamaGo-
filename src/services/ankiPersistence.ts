import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  makeAnkiCustomizationKey,
  type AnkiCardCustomization,
  type AnkiCustomCardsMap,
} from '../utils/ankiCustomCards';
import {
  ANKI_DECK_META,
  createEmptyAnkiEngineState,
  createEmptyDeckDailyProgress,
  getDefaultDeckSettings,
  isValidAnkiDeckId,
  sanitizeDeckSettings,
  type AnkiDeckDailyProgress,
  type AnkiDeckSettings,
  type AnkiStudySession,
  type StoredAnkiEngineState,
} from '../utils/ankiEngine';
import type { AnkiDeckId } from '../utils/ankiParser';
import {
  computeIsMastered,
  resolveCardState,
  type AnkiReviewLogEntry,
  type AnkiSrsCardState,
  type AnkiSrsMap,
} from '../utils/ankiSrs';
import { getLocalDateKey } from '../utils/studyAnalytics';
import { auth, db, handleFirestoreError, OperationType } from './firebaseClient';

const ANKI_CLOUD_REVIEW_HISTORY_LIMIT = 10;
const ANKI_CLOUD_DAILY_NEW_ORDER_LIMIT = 200;
const ANKI_CLOUD_REVIEWED_TODAY_LIMIT = 500;
const ANKI_CLOUD_SESSION_QUEUE_LIMIT = 300;
const ANKI_CLOUD_LOAD_DECKS_LIMIT = 12;
const ANKI_CLOUD_LOAD_CARDS_LIMIT = 2000;
const ANKI_WRITE_DEBOUNCE_MS = 4500;
const ANKI_WRITE_MAX_BUFFERED_CARDS = 25;

function isValidAuthenticatedUid(userId: string | undefined | null): userId is string {
  if (!userId || userId === 'utamago-preview' || userId === 'utamago-guest') {
    return false;
  }
  return Boolean(auth.currentUser && auth.currentUser.uid === userId);
}

/**
 * Deterministic ASCII-only Firestore document ID for any Anki cardId (including Japanese kanji/kana).
 * Matches `isValidId` (`^[a-zA-Z0-9_-]+$`, <= 128 chars).
 */
export function toAnkiCardDocId(deckId: AnkiDeckId, cardId: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < cardId.length; i++) {
    const ch = cardId.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${deckId}__${hex1}${hex2}`;
}

function buildCompactDeckData(
  userId: string,
  deckId: AnkiDeckId,
  settings: AnkiDeckSettings,
  daily: AnkiDeckDailyProgress,
  activeSession: AnkiStudySession | null,
) {
  const meta = ANKI_DECK_META[deckId];
  const cleanSettings = sanitizeDeckSettings(deckId, settings);
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(daily.dateKey)
    ? daily.dateKey
    : getLocalDateKey();

  const serializedSession =
    activeSession &&
    activeSession.deckId === deckId &&
    /^\d{4}-\d{2}-\d{2}$/.test(activeSession.dateKey)
      ? (() => {
          const cappedQueue = activeSession.queueCardIds.slice(
            0,
            ANKI_CLOUD_SESSION_QUEUE_LIMIT,
          );
          const cappedIdx = Math.max(
            0,
            Math.min(
              Math.max(0, cappedQueue.length - 1),
              Math.floor(activeSession.currentIndex),
            ),
          );
          return {
            sessionId: activeSession.sessionId.slice(0, 120),
            deckId,
            scope: activeSession.scope,
            dateKey: activeSession.dateKey,
            queueCardIds: cappedQueue,
            currentIndex: cappedIdx,
            completedCardIds: activeSession.completedCardIds.slice(
              -ANKI_CLOUD_SESSION_QUEUE_LIMIT,
            ),
            startedAt: activeSession.startedAt.slice(0, 40),
            updatedAt: activeSession.updatedAt.slice(0, 40),
          };
        })()
      : null;

  return {
    userId,
    deckId,
    category: meta.category,
    jlptLevel: meta.jlptLevel,
    settings: cleanSettings,
    daily: {
      dateKey,
      newCardIdsToday: daily.newCardIdsToday.slice(-250),
      reviewedCardIdsToday: daily.reviewedCardIdsToday.slice(
        -ANKI_CLOUD_REVIEWED_TODAY_LIMIT,
      ),
      reviewCompletionsToday: Math.max(
        0,
        Math.min(5000, Math.round(daily.reviewCompletionsToday || 0)),
      ),
      extraReviewQuotaToday: Math.max(
        0,
        Math.min(1000, Math.round(daily.extraReviewQuotaToday || 0)),
      ),
      dailyNewOrderDateKey: (daily.dailyNewOrderDateKey || '').slice(0, 10),
      // Persist up to 200 IDs in Firestore (matches dailyNewLimit max) to keep deck docs compact
      dailyNewOrderIds: daily.dailyNewOrderIds.slice(
        0,
        ANKI_CLOUD_DAILY_NEW_ORDER_LIMIT,
      ),
    },
    activeSession: serializedSession,
  };
}

function serializeDeckDoc(
  userId: string,
  deckId: AnkiDeckId,
  settings: AnkiDeckSettings,
  daily: AnkiDeckDailyProgress,
  activeSession: AnkiStudySession | null,
) {
  return {
    ...buildCompactDeckData(userId, deckId, settings, daily, activeSession),
    updatedAt: serverTimestamp(),
  };
}

function serializeCardDoc(
  userId: string,
  deckId: AnkiDeckId,
  cardState: AnkiSrsCardState,
) {
  const meta = ANKI_DECK_META[deckId];
  const state = resolveCardState(cardState);
  const clampedEase = Math.max(1.3, Math.min(4.0, Number(cardState.easeFactor) || 2.5));
  const clampedInterval = Math.max(
    0,
    Math.min(36500, Math.round(Number(cardState.intervalDays) || 0)),
  );
  const clampedReps = Math.max(
    0,
    Math.min(10000, Math.round(Number(cardState.repetitions) || 0)),
  );
  const clampedLapses = Math.max(
    0,
    Math.min(10000, Math.round(Number(cardState.lapses) || 0)),
  );
  const clampedStep = Math.max(
    0,
    Math.min(10, Math.round(Number(cardState.learningStepIndex) || 0)),
  );
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(cardState.dueDate)
    ? cardState.dueDate
    : getLocalDateKey();
  const dueAt = Math.max(
    0,
    Math.min(9999999999999, Math.round(Number(cardState.dueAt) || 0)),
  );
  // Keep only the 10 most recent review entries in cloud storage to minimize document size & write costs
  const history = Array.isArray(cardState.reviewHistory)
    ? cardState.reviewHistory.slice(-ANKI_CLOUD_REVIEW_HISTORY_LIMIT)
    : [];
  const prevSuspend = cardState.previousStateBeforeSuspend ?? '';
  const lastRating = history[history.length - 1]?.rating ?? 'good';

  return {
    userId,
    cardId: (cardState.cardId || '').slice(0, 200),
    deckId,
    category: meta.category,
    jlptLevel: meta.jlptLevel,
    state,
    previousStateBeforeSuspend: prevSuspend,
    easeFactor: Number(clampedEase.toFixed(2)),
    intervalDays: clampedInterval,
    repetitions: clampedReps,
    lapses: clampedLapses,
    learningStepIndex: clampedStep,
    dueDate,
    dueAt,
    lastReviewedAt: (cardState.lastReviewedAt || '').slice(0, 40),
    lastRating,
    isMastered: computeIsMastered({
      state,
      repetitions: clampedReps,
      intervalDays: clampedInterval,
      easeFactor: clampedEase,
    }),
    reviewHistory: history,
    updatedAt: serverTimestamp(),
  };
}

/**
 * Coalesced per-user write queue so rapid Anki reviews & deck updates are batched into a single
 * Firestore writeBatch every few seconds instead of firing 2 document writes per card flip.
 */
interface PendingDeckWrite {
  deckId: AnkiDeckId;
  settings: AnkiDeckSettings;
  daily: AnkiDeckDailyProgress;
  activeSession: AnkiStudySession | null;
  fingerprint: string;
}

interface PendingCardWrite {
  deckId: AnkiDeckId;
  cardState: AnkiSrsCardState;
}

interface PendingUserAnkiQueue {
  decks: Map<AnkiDeckId, PendingDeckWrite>;
  cards: Map<string, PendingCardWrite>;
  deletedCardDocIds: Set<string>;
}

const pendingAnkiQueues = new Map<string, PendingUserAnkiQueue>();
const lastCommittedDeckFingerprint = new Map<string, string>();
let pendingFlushTimer: ReturnType<typeof setTimeout> | null = null;
let lifecycleFlushBound = false;

function getOrCreateUserQueue(userId: string): PendingUserAnkiQueue {
  let queue = pendingAnkiQueues.get(userId);
  if (!queue) {
    queue = {
      decks: new Map(),
      cards: new Map(),
      deletedCardDocIds: new Set(),
    };
    pendingAnkiQueues.set(userId, queue);
  }
  return queue;
}

function bindLifecycleFlushOnce(): void {
  if (lifecycleFlushBound || typeof window === 'undefined') return;
  lifecycleFlushBound = true;
  const triggerFlush = () => {
    void flushPendingAnkiWrites();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      triggerFlush();
    }
  });
  window.addEventListener('pagehide', triggerFlush);
}

function scheduleAnkiQueueFlush(immediate = false): void {
  bindLifecycleFlushOnce();
  if (immediate) {
    if (pendingFlushTimer !== null) {
      clearTimeout(pendingFlushTimer);
      pendingFlushTimer = null;
    }
    void flushPendingAnkiWrites();
    return;
  }
  if (pendingFlushTimer !== null) {
    clearTimeout(pendingFlushTimer);
  }
  pendingFlushTimer = setTimeout(() => {
    pendingFlushTimer = null;
    void flushPendingAnkiWrites();
  }, ANKI_WRITE_DEBOUNCE_MS);
}

/**
 * Immediately flushes all buffered Anki card and deck writes to Firestore.
 * Safe to call before logout, deck reset, or page unload.
 */
export async function flushPendingAnkiWrites(targetUserId?: string): Promise<void> {
  if (pendingFlushTimer !== null && !targetUserId) {
    clearTimeout(pendingFlushTimer);
    pendingFlushTimer = null;
  }

  const userIds = targetUserId
    ? pendingAnkiQueues.has(targetUserId)
      ? [targetUserId]
      : []
    : Array.from(pendingAnkiQueues.keys());

  for (const userId of userIds) {
    const queue = pendingAnkiQueues.get(userId);
    if (!queue) continue;
    pendingAnkiQueues.delete(userId);

    if (!isValidAuthenticatedUid(userId)) continue;

    const cardEntries = Array.from(queue.cards.entries());
    const deleteDocIds = Array.from(queue.deletedCardDocIds.values());
    const deckEntries = Array.from(queue.decks.values()).filter((entry) => {
      const fpKey = `${userId}::${entry.deckId}`;
      return lastCommittedDeckFingerprint.get(fpKey) !== entry.fingerprint;
    });

    if (
      cardEntries.length === 0 &&
      deleteDocIds.length === 0 &&
      deckEntries.length === 0
    ) {
      continue;
    }

    try {
      const CHUNK_OPS = 400;
      let batch = writeBatch(db);
      let opCount = 0;

      const commitIfFull = async () => {
        if (opCount >= CHUNK_OPS) {
          await batch.commit();
          batch = writeBatch(db);
          opCount = 0;
        }
      };

      for (const [cardDocId, pendingCard] of cardEntries) {
        const cardPath = `users/${userId}/ankiCards/${cardDocId}`;
        batch.set(
          doc(db, cardPath),
          serializeCardDoc(userId, pendingCard.deckId, pendingCard.cardState),
        );
        opCount += 1;
        await commitIfFull();
      }

      for (const cardDocId of deleteDocIds) {
        const cardPath = `users/${userId}/ankiCards/${cardDocId}`;
        batch.delete(doc(db, cardPath));
        opCount += 1;
        await commitIfFull();
      }

      for (const deckEntry of deckEntries) {
        const deckPath = `users/${userId}/ankiDecks/${deckEntry.deckId}`;
        batch.set(
          doc(db, deckPath),
          serializeDeckDoc(
            userId,
            deckEntry.deckId,
            deckEntry.settings,
            deckEntry.daily,
            deckEntry.activeSession,
          ),
        );
        opCount += 1;
        await commitIfFull();
      }

      if (opCount > 0) {
        await batch.commit();
      }

      for (const deckEntry of deckEntries) {
        lastCommittedDeckFingerprint.set(
          `${userId}::${deckEntry.deckId}`,
          deckEntry.fingerprint,
        );
      }
    } catch (error) {
      console.warn('Sinkronisasi batch Anki ke Firestore tertunda:', error);
    }
  }
}

/**
 * Drops any pending in-memory Anki writes for a user (used on account deletion or deck reset).
 */
export function clearPendingAnkiWrites(
  userId?: string | null,
  deckId?: AnkiDeckId,
): void {
  if (!userId) {
    pendingAnkiQueues.clear();
    lastCommittedDeckFingerprint.clear();
    if (pendingFlushTimer !== null) {
      clearTimeout(pendingFlushTimer);
      pendingFlushTimer = null;
    }
    return;
  }

  const queue = pendingAnkiQueues.get(userId);
  if (queue) {
    if (deckId) {
      queue.decks.delete(deckId);
      for (const [cardDocId, pendingCard] of queue.cards.entries()) {
        if (pendingCard.deckId === deckId) {
          queue.cards.delete(cardDocId);
        }
      }
      for (const cardDocId of Array.from(queue.deletedCardDocIds)) {
        if (cardDocId.startsWith(`${deckId}__`)) {
          queue.deletedCardDocIds.delete(cardDocId);
        }
      }
      lastCommittedDeckFingerprint.delete(`${userId}::${deckId}`);
    } else {
      pendingAnkiQueues.delete(userId);
      for (const key of Array.from(lastCommittedDeckFingerprint.keys())) {
        if (key.startsWith(`${userId}::`)) {
          lastCommittedDeckFingerprint.delete(key);
        }
      }
    }
  }
}

export interface RemoteAnkiSnapshot {
  srsMap: AnkiSrsMap;
  engine: StoredAnkiEngineState;
}

/**
 * Loads all persisted Anki deck states and card progress for the signed-in user from Firestore.
 * Uses `where('userId', '==', userId)` + bounded `limit(...)` so Firestore list rules validate cleanly.
 */
export async function loadUserAnkiFromFirestore(
  userId: string,
): Promise<RemoteAnkiSnapshot | null> {
  if (!isValidAuthenticatedUid(userId)) return null;

  const decksPath = `users/${userId}/ankiDecks`;
  const cardsPath = `users/${userId}/ankiCards`;

  let decksSnap;
  try {
    decksSnap = await getDocs(
      query(
        collection(db, decksPath),
        where('userId', '==', userId),
        limit(ANKI_CLOUD_LOAD_DECKS_LIMIT),
      ),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, decksPath);
  }

  let cardsSnap;
  try {
    cardsSnap = await getDocs(
      query(
        collection(db, cardsPath),
        where('userId', '==', userId),
        limit(ANKI_CLOUD_LOAD_CARDS_LIMIT),
      ),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, cardsPath);
  }

  const engine = createEmptyAnkiEngineState();
    decksSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const deckId = data.deckId;
      if (!isValidAnkiDeckId(deckId)) return;

      if (data.settings && typeof data.settings === 'object') {
        engine.deckSettings[deckId] = sanitizeDeckSettings(deckId, data.settings);
      }
      if (data.daily && typeof data.daily === 'object') {
        engine.deckDaily[deckId] = {
          dateKey:
            typeof data.daily.dateKey === 'string'
              ? data.daily.dateKey
              : getLocalDateKey(),
          newCardIdsToday: Array.isArray(data.daily.newCardIdsToday)
            ? data.daily.newCardIdsToday
            : [],
          reviewedCardIdsToday: Array.isArray(data.daily.reviewedCardIdsToday)
            ? data.daily.reviewedCardIdsToday
            : [],
          reviewCompletionsToday: Number(data.daily.reviewCompletionsToday) || 0,
          extraReviewQuotaToday: Number(data.daily.extraReviewQuotaToday) || 0,
          dailyNewOrderDateKey:
            typeof data.daily.dailyNewOrderDateKey === 'string'
              ? data.daily.dailyNewOrderDateKey
              : '',
          dailyNewOrderIds: Array.isArray(data.daily.dailyNewOrderIds)
            ? data.daily.dailyNewOrderIds
            : [],
        };
      }
      if (data.activeSession && typeof data.activeSession === 'object') {
        engine.deckSessions[deckId] = data.activeSession as AnkiStudySession;
      } else {
        engine.deckSessions[deckId] = null;
      }

      const compactDeck = buildCompactDeckData(
        userId,
        deckId,
        engine.deckSettings[deckId] ?? getDefaultDeckSettings(deckId),
        engine.deckDaily[deckId] ?? createEmptyDeckDailyProgress(),
        engine.deckSessions[deckId] ?? null,
      );
      lastCommittedDeckFingerprint.set(
        `${userId}::${deckId}`,
        JSON.stringify(compactDeck),
      );
    });

    const srsMap: AnkiSrsMap = {};
    cardsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.cardId !== 'string' || !data.cardId) return;
      const deckId = isValidAnkiDeckId(data.deckId) ? data.deckId : undefined;
      const parsedState =
        data.state === 'new' ||
        data.state === 'learning' ||
        data.state === 'review' ||
        data.state === 'relearning' ||
        data.state === 'suspended'
          ? data.state
          : 'new';
      srsMap[data.cardId] = {
        cardId: data.cardId,
        userId: typeof data.userId === 'string' ? data.userId : userId,
        deckId,
        category: data.category === 'bunpou' ? 'bunpou' : 'kosakata',
        jlptLevel: data.jlptLevel,
        state: parsedState,
        previousStateBeforeSuspend:
          data.previousStateBeforeSuspend === 'new' ||
          data.previousStateBeforeSuspend === 'learning' ||
          data.previousStateBeforeSuspend === 'review' ||
          data.previousStateBeforeSuspend === 'relearning'
            ? data.previousStateBeforeSuspend
            : undefined,
        easeFactor: Number(data.easeFactor) || 2.5,
        intervalDays: Number(data.intervalDays) || 0,
        repetitions: Number(data.repetitions) || 0,
        lapses: Number(data.lapses) || 0,
        learningStepIndex: Number(data.learningStepIndex) || 0,
        dueDate:
          typeof data.dueDate === 'string' ? data.dueDate : getLocalDateKey(),
        dueAt: Number(data.dueAt) || 0,
        lastReviewedAt:
          typeof data.lastReviewedAt === 'string' ? data.lastReviewedAt : '',
        isMastered: Boolean(data.isMastered),
        reviewHistory: Array.isArray(data.reviewHistory)
          ? (data.reviewHistory as AnkiReviewLogEntry[])
          : [],
      };
    });

    return { srsMap, engine };
}

/**
 * Merges remote Firestore Anki snapshot with local state without losing progress.
 * Newer `lastReviewedAt` wins for individual cards; newer `updatedAt` / today's dateKey wins for decks.
 */
export function mergeAnkiSnapshots(
  localSrs: AnkiSrsMap,
  localEngine: StoredAnkiEngineState,
  remote: RemoteAnkiSnapshot,
): { srsMap: AnkiSrsMap; engine: StoredAnkiEngineState } {
  const mergedSrs: AnkiSrsMap = { ...localSrs };
  for (const [cardId, remoteCard] of Object.entries(remote.srsMap)) {
    const localCard = mergedSrs[cardId];
    if (!localCard) {
      mergedSrs[cardId] = remoteCard;
      continue;
    }
    const localTs = Date.parse(localCard.lastReviewedAt || '') || 0;
    const remoteTs = Date.parse(remoteCard.lastReviewedAt || '') || 0;
    if (remoteTs >= localTs) {
      mergedSrs[cardId] = remoteCard;
    }
  }

  const mergedEngine: StoredAnkiEngineState = {
    deckSettings: {
      ...localEngine.deckSettings,
      ...remote.engine.deckSettings,
    },
    deckDaily: { ...localEngine.deckDaily },
    deckSessions: { ...localEngine.deckSessions },
  };

  for (const [deckKey, remoteDaily] of Object.entries(remote.engine.deckDaily)) {
    if (!isValidAnkiDeckId(deckKey) || !remoteDaily) continue;
    const localDaily = mergedEngine.deckDaily[deckKey];
    if (!localDaily || remoteDaily.dateKey > localDaily.dateKey) {
      mergedEngine.deckDaily[deckKey] = remoteDaily;
    } else if (remoteDaily.dateKey === localDaily.dateKey) {
      const mergedNewIds = Array.from(
        new Set([...localDaily.newCardIdsToday, ...remoteDaily.newCardIdsToday]),
      );
      const mergedReviewedIds = Array.from(
        new Set([
          ...localDaily.reviewedCardIdsToday,
          ...remoteDaily.reviewedCardIdsToday,
        ]),
      );
      mergedEngine.deckDaily[deckKey] = {
        ...localDaily,
        newCardIdsToday: mergedNewIds,
        reviewedCardIdsToday: mergedReviewedIds,
        reviewCompletionsToday: Math.max(
          localDaily.reviewCompletionsToday,
          remoteDaily.reviewCompletionsToday,
        ),
        extraReviewQuotaToday: Math.max(
          localDaily.extraReviewQuotaToday,
          remoteDaily.extraReviewQuotaToday,
        ),
        dailyNewOrderDateKey:
          localDaily.dailyNewOrderIds.length > 0
            ? localDaily.dailyNewOrderDateKey
            : remoteDaily.dailyNewOrderDateKey,
        dailyNewOrderIds:
          localDaily.dailyNewOrderIds.length > 0
            ? localDaily.dailyNewOrderIds
            : remoteDaily.dailyNewOrderIds,
      };
    }
  }

  for (const [deckKey, remoteSession] of Object.entries(
    remote.engine.deckSessions,
  )) {
    if (!isValidAnkiDeckId(deckKey)) continue;
    const localSession = mergedEngine.deckSessions[deckKey];
    if (!localSession && remoteSession) {
      mergedEngine.deckSessions[deckKey] = remoteSession;
    } else if (localSession && remoteSession) {
      const localTs = Date.parse(localSession.updatedAt || '') || 0;
      const remoteTs = Date.parse(remoteSession.updatedAt || '') || 0;
      if (remoteTs > localTs) {
        mergedEngine.deckSessions[deckKey] = remoteSession;
      }
    }
  }

  return { srsMap: mergedSrs, engine: mergedEngine };
}

/**
 * Buffers a card review + its parent deck state (settings, daily progress, session)
 * and commits them in a single coalesced `writeBatch` after a short debounce window.
 * Automatically flushes immediately if the buffer grows large or the user leaves the tab.
 */
export async function saveAnkiReviewToFirestore(params: {
  userId: string;
  deckId: AnkiDeckId;
  cardState: AnkiSrsCardState;
  settings: AnkiDeckSettings;
  daily: AnkiDeckDailyProgress;
  activeSession: AnkiStudySession | null;
}): Promise<void> {
  if (!isValidAuthenticatedUid(params.userId)) return;

  const cardId = params.cardState.cardId;
  if (!cardId) return;

  const cardDocId = toAnkiCardDocId(params.deckId, cardId);
  const queue = getOrCreateUserQueue(params.userId);
  queue.deletedCardDocIds.delete(cardDocId);
  queue.cards.set(cardDocId, {
    deckId: params.deckId,
    cardState: params.cardState,
  });

  const compactDeck = buildCompactDeckData(
    params.userId,
    params.deckId,
    params.settings,
    params.daily,
    params.activeSession,
  );
  queue.decks.set(params.deckId, {
    deckId: params.deckId,
    settings: params.settings,
    daily: params.daily,
    activeSession: params.activeSession,
    fingerprint: JSON.stringify(compactDeck),
  });

  const shouldFlushNow =
    queue.cards.size >= ANKI_WRITE_MAX_BUFFERED_CARDS ||
    params.activeSession === null;
  scheduleAnkiQueueFlush(shouldFlushNow);
}

/**
 * Buffers a single deck's settings, daily quota, or interrupted session state for Firestore sync.
 * Skips no-op writes if the deck payload matches the last committed snapshot.
 */
export async function saveAnkiDeckStateToFirestore(params: {
  userId: string;
  deckId: AnkiDeckId;
  settings?: AnkiDeckSettings;
  daily?: AnkiDeckDailyProgress;
  activeSession: AnkiStudySession | null;
}): Promise<void> {
  if (!isValidAuthenticatedUid(params.userId)) return;

  const settings = params.settings ?? getDefaultDeckSettings(params.deckId);
  const daily = params.daily ?? createEmptyDeckDailyProgress();
  const compactDeck = buildCompactDeckData(
    params.userId,
    params.deckId,
    settings,
    daily,
    params.activeSession,
  );
  const fingerprint = JSON.stringify(compactDeck);
  const fpKey = `${params.userId}::${params.deckId}`;
  if (lastCommittedDeckFingerprint.get(fpKey) === fingerprint) {
    return;
  }

  const queue = getOrCreateUserQueue(params.userId);
  queue.decks.set(params.deckId, {
    deckId: params.deckId,
    settings,
    daily,
    activeSession: params.activeSession,
    fingerprint,
  });

  scheduleAnkiQueueFlush(false);
}

/**
 * Removes a single card progress doc from Firestore (e.g. unsuspending an un-reviewed New card).
 */
export async function deleteAnkiCardFromFirestore(
  userId: string,
  deckId: AnkiDeckId,
  cardId: string,
): Promise<void> {
  if (!isValidAuthenticatedUid(userId) || !cardId) return;
  const cardDocId = toAnkiCardDocId(deckId, cardId);
  const queue = pendingAnkiQueues.get(userId);
  if (queue) {
    queue.cards.delete(cardDocId);
    queue.deletedCardDocIds.add(cardDocId);
    scheduleAnkiQueueFlush(false);
    return;
  }
  try {
    await deleteDoc(doc(db, `users/${userId}/ankiCards/${cardDocId}`));
  } catch (error) {
    console.warn('Penghapusan dokumen kartu Anki di Firestore tertunda:', error);
  }
}

/**
 * Deletes ONLY cards belonging to `deckId` in Firestore and resets that deck's daily/session state.
 * Never touches any other deck.
 */
export async function resetDeckProgressInFirestore(params: {
  userId: string;
  deckId: AnkiDeckId;
  cardIds: readonly string[];
  settings: AnkiDeckSettings;
}): Promise<void> {
  if (!isValidAuthenticatedUid(params.userId)) return;

  // Discard any buffered writes for this deck before wiping it
  clearPendingAnkiWrites(params.userId, params.deckId);

  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < params.cardIds.length; i += CHUNK_SIZE) {
      const slice = params.cardIds.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const cardId of slice) {
        const cardDocId = toAnkiCardDocId(params.deckId, cardId);
        batch.delete(
          doc(db, `users/${params.userId}/ankiCards/${cardDocId}`),
        );
      }
      await batch.commit();
    }

    const emptyDaily = createEmptyDeckDailyProgress();
    const deckPath = `users/${params.userId}/ankiDecks/${params.deckId}`;
    await setDoc(
      doc(db, deckPath),
      serializeDeckDoc(
        params.userId,
        params.deckId,
        params.settings,
        emptyDaily,
        null,
      ),
    );
    const compactDeck = buildCompactDeckData(
      params.userId,
      params.deckId,
      params.settings,
      emptyDaily,
      null,
    );
    lastCommittedDeckFingerprint.set(
      `${params.userId}::${params.deckId}`,
      JSON.stringify(compactDeck),
    );
  } catch (error) {
    console.warn('Reset deck Anki di Firestore tertunda:', error);
  }
}

function serializeCustomCardDoc(
  userId: string,
  item: AnkiCardCustomization,
) {
  return {
    userId,
    cardId: (item.cardId || '').slice(0, 200),
    deckId: item.deckId,
    action: item.action,
    word: (item.word || '').slice(0, 120),
    readingTerm: (item.readingTerm || '').slice(0, 250),
    furigana: (item.furigana || '').slice(0, 120),
    meaning: (item.meaning || '').slice(0, 300),
    partOfSpeech: (item.partOfSpeech || '').slice(0, 60),
    formula: (item.formula || '').slice(0, 240),
    note: (item.note || '').slice(0, 400),
    exampleJp: (item.exampleJp || '').slice(0, 260),
    exampleId: (item.exampleId || '').slice(0, 260),
    updatedAt: serverTimestamp(),
  };
}

/**
 * Loads all user-created, edited, and soft-deleted Anki card customizations from Firestore.
 */
export async function loadAnkiCustomCardsFromFirestore(
  userId: string,
): Promise<AnkiCustomCardsMap | null> {
  if (!isValidAuthenticatedUid(userId)) return null;

  const customPath = `users/${userId}/ankiCustomCards`;
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, customPath),
        where('userId', '==', userId),
        limit(500),
      ),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, customPath);
  }

  const map: AnkiCustomCardsMap = {};
  snap.forEach((docSnap) => {
    const data = docSnap.data();
    if (typeof data.cardId !== 'string' || !data.cardId) return;
    if (!isValidAnkiDeckId(data.deckId)) return;
    const action =
      data.action === 'custom' ||
      data.action === 'edit' ||
      data.action === 'delete'
        ? data.action
        : null;
    if (!action) return;

    let updatedIso = new Date().toISOString();
    if (
      data.updatedAt &&
      typeof data.updatedAt === 'object' &&
      typeof (data.updatedAt as { toDate?: () => Date }).toDate === 'function'
    ) {
      updatedIso = (data.updatedAt as { toDate: () => Date }).toDate().toISOString();
    } else if (typeof data.updatedAt === 'string' && data.updatedAt) {
      updatedIso = data.updatedAt;
    }

    const key = makeAnkiCustomizationKey(data.deckId, data.cardId);
    map[key] = {
      cardId: data.cardId,
      deckId: data.deckId,
      action,
      word: typeof data.word === 'string' ? data.word : '',
      readingTerm: typeof data.readingTerm === 'string' ? data.readingTerm : '',
      furigana: typeof data.furigana === 'string' ? data.furigana : '',
      meaning: typeof data.meaning === 'string' ? data.meaning : '',
      partOfSpeech: typeof data.partOfSpeech === 'string' ? data.partOfSpeech : '',
      formula: typeof data.formula === 'string' ? data.formula : '',
      note: typeof data.note === 'string' ? data.note : '',
      exampleJp: typeof data.exampleJp === 'string' ? data.exampleJp : '',
      exampleId: typeof data.exampleId === 'string' ? data.exampleId : '',
      updatedAt: updatedIso,
    };
  });

  return map;
}

/**
 * Creates or updates a single Anki card customization (custom card, edited built-in card, or built-in deletion marker).
 */
export async function saveAnkiCustomCardToFirestore(
  userId: string,
  item: AnkiCardCustomization,
): Promise<void> {
  if (!isValidAuthenticatedUid(userId) || !item.cardId) return;

  const docId = toAnkiCardDocId(item.deckId, item.cardId);
  const path = `users/${userId}/ankiCustomCards/${docId}`;
  try {
    await setDoc(doc(db, path), serializeCustomCardDoc(userId, item));
  } catch (error) {
    console.warn('Sinkronisasi kartu kustom Anki ke Firestore tertunda:', error);
  }
}

/**
 * Deletes an Anki card customization doc from Firestore (e.g., deleting a custom card or restoring a built-in card).
 */
export async function deleteAnkiCustomCardFromFirestore(
  userId: string,
  deckId: AnkiDeckId,
  cardId: string,
): Promise<void> {
  if (!isValidAuthenticatedUid(userId) || !cardId) return;

  const docId = toAnkiCardDocId(deckId, cardId);
  const path = `users/${userId}/ankiCustomCards/${docId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    console.warn('Penghapusan kartu kustom Anki di Firestore tertunda:', error);
  }
}
