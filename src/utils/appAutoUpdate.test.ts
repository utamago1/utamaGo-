import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCacheBustedUrl,
  canTriggerAutoReload,
  isChunkLoadError,
  isRemoteBuildNewer,
  recordAutoReloadAttempt,
  stripCacheBusterFromUrl,
} from './appAutoUpdate';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('isRemoteBuildNewer detects version changes safely', () => {
  assert.equal(isRemoteBuildNewer('20261214-aaaa', '20261214-bbbb'), true);
  assert.equal(isRemoteBuildNewer('20261214-aaaa', '20261214-aaaa'), false);
  assert.equal(isRemoteBuildNewer('20261214-aaaa', ''), false);
  assert.equal(isRemoteBuildNewer('', '20261214-bbbb'), false);
  assert.equal(isRemoteBuildNewer('20261214-aaaa', null), false);
});

test('canTriggerAutoReload prevents infinite reload loops within cooldown window', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  assert.equal(canTriggerAutoReload('build-v2', t0, storage), true);
  recordAutoReloadAttempt('build-v2', t0, storage);

  // Blocked within 45s for the same target build
  assert.equal(canTriggerAutoReload('build-v2', t0 + 10_000, storage), false);

  // Allowed immediately if an even newer build arrives
  assert.equal(canTriggerAutoReload('build-v3', t0 + 10_000, storage), true);

  // Allowed again after cooldown expires
  assert.equal(canTriggerAutoReload('build-v2', t0 + 50_000, storage), true);
});

test('isChunkLoadError identifies stale dynamic import failures after deploys', () => {
  assert.equal(
    isChunkLoadError(
      new TypeError(
        'Failed to fetch dynamically imported module: https://utamago.vercel.app/assets/TryOut-123.js',
      ),
    ),
    true,
  );
  assert.equal(
    isChunkLoadError(new Error('Importing a module script failed.')),
    true,
  );
  assert.equal(
    isChunkLoadError(new Error('ChunkLoadError: Loading chunk 4 failed')),
    true,
  );
  assert.equal(isChunkLoadError(new Error('Network timeout')), false);
});

test('buildCacheBustedUrl and stripCacheBusterFromUrl preserve routes, params, and hashes cleanly', () => {
  const busted = buildCacheBustedUrl(
    'https://utamago.vercel.app/?tab=learn&sub=bacaan#top',
    '12345',
  );
  assert.equal(
    busted,
    'https://utamago.vercel.app/?tab=learn&sub=bacaan&_v=12345#top',
  );

  const cleaned = stripCacheBusterFromUrl(busted);
  assert.equal(cleaned, '/?tab=learn&sub=bacaan#top');
  assert.equal(
    stripCacheBusterFromUrl('https://utamago.vercel.app/?tab=home'),
    null,
  );
});
