import type { JlptLevel } from '../data/utamagoContent';
import type { MateriTab } from './materiPrefs';
import type { StoredAppTab } from './storage';

export interface AppUrlRoute {
  tab: StoredAppTab;
  view?: 'challenges';
  sub?: MateriTab;
  level?: JlptLevel;
}

const VALID_TABS: ReadonlySet<StoredAppTab> = new Set([
  'home',
  'anki',
  'learn',
  'tryout',
  'profile',
]);

const VALID_MATERI_TABS: ReadonlySet<MateriTab> = new Set([
  'kana',
  'kanji',
  'kosakata',
  'bunpou',
  'dokkai',
  'fondasi',
]);

const VALID_LEVELS: ReadonlySet<JlptLevel> = new Set([
  'N5',
  'N4',
  'N3',
  'N2',
  'N1',
]);

export function parseAppUrlRoute(search: string): Partial<AppUrlRoute> {
  if (!search || search === '?') return {};
  const params = new URLSearchParams(search);
  const rawTab = params.get('tab')?.trim().toLowerCase();
  const rawView = params.get('view')?.trim().toLowerCase();
  const rawSub = params.get('sub')?.trim().toLowerCase();
  const rawLevel = params.get('level')?.trim().toUpperCase();

  const result: Partial<AppUrlRoute> = {};

  if (rawTab && VALID_TABS.has(rawTab as StoredAppTab)) {
    result.tab = rawTab as StoredAppTab;
  }

  if (rawView === 'challenges') {
    result.view = 'challenges';
    if (!result.tab) {
      result.tab = 'home';
    }
  }

  if (rawSub && VALID_MATERI_TABS.has(rawSub as MateriTab)) {
    result.sub = rawSub as MateriTab;
    if (!result.tab) {
      result.tab = 'learn';
    }
  }

  if (rawLevel && VALID_LEVELS.has(rawLevel as JlptLevel)) {
    result.level = rawLevel as JlptLevel;
  }

  return result;
}

export function buildAppUrlSearch(route: AppUrlRoute): string {
  const params = new URLSearchParams();
  if (route.tab === 'home') {
    if (route.view === 'challenges') {
      params.set('tab', 'home');
      params.set('view', 'challenges');
    } else {
      return '';
    }
  } else {
    params.set('tab', route.tab);
    if (route.tab === 'learn') {
      if (route.sub) {
        params.set('sub', route.sub);
      }
      if (route.level && route.sub !== 'kana') {
        params.set('level', route.level);
      }
    }
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

export function resolveDocumentTitle(route: AppUrlRoute): string {
  if (route.tab === 'home') {
    return route.view === 'challenges'
      ? 'Arena Tantangan — UtamaGo!'
      : 'UtamaGo! — Aplikasi Belajar JLPT Gratis';
  }
  if (route.tab === 'anki') return 'Kartu Anki — UtamaGo!';
  if (route.tab === 'tryout') return 'Try Out JLPT — UtamaGo!';
  if (route.tab === 'profile') return 'Profil & Progres — UtamaGo!';
  if (route.tab === 'learn') {
    const subLabels: Record<MateriTab, string> = {
      kana: 'Kana (Hiragana & Katakana)',
      kanji: 'Materi Kanji',
      kosakata: 'Materi Kosakata',
      bunpou: 'Materi Bunpou',
      dokkai: 'Bacaan Pendek Dokkai',
      fondasi: 'Fondasi Bahasa Jepang',
    };
    const base = route.sub ? subLabels[route.sub] : 'Materi Belajar';
    if (route.level && route.sub && route.sub !== 'kana') {
      return `${base} ${route.level} — UtamaGo!`;
    }
    return `${base} — UtamaGo!`;
  }
  return 'UtamaGo! — Aplikasi Belajar JLPT Gratis';
}
