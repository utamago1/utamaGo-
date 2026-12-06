import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addSearchTermToHistory,
  MAX_RECENT_SEARCHES,
  normalizeSearchHistoryList,
} from './recentSearches';

test('addSearchTermToHistory prepends, deduplicates case-insensitively, and caps length', () => {
  let list: string[] = [];
  list = addSearchTermToHistory(list, '  taberu  ');
  list = addSearchTermToHistory(list, '水');
  list = addSearchTermToHistory(list, 'TABERU');
  assert.deepEqual(list, ['TABERU', '水']);

  for (let i = 1; i <= 10; i++) {
    list = addSearchTermToHistory(list, `kata-${i}`);
  }
  assert.equal(list.length, MAX_RECENT_SEARCHES);
  assert.equal(list[0], 'kata-10');
});

test('normalizeSearchHistoryList ignores invalid entries and trims whitespace', () => {
  const normalized = normalizeSearchHistoryList([
    '  arigatou ',
    '',
    null,
    42,
    'ARIGATOU',
    'は vs が',
  ]);
  assert.deepEqual(normalized, ['arigatou', 'は vs が']);
});
