import type * as AccountAuthMod from './accountAuth';
import type * as AnkiPersistenceMod from './ankiPersistence';
import type * as FoundationsPersistenceMod from './foundationsPersistence';
import type * as FeedbackInboxMod from './feedbackInboxApi';

export const FIREBASE_ADMIN_TOKEN = '__firebase_admin__';

let accountAuthPromise: Promise<typeof AccountAuthMod> | null = null;
let ankiPersistencePromise: Promise<typeof AnkiPersistenceMod> | null = null;
let foundationsPersistencePromise: Promise<
  typeof FoundationsPersistenceMod
> | null = null;
let feedbackInboxApiPromise: Promise<typeof FeedbackInboxMod> | null = null;

function loadAccountAuth() {
  if (!accountAuthPromise) {
    accountAuthPromise = import('./accountAuth');
  }
  return accountAuthPromise;
}

function loadAnkiPersistence() {
  if (!ankiPersistencePromise) {
    ankiPersistencePromise = import('./ankiPersistence');
  }
  return ankiPersistencePromise;
}

function loadFoundationsPersistence() {
  if (!foundationsPersistencePromise) {
    foundationsPersistencePromise = import('./foundationsPersistence');
  }
  return foundationsPersistencePromise;
}

function loadFeedbackInboxApi() {
  if (!feedbackInboxApiPromise) {
    feedbackInboxApiPromise = import('./feedbackInboxApi');
  }
  return feedbackInboxApiPromise;
}

/**
 * Defers downloading and booting the Firebase Auth + Firestore SDK until after
 * the initial shell paints, keeping initial JS lean while preserving instant
 * auth hydration and clean unsubscribe semantics.
 */
export function initAccountAuthLazy(
  ...args: Parameters<typeof AccountAuthMod.initAccountAuth>
): () => void {
  let disposed = false;
  let realUnsubscribe: (() => void) | null = null;

  const boot = () => {
    if (disposed) return;
    void loadAccountAuth()
      .then((mod) => {
        if (disposed) return;
        realUnsubscribe = mod.initAccountAuth(...args);
      })
      .catch(() => {
        if (!disposed) {
          args[1]();
        }
      });
  };

  if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
    const rafId = window.requestAnimationFrame(() => {
      window.setTimeout(boot, 0);
    });
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      realUnsubscribe?.();
    };
  }

  boot();
  return () => {
    disposed = true;
    realUnsubscribe?.();
  };
}

export async function logoutAccountLazy(): Promise<void> {
  const mod = await loadAccountAuth();
  await mod.logoutAccount();
}

export async function syncUserProfileToFirestoreLazy(
  ...args: Parameters<typeof AccountAuthMod.syncUserProfileToFirestore>
): Promise<void> {
  const mod = await loadAccountAuth();
  await mod.syncUserProfileToFirestore(...args);
}

export async function loadUserAnkiWithMergeLazy(
  ...args: Parameters<typeof AnkiPersistenceMod.loadUserAnkiFromFirestore>
): Promise<{
  remote: Awaited<
    ReturnType<typeof AnkiPersistenceMod.loadUserAnkiFromFirestore>
  >;
  mergeAnkiSnapshots: typeof AnkiPersistenceMod.mergeAnkiSnapshots;
}> {
  const mod = await loadAnkiPersistence();
  const remote = await mod.loadUserAnkiFromFirestore(...args);
  return { remote, mergeAnkiSnapshots: mod.mergeAnkiSnapshots };
}

export async function saveAnkiReviewToFirestoreLazy(
  ...args: Parameters<typeof AnkiPersistenceMod.saveAnkiReviewToFirestore>
): Promise<void> {
  const mod = await loadAnkiPersistence();
  await mod.saveAnkiReviewToFirestore(...args);
}

export async function saveAnkiDeckStateToFirestoreLazy(
  ...args: Parameters<typeof AnkiPersistenceMod.saveAnkiDeckStateToFirestore>
): Promise<void> {
  const mod = await loadAnkiPersistence();
  await mod.saveAnkiDeckStateToFirestore(...args);
}

export async function deleteAnkiCardFromFirestoreLazy(
  ...args: Parameters<typeof AnkiPersistenceMod.deleteAnkiCardFromFirestore>
): Promise<void> {
  const mod = await loadAnkiPersistence();
  await mod.deleteAnkiCardFromFirestore(...args);
}

export async function resetDeckProgressInFirestoreLazy(
  ...args: Parameters<typeof AnkiPersistenceMod.resetDeckProgressInFirestore>
): Promise<void> {
  const mod = await loadAnkiPersistence();
  await mod.resetDeckProgressInFirestore(...args);
}

export async function flushPendingAnkiWritesLazy(
  ...args: Parameters<typeof AnkiPersistenceMod.flushPendingAnkiWrites>
): Promise<void> {
  if (!ankiPersistencePromise) return;
  const mod = await loadAnkiPersistence();
  await mod.flushPendingAnkiWrites(...args);
}

export function clearPendingAnkiWritesLazy(
  ...args: Parameters<typeof AnkiPersistenceMod.clearPendingAnkiWrites>
): void {
  if (!ankiPersistencePromise) return;
  void loadAnkiPersistence().then((mod) => mod.clearPendingAnkiWrites(...args));
}

export async function loadFoundationsProgressFromFirestoreLazy(
  ...args: Parameters<
    typeof FoundationsPersistenceMod.loadFoundationsProgressFromFirestore
  >
): ReturnType<
  typeof FoundationsPersistenceMod.loadFoundationsProgressFromFirestore
> {
  const mod = await loadFoundationsPersistence();
  return mod.loadFoundationsProgressFromFirestore(...args);
}

export async function saveFoundationsProgressToFirestoreLazy(
  ...args: Parameters<
    typeof FoundationsPersistenceMod.saveFoundationsProgressToFirestore
  >
): Promise<void> {
  const mod = await loadFoundationsPersistence();
  await mod.saveFoundationsProgressToFirestore(...args);
}

export async function logoutAdminInboxLazy(
  ...args: Parameters<typeof FeedbackInboxMod.logoutAdminInbox>
): Promise<void> {
  if (!args[0]) return;
  const mod = await loadFeedbackInboxApi();
  await mod.logoutAdminInbox(...args);
}
