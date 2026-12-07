import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Play,
  Search,
  Volume2,
} from 'lucide-react';
import {
  CONJUGATION_QUIZ,
  COUNTER_QUIZ,
  KEIGO_QUIZ,
  type FoundationQuizItem,
} from '../data/jlptFoundationsData';
import {
  N1_CLASSICAL_QUIZ,
  N1_CONTRAST_QUIZ,
  N1_FORMAL_KEIGO_QUIZ,
  N2_COMPOUND_QUIZ,
  N2_CONNECTOR_QUIZ,
  N2_WRITTEN_QUIZ,
  N3_KEIGO_QUIZ,
  N3_PARTICLE_QUIZ,
  N3_VERB_QUIZ,
  N4_PARTICLE_QUIZ,
  N5_PARTICLE_QUIZ,
} from '../data/jlptLevelFoundationsData';
import { ALL_KANA_ENTRIES, type KanaCharEntry } from '../data/kanaCompleteData';
import { useLanguage } from '../i18n/LanguageContext';
import type { AnkiCard } from '../utils/ankiParser';
import type { BunpouN2Item } from '../utils/bunpouN2Parser';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  isJapaneseSpeechSupported,
  resolveAnkiCardSpeechText,
  speakJapanese,
} from '../utils/japaneseSpeech';
import {
  getCachedAllKanjiLevels,
  loadAllKanjiLevels,
  type KanjiEntry,
} from '../utils/kanjiData';
import {
  extractSavedItemIdSet,
  loadStudyNotes,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNoteScope,
  type StudyNotesStore,
} from '../utils/studyNotes';

type ReviewHubTab = 'all' | 'difficult' | 'vocab' | 'bunpou' | 'kanji' | 'basics';

export interface DifficultCardEntry {
  card: AnkiCard;
  lapses: number;
}

interface UnifiedReviewHubViewProps {
  difficultCards: DifficultCardEntry[];
  allVocabCards: AnkiCard[];
  allBunpouItems: BunpouN2Item[];
  onBack: () => void;
  onStartDifficultDrill: () => void;
  onOpenFlashcards: () => void;
  onOpenDictionary: () => void;
  onMarkDifficultRemembered?: (card: AnkiCard) => void;
}

interface ResolvedSavedItem {
  key: string;
  scope: StudyNoteScope;
  itemId: string;
  categoryLabel: string;
  primaryText: string;
  reading?: string;
  meaning: string;
  speechText?: string;
  note?: string;
}

export function UnifiedReviewHubView({
  difficultCards,
  allVocabCards,
  allBunpouItems,
  onBack,
  onStartDifficultDrill,
  onOpenFlashcards,
  onOpenDictionary,
  onMarkDifficultRemembered,
}: UnifiedReviewHubViewProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<ReviewHubTab>('all');
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );
  const [allKanji, setAllKanji] = useState<KanjiEntry[]>(
    () => getCachedAllKanjiLevels() ?? [],
  );
  const speechSupported = useMemo(() => isJapaneseSpeechSupported(), []);

  useEffect(() => {
    return subscribeStudyNotes(setStudyNotes);
  }, []);

  const savedKanjiIds = useMemo(
    () => extractSavedItemIdSet(studyNotes, 'kanji'),
    [studyNotes],
  );

  useEffect(() => {
    if (savedKanjiIds.size === 0 || allKanji.length > 0) return;
    let cancelled = false;
    void loadAllKanjiLevels()
      .then((entries) => {
        if (!cancelled) setAllKanji(entries);
      })
      .catch(() => {
        // Ignore non-fatal load failure
      });
    return () => {
      cancelled = true;
    };
  }, [savedKanjiIds.size, allKanji.length]);

  const savedVocabItems = useMemo<ResolvedSavedItem[]>(() => {
    const ids = extractSavedItemIdSet(studyNotes, 'vocab');
    if (ids.size === 0) return [];
    const byId = new Map<string, AnkiCard>();
    for (const c of allVocabCards) {
      byId.set(c.id, c);
    }
    const items: ResolvedSavedItem[] = [];
    for (const id of ids) {
      const entry = studyNotes[`vocab:${id}`];
      const card = byId.get(id);
      if (card) {
        items.push({
          key: `vocab:${id}`,
          scope: 'vocab',
          itemId: id,
          categoryLabel: `Kosakata ${card.jlptLevel ?? ''}`.trim(),
          primaryText: card.word,
          reading:
            card.furigana && card.furigana !== card.word
              ? card.furigana
              : undefined,
          meaning: card.meaning,
          speechText: resolveAnkiCardSpeechText(card),
          note: entry?.note || undefined,
        });
      }
    }
    return items;
  }, [studyNotes, allVocabCards]);

  const savedBunpouItems = useMemo<ResolvedSavedItem[]>(() => {
    const ids = extractSavedItemIdSet(studyNotes, 'bunpou');
    if (ids.size === 0) return [];
    const byId = new Map<string, BunpouN2Item>();
    for (const b of allBunpouItems) {
      byId.set(b.id, b);
    }
    const items: ResolvedSavedItem[] = [];
    for (const id of ids) {
      const entry = studyNotes[`bunpou:${id}`];
      const item = byId.get(id);
      if (item) {
        items.push({
          key: `bunpou:${id}`,
          scope: 'bunpou',
          itemId: id,
          categoryLabel: `Bunpou ${item.level}`,
          primaryText: item.pattern,
          meaning: item.meaning,
          speechText: item.pattern.replace(/[〜～]/g, ''),
          note: entry?.note || undefined,
        });
      }
    }
    return items;
  }, [studyNotes, allBunpouItems]);

  const savedKanjiItems = useMemo<ResolvedSavedItem[]>(() => {
    if (savedKanjiIds.size === 0 || allKanji.length === 0) return [];
    const byId = new Map<string, KanjiEntry>();
    for (const k of allKanji) {
      byId.set(k.id, k);
    }
    const items: ResolvedSavedItem[] = [];
    for (const id of savedKanjiIds) {
      const entry = studyNotes[`kanji:${id}`];
      const kanji = byId.get(id);
      if (kanji) {
        items.push({
          key: `kanji:${id}`,
          scope: 'kanji',
          itemId: id,
          categoryLabel: `Kanji ${kanji.level}`,
          primaryText: kanji.kanji,
          reading: [...kanji.kunyomi.slice(0, 2), ...kanji.onyomi.slice(0, 2)].join(' · '),
          meaning: kanji.arti || kanji.artiEn || '',
          speechText: kanji.kunyomi[0] || kanji.onyomi[0] || kanji.kanji,
          note: entry?.note || undefined,
        });
      }
    }
    return items;
  }, [savedKanjiIds, allKanji, studyNotes]);

  const savedBasicsItems = useMemo<ResolvedSavedItem[]>(() => {
    const kanaIds = extractSavedItemIdSet(studyNotes, 'kana');
    const fondasiIds = extractSavedItemIdSet(studyNotes, 'fondasi');
    const items: ResolvedSavedItem[] = [];

    if (kanaIds.size > 0) {
      const kanaByRomaji = new Map<string, KanaCharEntry>();
      for (const entry of ALL_KANA_ENTRIES) {
        if (!kanaByRomaji.has(entry.romaji)) {
          kanaByRomaji.set(entry.romaji, entry);
        }
      }
      for (const id of kanaIds) {
        const [scriptPart, romajiPart] = id.includes(':')
          ? id.split(':')
          : ['hiragana', id];
        const kana = kanaByRomaji.get(romajiPart ?? id);
        if (kana) {
          const isKatakana = scriptPart === 'katakana';
          items.push({
            key: `kana:${id}`,
            scope: 'kana',
            itemId: id,
            categoryLabel: isKatakana ? 'Katakana' : 'Hiragana',
            primaryText: isKatakana ? kana.katakana : kana.hiragana,
            reading: kana.romaji,
            meaning: `Huruf "${kana.romaji}" (${kana.rowLabel})`,
            speechText: kana.hiragana,
          });
        }
      }
    }

    if (fondasiIds.size > 0) {
      const allFondasiQuestions: FoundationQuizItem[] = [
        ...CONJUGATION_QUIZ,
        ...COUNTER_QUIZ,
        ...KEIGO_QUIZ,
        ...N5_PARTICLE_QUIZ,
        ...N4_PARTICLE_QUIZ,
        ...N3_PARTICLE_QUIZ,
        ...N3_VERB_QUIZ,
        ...N3_KEIGO_QUIZ,
        ...N2_CONNECTOR_QUIZ,
        ...N2_COMPOUND_QUIZ,
        ...N2_WRITTEN_QUIZ,
        ...N1_CONTRAST_QUIZ,
        ...N1_CLASSICAL_QUIZ,
        ...N1_FORMAL_KEIGO_QUIZ,
      ];
      const byId = new Map(allFondasiQuestions.map((q) => [q.id, q]));
      for (const id of fondasiIds) {
        const q = byId.get(id);
        if (q) {
          const answer = q.options[q.correctIndex] ?? '';
          items.push({
            key: `fondasi:${id}`,
            scope: 'fondasi',
            itemId: id,
            categoryLabel: 'Fondasi',
            primaryText: q.prompt,
            reading: answer,
            meaning: q.explanationId,
            speechText:
              q.speechText ?? q.prompt.replace(/（\s*）|__/g, answer),
          });
        }
      }
    }

    return items;
  }, [studyNotes]);

  const totalCount =
    difficultCards.length +
    savedVocabItems.length +
    savedBunpouItems.length +
    savedKanjiItems.length +
    savedBasicsItems.length;

  const tabs: ReadonlyArray<{ id: ReviewHubTab; label: string; count: number }> = [
    { id: 'all', label: t('Semua', 'All'), count: totalCount },
    { id: 'difficult', label: t('Sering Lupa', 'Missed'), count: difficultCards.length },
    { id: 'vocab', label: t('Kosakata', 'Vocab'), count: savedVocabItems.length },
    { id: 'bunpou', label: t('Bunpou', 'Grammar'), count: savedBunpouItems.length },
    { id: 'kanji', label: 'Kanji', count: savedKanjiItems.length },
    { id: 'basics', label: t('Kana & Fondasi', 'Kana & Basics'), count: savedBasicsItems.length },
  ];

  const showDifficult =
    (activeTab === 'all' || activeTab === 'difficult') &&
    difficultCards.length > 0;
  const visibleSavedItems = useMemo(() => {
    if (activeTab === 'difficult') return [];
    if (activeTab === 'vocab') return savedVocabItems;
    if (activeTab === 'bunpou') return savedBunpouItems;
    if (activeTab === 'kanji') return savedKanjiItems;
    if (activeTab === 'basics') return savedBasicsItems;
    return [
      ...savedVocabItems,
      ...savedBunpouItems,
      ...savedKanjiItems,
      ...savedBasicsItems,
    ];
  }, [
    activeTab,
    savedVocabItems,
    savedBunpouItems,
    savedKanjiItems,
    savedBasicsItems,
  ]);

  return (
    <div className="mx-auto w-full max-w-[520px] space-y-5 px-4 lg:max-w-5xl lg:px-10">
      <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onBack();
            }}
            className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface-container-low px-3.5 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t('Kembali', 'Back')}</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-on-surface sm:text-xl">
              {t('Tersimpan & Perlu Diulang', 'Saved & Review Hub')}
            </h2>
            <p className="text-xs text-on-surface-variant sm:text-[13px]">
              <span className="font-mono font-semibold tabular-nums text-on-surface">
                {totalCount}
              </span>{' '}
              {t(
                'materi & kata dikumpulkan di satu tempat',
                'saved & missed items in one place',
              )}
            </p>
          </div>
        </div>
      </div>

      {totalCount === 0 ? (
        <section
          aria-label={t('Daftar Tersimpan Kosong', 'Empty Review List')}
          className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-primary">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-3 font-display text-base font-bold text-on-surface">
            {t('Belum ada yang disimpan', 'Nothing saved yet')}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-on-surface-variant">
            {t(
              'Semua kata yang kamu tandai "Simpan" di Materi/Kamus atau kata yang masih sering lupa di Hafalan otomatis terkumpul di sini.',
              'Everything you bookmark in Study/Dictionary or mark "Again" in Flashcards gathers here automatically.',
            )}
          </p>
          <div className="mx-auto mt-5 grid max-w-sm grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenFlashcards();
              }}
              className="m3-tactile inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
            >
              {t('Mulai Hafalan', 'Start Flashcards')}
            </button>
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenDictionary();
              }}
              className="m3-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-outline bg-surface px-4 py-2.5 text-sm font-bold text-on-surface hover:bg-surface-container"
            >
              <Search className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{t('Buka Kamus', 'Open Dictionary')}</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-4">
          {/* Clean segmented filter bar */}
          <div
            role="tablist"
            aria-label={t('Filter daftar ulang', 'Filter review list')}
            className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-surface-container p-1"
          >
            {tabs
              .filter((tab) => tab.id === 'all' || tab.count > 0)
              .map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      vibrateTap();
                      setActiveTab(tab.id);
                    }}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-surface-container-low text-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[11px] tabular-nums opacity-80">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
          </div>

          {showDifficult && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-on-surface">
                    {t('Sering Lupa di Hafalan', 'Often Missed in Flashcards')}
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    <span className="font-mono tabular-nums">
                      {difficultCards.length}
                    </span>{' '}
                    {t('kartu siap dilatih ulang cepat', 'cards ready for quick drill')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    onStartDifficultDrill();
                  }}
                  className="m3-tactile inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>
                    {t(
                      `Latih Sekarang (${Math.min(difficultCards.length, 15)})`,
                      `Practice Now (${Math.min(difficultCards.length, 15)})`,
                    )}
                  </span>
                </button>
              </div>

              <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                {difficultCards.slice(0, 30).map(({ card, lapses }) => (
                  <div
                    key={card.id}
                    className="flex items-start justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span
                          lang="ja"
                          className="font-jp text-base font-bold text-on-surface break-words"
                        >
                          {card.word}
                        </span>
                        {card.furigana && card.furigana !== card.word && (
                          <span
                            lang="ja"
                            className="font-jp text-[13px] text-on-surface-variant"
                          >
                            {card.furigana}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[13px] leading-snug text-on-surface-variant break-words">
                        {card.meaning}
                      </p>
                      <p className="mt-1 text-xs text-on-surface-variant">
                        <span className="font-mono font-semibold text-primary">
                          {card.jlptLevel ?? 'JLPT'}
                        </span>{' '}
                        · {t('diulang', 'missed')}{' '}
                        <span className="font-mono tabular-nums">{lapses}x</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {speechSupported && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            speakJapanese(resolveAnkiCardSpeechText(card));
                          }}
                          aria-label={`Dengarkan ${card.word}`}
                          className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-primary hover:opacity-90"
                        >
                          <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                        </button>
                      )}
                      {onMarkDifficultRemembered && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateSuccess();
                            onMarkDifficultRemembered(card);
                          }}
                          title={t('Tandai sudah hafal', 'Mark as mastered')}
                          className="m3-tactile inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-semibold text-on-surface hover:border-success hover:text-success"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">
                            {t('Sudah Hafal', 'Mastered')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {visibleSavedItems.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-on-surface">
                  {t('Disimpan dari Materi & Kamus', 'Saved from Study & Dictionary')}
                </h3>
                <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                  {visibleSavedItems.length} item
                </span>
              </div>

              <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                {visibleSavedItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-primary">
                        {item.categoryLabel}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span
                          lang="ja"
                          className="font-jp text-base font-bold text-on-surface break-words"
                        >
                          {item.primaryText}
                        </span>
                        {item.reading && (
                          <span className="text-xs text-on-surface-variant">
                            {item.reading}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[13px] leading-snug text-on-surface-variant break-words">
                        {item.meaning}
                      </p>
                      {item.note && (
                        <p className="mt-1 text-xs italic text-on-surface-variant">
                          Catatan: {item.note}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {speechSupported && item.speechText && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            speakJapanese(item.speechText!);
                          }}
                          aria-label={`Dengarkan ${item.primaryText}`}
                          className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-primary hover:opacity-90"
                        >
                          <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          vibrateSuccess();
                          toggleStudyBookmark(item.scope, item.itemId);
                        }}
                        title={t(
                          'Tandai sudah hafal (hapus dari daftar)',
                          'Mark mastered (remove from list)',
                        )}
                        className="m3-tactile inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-semibold text-on-surface hover:border-success hover:text-success"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">
                          {t('Sudah Hafal', 'Mastered')}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
