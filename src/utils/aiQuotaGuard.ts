import crypto from 'node:crypto';

export type AiQuotaFeature =
  | 'tryout_explain'
  | 'reading_quiz'
  | 'reading_lookup'
  | 'tts'
  | 'reading_batch';

export interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  signInProvider?: string;
}

export interface FirebaseCertFetchResult {
  certs: Record<string, string>;
  maxAgeSeconds: number;
}

export type FirebaseCertFetcher = () => Promise<FirebaseCertFetchResult>;

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SECONDS = 300;
const MIN_CERT_CACHE_SECONDS = 300;
const MAX_CERT_CACHE_SECONDS = 21600;

let cachedCerts: Record<string, string> | null = null;
let cachedCertsExpiresAt = 0;
let inFlightCertFetch: Promise<Record<string, string>> | null = null;

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(paddingLength), 'base64');
}

function parseJsonSegment<T>(segment: string): T | null {
  try {
    const raw = decodeBase64UrlToBuffer(segment).toString('utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function parseCacheControlMaxAge(headerValue: string | null): number {
  if (!headerValue) return 3600;
  const match = /max-age=(\d+)/i.exec(headerValue);
  if (!match) return 3600;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 3600;
  return Math.max(
    MIN_CERT_CACHE_SECONDS,
    Math.min(MAX_CERT_CACHE_SECONDS, parsed),
  );
}

async function defaultFetchGoogleFirebaseCerts(): Promise<FirebaseCertFetchResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch Firebase public keys (HTTP ${res.status})`);
    }
    const raw = (await res.json()) as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Invalid Firebase public keys response');
    }
    const certs: Record<string, string> = {};
    for (const [kid, pem] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof pem === 'string' && pem.includes('BEGIN CERTIFICATE')) {
        certs[kid] = pem;
      }
    }
    if (Object.keys(certs).length === 0) {
      throw new Error('No valid Firebase public certificates returned');
    }
    return {
      certs,
      maxAgeSeconds: parseCacheControlMaxAge(res.headers.get('cache-control')),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function loadFirebaseCerts(
  forceRefresh = false,
  fetcher: FirebaseCertFetcher = defaultFetchGoogleFirebaseCerts,
  nowMs = Date.now(),
): Promise<Record<string, string>> {
  if (!forceRefresh && cachedCerts && nowMs < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  if (!forceRefresh && inFlightCertFetch) {
    return inFlightCertFetch;
  }

  const fetchPromise = fetcher()
    .then((result) => {
      cachedCerts = result.certs;
      cachedCertsExpiresAt = nowMs + result.maxAgeSeconds * 1000;
      return result.certs;
    })
    .finally(() => {
      if (inFlightCertFetch === fetchPromise) {
        inFlightCertFetch = null;
      }
    });

  inFlightCertFetch = fetchPromise;
  return fetchPromise;
}

export function resetFirebaseCertCacheForTests(): void {
  cachedCerts = null;
  cachedCertsExpiresAt = 0;
  inFlightCertFetch = null;
}

export function extractBearerToken(authHeader: unknown): string | null {
  if (typeof authHeader !== 'string') return null;
  const trimmed = authHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bearer ')) return null;
  const token = trimmed.slice(7).trim();
  if (!token || token.length > 8192) return null;
  return token;
}

export async function verifyFirebaseIdToken(
  token: string,
  expectedProjectId: string,
  options?: {
    certFetcher?: FirebaseCertFetcher;
    nowMs?: number;
    allowAnonymous?: boolean;
  },
): Promise<VerifiedFirebaseUser | null> {
  const projectId = expectedProjectId.trim();
  if (!token || !projectId) return null;

  const segments = token.split('.');
  if (segments.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = segments;
  if (!headerB64 || !payloadB64 || !signatureB64) return null;

  const header = parseJsonSegment<{ alg?: unknown; kid?: unknown }>(headerB64);
  if (
    !header ||
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string' ||
    header.kid.trim().length === 0
  ) {
    return null;
  }

  const payload = parseJsonSegment<{
    aud?: unknown;
    iss?: unknown;
    sub?: unknown;
    exp?: unknown;
    iat?: unknown;
    auth_time?: unknown;
    email?: unknown;
    email_verified?: unknown;
    firebase?: { sign_in_provider?: unknown };
  }>(payloadB64);
  if (!payload) return null;

  const nowMs = options?.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (
    typeof payload.sub !== 'string' ||
    payload.sub.trim().length === 0 ||
    payload.sub.length > 128
  ) {
    return null;
  }
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return null;
  }
  if (payload.exp <= nowSec) return null;
  if (
    typeof payload.iat !== 'number' ||
    !Number.isFinite(payload.iat) ||
    payload.iat > nowSec + CLOCK_SKEW_SECONDS
  ) {
    return null;
  }
  if (
    typeof payload.auth_time !== 'number' ||
    !Number.isFinite(payload.auth_time) ||
    payload.auth_time > nowSec + CLOCK_SKEW_SECONDS
  ) {
    return null;
  }

  const signInProvider =
    typeof payload.firebase?.sign_in_provider === 'string'
      ? payload.firebase.sign_in_provider
      : undefined;
  if (!options?.allowAnonymous && signInProvider === 'anonymous') {
    return null;
  }

  const fetcher = options?.certFetcher ?? defaultFetchGoogleFirebaseCerts;
  let certs: Record<string, string>;
  try {
    certs = await loadFirebaseCerts(false, fetcher, nowMs);
  } catch {
    return null;
  }

  let certPem = certs[header.kid];
  if (!certPem) {
    try {
      certs = await loadFirebaseCerts(true, fetcher, nowMs);
      certPem = certs[header.kid];
    } catch {
      return null;
    }
  }
  if (!certPem) return null;

  try {
    const signingInput = `${headerB64}.${payloadB64}`;
    const signatureBuffer = decodeBase64UrlToBuffer(signatureB64);
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(signingInput);
    verifier.end();
    const isValid = verifier.verify(certPem, signatureBuffer);
    if (!isValid) return null;
  } catch {
    return null;
  }

  return {
    uid: payload.sub.trim(),
    email: typeof payload.email === 'string' ? payload.email : undefined,
    emailVerified:
      typeof payload.email_verified === 'boolean'
        ? payload.email_verified
        : undefined,
    signInProvider,
  };
}

export interface AiQuotaLimitsConfig {
  globalDailyCap: number;
  perUserDailyCaps: Record<AiQuotaFeature, number>;
  maxTrackedUsers?: number;
}

export interface AiQuotaCheckResult {
  allowed: boolean;
  reason?: 'USER_DAILY_LIMIT' | 'GLOBAL_DAILY_LIMIT';
  userUsed: number;
  userLimit: number;
  userRemaining: number;
  globalUsed: number;
  globalLimit: number;
  retryAfterSeconds: number;
}

export function getUtcDayKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function getSecondsUntilUtcMidnight(nowMs = Date.now()): number {
  const date = new Date(nowMs);
  const nextMidnightMs = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(60, Math.ceil((nextMidnightMs - nowMs) / 1000));
}

export class AiDailyQuotaManager {
  private dayKey: string;
  private globalUsed = 0;
  private userUsage = new Map<string, Partial<Record<AiQuotaFeature, number>>>();
  private readonly config: Required<AiQuotaLimitsConfig>;

  constructor(config: AiQuotaLimitsConfig, nowMs = Date.now()) {
    this.dayKey = getUtcDayKey(nowMs);
    this.config = {
      globalDailyCap: Math.max(1, Math.floor(config.globalDailyCap)),
      perUserDailyCaps: { ...config.perUserDailyCaps },
      maxTrackedUsers: Math.max(100, Math.floor(config.maxTrackedUsers ?? 5000)),
    };
  }

  private rollDayIfNeeded(nowMs: number): void {
    const currentDay = getUtcDayKey(nowMs);
    if (currentDay !== this.dayKey) {
      this.dayKey = currentDay;
      this.globalUsed = 0;
      this.userUsage.clear();
    }
  }

  private evictIfFull(): void {
    while (this.userUsage.size >= this.config.maxTrackedUsers) {
      const oldest = this.userUsage.keys().next().value as string | undefined;
      if (!oldest) break;
      this.userUsage.delete(oldest);
    }
  }

  peek(
    uid: string | null,
    feature: AiQuotaFeature,
    nowMs = Date.now(),
  ): AiQuotaCheckResult {
    this.rollDayIfNeeded(nowMs);
    const retryAfterSeconds = getSecondsUntilUtcMidnight(nowMs);
    const userLimit = Math.max(1, this.config.perUserDailyCaps[feature] ?? 10);
    const userRecord = uid ? this.userUsage.get(uid) : undefined;
    const userUsed = userRecord?.[feature] ?? 0;

    if (this.globalUsed >= this.config.globalDailyCap) {
      return {
        allowed: false,
        reason: 'GLOBAL_DAILY_LIMIT',
        userUsed,
        userLimit,
        userRemaining: Math.max(0, userLimit - userUsed),
        globalUsed: this.globalUsed,
        globalLimit: this.config.globalDailyCap,
        retryAfterSeconds,
      };
    }

    if (uid && userUsed >= userLimit) {
      return {
        allowed: false,
        reason: 'USER_DAILY_LIMIT',
        userUsed,
        userLimit,
        userRemaining: 0,
        globalUsed: this.globalUsed,
        globalLimit: this.config.globalDailyCap,
        retryAfterSeconds,
      };
    }

    return {
      allowed: true,
      userUsed,
      userLimit,
      userRemaining: Math.max(0, userLimit - userUsed),
      globalUsed: this.globalUsed,
      globalLimit: this.config.globalDailyCap,
      retryAfterSeconds,
    };
  }

  consume(
    uid: string | null,
    feature: AiQuotaFeature,
    nowMs = Date.now(),
  ): AiQuotaCheckResult {
    const check = this.peek(uid, feature, nowMs);
    if (!check.allowed) {
      return check;
    }

    this.globalUsed += 1;
    let nextUserUsed = check.userUsed;
    if (uid) {
      const existing = this.userUsage.get(uid);
      if (existing) {
        // Refresh insertion order for LRU eviction
        this.userUsage.delete(uid);
        nextUserUsed = (existing[feature] ?? 0) + 1;
        existing[feature] = nextUserUsed;
        this.userUsage.set(uid, existing);
      } else {
        this.evictIfFull();
        nextUserUsed = 1;
        this.userUsage.set(uid, { [feature]: 1 });
      }
    }

    return {
      allowed: true,
      userUsed: nextUserUsed,
      userLimit: check.userLimit,
      userRemaining: Math.max(0, check.userLimit - nextUserUsed),
      globalUsed: this.globalUsed,
      globalLimit: this.config.globalDailyCap,
      retryAfterSeconds: check.retryAfterSeconds,
    };
  }
}
