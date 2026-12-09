import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  AiDailyQuotaManager,
  extractBearerToken,
  parseCacheControlMaxAge,
  resetFirebaseCertCacheForTests,
  verifyFirebaseIdToken,
} from './aiQuotaGuard';

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function createSignedJwt(
  privateKeyPem: string,
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
): string {
  const headerSeg = toBase64Url(JSON.stringify(header));
  const payloadSeg = toBase64Url(JSON.stringify(payload));
  const signingInput = `${headerSeg}.${payloadSeg}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign(privateKeyPem);
  return `${signingInput}.${toBase64Url(sig)}`;
}

const { publicKey: TEST_PUBLIC_KEY, privateKey: TEST_PRIVATE_KEY } =
  crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

const PROJECT_ID = 'utamago-test-project';
const NOW_MS = Date.UTC(2026, 5, 10, 12, 0, 0);
const NOW_SEC = Math.floor(NOW_MS / 1000);

const testCertFetcher = async () => ({
  certs: { 'kid-primary': TEST_PUBLIC_KEY },
  maxAgeSeconds: 3600,
});

test('extractBearerToken parses valid Authorization Bearer headers safely', () => {
  assert.equal(extractBearerToken('Bearer abc.def.ghi'), 'abc.def.ghi');
  assert.equal(extractBearerToken('bearer   token123  '), 'token123');
  assert.equal(extractBearerToken('Basic dXNlcjpwYXNz'), null);
  assert.equal(extractBearerToken('Bearer '), null);
  assert.equal(extractBearerToken(undefined), null);
});

test('parseCacheControlMaxAge extracts bounded max-age seconds', () => {
  assert.equal(parseCacheControlMaxAge('public, max-age=18000'), 18000);
  assert.equal(parseCacheControlMaxAge('public, max-age=30'), 300);
  assert.equal(parseCacheControlMaxAge('public, max-age=999999'), 21600);
  assert.equal(parseCacheControlMaxAge(null), 3600);
});

test('verifyFirebaseIdToken accepts valid RS256 Firebase ID token', async () => {
  resetFirebaseCertCacheForTests();
  const token = createSignedJwt(
    TEST_PRIVATE_KEY,
    { alg: 'RS256', kid: 'kid-primary', typ: 'JWT' },
    {
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'user-uid-123',
      email: 'learner@example.com',
      email_verified: true,
      iat: NOW_SEC - 60,
      auth_time: NOW_SEC - 120,
      exp: NOW_SEC + 3600,
      firebase: { sign_in_provider: 'google.com' },
    },
  );

  const verified = await verifyFirebaseIdToken(token, PROJECT_ID, {
    certFetcher: testCertFetcher,
    nowMs: NOW_MS,
  });

  assert.deepEqual(verified, {
    uid: 'user-uid-123',
    email: 'learner@example.com',
    emailVerified: true,
    signInProvider: 'google.com',
  });
});

test('verifyFirebaseIdToken rejects expired, wrong audience, anonymous, and tampered tokens', async () => {
  resetFirebaseCertCacheForTests();

  const expiredToken = createSignedJwt(
    TEST_PRIVATE_KEY,
    { alg: 'RS256', kid: 'kid-primary' },
    {
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'user-1',
      iat: NOW_SEC - 7200,
      auth_time: NOW_SEC - 7200,
      exp: NOW_SEC - 10,
    },
  );
  assert.equal(
    await verifyFirebaseIdToken(expiredToken, PROJECT_ID, {
      certFetcher: testCertFetcher,
      nowMs: NOW_MS,
    }),
    null,
  );

  const wrongAudToken = createSignedJwt(
    TEST_PRIVATE_KEY,
    { alg: 'RS256', kid: 'kid-primary' },
    {
      aud: 'other-project',
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'user-1',
      iat: NOW_SEC - 60,
      auth_time: NOW_SEC - 60,
      exp: NOW_SEC + 3600,
    },
  );
  assert.equal(
    await verifyFirebaseIdToken(wrongAudToken, PROJECT_ID, {
      certFetcher: testCertFetcher,
      nowMs: NOW_MS,
    }),
    null,
  );

  const anonymousToken = createSignedJwt(
    TEST_PRIVATE_KEY,
    { alg: 'RS256', kid: 'kid-primary' },
    {
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'anon-1',
      iat: NOW_SEC - 60,
      auth_time: NOW_SEC - 60,
      exp: NOW_SEC + 3600,
      firebase: { sign_in_provider: 'anonymous' },
    },
  );
  assert.equal(
    await verifyFirebaseIdToken(anonymousToken, PROJECT_ID, {
      certFetcher: testCertFetcher,
      nowMs: NOW_MS,
    }),
    null,
  );

  const validToken = createSignedJwt(
    TEST_PRIVATE_KEY,
    { alg: 'RS256', kid: 'kid-primary' },
    {
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'user-1',
      iat: NOW_SEC - 60,
      auth_time: NOW_SEC - 60,
      exp: NOW_SEC + 3600,
    },
  );
  const parts = validToken.split('.');
  const tamperedPayload = toBase64Url(
    JSON.stringify({
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'admin-impersonated',
      iat: NOW_SEC - 60,
      auth_time: NOW_SEC - 60,
      exp: NOW_SEC + 3600,
    }),
  );
  assert.equal(
    await verifyFirebaseIdToken(`${parts[0]}.${tamperedPayload}.${parts[2]}`, PROJECT_ID, {
      certFetcher: testCertFetcher,
      nowMs: NOW_MS,
    }),
    null,
  );
});

test('AiDailyQuotaManager enforces per-user caps, global daily cap, and UTC day reset', () => {
  const manager = new AiDailyQuotaManager(
    {
      globalDailyCap: 3,
      perUserDailyCaps: {
        tryout_explain: 2,
        reading_quiz: 2,
        reading_lookup: 2,
        tts: 2,
        reading_batch: 2,
      },
    },
    NOW_MS,
  );

  const first = manager.consume('uid-a', 'tryout_explain', NOW_MS);
  assert.equal(first.allowed, true);
  assert.equal(first.userRemaining, 1);

  const second = manager.consume('uid-a', 'tryout_explain', NOW_MS);
  assert.equal(second.allowed, true);
  assert.equal(second.userRemaining, 0);

  const thirdSameUser = manager.consume('uid-a', 'tryout_explain', NOW_MS);
  assert.equal(thirdSameUser.allowed, false);
  assert.equal(thirdSameUser.reason, 'USER_DAILY_LIMIT');

  const otherUser = manager.consume('uid-b', 'tryout_explain', NOW_MS);
  assert.equal(otherUser.allowed, true);
  assert.equal(otherUser.globalUsed, 3);

  const globalExceeded = manager.consume('uid-c', 'reading_quiz', NOW_MS);
  assert.equal(globalExceeded.allowed, false);
  assert.equal(globalExceeded.reason, 'GLOBAL_DAILY_LIMIT');

  // Next UTC day resets both user and global counters
  const nextDayMs = Date.UTC(2026, 5, 11, 0, 1, 0);
  const afterReset = manager.consume('uid-a', 'tryout_explain', nextDayMs);
  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.globalUsed, 1);
  assert.equal(afterReset.userUsed, 1);
});
