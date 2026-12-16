export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'updating'
  | 'update-ready';

export interface AppUpdateSnapshot {
  status: AppUpdateStatus;
  remoteBuildId: string | null;
}

export interface RemoteVersionManifest {
  buildId?: unknown;
  builtAt?: unknown;
}

interface ReloadGuardRecord {
  target: string;
  at: number;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface RegisterSWOptions {
  immediate?: boolean;
  onRegisteredSW?: (
    swUrl: string,
    registration: ServiceWorkerRegistration | undefined,
  ) => void;
  onNeedRefresh?: () => void;
  onRegisterError?: (error: unknown) => void;
}

export type RegisterSWFn = (
  options?: RegisterSWOptions,
) => (reloadPage?: boolean) => Promise<void>;

const RELOAD_GUARD_KEY = 'utamago_auto_update_reload_v1';
const CACHE_BUST_PARAM = '_v';
const RELOAD_GUARD_COOLDOWN_MS = 45_000;
const MIN_BACKGROUND_CHECK_INTERVAL_MS = 45_000;
const PERIODIC_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const FETCH_VERSION_TIMEOUT_MS = 4_000;
const MIN_CHECKING_VISUAL_MS = 550;
const UP_TO_DATE_AUTO_HIDE_MS = 2_400;
const AUTO_RELOAD_DELAY_MS = 850;

export function getCurrentAppBuildId(): string {
  try {
    return typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__.trim() : '';
  } catch {
    return '';
  }
}

export function isRemoteBuildNewer(
  currentBuildId: string,
  remoteBuildId: string | null | undefined,
): boolean {
  const current = currentBuildId.trim();
  const remote = typeof remoteBuildId === 'string' ? remoteBuildId.trim() : '';
  if (!current || !remote) return false;
  return current !== remote;
}

export function buildCacheBustedUrl(
  currentHref: string,
  stamp: string = String(Date.now()),
): string {
  try {
    const url = new URL(currentHref);
    url.searchParams.set(CACHE_BUST_PARAM, stamp);
    return url.toString();
  } catch {
    return currentHref;
  }
}

export function stripCacheBusterFromUrl(currentHref: string): string | null {
  try {
    const url = new URL(currentHref);
    if (!url.searchParams.has(CACHE_BUST_PARAM)) return null;
    url.searchParams.delete(CACHE_BUST_PARAM);
    const search = url.searchParams.toString();
    return `${url.pathname}${search ? `?${search}` : ''}${url.hash}`;
  } catch {
    return null;
  }
}

export function canTriggerAutoReload(
  targetKey: string,
  nowMs: number = Date.now(),
  storage?: StorageLike | null,
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.sessionStorage
        : null;
  if (!store) return true;

  try {
    const raw = store.getItem(RELOAD_GUARD_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as Partial<ReloadGuardRecord>;
    if (
      parsed &&
      typeof parsed.target === 'string' &&
      typeof parsed.at === 'number' &&
      parsed.target === targetKey &&
      nowMs - parsed.at < RELOAD_GUARD_COOLDOWN_MS
    ) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export function recordAutoReloadAttempt(
  targetKey: string,
  nowMs: number = Date.now(),
  storage?: StorageLike | null,
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.sessionStorage
        : null;
  if (!store) return;

  try {
    const payload: ReloadGuardRecord = { target: targetKey, at: nowMs };
    store.setItem(RELOAD_GUARD_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : '';
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk [\w-]+ failed|Unable to preload CSS/i.test(
    message,
  );
}

export function isUserActivelyEditing(doc?: Document | null): boolean {
  const targetDoc =
    doc !== undefined
      ? doc
      : typeof document !== 'undefined'
        ? document
        : null;
  const active = targetDoc?.activeElement as HTMLElement | null | undefined;
  if (!active) return false;

  const tag = active.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return Boolean(active.isContentEditable);
}

export async function clearStaleAppCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cacheNames = await window.caches.keys();
    const staleNames = cacheNames.filter(
      (name) =>
        name.startsWith('workbox-precache') ||
        name === 'utamago-pages' ||
        name === 'utamago-study-data' ||
        name === 'utamago-static-assets',
    );
    await Promise.all(staleNames.map((name) => window.caches.delete(name)));
  } catch {
    // Ignore cache storage errors
  }
}

async function unregisterAllServiceWorkers(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations.map((reg) => reg.unregister().catch(() => false)),
    );
  } catch {
    // Ignore SW unregister failure
  }
}

let snapshot: AppUpdateSnapshot = {
  status: 'idle',
  remoteBuildId: null,
};

const listeners = new Set<() => void>();
let initialized = false;
let activeRegistration: ServiceWorkerRegistration | null = null;
let pendingReloadTimer: number | null = null;
let autoHideTimer: number | null = null;
let lastCheckStartedAt = 0;
let inFlightCheck: Promise<void> | null = null;
let reloadScheduled = false;

function emitSnapshot(next: AppUpdateSnapshot): void {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function clearTimers(): void {
  if (typeof window === 'undefined') return;
  if (pendingReloadTimer !== null) {
    window.clearTimeout(pendingReloadTimer);
    pendingReloadTimer = null;
  }
  if (autoHideTimer !== null) {
    window.clearTimeout(autoHideTimer);
    autoHideTimer = null;
  }
}

export function getAppUpdateSnapshot(): AppUpdateSnapshot {
  return snapshot;
}

export function subscribeAppUpdate(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissAppUpdatePopup(): void {
  clearTimers();
  if (snapshot.status !== 'updating') {
    emitSnapshot({ status: 'idle', remoteBuildId: snapshot.remoteBuildId });
  }
}

async function fetchRemoteBuildId(): Promise<string | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_VERSION_TIMEOUT_MS);

  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json')) return null;

    const data = (await res.json()) as RemoteVersionManifest;
    return typeof data?.buildId === 'string' && data.buildId.trim().length > 0
      ? data.buildId.trim()
      : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function activateWaitingWorker(registration: ServiceWorkerRegistration | null): void {
  try {
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  } catch {
    // Ignore postMessage failure
  }
}

export async function performCleanReloadToLatest(
  targetKey: string,
  options?: {
    bypassCooldown?: boolean;
    delayMs?: number;
    unregisterSw?: boolean;
  },
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (reloadScheduled) return true;

  if (!options?.bypassCooldown && !canTriggerAutoReload(targetKey)) {
    return false;
  }

  reloadScheduled = true;
  clearTimers();
  recordAutoReloadAttempt(targetKey);
  emitSnapshot({
    status: 'updating',
    remoteBuildId:
      targetKey !== 'sw-update' &&
      targetKey !== 'chunk-error' &&
      targetKey !== 'manual-update'
        ? targetKey
        : snapshot.remoteBuildId,
  });

  const executeReload = async () => {
    activateWaitingWorker(activeRegistration);
    await clearStaleAppCaches();

    // Unregister outdated SW when remote version.json is ahead or user forced refresh
    // so the browser is 100% guaranteed to fetch fresh index.html from the network,
    // and then cleanly re-register the latest /sw.js on the new page load.
    if (options?.unregisterSw) {
      await unregisterAllServiceWorkers();
    } else if (activeRegistration) {
      try {
        await Promise.race([
          activeRegistration.update(),
          new Promise((resolve) => window.setTimeout(resolve, 1_200)),
        ]);
        activateWaitingWorker(activeRegistration);
      } catch {
        // Continue to reload regardless
      }
    }

    const nextUrl = buildCacheBustedUrl(window.location.href, String(Date.now()));
    window.location.replace(nextUrl);
  };

  const delayMs = options?.delayMs ?? AUTO_RELOAD_DELAY_MS;
  if (delayMs <= 0) {
    void executeReload();
  } else {
    pendingReloadTimer = window.setTimeout(() => {
      pendingReloadTimer = null;
      void executeReload();
    }, delayMs);
  }
  return true;
}

export function applyPendingAppUpdate(): void {
  const target = snapshot.remoteBuildId ?? 'manual-update';
  void performCleanReloadToLatest(target, {
    bypassCooldown: true,
    delayMs: 250,
    unregisterSw: true,
  });
}

export async function forceCheckAndUpdateApp(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  await checkForAppUpdate({ showCheckingPopup: true, force: true });
}

export function recoverFromChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  if (!canTriggerAutoReload('chunk-error')) return false;
  void performCleanReloadToLatest('chunk-error', {
    bypassCooldown: false,
    delayMs: 150,
    unregisterSw: true,
  });
  return true;
}

export async function checkForAppUpdate(options?: {
  showCheckingPopup?: boolean;
  force?: boolean;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  if (reloadScheduled) return;

  const showCheckingPopup = Boolean(options?.showCheckingPopup);
  const now = Date.now();
  if (
    !options?.force &&
    !showCheckingPopup &&
    now - lastCheckStartedAt < MIN_BACKGROUND_CHECK_INTERVAL_MS
  ) {
    return;
  }

  if (inFlightCheck) {
    return inFlightCheck;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (showCheckingPopup) {
      emitSnapshot({ status: 'idle', remoteBuildId: null });
    }
    return;
  }

  lastCheckStartedAt = now;
  const startedAt = Date.now();

  if (showCheckingPopup) {
    clearTimers();
    emitSnapshot({ status: 'checking', remoteBuildId: null });
  }

  const runCheck = async () => {
    try {
      let swUpdateDetected = false;

      const swCheckPromise = (async () => {
        if (!activeRegistration) return;
        try {
          await activeRegistration.update();
          if (activeRegistration.waiting || activeRegistration.installing) {
            swUpdateDetected = true;
            activateWaitingWorker(activeRegistration);
          }
        } catch {
          // Ignore transient SW check errors
        }
      })();

      const [remoteBuildId] = await Promise.all([
        fetchRemoteBuildId(),
        swCheckPromise,
      ]);

      if (showCheckingPopup) {
        const elapsed = Date.now() - startedAt;
        if (elapsed < MIN_CHECKING_VISUAL_MS) {
          await new Promise((resolve) =>
            window.setTimeout(resolve, MIN_CHECKING_VISUAL_MS - elapsed),
          );
        }
      }

      if (reloadScheduled) return;

      const currentBuildId = getCurrentAppBuildId();
      const buildChanged = isRemoteBuildNewer(currentBuildId, remoteBuildId);
      const hasNewVersion = buildChanged || swUpdateDetected;

      if (hasNewVersion) {
        const targetKey = remoteBuildId ?? 'sw-update';

        // Avoid breaking unsaved user input during background checks
        if (!showCheckingPopup && isUserActivelyEditing()) {
          emitSnapshot({ status: 'update-ready', remoteBuildId });
          return;
        }

        const triggered = await performCleanReloadToLatest(targetKey, {
          unregisterSw: buildChanged,
        });
        if (triggered) {
          return;
        }
      }

      if (showCheckingPopup) {
        if (remoteBuildId || activeRegistration) {
          emitSnapshot({ status: 'up-to-date', remoteBuildId });
          autoHideTimer = window.setTimeout(() => {
            autoHideTimer = null;
            if (snapshot.status === 'up-to-date') {
              emitSnapshot({ status: 'idle', remoteBuildId });
            }
          }, UP_TO_DATE_AUTO_HIDE_MS);
        } else {
          emitSnapshot({ status: 'idle', remoteBuildId: null });
        }
      }
    } finally {
      inFlightCheck = null;
    }
  };

  inFlightCheck = runCheck();
  return inFlightCheck;
}

function attachRegistrationLifecycle(registration: ServiceWorkerRegistration): void {
  activeRegistration = registration;

  if (registration.waiting) {
    activateWaitingWorker(registration);
  }

  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (
        installing.state === 'installed' &&
        navigator.serviceWorker.controller
      ) {
        activateWaitingWorker(registration);
      }
    });
  });
}

export function initAppAutoUpdate(options?: {
  registerServiceWorker?: RegisterSWFn;
  isDev?: boolean;
}): void {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  // Clean transient cache-buster query param (?_v=...) from address bar immediately
  const cleanedPath = stripCacheBusterFromUrl(window.location.href);
  if (cleanedPath && window.history?.replaceState) {
    try {
      window.history.replaceState(window.history.state, '', cleanedPath);
    } catch {
      // Ignore history API errors
    }
  }

  // 1. Recover seamlessly from stale chunk / dynamic import errors after a fresh deploy
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    recoverFromChunkError();
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (isChunkLoadError(event.reason)) {
      recoverFromChunkError();
    }
  });

  // 2. Register Service Worker with updateViaCache: 'none' in prod so Chrome never caches /sw.js
  if ('serviceWorker' in navigator) {
    const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerAtBoot) return;
      if (isUserActivelyEditing()) {
        emitSnapshot({ status: 'update-ready', remoteBuildId: snapshot.remoteBuildId });
        return;
      }
      void performCleanReloadToLatest('sw-update', { delayMs: 650 });
    });

    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = event.data as { type?: unknown; buildId?: unknown } | null;
      if (!data || data.type !== 'UTAMAGO_SW_UPDATED') return;
      const incomingBuildId =
        typeof data.buildId === 'string' ? data.buildId.trim() : '';
      const currentBuildId = getCurrentAppBuildId();
      if (incomingBuildId && !isRemoteBuildNewer(currentBuildId, incomingBuildId)) {
        return;
      }
      if (isUserActivelyEditing()) {
        emitSnapshot({
          status: 'update-ready',
          remoteBuildId: incomingBuildId || snapshot.remoteBuildId,
        });
        return;
      }
      void performCleanReloadToLatest(incomingBuildId || 'sw-update', {
        delayMs: 650,
      });
    });

    if (!options?.isDev) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((registration) => {
          attachRegistrationLifecycle(registration);
        })
        .catch(() => {
          // Fallback to vite-plugin-pwa registerSW if direct registration fails
          options?.registerServiceWorker?.({
            immediate: true,
            onRegisteredSW(_swUrl, reg) {
              if (reg) attachRegistrationLifecycle(reg);
            },
            onNeedRefresh() {
              activateWaitingWorker(activeRegistration);
            },
          });
        });
    } else if (options?.registerServiceWorker) {
      options.registerServiceWorker({
        immediate: true,
        onRegisteredSW(_swUrl, reg) {
          if (reg) attachRegistrationLifecycle(reg);
        },
        onNeedRefresh() {
          activateWaitingWorker(activeRegistration);
        },
      });
    }
  }

  // 3. Startup check with visible pop-up ("Memeriksa update aplikasi..." -> "Anda sudah versi terbaru")
  window.setTimeout(() => {
    void checkForAppUpdate({ showCheckingPopup: true, force: true });
  }, 350);

  // 4. Silent background checks when returning to the app, focusing window, restoring from BFCache, reconnecting, or periodically
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForAppUpdate({ showCheckingPopup: false });
    }
  });

  window.addEventListener('focus', () => {
    void checkForAppUpdate({ showCheckingPopup: false });
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      void checkForAppUpdate({ showCheckingPopup: false, force: true });
    }
  });

  window.addEventListener('online', () => {
    void checkForAppUpdate({ showCheckingPopup: false, force: true });
  });

  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkForAppUpdate({ showCheckingPopup: false });
    }
  }, PERIODIC_CHECK_INTERVAL_MS);
}
