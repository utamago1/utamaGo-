import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  PenTool,
  Search,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import type { AnkiCard } from '../utils/ankiParser';
import type { AnkiSrsMap } from '../utils/ankiSrs';
import {
  formatBunpouLessonLabel,
  type BunpouN2Item,
} from '../utils/bunpouN2Parser';
import {
  searchFoundations,
  type FoundationSearchItem,
} from '../utils/foundationsSearch';
import { vibrateTap } from '../utils/haptics';
import {
  buildJapaneseSearchVariants,
  isExactJapaneseVariantMatch,
  matchesJapaneseVariant,
} from '../utils/japaneseRomajiSearch';
import {
  isJapaneseSpeechSupported,
  resolveAnkiCardSpeechText,
  resolveBunpouSpeechText,
  resolveWordSpeechText,
  speakJapanese,
} from '../utils/japaneseSpeech';
import {
  filterKanjiEntries,
  getCachedAllKanjiLevels,
  getKanjiDisplayMeaning,
  loadAllKanjiLevels,
  type KanjiEntry,
  type KanjiLevel,
} from '../utils/kanjiData';
import {
  searchDictionaryCards,
  type DictionaryCardStatus,
  type DictionaryLevelFilter,
  type DictionaryStatusFilter,
} from '../utils/practiceGenerators';
import {
  clearRecentSearches,
  loadRecentSearches,
  recordRecentSearch,
} from '../utils/recentSearches';
import {
  extractNotesMapById,
  extractSavedItemIdSet,
  getStudyNoteEntry,
  loadStudyNotes,
  saveStudyNoteText,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import { extractKanjiCharacters } from '../utils/writingPractice';
import { BunpouExplanation } from './BunpouExplanation';
import { BunpouFormula } from './BunpouFormula';
import { HighlightedJapaneseText } from './HighlightedJapaneseText';
import { SpeechControlBar } from './SpeechControlBar';
import { StudyNotePanel } from './StudyNotePanel';

interface VocabDictionaryModalProps {
  open: boolean;
  cards: readonly AnkiCard[];
  bunpouItems?: readonly BunpouN2Item[];
  ankiSrs: AnkiSrsMap;
  againIds: readonly string[];
  onToggleDifficultCard: (cardId: string) => void;
  onOpenWritingForWord?: (word: string) => void;
  onOpenKanjiWriting?: (
    entries: KanjiEntry[],
    startIndex?: number,
    label?: string,
  ) => void;
  onClose: () => void;
}

type SearchCategoryTab = 'all' | 'kanji' | 'kosakata' | 'bunpou' | 'fondasi';
type ExtendedLevelFilter = DictionaryLevelFilter | 'N0';

const CATEGORY_TABS: ReadonlyArray<{ id: SearchCategoryTab; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'kanji', label: 'Kanji' },
  { id: 'kosakata', label: 'Kosakata' },
  { id: 'bunpou', label: 'Bunpou' },
  { id: 'fondasi', label: 'Kana & Fondasi' },
];

const LEVEL_FILTERS: ReadonlyArray<{
  id: ExtendedLevelFilter;
  label: string;
}> = [
  { id: 'ALL', label: 'Semua' },
  { id: 'N5', label: 'N5' },
  { id: 'N4', label: 'N4' },
  { id: 'N3', label: 'N3' },
  { id: 'N2', label: 'N2' },
  { id: 'N1', label: 'N1' },
];

const KANJI_LEVEL_FILTERS: ReadonlyArray<{
  id: ExtendedLevelFilter;
  label: string;
}> = [...LEVEL_FILTERS, { id: 'N0', label: 'N0' }];

const STATUS_FILTERS: ReadonlyArray<{
  id: DictionaryStatusFilter;
  label: string;
}> = [
  { id: 'ALL', label: 'Semua Status' },
  { id: 'SAVED', label: 'Favorit' },
  { id: 'DIFFICULT', label: 'Kata Sulit' },
  { id: 'LEARNED', label: 'Sudah Dipelajari' },
];

const LEVEL_RANK: Record<string, number> = {
  N5: 1,
  N4: 2,
  N3: 3,
  N2: 4,
  N1: 5,
  N0: 6,
};

const PAGE_SIZE = 30;
const ALL_PREVIEW_LIMIT = 6;
const STARTER_SEARCH_HINTS = ['taberu', 'ありがとう', 'は vs が', '水'] as const;

function formatStatusLabel(status: DictionaryCardStatus): {
  text: string;
  toneClass: string;
} {
  switch (status) {
    case 'difficult':
      return { text: 'Kata Sulit', toneClass: 'text-primary font-semibold' };
    case 'mastered':
      return { text: 'Hafal', toneClass: 'text-success font-semibold' };
    case 'learning':
      return { text: 'Dipelajari', toneClass: 'text-on-surface font-medium' };
    case 'new':
    default:
      return { text: 'Belum dipelajari', toneClass: 'text-on-surface-variant' };
  }
}

function searchBunpouList(params: {
  items: readonly BunpouN2Item[];
  query: string;
  level: ExtendedLevelFilter;
  favoritesOnly: boolean;
  savedIds: ReadonlySet<string>;
  notesById: Record<string, string>;
}): BunpouN2Item[] {
  const { items, query, level, favoritesOnly, savedIds, notesById } = params;
  if (level === 'N0') return [];

  const variants = buildJapaneseSearchVariants(query);
  const qLower = variants.lower;

  const scored: Array<{ item: BunpouN2Item; score: number }> = [];

  for (const item of items) {
    if (level !== 'ALL' && item.level !== level) continue;
    if (favoritesOnly && !savedIds.has(item.id)) continue;

    if (!qLower) {
      scored.push({ item, score: 100 });
      continue;
    }

    const meaningLower = item.meaning.toLowerCase();
    const userNoteLower = (notesById[item.id] ?? '').toLowerCase();

    let score = 0;
    if (
      isExactJapaneseVariantMatch(item.pattern, variants) ||
      isExactJapaneseVariantMatch(item.romaji, variants)
    ) {
      score = 500;
    } else if (
      matchesJapaneseVariant(item.pattern, variants) ||
      matchesJapaneseVariant(item.romaji, variants)
    ) {
      score = 400;
    } else if (meaningLower.includes(qLower)) {
      score = 320;
    } else if (
      matchesJapaneseVariant(item.formula, variants) ||
      item.lessonTitle.toLowerCase().includes(qLower)
    ) {
      score = 240;
    } else if (
      matchesJapaneseVariant(item.note, variants) ||
      userNoteLower.includes(qLower)
    ) {
      score = 180;
    } else if (
      item.examples.some(
        (ex) =>
          matchesJapaneseVariant(ex.jp, variants) ||
          ex.id.toLowerCase().includes(qLower),
      )
    ) {
      score = 120;
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const rankDiff =
      (LEVEL_RANK[a.item.level] ?? 9) - (LEVEL_RANK[b.item.level] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return a.item.index - b.item.index;
  });

  return scored.map((entry) => entry.item);
}

export function VocabDictionaryModal({
  open,
  cards,
  bunpouItems = [],
  ankiSrs,
  againIds,
  onToggleDifficultCard,
  onOpenWritingForWord,
  onOpenKanjiWriting,
  onClose,
}: VocabDictionaryModalProps) {
  const [activeCategory, setActiveCategory] =
    useState<SearchCategoryTab>('all');
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<ExtendedLevelFilter>('ALL');
  const [statusFilter, setStatusFilter] =
    useState<DictionaryStatusFilter>('ALL');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );
  const [allKanjiEntries, setAllKanjiEntries] = useState<KanjiEntry[]>(
    () => getCachedAllKanjiLevels() ?? [],
  );
  const [kanjiLoading, setKanjiLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    loadRecentSearches(),
  );
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeStudyNotes(setStudyNotes);
  }, []);

  useEffect(() => {
    if (!open) return;
    setRecentSearches(loadRecentSearches());
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const commitQueryToHistory = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setRecentSearches(recordRecentSearch(trimmed));
  };

  useEffect(() => {
    if (!open) return;
    const cached = getCachedAllKanjiLevels();
    if (cached) {
      setAllKanjiEntries(cached);
      return;
    }
    let cancelled = false;
    setKanjiLoading(true);
    void loadAllKanjiLevels()
      .then((entries) => {
        if (!cancelled) {
          setAllKanjiEntries(entries);
        }
      })
      .finally(() => {
        if (!cancelled) setKanjiLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const speechSupported = useMemo(() => isJapaneseSpeechSupported(), []);

  const savedVocabIds = useMemo(
    () => extractSavedItemIdSet(studyNotes, 'vocab'),
    [studyNotes],
  );
  const vocabNotesById = useMemo(
    () => extractNotesMapById(studyNotes, 'vocab'),
    [studyNotes],
  );
  const savedKanjiIds = useMemo(
    () => extractSavedItemIdSet(studyNotes, 'kanji'),
    [studyNotes],
  );
  const savedBunpouIds = useMemo(
    () => extractSavedItemIdSet(studyNotes, 'bunpou'),
    [studyNotes],
  );
  const bunpouNotesById = useMemo(
    () => extractNotesMapById(studyNotes, 'bunpou'),
    [studyNotes],
  );

  const effectiveVocabLevel: DictionaryLevelFilter =
    levelFilter === 'N0' ? 'ALL' : levelFilter;
  const effectiveVocabStatus: DictionaryStatusFilter =
    activeCategory === 'kosakata'
      ? statusFilter
      : favoritesOnly
        ? 'SAVED'
        : 'ALL';

  const vocabResults = useMemo(() => {
    if (levelFilter === 'N0') return [];
    return searchDictionaryCards({
      cards,
      query,
      level: effectiveVocabLevel,
      status: effectiveVocabStatus,
      ankiSrs,
      againIds,
      savedIds: savedVocabIds,
      notesById: vocabNotesById,
    });
  }, [
    cards,
    query,
    levelFilter,
    effectiveVocabLevel,
    effectiveVocabStatus,
    ankiSrs,
    againIds,
    savedVocabIds,
    vocabNotesById,
  ]);

  const queryVariants = useMemo(
    () => buildJapaneseSearchVariants(query),
    [query],
  );

  const kanjiResults = useMemo(() => {
    const filtered = filterKanjiEntries(allKanjiEntries, {
      query,
      levelFilter: levelFilter as 'ALL' | KanjiLevel,
      favoritesOnly:
        activeCategory === 'kosakata' ? false : favoritesOnly,
      favoriteIds: savedKanjiIds,
    });

    const trimmed = query.trim();
    const qLower = trimmed.toLowerCase();
    if (!trimmed) return filtered;

    return [...filtered].sort((a, b) => {
      const scoreKanji = (entry: KanjiEntry) => {
        if (entry.kanji === trimmed) return 500;
        const allReadings = [...entry.onyomi, ...entry.kunyomi];
        if (
          allReadings.some((r) => isExactJapaneseVariantMatch(r, queryVariants))
        ) {
          return 460;
        }
        const meaning = getKanjiDisplayMeaning(entry).toLowerCase();
        if (meaning === qLower) return 420;
        if (meaning.startsWith(qLower)) return 340;
        if (
          allReadings.some((r) => matchesJapaneseVariant(r, queryVariants))
        ) {
          return 300;
        }
        if (meaning.includes(qLower)) return 260;
        return 150;
      };
      const diff = scoreKanji(b) - scoreKanji(a);
      if (diff !== 0) return diff;
      return (LEVEL_RANK[a.level] ?? 9) - (LEVEL_RANK[b.level] ?? 9);
    });
  }, [
    allKanjiEntries,
    query,
    queryVariants,
    levelFilter,
    activeCategory,
    favoritesOnly,
    savedKanjiIds,
  ]);

  const bunpouResults = useMemo(
    () =>
      searchBunpouList({
        items: bunpouItems,
        query,
        level: levelFilter,
        favoritesOnly: activeCategory === 'kosakata' ? false : favoritesOnly,
        savedIds: savedBunpouIds,
        notesById: bunpouNotesById,
      }),
    [
      bunpouItems,
      query,
      levelFilter,
      activeCategory,
      favoritesOnly,
      savedBunpouIds,
      bunpouNotesById,
    ],
  );

  const foundationResults = useMemo(() => {
    if (favoritesOnly && activeCategory !== 'fondasi') return [];
    return searchFoundations(query);
  }, [query, favoritesOnly, activeCategory]);

  if (!open) return null;

  const hasActiveQuery = query.trim().length > 0;
  const totalMatchesAll =
    kanjiResults.length +
    vocabResults.length +
    bunpouResults.length +
    (hasActiveQuery ? foundationResults.length : 0);

  const activeLevelOptions =
    activeCategory === 'kanji' ? KANJI_LEVEL_FILTERS : LEVEL_FILTERS;

  const handleSelectCategory = (tab: SearchCategoryTab) => {
    vibrateTap();
    setActiveCategory(tab);
    setVisibleCount(PAGE_SIZE);
    if (tab !== 'kanji' && levelFilter === 'N0') {
      setLevelFilter('ALL');
    }
  };

  const handleResetFilters = () => {
    vibrateTap();
    setQuery('');
    setLevelFilter('ALL');
    setStatusFilter('ALL');
    setFavoritesOnly(false);
    setVisibleCount(PAGE_SIZE);
  };

  const renderKanjiRow = (entry: KanjiEntry) => {
    const rowKey = `kanji:${entry.id}`;
    const isExpanded = expandedKey === rowKey;
    const noteEntry = getStudyNoteEntry(studyNotes, 'kanji', entry.id);
    const meaning = getKanjiDisplayMeaning(entry);
    const readingsPreview = [...entry.onyomi.slice(0, 2), ...entry.kunyomi.slice(0, 2)]
      .filter(Boolean)
      .join(' · ');

    return (
      <li key={rowKey} className="min-w-0">
        <div className="flex items-start justify-between gap-2.5 px-4 py-3.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setExpandedKey(isExpanded ? null : rowKey);
            }}
            aria-expanded={isExpanded}
            className="flex min-w-0 flex-1 items-start gap-3 text-left"
          >
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface font-display text-2xl font-bold text-on-surface">
              {entry.kanji}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-sm font-bold text-on-surface break-words">
                  {meaning}
                </span>
              </div>
              {readingsPreview && (
                <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                  {readingsPreview}
                </p>
              )}
              <p className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">
                <span className="truncate">
                  <span className="font-mono font-semibold text-primary">
                    {entry.level}
                  </span>
                  {' · '}
                  <span className="font-mono tabular-nums">
                    {entry.goresan} goresan
                  </span>
                  {entry.radikal ? ` · Radikal ${entry.radikal}` : ''}
                </span>
                {isExpanded ? (
                  <ChevronUp
                    className="h-3.5 w-3.5 shrink-0 opacity-70"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronDown
                    className="h-3.5 w-3.5 shrink-0 opacity-70"
                    aria-hidden="true"
                  />
                )}
              </p>
              {!isExpanded && noteEntry.note.length > 0 && (
                <p className="mt-1 truncate text-xs font-medium text-warning">
                  Catatan: {noteEntry.note}
                </p>
              )}
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                toggleStudyBookmark('kanji', entry.id);
              }}
              aria-pressed={noteEntry.bookmarked}
              aria-label={
                noteEntry.bookmarked
                  ? `Hapus simpan kanji ${entry.kanji}`
                  : `Simpan kanji ${entry.kanji}`
              }
              className={`m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                noteEntry.bookmarked
                  ? 'border-warning/40 bg-warning-container text-warning'
                  : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${
                  noteEntry.bookmarked ? 'fill-warning' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="space-y-3 border-t border-outline-variant/70 bg-surface px-4 py-3.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2">
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  Onyomi
                </p>
                <p className="mt-0.5 text-sm font-medium text-on-surface">
                  {entry.onyomi.length > 0 ? entry.onyomi.join('、') : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2">
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  Kunyomi
                </p>
                <p className="mt-0.5 text-sm font-medium text-on-surface">
                  {entry.kunyomi.length > 0 ? entry.kunyomi.join('、') : '—'}
                </p>
              </div>
            </div>

            {entry.contoh && entry.contoh.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Contoh Kosakata
                </p>
                <ul className="divide-y divide-outline-variant overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low">
                  {entry.contoh.slice(0, 4).map((ex, idx) => (
                    <li
                      key={`${entry.id}-ex-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface">
                          {ex.kata}{' '}
                          {ex.baca && ex.baca !== ex.kata && (
                            <span className="font-normal text-on-surface-variant">
                              ({ex.baca})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          {ex.arti || ex.artiEn || '—'}
                        </p>
                      </div>
                      {speechSupported && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            speakJapanese(
                              resolveWordSpeechText(ex.kata, ex.baca),
                            );
                          }}
                          aria-label={`Dengarkan pelafalan ${ex.kata}`}
                          className="m3-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary hover:opacity-90"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <StudyNotePanel
              itemId={entry.id}
              entry={noteEntry}
              compact
              onToggleBookmark={() => toggleStudyBookmark('kanji', entry.id)}
              onSaveNote={(noteText) =>
                saveStudyNoteText('kanji', entry.id, noteText)
              }
              placeholder="Tulis catatan mnemonik atau cara mengingat kanji ini..."
            />

            {(onOpenKanjiWriting || onOpenWritingForWord) && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    if (onOpenKanjiWriting) {
                      onOpenKanjiWriting(
                        [entry],
                        0,
                        `Kanji ${entry.kanji} (${entry.level})`,
                      );
                    } else if (onOpenWritingForWord) {
                      onOpenWritingForWord(entry.kanji);
                    }
                  }}
                  className="m3-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-outline bg-surface-container-low px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
                >
                  <PenTool className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Latih Tulis Kanji</span>
                </button>
              </div>
            )}
          </div>
        )}
      </li>
    );
  };

  const renderVocabRow = (item: (typeof vocabResults)[number]) => {
    const { card, level, status, isDifficult } = item;
    const rowKey = `vocab:${card.id}`;
    const isExpanded = expandedKey === rowKey;
    const statusMeta = formatStatusLabel(status);
    const noteEntry = getStudyNoteEntry(studyNotes, 'vocab', card.id);

    return (
      <li key={rowKey} className="min-w-0">
        <div className="flex items-start justify-between gap-2 px-4 py-3.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setExpandedKey(isExpanded ? null : rowKey);
            }}
            aria-expanded={isExpanded}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-base font-bold text-on-surface break-words">
                {card.word}
              </span>
              {card.furigana && card.furigana !== card.word && (
                <span className="text-[13px] text-on-surface-variant">
                  {card.furigana}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm leading-snug text-on-surface-variant break-words">
              {card.meaning}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">
              <span className="truncate">
                <span className="font-mono font-semibold text-primary">
                  {level}
                </span>
                {card.partOfSpeech ? ` · ${card.partOfSpeech}` : ''}
                {' · '}
                <span className={statusMeta.toneClass}>{statusMeta.text}</span>
              </span>
              {isExpanded ? (
                <ChevronUp
                  className="h-3.5 w-3.5 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              ) : (
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              )}
            </p>
            {!isExpanded && noteEntry.note.length > 0 && (
              <p className="mt-1.5 truncate text-xs font-medium text-warning">
                Catatan: {noteEntry.note}
              </p>
            )}
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {speechSupported && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(resolveAnkiCardSpeechText(card));
                }}
                aria-label={`Dengarkan pelafalan ${card.word}`}
                className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary-container text-primary shadow-2xs hover:opacity-90"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                toggleStudyBookmark('vocab', card.id);
              }}
              aria-pressed={noteEntry.bookmarked}
              aria-label={
                noteEntry.bookmarked
                  ? `Hapus simpan ${card.word}`
                  : `Simpan ${card.word}`
              }
              className={`m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                noteEntry.bookmarked
                  ? 'border-warning/40 bg-warning-container text-warning'
                  : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${
                  noteEntry.bookmarked ? 'fill-warning' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="space-y-3 border-t border-outline-variant/70 bg-surface px-4 py-3.5">
            {card.romaji && (
              <p className="text-xs text-on-surface-variant">
                Romaji:{' '}
                <span className="font-mono font-medium text-on-surface">
                  {card.romaji}
                </span>
              </p>
            )}

            {card.examples.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Contoh Kalimat
                </p>
                {card.examples.slice(0, 2).map((ex, idx) => (
                  <div
                    key={`${card.id}-ex-${idx}`}
                    className="rounded-xl border border-outline-variant bg-surface-container-low p-3"
                  >
                    <div className="text-sm leading-relaxed text-on-surface">
                      <HighlightedJapaneseText
                        sentence={ex.jp}
                        target={card.word}
                        readingTerm={card.readingTerm}
                        kind="vocab"
                        showSpeakButton
                      />
                    </div>
                    {ex.id && (
                      <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                        {ex.id}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <SpeechControlBar
              text={resolveAnkiCardSpeechText(card)}
              compact
              showQuickSettings
            />

            <StudyNotePanel
              itemId={card.id}
              entry={noteEntry}
              compact
              onToggleBookmark={() => toggleStudyBookmark('vocab', card.id)}
              onSaveNote={(noteText) =>
                saveStudyNoteText('vocab', card.id, noteText)
              }
              placeholder="Tulis catatan arti, pasangan kata, atau cara mengingat kanji ini..."
            />

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onToggleDifficultCard(card.id);
                }}
                className={`m3-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors sm:flex-none ${
                  isDifficult
                    ? 'border-primary/40 bg-primary-container text-on-primary-container hover:opacity-90'
                    : 'border-outline bg-surface-container-low text-on-surface hover:bg-surface-container'
                }`}
              >
                {isDifficult ? (
                  <>
                    <BookmarkCheck
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>Hapus dari Kata Sulit</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>Tandai ke Kata Sulit</span>
                  </>
                )}
              </button>

              {onOpenWritingForWord &&
                extractKanjiCharacters(card.word).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      onOpenWritingForWord(card.word);
                    }}
                    className="m3-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-outline bg-surface-container-low px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container sm:flex-none"
                  >
                    <PenTool
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>Latih Tulis Kanji</span>
                  </button>
                )}
            </div>
          </div>
        )}
      </li>
    );
  };

  const renderBunpouRow = (item: BunpouN2Item) => {
    const rowKey = `bunpou:${item.id}`;
    const isExpanded = expandedKey === rowKey;
    const noteEntry = getStudyNoteEntry(studyNotes, 'bunpou', item.id);

    return (
      <li key={rowKey} className="min-w-0">
        <div className="flex items-start justify-between gap-2 px-4 py-3.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setExpandedKey(isExpanded ? null : rowKey);
            }}
            aria-expanded={isExpanded}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-base font-bold text-on-surface break-words">
                {item.pattern}
              </span>
              {item.romaji && (
                <span className="font-mono text-xs text-on-surface-variant">
                  {item.romaji}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm leading-snug text-on-surface-variant break-words">
              {item.meaning}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">
              <span className="truncate">
                <span className="font-mono font-semibold text-primary">
                  {item.level}
                </span>
                {' · '}
                <span>{formatBunpouLessonLabel(item)}</span>
                {item.lessonTitleId ? ` · ${item.lessonTitleId}` : ''}
              </span>
              {isExpanded ? (
                <ChevronUp
                  className="h-3.5 w-3.5 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              ) : (
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              )}
            </p>
            {!isExpanded && noteEntry.note.length > 0 && (
              <p className="mt-1 truncate text-xs font-medium text-warning">
                Catatan: {noteEntry.note}
              </p>
            )}
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {speechSupported && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(
                    resolveBunpouSpeechText({
                      pattern: item.pattern,
                      romaji: item.romaji,
                    }),
                  );
                }}
                aria-label={`Dengarkan pelafalan pola ${item.pattern}`}
                className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary-container text-primary shadow-2xs hover:opacity-90"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                toggleStudyBookmark('bunpou', item.id);
              }}
              aria-pressed={noteEntry.bookmarked}
              aria-label={
                noteEntry.bookmarked
                  ? `Hapus simpan bunpou ${item.pattern}`
                  : `Simpan bunpou ${item.pattern}`
              }
              className={`m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                noteEntry.bookmarked
                  ? 'border-warning/40 bg-warning-container text-warning'
                  : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${
                  noteEntry.bookmarked ? 'fill-warning' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="space-y-3 border-t border-outline-variant/70 bg-surface px-4 py-3.5">
            {item.formula && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Rumus Sambungan
                </p>
                <BunpouFormula formula={item.formula} compact />
              </div>
            )}

            {item.note && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Penjelasan &amp; Nuansa
                </p>
                <BunpouExplanation text={item.note} />
              </div>
            )}

            {item.examples.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Contoh Kalimat
                </p>
                {item.examples.slice(0, 2).map((ex, idx) => (
                  <div
                    key={`${item.id}-ex-${idx}`}
                    className="rounded-xl border border-outline-variant bg-surface-container-low p-3"
                  >
                    <div className="text-sm leading-relaxed text-on-surface">
                      <HighlightedJapaneseText
                        sentence={ex.jp}
                        target={item.pattern}
                        kind="bunpou"
                        showSpeakButton
                      />
                    </div>
                    {ex.id && (
                      <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                        {ex.id}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <StudyNotePanel
              itemId={item.id}
              entry={noteEntry}
              compact
              onToggleBookmark={() => toggleStudyBookmark('bunpou', item.id)}
              onSaveNote={(noteText) =>
                saveStudyNoteText('bunpou', item.id, noteText)
              }
              placeholder="Tulis catatan pembeda pola atau contoh buatanmu..."
            />
          </div>
        )}
      </li>
    );
  };

  const renderFoundationRow = (item: FoundationSearchItem) => {
    const rowKey = `fondasi:${item.id}`;
    const isExpanded = expandedKey === rowKey;

    return (
      <li key={rowKey} className="min-w-0">
        <div className="flex items-start justify-between gap-2 px-4 py-3.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setExpandedKey(isExpanded ? null : rowKey);
            }}
            aria-expanded={isExpanded}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-base font-bold text-on-surface break-words">
                {item.title}
              </span>
              {item.reading && (
                <span className="font-mono text-xs text-primary">
                  {item.reading}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm leading-snug text-on-surface-variant break-words">
              {item.subtitle}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">
              <span className="truncate">
                <span className="font-semibold text-primary">
                  {item.kindLabel}
                </span>
                {' · '}
                <span>{item.summary}</span>
              </span>
              {isExpanded ? (
                <ChevronUp
                  className="h-3.5 w-3.5 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              ) : (
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              )}
            </p>
          </button>

          {speechSupported && item.speechText && (
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(item.speechText!);
                }}
                aria-label={`Dengarkan pelafalan ${item.title}`}
                className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary-container text-primary shadow-2xs hover:opacity-90"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {isExpanded && (
          <div className="space-y-3 border-t border-outline-variant/70 bg-surface px-4 py-3.5">
            {item.tip && (
              <p className="rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs leading-relaxed text-on-surface">
                <span className="font-bold text-primary">Catatan Cepat: </span>
                {item.tip}
              </p>
            )}
            <dl className="divide-y divide-outline-variant overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low">
              {item.details.map((row, idx) => (
                <div
                  key={`${item.id}-det-${idx}`}
                  className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3"
                >
                  <dt className="shrink-0 text-xs font-semibold text-on-surface-variant">
                    {row.label}
                  </dt>
                  <dd className="text-xs font-medium text-on-surface sm:text-right">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </li>
    );
  };

  const renderPaginatedList = <T,>(
    items: readonly T[],
    renderRow: (item: T) => React.ReactNode,
    emptyTitle: string,
  ) => {
    if (items.length === 0) {
      return (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
          <p className="font-display text-base font-bold text-on-surface">
            {emptyTitle}
          </p>
          <p className="mt-1 text-sm text-on-surface-variant">
            Coba kata kunci lain atau ubah filter level/status.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="m3-tactile mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-outline bg-surface px-4 py-2 text-sm font-bold text-on-surface hover:bg-surface-container"
          >
            Reset Filter
          </button>
        </div>
      );
    }

    const displayed = items.slice(0, visibleCount);
    const remaining = Math.max(0, items.length - displayed.length);

    return (
      <>
        <ul className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
          {displayed.map(renderRow)}
        </ul>
        {remaining > 0 && (
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setVisibleCount((prev) => prev + PAGE_SIZE);
            }}
            className="m3-tactile flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-outline bg-surface-container-low px-4 py-3 text-sm font-bold text-on-surface hover:bg-surface-container"
          >
            Muat {Math.min(PAGE_SIZE, remaining)} Berikutnya (
            {remaining.toLocaleString('id-ID')} tersisa)
          </button>
        )}
      </>
    );
  };

  const tabCountFor = (tab: SearchCategoryTab): number => {
    if (tab === 'kanji') return kanjiResults.length;
    if (tab === 'kosakata') return vocabResults.length;
    if (tab === 'bunpou') return bunpouResults.length;
    if (tab === 'fondasi') return foundationResults.length;
    return totalMatchesAll;
  };

  const activeTotalCount = tabCountFor(activeCategory);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kamus dan Pencarian Kanji, Kosakata, dan Bunpou"
      className="fixed inset-0 z-50 flex flex-col bg-surface text-on-surface"
    >
      {/* Sticky top search & filter header */}
      <header className="shrink-0 border-b border-outline-variant bg-surface-container-low pt-safe pl-safe pr-safe">
        <div className="mx-auto w-full max-w-3xl space-y-2.5 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onClose();
                }}
                aria-label="Tutup pencarian materi"
                className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface text-on-surface hover:bg-surface-container"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-extrabold tracking-tight text-on-surface">
                  Cari Materi &amp; Kamus
                </h2>
                <p className="text-xs text-on-surface-variant">
                  <span className="font-mono font-semibold tabular-nums text-on-surface">
                    {activeTotalCount.toLocaleString('id-ID')}
                  </span>{' '}
                  hasil · Kanji, Kosakata, Bunpou &amp; Kana/Fondasi
                </p>
              </div>
            </div>
          </div>

          {/* Search input */}
          <div className="space-y-1.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim().length > 0) {
                    commitQueryToHistory(query);
                  }
                }}
                onBlur={() => {
                  if (query.trim().length >= 2) {
                    commitQueryToHistory(query);
                  }
                }}
                placeholder="Ketik arti Indonesia, romaji (taberu), hiragana, atau kanji..."
                aria-label="Cari Kanji, Kosakata, Bunpou, Kana, dan Fondasi"
                className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface py-2 pr-10 pl-10 text-sm text-on-surface placeholder:text-on-surface-variant/75 focus:border-primary focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setVisibleCount(PAGE_SIZE);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Hapus kata pencarian"
                  className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {query.trim().length === 0 && (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-0.5 pt-0.5">
                {recentSearches.length > 0 ? (
                  <>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-on-surface-variant">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>Terakhir:</span>
                    </span>
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          setQuery(term);
                          setVisibleCount(PAGE_SIZE);
                        }}
                        className="m3-tactile shrink-0 rounded-lg border border-outline-variant bg-surface px-2.5 py-1 text-xs font-medium text-on-surface hover:border-primary/40 hover:text-primary"
                      >
                        {term}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setRecentSearches(clearRecentSearches());
                      }}
                      className="shrink-0 px-1.5 py-1 text-[11px] font-semibold text-on-surface-variant hover:text-primary"
                    >
                      Hapus
                    </button>
                  </>
                ) : (
                  <>
                    <span className="shrink-0 text-[11px] font-semibold text-on-surface-variant">
                      Coba cari:
                    </span>
                    {STARTER_SEARCH_HINTS.map((hint) => (
                      <button
                        key={hint}
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          setQuery(hint);
                          setVisibleCount(PAGE_SIZE);
                          commitQueryToHistory(hint);
                        }}
                        className="m3-tactile shrink-0 rounded-lg border border-outline-variant bg-surface px-2.5 py-1 text-xs font-medium text-on-surface hover:border-primary/40 hover:text-primary"
                      >
                        {hint}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}

            {queryVariants.isRomajiQuery && queryVariants.hiragana && (
              <p className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-on-surface-variant">
                <span>Otomatis mencari:</span>
                <span className="rounded-md bg-surface-container px-1.5 py-0.5 font-medium text-on-surface">
                  {queryVariants.hiragana}
                </span>
                <span className="rounded-md bg-surface-container px-1.5 py-0.5 font-medium text-on-surface">
                  {queryVariants.katakana}
                </span>
                {queryVariants.katakanaLong && (
                  <span className="rounded-md bg-surface-container px-1.5 py-0.5 font-medium text-on-surface">
                    {queryVariants.katakanaLong}
                  </span>
                )}
              </p>
            )}
          </div>

          {/* Category segmented tabs: Semua | Kanji | Kosakata | Bunpou | Kana & Fondasi */}
          <div
            role="tablist"
            aria-label="Kategori pencarian"
            className="no-scrollbar flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-surface-container p-1 sm:grid sm:grid-cols-5"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = activeCategory === tab.id;
              const count = tabCountFor(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectCategory(tab.id)}
                  className={`m3-tactile inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors sm:min-w-0 sm:px-1.5 ${
                    active
                      ? 'bg-surface-container-low text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                  {query.trim().length > 0 && (
                    <span className="hidden font-mono text-[11px] font-semibold tabular-nums opacity-75 sm:inline">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Compact Mobile Filter Bar + Desktop Inline Level/Status */}
          {(() => {
            const activeStatusLabel =
              STATUS_FILTERS.find((s) => s.id === statusFilter)?.label ?? '';
            const hasLevelFilter = levelFilter !== 'ALL';
            const hasStatusFilter =
              activeCategory === 'kosakata' && statusFilter !== 'ALL';
            const isFavoritedQuick =
              activeCategory === 'kosakata'
                ? statusFilter === 'SAVED'
                : favoritesOnly;
            const filterSummaryParts: string[] = [];
            if (hasLevelFilter) filterSummaryParts.push(levelFilter);
            if (hasStatusFilter && statusFilter !== 'SAVED') {
              filterSummaryParts.push(activeStatusLabel);
            }
            const hasExtraFilter =
              hasLevelFilter || (hasStatusFilter && statusFilter !== 'SAVED');

            return (
              <div className="space-y-2">
                {/* Mobile 1-line quick bar (keeps result list spacious on small screens) */}
                <div className="flex items-center justify-between gap-2 sm:hidden">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-expanded={mobileFiltersOpen}
                      onClick={() => {
                        vibrateTap();
                        setMobileFiltersOpen((prev) => !prev);
                      }}
                      className={`m3-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                        mobileFiltersOpen || hasExtraFilter
                          ? 'border-primary bg-primary-container text-on-primary-container'
                          : 'border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <SlidersHorizontal
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>
                        {filterSummaryParts.length > 0
                          ? `Filter · ${filterSummaryParts.join(' · ')}`
                          : 'Filter Level'}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          mobileFiltersOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      aria-pressed={isFavoritedQuick}
                      onClick={() => {
                        vibrateTap();
                        if (activeCategory === 'kosakata') {
                          setStatusFilter((prev) =>
                            prev === 'SAVED' ? 'ALL' : 'SAVED',
                          );
                        } else {
                          setFavoritesOnly((prev) => !prev);
                        }
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`m3-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                        isFavoritedQuick
                          ? 'border-warning/60 bg-warning-container text-on-warning-container'
                          : 'border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${
                          isFavoritedQuick ? 'fill-warning text-warning' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>Favorit</span>
                    </button>
                  </div>

                  {(hasLevelFilter || hasStatusFilter || favoritesOnly) && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        setLevelFilter('ALL');
                        setStatusFilter('ALL');
                        setFavoritesOnly(false);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className="shrink-0 px-2 py-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Expanded on mobile when toggled, always inline on sm+ */}
                <div
                  className={`${
                    mobileFiltersOpen ? 'flex' : 'hidden'
                  } flex-col gap-2 sm:flex sm:flex-row sm:items-center sm:justify-between`}
                >
                  <div
                    role="group"
                    aria-label="Filter level JLPT"
                    className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
                  >
                    {activeLevelOptions.map((lv) => {
                      const active = levelFilter === lv.id;
                      return (
                        <button
                          key={lv.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            vibrateTap();
                            setLevelFilter(lv.id);
                            setVisibleCount(PAGE_SIZE);
                          }}
                          className={`min-h-[38px] shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                            active
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
                          }`}
                        >
                          {lv.label}
                        </button>
                      );
                    })}
                  </div>

                  {activeCategory === 'kosakata' ? (
                    <div
                      role="group"
                      aria-label="Filter status belajar kosakata"
                      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
                    >
                      {STATUS_FILTERS.map((st) => {
                        const active = statusFilter === st.id;
                        const savedSuffix =
                          st.id === 'SAVED' && savedVocabIds.size > 0
                            ? ` (${savedVocabIds.size})`
                            : '';
                        return (
                          <button
                            key={st.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              vibrateTap();
                              setStatusFilter(st.id);
                              setVisibleCount(PAGE_SIZE);
                            }}
                            className={`min-h-[38px] shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-primary bg-primary-container text-on-primary-container'
                                : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
                            }`}
                          >
                            {st.label}
                            {savedSuffix}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="hidden items-center gap-1.5 sm:flex">
                      <button
                        type="button"
                        aria-pressed={favoritesOnly}
                        onClick={() => {
                          vibrateTap();
                          setFavoritesOnly((prev) => !prev);
                          setVisibleCount(PAGE_SIZE);
                        }}
                        className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                          favoritesOnly
                            ? 'border-warning/60 bg-warning-container text-on-warning-container'
                            : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
                        }`}
                      >
                        <Bookmark
                          className={`h-3.5 w-3.5 ${
                            favoritesOnly ? 'fill-warning text-warning' : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span>Favorit</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </header>

      {/* Scrollable Results */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-safe">
        <div className="mx-auto w-full max-w-3xl space-y-5">
          {activeCategory === 'all' && (
            <>
              {totalMatchesAll === 0 && !kanjiLoading ? (
                <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
                  <p className="font-display text-base font-bold text-on-surface">
                    Materi tidak ditemukan
                  </p>
                  <p className="mt-1 text-sm text-on-surface-variant">
                    Coba kata kunci lain dalam kanji, hiragana, romaji, atau
                    bahasa Indonesia.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="m3-tactile mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-outline bg-surface px-4 py-2 text-sm font-bold text-on-surface hover:bg-surface-container"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <>
                  {/* Section 0: Kana & Fondasi (shown on active search query) */}
                  {hasActiveQuery && foundationResults.length > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold tracking-wide text-on-surface-variant">
                          Kana &amp; Fondasi{' '}
                          <span className="font-mono tabular-nums text-on-surface">
                            ({foundationResults.length.toLocaleString('id-ID')})
                          </span>
                        </h3>
                        {foundationResults.length > ALL_PREVIEW_LIMIT && (
                          <button
                            type="button"
                            onClick={() => handleSelectCategory('fondasi')}
                            className="inline-flex items-center gap-0.5 text-xs font-bold text-primary hover:underline"
                          >
                            <span>Lihat semua</span>
                            <ChevronRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                      <ul className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                        {foundationResults
                          .slice(0, ALL_PREVIEW_LIMIT)
                          .map(renderFoundationRow)}
                      </ul>
                    </section>
                  )}

                  {/* Section 1: Kanji */}
                  {(kanjiResults.length > 0 || kanjiLoading) && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                          Kanji{' '}
                          <span className="font-mono tabular-nums text-on-surface">
                            ({kanjiResults.length.toLocaleString('id-ID')})
                          </span>
                        </h3>
                        {kanjiResults.length > ALL_PREVIEW_LIMIT && (
                          <button
                            type="button"
                            onClick={() => handleSelectCategory('kanji')}
                            className="inline-flex items-center gap-0.5 text-xs font-bold text-primary hover:underline"
                          >
                            <span>Lihat semua</span>
                            <ChevronRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                      {kanjiLoading && kanjiResults.length === 0 ? (
                        <div className="rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-5 text-center text-xs text-on-surface-variant">
                          Memuat indeks Kanji N5–N1...
                        </div>
                      ) : (
                        <ul className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                          {kanjiResults
                            .slice(0, ALL_PREVIEW_LIMIT)
                            .map(renderKanjiRow)}
                        </ul>
                      )}
                    </section>
                  )}

                  {/* Section 2: Kosakata */}
                  {vocabResults.length > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                          Kosakata{' '}
                          <span className="font-mono tabular-nums text-on-surface">
                            ({vocabResults.length.toLocaleString('id-ID')})
                          </span>
                        </h3>
                        {vocabResults.length > ALL_PREVIEW_LIMIT && (
                          <button
                            type="button"
                            onClick={() => handleSelectCategory('kosakata')}
                            className="inline-flex items-center gap-0.5 text-xs font-bold text-primary hover:underline"
                          >
                            <span>Lihat semua</span>
                            <ChevronRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                      <ul className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                        {vocabResults
                          .slice(0, ALL_PREVIEW_LIMIT)
                          .map(renderVocabRow)}
                      </ul>
                    </section>
                  )}

                  {/* Section 3: Bunpou */}
                  {bunpouResults.length > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                          Bunpou{' '}
                          <span className="font-mono tabular-nums text-on-surface">
                            ({bunpouResults.length.toLocaleString('id-ID')})
                          </span>
                        </h3>
                        {bunpouResults.length > ALL_PREVIEW_LIMIT && (
                          <button
                            type="button"
                            onClick={() => handleSelectCategory('bunpou')}
                            className="inline-flex items-center gap-0.5 text-xs font-bold text-primary hover:underline"
                          >
                            <span>Lihat semua</span>
                            <ChevronRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                      <ul className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                        {bunpouResults
                          .slice(0, ALL_PREVIEW_LIMIT)
                          .map(renderBunpouRow)}
                      </ul>
                    </section>
                  )}
                </>
              )}
            </>
          )}

          {activeCategory === 'kanji' &&
            (kanjiLoading && kanjiResults.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center text-sm text-on-surface-variant">
                Memuat indeks Kanji N5–N1...
              </div>
            ) : (
              renderPaginatedList(
                kanjiResults,
                renderKanjiRow,
                'Kanji tidak ditemukan',
              )
            ))}

          {activeCategory === 'kosakata' &&
            renderPaginatedList(
              vocabResults,
              renderVocabRow,
              'Kosakata tidak ditemukan',
            )}

          {activeCategory === 'bunpou' &&
            renderPaginatedList(
              bunpouResults,
              renderBunpouRow,
              'Pola Bunpou tidak ditemukan',
            )}

          {activeCategory === 'fondasi' &&
            renderPaginatedList(
              foundationResults,
              renderFoundationRow,
              'Materi Kana atau Fondasi tidak ditemukan',
            )}
        </div>
      </div>
    </div>
  );
}
