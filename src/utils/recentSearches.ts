export const RECENT_SEARCHES_STORAGE_KEY = 'utamago_recent_searches_v1';
export const MAX_RECENT_SEARCHES = 6;

export function normalizeSearchHistoryList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= MAX_RECENT_SEARCHES) break;
  }
  return out;
}

export function addSearchTermToHistory(
  current: readonly string[],
  rawTerm: string,
): string[] {
  const trimmed = rawTerm.trim();
  if (trimmed.length === 0) return [...current];
  const lower = trimmed.toLowerCase();
  const filtered = current.filter((item) => item.trim().toLowerCase() !== lower);
  return [trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES);
}

export function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    return normalizeSearchHistoryList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function recordRecentSearch(rawTerm: string): string[] {
  const next = addSearchTermToHistory(loadRecentSearches(), rawTerm);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        RECENT_SEARCHES_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function clearRecentSearches(): string[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}
