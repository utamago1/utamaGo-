import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MATERI_LEVEL,
  DEFAULT_MATERI_TAB,
  loadMateriLevel,
  loadMateriTab,
  MATERI_LEVEL_STORAGE_KEY,
  MATERI_TAB_STORAGE_KEY,
  saveMateriLevel,
  saveMateriTab,
} from './materiPrefs';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('loadMateriLevel defaults to N5 when storage is empty or invalid', () => {
  assert.equal(loadMateriLevel(createMemoryStorage()), 'N5');
  assert.equal(DEFAULT_MATERI_LEVEL, 'N5');
  assert.equal(
    loadMateriLevel(
      createMemoryStorage({ [MATERI_LEVEL_STORAGE_KEY]: 'N9' }),
    ),
    'N5',
  );
});

test('saveMateriLevel and loadMateriLevel round-trip valid JLPT levels', () => {
  const storage = createMemoryStorage();
  saveMateriLevel('N3', storage);
  assert.equal(loadMateriLevel(storage), 'N3');

  saveMateriLevel('N1', storage);
  assert.equal(loadMateriLevel(storage), 'N1');
});

test('loadMateriTab falls back to default for empty or removed legacy tabs', () => {
  assert.equal(loadMateriTab(createMemoryStorage()), DEFAULT_MATERI_TAB);
  assert.equal(
    loadMateriTab(createMemoryStorage({ [MATERI_TAB_STORAGE_KEY]: 'choukai' })),
    DEFAULT_MATERI_TAB,
  );
  assert.equal(
    loadMateriTab(createMemoryStorage({ [MATERI_TAB_STORAGE_KEY]: 'legacy' })),
    DEFAULT_MATERI_TAB,
  );
});

test('saveMateriTab and loadMateriTab persist Kanji, Kosakata, Bunpou, and Dokkai', () => {
  const storage = createMemoryStorage();
  saveMateriTab('kanji', storage);
  assert.equal(loadMateriTab(storage), 'kanji');

  saveMateriTab('kosakata', storage);
  assert.equal(loadMateriTab(storage), 'kosakata');

  saveMateriTab('bunpou', storage);
  assert.equal(loadMateriTab(storage), 'bunpou');

  saveMateriTab('dokkai', storage);
  assert.equal(loadMateriTab(storage), 'dokkai');
});
