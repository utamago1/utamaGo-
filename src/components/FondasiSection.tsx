import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Play,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  CONJUGATION_ENTRIES,
  CONJUGATION_QUIZ,
  COUNTER_GROUPS,
  COUNTER_QUIZ,
  KEIGO_QUIZ,
  KEIGO_TABLE,
  PARTICLE_COMPARISON_GROUPS,
  type FoundationQuizItem,
  type ParticleComparisonGroup,
} from '../data/jlptFoundationsData';
import {
  N1_CLASSICAL_PATTERNS,
  N1_CLASSICAL_QUIZ,
  N1_CONTRAST_GROUPS,
  N1_CONTRAST_QUIZ,
  N1_FORMAL_KEIGO,
  N1_FORMAL_KEIGO_QUIZ,
  N2_COMPOUND_QUIZ,
  N2_COMPOUND_VERBS,
  N2_CONNECTOR_GROUPS,
  N2_CONNECTOR_QUIZ,
  N2_WRITTEN_PATTERNS,
  N2_WRITTEN_QUIZ,
  N3_KEIGO_PITFALLS,
  N3_KEIGO_QUIZ,
  N3_PARTICLE_GROUPS,
  N3_PARTICLE_QUIZ,
  N3_TRANSITIVE_PAIRS,
  N3_VERB_QUIZ,
  N4_EXTRA_PARTICLE_GROUPS,
  N4_PARTICLE_QUIZ,
  N5_PARTICLE_QUIZ,
  type KeigoPitfallEntry,
  type PatternCardEntry,
  type TransitivePairEntry,
} from '../data/jlptLevelFoundationsData';
import {
  MINI_CHOUKAI_DIALOGUES,
  MINI_DOKKAI_PASSAGES,
  type MiniChoukaiDialogue,
  type MiniDokkaiPassage,
} from '../data/miniPracticeData';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import {
  isScoreMastered,
  loadFoundationsProgress,
  recordFondasiLevelQuizResult,
  recordFondasiQuizResult,
  recordMiniPracticeResult,
  subscribeFoundationsProgress,
  type FoundationsProgressStore,
  type MasteryScoreRecord,
} from '../utils/foundationsProgress';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import { speakJapanese, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import {
  isStudyItemSaved,
  loadStudyNotes,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

type FondasiSlot = 'slot1' | 'slot2' | 'slot3' | 'mini-practice';

interface FondasiSectionProps {
  selectedLevel: JlptLevel;
  onSelectLevel?: (level: JlptLevel) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

function cleanSpeechPhrase(raw: string): string {
  return raw
    .replace(/\s*\(.*?\)/g, '')
    .split('/')[0]
    .replace(/^〜/, '')
    .trim();
}

function InlineFoundationQuiz({
  title,
  items,
  bestRecord,
  onComplete,
  onAwardPracticeXp,
}: {
  title: string;
  items: FoundationQuizItem[];
  bestRecord?: MasteryScoreRecord;
  onComplete?: (score: number, total: number) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}) {
  const { t } = useLanguage();
  const [activeItems, setActiveItems] = useState<FoundationQuizItem[]>(items);
  const [sessionMode, setSessionMode] = useState<'all' | 'missed' | 'saved'>('all');
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missedItems, setMissedItems] = useState<FoundationQuizItem[]>([]);
  const [done, setDone] = useState(false);
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );

  useEffect(() => subscribeStudyNotes(setStudyNotes), []);

  const savedItemsInDrill = useMemo(
    () => items.filter((item) => isStudyItemSaved(studyNotes, 'fondasi', item.id)),
    [items, studyNotes],
  );

  const isRetryMode = sessionMode !== 'all';

  useEffect(() => {
    setActiveItems(items);
    setSessionMode('all');
    setIndex(0);
    setPicked(null);
    setScore(0);
    setMissedItems([]);
    setDone(false);
  }, [items]);

  const reset = () => {
    vibrateTap();
    setActiveItems(items);
    setSessionMode('all');
    setIndex(0);
    setPicked(null);
    setScore(0);
    setMissedItems([]);
    setDone(false);
  };

  const startRetryMissed = () => {
    if (missedItems.length === 0) return;
    vibrateTap();
    setActiveItems([...missedItems]);
    setSessionMode('missed');
    setIndex(0);
    setPicked(null);
    setScore(0);
    setMissedItems([]);
    setDone(false);
  };

  const startPracticeSaved = () => {
    if (savedItemsInDrill.length === 0) return;
    vibrateTap();
    setActiveItems([...savedItemsInDrill]);
    setSessionMode('saved');
    setIndex(0);
    setPicked(null);
    setScore(0);
    setMissedItems([]);
    setDone(false);
  };

  const current = activeItems[index];
  if (!current) return null;
  const currentSaved = isStudyItemSaved(studyNotes, 'fondasi', current.id);

  const handlePick = (optIdx: number) => {
    if (picked !== null || done) return;
    setPicked(optIdx);
    if (optIdx === current.correctIndex) {
      vibrateSuccess();
      setScore((s) => s + 1);
    } else {
      vibrateError();
      setMissedItems((prev) =>
        prev.some((entry) => entry.id === current.id)
          ? prev
          : [...prev, current],
      );
    }
    if (current.speechText) {
      speakJapanese(current.speechText);
    }
  };

  const handleNext = () => {
    vibrateTap();
    if (index + 1 >= activeItems.length) {
      setDone(true);
      if (!isRetryMode) {
        onComplete?.(score, activeItems.length);
      }
      onAwardPracticeXp?.(Math.max(8, score * 4), 'learn');
      return;
    }
    setIndex((i) => i + 1);
    setPicked(null);
  };

  return (
    <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3 text-xs text-on-surface-variant">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-display font-bold text-on-surface">{title}</span>
          {sessionMode === 'missed' && (
            <span className="text-[11px] font-semibold text-primary">
              · {t('Ulangi yang Salah', 'Retry Missed')}
            </span>
          )}
          {sessionMode === 'saved' && (
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              · {t('Daftar Disimpan', 'Saved List')}
            </span>
          )}
          {!isRetryMode && bestRecord && bestRecord.attempts > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-on-surface-variant">
              · {t('Terbaik', 'Best')} {bestRecord.bestScore}/{bestRecord.total}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {savedItemsInDrill.length > 0 && sessionMode !== 'saved' && (
            <button
              type="button"
              onClick={startPracticeSaved}
              className="m3-tactile inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:border-amber-500 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>
                {t(
                  `Ulangi Disimpan (${savedItemsInDrill.length})`,
                  `Saved (${savedItemsInDrill.length})`,
                )}
              </span>
            </button>
          )}
          <span className="font-mono font-bold tabular-nums">
            {done
              ? `${score}/${activeItems.length}`
              : `${index + 1}/${activeItems.length}`}
          </span>
        </div>
      </div>

      {done ? (
        <div className="space-y-4 py-5">
          <div className="space-y-1.5 text-center">
            <p className="font-mono text-3xl font-extrabold tabular-nums text-primary">
              {score} / {activeItems.length}
            </p>
            <p className="text-sm text-on-surface">
              {missedItems.length === 0
                ? t(
                    'Sempurna! Semua soal di sesi ini dijawab benar.',
                    'Perfect! Every question in this session was answered correctly.',
                  )
                : score >= Math.ceil(activeItems.length * 0.75)
                  ? t(
                      'Keren! Pemahamanmu di materi ini sudah kuat.',
                      'Great job! Your understanding of this topic is solid.',
                    )
                  : t(
                      'Bagus! Tinjau soal yang terlewat di bawah lalu ulangi khusus yang salah.',
                      'Good effort! Review missed questions below and retry just those.',
                    )}
            </p>
          </div>

          {missedItems.length > 0 && (
            <div className="border-t border-outline-variant pt-4 text-left">
              <p className="text-xs font-bold text-on-surface">
                {t(
                  `Perlu Diulang (${missedItems.length} soal)`,
                  `Needs Review (${missedItems.length} items)`,
                )}
              </p>
              <ul className="mt-2.5 divide-y divide-outline-variant/70">
                {missedItems.map((item) => {
                  const saved = isStudyItemSaved(studyNotes, 'fondasi', item.id);
                  return (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-jp text-xs font-bold text-on-surface sm:text-sm">
                          {item.prompt}
                        </p>
                        <p className="font-jp text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          {t('Jawaban benar:', 'Correct:')}{' '}
                          {item.options[item.correctIndex]}
                        </p>
                        <p className="text-[11px] leading-relaxed text-on-surface-variant">
                          {item.explanationId}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            toggleStudyBookmark('fondasi', item.id);
                          }}
                          aria-pressed={saved}
                          aria-label={
                            saved
                              ? t('Hapus dari daftar simpan', 'Remove from saved list')
                              : t('Simpan soal ini untuk diulang', 'Save question for review')
                          }
                          title={
                            saved
                              ? t('Tersimpan untuk diulang', 'Saved for review')
                              : t('Simpan untuk diulang', 'Save for review')
                          }
                          className={`m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                            saved
                              ? 'border-amber-500/50 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                              : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-primary/40 hover:text-on-surface'
                          }`}
                        >
                          <Bookmark
                            className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                        {item.speechText && (
                          <button
                            type="button"
                            onClick={() => {
                              vibrateTap();
                              speakJapanese(item.speechText!);
                            }}
                            aria-label={t('Putar audio jawaban', 'Play answer audio')}
                            className="m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-primary hover:border-primary/40"
                          >
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {missedItems.length > 0 && (
              <button
                type="button"
                onClick={startRetryMissed}
                className="m3-tactile inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-primary px-5 py-2.5 text-xs font-extrabold text-on-primary hover:bg-primary-hover"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t(
                    `Ulangi yang Salah Saja (${missedItems.length})`,
                    `Retry Missed Only (${missedItems.length})`,
                  )}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={reset}
              className={`m3-tactile inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 py-2.5 text-xs font-extrabold ${
                missedItems.length > 0
                  ? 'border border-outline-variant bg-surface text-on-surface hover:border-outline'
                  : 'bg-primary text-on-primary hover:bg-primary-hover'
              }`}
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isRetryMode
                  ? t('Latihan Semua Soal', 'Practice All Questions')
                  : t('Ulangi Latihan', 'Retry Drill')}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-jp text-base font-bold text-on-surface sm:text-lg">
                {current.prompt}
              </p>
              {current.subPrompt && (
                <p className="text-xs text-on-surface-variant">
                  {current.subPrompt}
                </p>
              )}
            </div>
            {current.speechText && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(current.speechText!);
                }}
                aria-label={t('Putar audio soal', 'Play question audio')}
                className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface text-primary hover:border-primary/40"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {current.options.map((opt, optIdx) => {
              const answered = picked !== null;
              const isPicked = picked === optIdx;
              const isCorrect = optIdx === current.correctIndex;
              let tone =
                'border-outline-variant bg-surface text-on-surface hover:border-outline';
              if (answered && isCorrect) {
                tone =
                  'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
              } else if (answered && isPicked && !isCorrect) {
                tone =
                  'border-red-600 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200';
              }

              return (
                <button
                  key={`${current.id}-opt-${optIdx}`}
                  type="button"
                  disabled={answered}
                  onClick={() => handlePick(optIdx)}
                  className={`m3-tactile flex min-h-[50px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left font-jp text-sm font-bold transition-colors ${tone}`}
                >
                  <span>{opt}</span>
                  {answered && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {answered && isPicked && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="space-y-3 border-t border-outline-variant pt-4">
              <p className="text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
                <strong className="text-on-surface">
                  {t('Penjelasan:', 'Explanation:')}
                </strong>{' '}
                {current.explanationId}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    toggleStudyBookmark('fondasi', current.id);
                  }}
                  aria-pressed={currentSaved}
                  className={`m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                    currentSaved
                      ? 'border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                      : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
                  }`}
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 shrink-0 ${currentSaved ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {currentSaved
                      ? t('Tersimpan untuk Diulang', 'Saved for Review')
                      : t('Simpan untuk Diulang', 'Save for Review')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="m3-tactile min-h-[46px] w-full rounded-2xl bg-primary px-5 py-2.5 text-xs font-extrabold text-on-primary hover:bg-primary-hover sm:w-auto"
                >
                  {index + 1 >= activeItems.length
                    ? t('Selesai & Lihat Skor', 'Finish & See Score')
                    : t('Soal Berikutnya', 'Next Question')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ComparisonGroupList({
  groups,
}: {
  groups: ParticleComparisonGroup[];
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section
          key={group.id}
          className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant px-4 py-3.5 sm:px-5">
            <h3 className="font-display text-sm font-bold text-on-surface sm:text-base">
              <span className="mr-2 font-jp text-primary">
                {group.pairLabel}
              </span>
              {t(group.titleId, group.titleEn)}
            </h3>
            <span className="font-mono text-xs font-bold tabular-nums text-on-surface-variant">
              {group.levelTag}
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-outline-variant md:grid-cols-2 md:divide-x md:divide-y-0">
            {group.items.map((item) => (
              <div
                key={item.particle}
                className="flex flex-col justify-between gap-3 p-4 sm:p-5"
              >
                <div className="space-y-1">
                  <p className="font-jp text-base font-extrabold text-primary">
                    {item.particle}
                  </p>
                  <p className="text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
                    {item.roleId}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    speakJapanese(item.exampleJa);
                  }}
                  className="m3-tactile flex min-h-[56px] items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-jp text-sm font-bold text-on-surface">
                      {item.exampleJa}
                    </p>
                    <p className="font-mono text-[11px] text-on-surface-variant">
                      {item.exampleReading}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {item.exampleId}
                    </p>
                  </div>
                  <Volume2
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                </button>
              </div>
            ))}
          </div>

          <div className="border-t border-outline-variant bg-surface/60 px-4 py-2.5 text-xs text-on-surface sm:px-5">
            {group.memoryTrickId}
          </div>
        </section>
      ))}
    </div>
  );
}

function TransitivePairsView({ pairs }: { pairs: TransitivePairEntry[] }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3.5 text-xs leading-relaxed text-on-surface-variant sm:px-5">
        <strong className="text-on-surface">Kunci N3 自動詞 vs 他動詞:</strong>{' '}
        <span className="font-jp font-bold text-on-surface">自動詞 (Intransitif · が)</span>{' '}
        menggambarkan perubahan yang terjadi dengan sendirinya atau kondisi hasil, sedangkan{' '}
        <span className="font-jp font-bold text-primary">他動詞 (Transitif · を)</span>{' '}
        menekankan tindakan yang sengaja dilakukan oleh pelaku terhadap objek.
      </div>

      <div className="space-y-3">
        {pairs.map((pair) => (
          <section
            key={pair.id}
            className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant px-4 py-3 sm:px-5">
              <h3 className="font-display text-sm font-bold text-on-surface sm:text-base">
                {pair.meaningId}
              </h3>
              <span className="font-jp text-xs font-semibold text-on-surface-variant">
                {pair.intransitive.word} ↔ {pair.transitive.word}
              </span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-outline-variant md:grid-cols-2 md:divide-x md:divide-y-0">
              {/* Intransitive */}
              <div className="space-y-2.5 p-4 sm:p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold text-on-surface-variant">
                      自動詞 · Intransitif (pakai が)
                    </p>
                    <p className="mt-0.5 font-jp text-lg font-extrabold text-on-surface">
                      {pair.intransitive.word}{' '}
                      <span className="text-xs font-medium text-on-surface-variant">
                        ({pair.intransitive.reading})
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    speakJapanese(pair.intransitive.exampleJa);
                  }}
                  className="m3-tactile flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-jp text-sm font-bold text-on-surface">
                      {pair.intransitive.exampleJa}
                    </p>
                    <p className="font-mono text-[11px] text-on-surface-variant">
                      {pair.intransitive.exampleReading}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {pair.intransitive.exampleId}
                    </p>
                  </div>
                  <Volume2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </button>
              </div>

              {/* Transitive */}
              <div className="space-y-2.5 p-4 sm:p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold text-primary">
                      他動詞 · Transitif (pakai を)
                    </p>
                    <p className="mt-0.5 font-jp text-lg font-extrabold text-on-surface">
                      {pair.transitive.word}{' '}
                      <span className="text-xs font-medium text-on-surface-variant">
                        ({pair.transitive.reading})
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    speakJapanese(pair.transitive.exampleJa);
                  }}
                  className="m3-tactile flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-jp text-sm font-bold text-on-surface">
                      {pair.transitive.exampleJa}
                    </p>
                    <p className="font-mono text-[11px] text-on-surface-variant">
                      {pair.transitive.exampleReading}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {pair.transitive.exampleId}
                    </p>
                  </div>
                  <Volume2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="border-t border-outline-variant bg-surface/60 px-4 py-2.5 text-xs text-on-surface sm:px-5">
              {pair.tipId}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function PatternDeckView({ entries }: { entries: PatternCardEntry[] }) {
  return (
    <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
      {entries.map((entry) => (
        <div key={entry.id} className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h3 className="font-jp text-base font-extrabold text-on-surface sm:text-lg">
                {entry.pattern}
              </h3>
              <span className="font-jp text-xs font-medium text-on-surface-variant">
                {entry.reading}
              </span>
            </div>
            <span className="text-xs font-semibold text-primary">
              {entry.tag}
            </span>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-bold text-on-surface">{entry.meaningId}</p>
            <p className="text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
              {entry.usageId}
            </p>
          </div>

          <div className="space-y-2">
            {entry.examples.map((ex, idx) => (
              <button
                key={`${entry.id}-ex-${idx}`}
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(ex.ja);
                }}
                className="m3-tactile flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-jp text-sm font-bold text-on-surface">
                    {ex.ja}
                  </p>
                  <p className="font-mono text-[11px] text-on-surface-variant">
                    {ex.reading}
                  </p>
                  <p className="text-xs text-on-surface-variant">{ex.id}</p>
                </div>
                <Volume2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function KeigoPitfallsView({ items }: { items: KeigoPitfallEntry[] }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3.5 text-xs leading-relaxed text-on-surface-variant sm:px-5">
        <strong className="text-on-surface">Fokus Keigo N3 (Kerja & Anti-Keigo Ganda):</strong>{' '}
        Di level N3 kamu sudah kenal dasar Sonkeigo dan Kenjougo, kini fokus menghindari{' '}
        <span className="font-jp font-bold text-on-surface">二重敬語</span> (menumpuk dua bentuk hormat sekaligus) dan memakai pola profesional seperti{' '}
        <span className="font-jp font-bold text-primary">お/ご〜いただく</span> &{' '}
        <span className="font-jp font-bold text-primary">〜させていただく</span>.
      </div>

      <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
        {items.map((item) => (
          <div key={item.id} className="space-y-3 p-4 sm:p-5">
            <h3 className="font-display text-sm font-bold text-on-surface sm:text-base">
              {item.titleId}
            </h3>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 dark:border-red-900/60 dark:bg-red-950/30">
                <p className="text-[11px] font-bold text-red-700 dark:text-red-300">
                  Hindari / Kurang Tepat
                </p>
                <p className="mt-0.5 font-jp text-sm font-bold text-red-900 dark:text-red-200">
                  {item.wrongJa}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(item.correctJa.replace(/^○\s*/, '').split('/')[0]);
                }}
                className="m3-tactile flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-emerald-400 dark:border-emerald-900/60 dark:bg-emerald-950/30"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    Bentuk Tepat · Klik dengar
                  </p>
                  <p className="mt-0.5 font-jp text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    {item.correctJa}
                  </p>
                  <p className="font-mono text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    {item.reading}
                  </p>
                </div>
                <Volume2
                  className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                  aria-hidden="true"
                />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-on-surface-variant">
              {item.explanationId}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniDokkaiCard({
  passage,
  savedRecord,
  onComplete,
  onAwardPracticeXp,
}: {
  passage: MiniDokkaiPassage;
  savedRecord?: MasteryScoreRecord;
  onComplete?: (score: number, total: number) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}) {
  const { t } = useLanguage();
  const [showTranslation, setShowTranslation] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const awardedRef = useRef(false);

  const allAnswered = Object.keys(answers).length === passage.questions.length;
  const currentScore = passage.questions.filter(
    (q) => answers[q.id] === q.correctIndex,
  ).length;

  const handleSelect = (qId: string, optIdx: number, correctIdx: number) => {
    if (answers[qId] !== undefined) return;
    const next = { ...answers, [qId]: optIdx };
    setAnswers(next);
    if (optIdx === correctIdx) vibrateSuccess();
    else vibrateError();

    if (
      !awardedRef.current &&
      Object.keys(next).length === passage.questions.length
    ) {
      awardedRef.current = true;
      const correctCount = passage.questions.filter(
        (q) => next[q.id] === q.correctIndex,
      ).length;
      onComplete?.(correctCount, passage.questions.length);
      onAwardPracticeXp?.(15, 'learn');
    }
  };

  return (
    <article className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-on-surface-variant">
            <span className="font-mono font-bold text-primary">
              {passage.level}
            </span>
            <span>
              ·{' '}
              {t(
                `Bacaan ~${passage.readTimeMin} mnt`,
                `~${passage.readTimeMin} min read`,
              )}
            </span>
            {savedRecord && savedRecord.attempts > 0 && (
              <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                · <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {savedRecord.bestScore}/{savedRecord.total}
              </span>
            )}
          </p>
          <h3 className="mt-0.5 font-display text-base font-bold text-on-surface sm:text-lg">
            <span className="font-jp">{passage.titleJa}</span> — {passage.titleId}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              speakJapanese(passage.bodyJa);
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface hover:border-primary/40 hover:text-primary"
          >
            <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{t('Dengar', 'Listen')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setShowTranslation((prev) => !prev);
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface-variant hover:text-on-surface"
          >
            {showTranslation ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {showTranslation
                ? t('Tutup Arti', 'Hide')
                : t('Terjemahan', 'Translate')}
            </span>
          </button>
        </div>
      </div>

      <p className="rounded-xl bg-surface p-4 font-jp text-sm leading-8 text-on-surface sm:text-[15px]">
        {passage.bodyJa}
      </p>

      {showTranslation && (
        <p className="border-t border-outline-variant pt-3 text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
          {passage.translationId}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-outline-variant pt-3 text-xs text-on-surface-variant">
        <span className="font-bold text-on-surface">
          {t('Kosakata kunci:', 'Key vocab:')}
        </span>
        {passage.keyVocab.map((v) => (
          <button
            key={v.ja}
            type="button"
            onClick={() => {
              vibrateTap();
              speakJapanese(v.ja);
            }}
            className="inline-flex items-baseline gap-1 hover:text-primary"
          >
            <span className="font-jp font-bold text-on-surface">{v.ja}</span>
            <span className="font-jp">({v.reading})</span>
            <span>= {v.id}</span>
          </button>
        ))}
      </div>

      <div className="space-y-4 border-t border-outline-variant pt-4">
        {passage.questions.map((q, qIdx) => {
          const picked = answers[q.id];
          const answered = picked !== undefined;
          return (
            <div key={q.id} className="space-y-2.5">
              <div>
                <p className="font-jp text-sm font-bold text-on-surface">
                  <span className="mr-1.5 font-mono text-primary">
                    Q{qIdx + 1}.
                  </span>
                  {q.questionJa}
                </p>
                <p className="text-xs text-on-surface-variant">{q.questionId}</p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isCorrect = optIdx === q.correctIndex;
                  let tone =
                    'border-outline-variant bg-surface text-on-surface hover:border-outline';
                  if (answered && isCorrect) {
                    tone =
                      'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
                  } else if (answered && isPicked && !isCorrect) {
                    tone =
                      'border-red-600 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200';
                  }
                  return (
                    <button
                      key={`${q.id}-${optIdx}`}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelect(q.id, optIdx, q.correctIndex)}
                      className={`m3-tactile flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left font-jp text-xs font-semibold sm:text-sm ${tone}`}
                    >
                      <span>{opt}</span>
                      {answered && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      {answered && isPicked && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  <strong className="text-on-surface">
                    {t('Pembahasan:', 'Note:')}
                  </strong>{' '}
                  {q.explanationId}
                </p>
              )}
            </div>
          );
        })}

        {allAnswered && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-3 text-xs">
            <span className="font-semibold text-on-surface">
              {t('Skor bacaan ini:', 'Score for this passage:')}{' '}
              <strong className="font-mono tabular-nums text-primary">
                {currentScore}/{passage.questions.length}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setAnswers({});
              }}
              className="m3-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-bold text-on-surface hover:border-outline"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('Coba Jawab Lagi', 'Try Again')}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function MiniChoukaiCard({
  dialogue,
  savedRecord,
  onComplete,
  onAwardPracticeXp,
}: {
  dialogue: MiniChoukaiDialogue;
  savedRecord?: MasteryScoreRecord;
  onComplete?: (score: number, total: number) => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}) {
  const { t } = useLanguage();
  const [showScript, setShowScript] = useState(false);
  const [playingLineIdx, setPlayingLineIdx] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const cancelPlaybackRef = useRef(false);
  const awardedRef = useRef(false);

  const allAnswered = Object.keys(answers).length === dialogue.questions.length;
  const currentScore = dialogue.questions.filter(
    (q) => answers[q.id] === q.correctIndex,
  ).length;

  useEffect(() => {
    return () => {
      cancelPlaybackRef.current = true;
    };
  }, []);

  const stopDialogue = useCallback(() => {
    cancelPlaybackRef.current = true;
    stopJapaneseSpeech();
    setPlayingLineIdx(null);
  }, []);

  const playFullDialogue = useCallback(() => {
    vibrateTap();
    if (playingLineIdx !== null) {
      stopDialogue();
      return;
    }
    cancelPlaybackRef.current = false;

    const playNext = (idx: number) => {
      if (cancelPlaybackRef.current || idx >= dialogue.lines.length) {
        setPlayingLineIdx(null);
        return;
      }
      setPlayingLineIdx(idx);
      const ok = speakJapanese(dialogue.lines[idx].ja, {
        onEnd: () => {
          if (cancelPlaybackRef.current) {
            setPlayingLineIdx(null);
            return;
          }
          window.setTimeout(() => playNext(idx + 1), 280);
        },
      });
      if (!ok) {
        setPlayingLineIdx(null);
      }
    };

    playNext(0);
  }, [dialogue.lines, playingLineIdx, stopDialogue]);

  const handleSelect = (qId: string, optIdx: number, correctIdx: number) => {
    if (answers[qId] !== undefined) return;
    const next = { ...answers, [qId]: optIdx };
    setAnswers(next);
    if (optIdx === correctIdx) vibrateSuccess();
    else vibrateError();

    if (
      !awardedRef.current &&
      Object.keys(next).length === dialogue.questions.length
    ) {
      awardedRef.current = true;
      const correctCount = dialogue.questions.filter(
        (q) => next[q.id] === q.correctIndex,
      ).length;
      onComplete?.(correctCount, dialogue.questions.length);
      onAwardPracticeXp?.(15, 'learn');
    }
  };

  return (
    <article className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-on-surface-variant">
            <span className="font-mono font-bold text-primary">
              {dialogue.level}
            </span>
            <span>· {t('Dialog Menyimak', 'Listening Dialogue')} ·</span>
            <span className="font-mono tabular-nums">
              {dialogue.lines.length} {t('baris', 'lines')}
            </span>
            {savedRecord && savedRecord.attempts > 0 && (
              <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                · <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {savedRecord.bestScore}/{savedRecord.total}
              </span>
            )}
          </p>
          <h3 className="mt-0.5 font-display text-base font-bold text-on-surface sm:text-lg">
            <span className="font-jp">{dialogue.titleJa}</span> — {dialogue.titleId}
          </h3>
          <p className="mt-1 text-xs text-on-surface-variant">
            {dialogue.situationId}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={playFullDialogue}
            className={`m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
              playingLineIdx !== null
                ? 'bg-on-surface text-surface'
                : 'bg-primary text-on-primary hover:bg-primary-hover'
            }`}
          >
            {playingLineIdx !== null ? (
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {playingLineIdx !== null
                ? t('Hentikan', 'Stop')
                : t('Putar Dialog', 'Play Dialogue')}
            </span>
          </button>

          <QuickSpeechRateToggle compact />

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setShowScript((prev) => !prev);
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface-variant hover:text-on-surface"
          >
            {showScript ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {showScript
                ? t('Tutup Transkrip', 'Hide Script')
                : t('Transkrip', 'Script')}
            </span>
          </button>
        </div>
      </div>

      {showScript ? (
        <div className="divide-y divide-outline-variant border-t border-outline-variant">
          {dialogue.lines.map((line, idx) => {
            const active = playingLineIdx === idx;
            return (
              <button
                key={`${dialogue.id}-line-${idx}`}
                type="button"
                onClick={() => {
                  vibrateTap();
                  cancelPlaybackRef.current = true;
                  setPlayingLineIdx(idx);
                  speakJapanese(line.ja, {
                    onEnd: () => setPlayingLineIdx(null),
                  });
                }}
                className={`flex w-full items-start justify-between gap-3 py-3 text-left transition-colors ${
                  active
                    ? 'rounded-xl bg-primary-container/45 px-3'
                    : 'hover:bg-surface/60'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] font-bold text-primary">
                    {line.speaker}
                  </p>
                  <p className="font-jp text-sm font-medium text-on-surface">
                    {line.ja}
                  </p>
                  <p className="text-xs text-on-surface-variant">{line.id}</p>
                </div>
                <Volume2
                  className="mt-1 h-4 w-4 shrink-0 text-on-surface-variant"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      ) : (
        <p className="border-t border-outline-variant pt-3 text-xs text-on-surface-variant">
          {t(
            'Dengarkan dialognya dulu, jawab soalnya, lalu buka Transkrip untuk mengecek.',
            'Listen to the dialogue first, answer the questions, then open Script to check.',
          )}
        </p>
      )}

      <div className="space-y-4 border-t border-outline-variant pt-4">
        {dialogue.questions.map((q, qIdx) => {
          const picked = answers[q.id];
          const answered = picked !== undefined;
          return (
            <div key={q.id} className="space-y-2.5">
              <div>
                <p className="font-jp text-sm font-bold text-on-surface">
                  <span className="mr-1.5 font-mono text-primary">
                    Q{qIdx + 1}.
                  </span>
                  {q.questionJa}
                </p>
                <p className="text-xs text-on-surface-variant">{q.questionId}</p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isCorrect = optIdx === q.correctIndex;
                  let tone =
                    'border-outline-variant bg-surface text-on-surface hover:border-outline';
                  if (answered && isCorrect) {
                    tone =
                      'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
                  } else if (answered && isPicked && !isCorrect) {
                    tone =
                      'border-red-600 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200';
                  }
                  return (
                    <button
                      key={`${q.id}-${optIdx}`}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelect(q.id, optIdx, q.correctIndex)}
                      className={`m3-tactile flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left font-jp text-xs font-semibold sm:text-sm ${tone}`}
                    >
                      <span>{opt}</span>
                      {answered && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      {answered && isPicked && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  <strong className="text-on-surface">
                    {t('Pembahasan:', 'Note:')}
                  </strong>{' '}
                  {q.explanationId}
                </p>
              )}
            </div>
          );
        })}

        {allAnswered && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-3 text-xs">
            <span className="font-semibold text-on-surface">
              {t('Skor dialog ini:', 'Score for this dialogue:')}{' '}
              <strong className="font-mono tabular-nums text-primary">
                {currentScore}/{dialogue.questions.length}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setAnswers({});
              }}
              className="m3-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-bold text-on-surface hover:border-outline"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('Coba Jawab Lagi', 'Try Again')}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

interface LevelSlotMeta {
  slot: FondasiSlot;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  quizKey?: string;
}

function getLevelSlots(level: JlptLevel): LevelSlotMeta[] {
  switch (level) {
    case 'N5':
      return [
        {
          slot: 'slot1',
          labelId: 'Perubahan Kata',
          labelEn: 'Basic Conjugation',
          descId: 'Cara mengubah kata kerja & kata sifat ke bentuk sopan (ます), sambung (て), negatif (ない), dan lampau (た).',
          descEn: 'Dictionary, ます, て, ない, and た forms for verbs & adjectives.',
          quizKey: 'legacy:konjugasi',
        },
        {
          slot: 'slot2',
          labelId: 'Partikel Dasar',
          labelEn: 'Basic Particles',
          descId: 'Beda kata sambung inti N5 (は vs が, に vs で, を · へ) dengan cara baca Latin & suara.',
          descEn: 'Core N5 particles (は vs が, に vs で, を · へ) with readings & audio.',
          quizKey: 'N5:partikel',
        },
        {
          slot: 'slot3',
          labelId: 'Satuan Hitung & Waktu',
          labelEn: 'Counters & Time',
          descId: 'Cara menghitung benda, orang, tanggal, jam, dan menit yang wajib dikuasai di N5.',
          descEn: 'Essential Japanese counters, dates, and time readings for N5.',
          quizKey: 'legacy:counter',
        },
        {
          slot: 'mini-practice',
          labelId: 'Baca & Dengar',
          labelEn: 'Reading & Listening',
          descId: 'Latihan bacaan (Dokkai) & dialog singkat (Choukai) 3 menit khusus N5.',
          descEn: 'Quick 3-minute reading & listening drills for JLPT N5.',
        },
      ];
    case 'N4':
      return [
        {
          slot: 'slot1',
          labelId: 'Perubahan Kata Lanjutan',
          labelEn: 'Advanced Forms',
          descId: 'Lengkap 9 perubahan kata kerja termasuk bentuk "bisa" (可能), ajakan (意向), pasif (受身), dan menyuruh (使役).',
          descEn: 'All 9 forms including Potential, Volitional, Passive, and Causative.',
          quizKey: 'N4:konjugasi',
        },
        {
          slot: 'slot2',
          labelId: 'Partikel & Penghubung',
          labelEn: 'N4 Connectors',
          descId: 'Beda まで vs までに, だけ vs しか, ので vs のに, serta memberi & menerima (あげる・くれる・もらう).',
          descEn: 'Key N4 distinctions: まで/までに, だけ/しか, ので/のに, and giving/receiving.',
          quizKey: 'N4:partikel',
        },
        {
          slot: 'slot3',
          labelId: 'Bahasa Sopan (Keigo)',
          labelEn: 'Basic Keigo',
          descId: 'Cara bicara sopan, menghormati lawan bicara (Sonkeigo), dan merendah (Kenjougo) dengan suara.',
          descEn: 'Core Teineigo, Sonkeigo, and Kenjougo verb conversions with audio.',
          quizKey: 'legacy:keigo',
        },
        {
          slot: 'mini-practice',
          labelId: 'Baca & Dengar',
          labelEn: 'Reading & Listening',
          descId: 'Latihan bacaan (Dokkai) & dialog singkat (Choukai) 3 menit khusus N4.',
          descEn: 'Quick 3-minute reading & listening drills for JLPT N4.',
        },
      ];
    case 'N3':
      return [
        {
          slot: 'slot1',
          labelId: 'Kata Kerja Berpasangan',
          labelEn: 'Transitive Pairs',
          descId: 'Beda kata kerja terjadi sendiri (が) vs dilakukan orang (を) (Jidou/Tadoushi) plus bentuk disuruh.',
          descEn: 'Essential N3 intransitive vs transitive verb pairs and causative-passive.',
          quizKey: 'N3:verb',
        },
        {
          slot: 'slot2',
          labelId: 'Penghubung Mirip',
          labelEn: 'Compound Particles',
          descId: 'Penghubung N3 yang sering tertukar: について/に対して, によって/にとって, おかげで/せいで.',
          descEn: 'Most tested N3 compound particles and contrast pairs.',
          quizKey: 'N3:partikel',
        },
        {
          slot: 'slot3',
          labelId: 'Bahasa Sopan Kerja',
          labelEn: 'Workplace Keigo',
          descId: 'Ungkapan sopan yang sering dipakai di kantor Jepang dan kesalahan yang perlu dihindari.',
          descEn: 'Active workplace Keigo patterns and double-Keigo pitfalls to avoid.',
          quizKey: 'N3:keigo',
        },
        {
          slot: 'mini-practice',
          labelId: 'Baca & Dengar',
          labelEn: 'Reading & Listening',
          descId: 'Latihan bacaan (Dokkai) & dialog singkat (Choukai) 3 menit khusus N3.',
          descEn: 'Quick 3-minute reading & listening drills for JLPT N3.',
        },
      ];
    case 'N2':
      return [
        {
          slot: 'slot1',
          labelId: 'Kata Kerja Gabungan',
          labelEn: 'Compound Verbs',
          descId: 'Akhiran kata kerja gabungan kunci N2 (〜出す・〜切る・〜抜く・〜かける・〜直す・〜合う) dalam kalimat nyata.',
          descEn: 'Key N2 compound verb suffixes with real spoken & written examples.',
          quizKey: 'N2:compound',
        },
        {
          slot: 'slot2',
          labelId: 'Beda Nuansa Penghubung',
          labelEn: 'N2 Nuances',
          descId: 'Pembedaan tajam につれて/に伴って, をめぐって/をもとに, trio わけ, dan にもかかわらず/ものの.',
          descEn: 'High-frequency N2 connector contrasts and わけ nuances.',
          quizKey: 'N2:connector',
        },
        {
          slot: 'slot3',
          labelId: 'Bahasa Tulis & Bisnis',
          labelEn: 'Written & Business',
          descId: 'Bentuk tulis resmi (〜ず, 〜ざるを得ない, 〜かねる) dan ungkapan bisnis N2.',
          descEn: 'Formal written structures and business expressions for JLPT N2.',
          quizKey: 'N2:written',
        },
        {
          slot: 'mini-practice',
          labelId: 'Baca & Dengar',
          labelEn: 'Reading & Listening',
          descId: 'Latihan bacaan (Dokkai) & dialog singkat (Choukai) 3 menit khusus N2.',
          descEn: 'Quick 3-minute reading & listening drills for JLPT N2.',
        },
      ];
    case 'N1':
      return [
        {
          slot: 'slot1',
          labelId: 'Bentuk Klasik & Sastra',
          labelEn: 'Classical Forms',
          descId: 'Struktur klasik yang sering muncul di teks N1 (〜べからず・〜まい・〜んばかり・〜ごとし・〜たりとも).',
          descEn: 'Classical & literary grammar forms frequently tested in JLPT N1.',
          quizKey: 'N1:classical',
        },
        {
          slot: 'slot2',
          labelId: 'Pembeda Nuansa N1',
          labelEn: 'N1 Contrasts',
          descId: 'Perbandingan halus をよそに/をものともせず, にとどまらず/はおろか, に即して/に照らして.',
          descEn: 'Precision N1 contrast and condition distinctions.',
          quizKey: 'N1:contrast',
        },
        {
          slot: 'slot3',
          labelId: 'Bahasa Sopan Resmi',
          labelEn: 'Executive Keigo',
          descId: 'Ungkapan Keigo tingkat tinggi untuk surat resmi, pidato, dan dokumen bisnis Jepang.',
          descEn: 'Executive Keigo expressions for official correspondence and speeches.',
          quizKey: 'N1:keigo',
        },
        {
          slot: 'mini-practice',
          labelId: 'Baca & Dengar',
          labelEn: 'Reading & Listening',
          descId: 'Latihan bacaan (Dokkai) & dialog singkat (Choukai) 3 menit khusus N1.',
          descEn: 'Quick 3-minute reading & listening drills for JLPT N1.',
        },
      ];
  }
}

export function FondasiSection({
  selectedLevel,
  onAwardPracticeXp,
}: FondasiSectionProps) {
  const { t } = useLanguage();
  const [activeSlot, setActiveSlot] = useState<FondasiSlot>('slot1');
  const [subMode, setSubMode] = useState<'guide' | 'quiz'>('guide');
  const [showAdvancedFormsInN5, setShowAdvancedFormsInN5] = useState(false);
  const [selectedVerbId, setSelectedVerbId] = useState<string>(
    CONJUGATION_ENTRIES[0].id,
  );
  const [selectedCounterGroupId, setSelectedCounterGroupId] = useState<string>(
    COUNTER_GROUPS[0].id,
  );
  const [miniKind, setMiniKind] = useState<'dokkai' | 'choukai'>('dokkai');
  const [progress, setProgress] = useState<FoundationsProgressStore>(() =>
    loadFoundationsProgress(),
  );

  useEffect(() => subscribeFoundationsProgress(setProgress), []);

  // Reset subMode cleanly when switching JLPT level
  useEffect(() => {
    stopJapaneseSpeech();
    setSubMode('guide');
  }, [selectedLevel]);

  const levelSlots = useMemo(
    () => getLevelSlots(selectedLevel),
    [selectedLevel],
  );
  const activeSlotMeta =
    levelSlots.find((s) => s.slot === activeSlot) ?? levelSlots[0];

  const getQuizRecord = useCallback(
    (quizKey: string | undefined): MasteryScoreRecord | undefined => {
      if (!quizKey) return undefined;
      if (quizKey === 'legacy:konjugasi') return progress.fondasi.quizzes.konjugasi;
      if (quizKey === 'legacy:counter') return progress.fondasi.quizzes.counter;
      if (quizKey === 'legacy:keigo') return progress.fondasi.quizzes.keigo;
      return progress.fondasi.levelQuizzes?.[quizKey];
    },
    [progress],
  );

  const saveQuizRecord = useCallback(
    (quizKey: string, score: number, total: number) => {
      if (quizKey === 'legacy:konjugasi') {
        recordFondasiQuizResult('konjugasi', score, total);
      } else if (quizKey === 'legacy:counter') {
        recordFondasiQuizResult('counter', score, total);
      } else if (quizKey === 'legacy:keigo') {
        recordFondasiQuizResult('keigo', score, total);
      } else {
        recordFondasiLevelQuizResult(quizKey, score, total);
      }
    },
    [],
  );

  const levelDokkai = useMemo(
    () => MINI_DOKKAI_PASSAGES.filter((p) => p.level === selectedLevel),
    [selectedLevel],
  );
  const levelChoukai = useMemo(
    () => MINI_CHOUKAI_DIALOGUES.filter((d) => d.level === selectedLevel),
    [selectedLevel],
  );

  const levelMasteredDrills = useMemo(
    () =>
      levelSlots.filter(
        (s) => s.quizKey && isScoreMastered(getQuizRecord(s.quizKey)),
      ).length,
    [levelSlots, getQuizRecord],
  );
  const levelCompletedDokkai = useMemo(
    () =>
      levelDokkai.filter((p) => (progress.fondasi.dokkai[p.id]?.attempts ?? 0) > 0)
        .length,
    [levelDokkai, progress.fondasi.dokkai],
  );
  const levelCompletedChoukai = useMemo(
    () =>
      levelChoukai.filter(
        (d) => (progress.fondasi.choukai[d.id]?.attempts ?? 0) > 0,
      ).length,
    [levelChoukai, progress.fondasi.choukai],
  );

  const isSlotMastered = (meta: LevelSlotMeta) => {
    if (meta.slot === 'mini-practice') {
      return (
        levelDokkai.length > 0 &&
        levelCompletedDokkai >= levelDokkai.length &&
        levelChoukai.length > 0 &&
        levelCompletedChoukai >= levelChoukai.length
      );
    }
    return isScoreMastered(getQuizRecord(meta.quizKey));
  };

  // N5 / N4 conjugation helpers
  const verbEntries = useMemo(
    () =>
      CONJUGATION_ENTRIES.filter(
        (item) => item.group !== 'i-adj' && item.group !== 'na-adj',
      ),
    [],
  );
  const adjEntries = useMemo(
    () =>
      CONJUGATION_ENTRIES.filter(
        (item) => item.group === 'i-adj' || item.group === 'na-adj',
      ),
    [],
  );
  const selectedVerb = useMemo(
    () =>
      CONJUGATION_ENTRIES.find((item) => item.id === selectedVerbId) ??
      CONJUGATION_ENTRIES[0],
    [selectedVerbId],
  );
  const activeCounterGroup = useMemo(
    () =>
      COUNTER_GROUPS.find((g) => g.id === selectedCounterGroupId) ??
      COUNTER_GROUPS[0],
    [selectedCounterGroupId],
  );

  const n5ParticleGroups = useMemo(
    () =>
      PARTICLE_COMPARISON_GROUPS.filter((g) =>
        ['wa-vs-ga', 'ni-vs-de', 'o-vs-e'].includes(g.id),
      ),
    [],
  );
  const n4ParticleGroups = useMemo(
    () => [
      ...PARTICLE_COMPARISON_GROUPS.filter((g) =>
        ['kara-made', 'dake-shika', 'node-noni'].includes(g.id),
      ),
      ...N4_EXTRA_PARTICLE_GROUPS,
    ],
    [],
  );

  const isAdjective =
    selectedVerb.group === 'i-adj' || selectedVerb.group === 'na-adj';

  const allConjugationRows = [
    {
      key: 'dictionary' as const,
      tier: 'N5' as const,
      label: t('Bentuk Kamus · 辞書形', 'Dictionary · 辞書形'),
      value: selectedVerb.forms.dictionary,
      reading: selectedVerb.formReadings?.dictionary,
    },
    {
      key: 'polite' as const,
      tier: 'N5' as const,
      label: t('Sopan · ます形', 'Polite · ます形'),
      value: selectedVerb.forms.polite,
      reading: selectedVerb.formReadings?.polite,
    },
    {
      key: 'teForm' as const,
      tier: 'N5' as const,
      label: t('Sambung · て形', 'Te-form · て形'),
      value: selectedVerb.forms.teForm,
      reading: selectedVerb.formReadings?.teForm,
    },
    {
      key: 'naiForm' as const,
      tier: 'N5' as const,
      label: t('Negatif · ない形', 'Negative · ない形'),
      value: selectedVerb.forms.naiForm,
      reading: selectedVerb.formReadings?.naiForm,
    },
    {
      key: 'taForm' as const,
      tier: 'N5' as const,
      label: t('Lampau · た形', 'Past · た形'),
      value: selectedVerb.forms.taForm,
      reading: selectedVerb.formReadings?.taForm,
    },
    {
      key: 'potential' as const,
      tier: 'N4' as const,
      label: isAdjective
        ? t('Lampau Negatif', 'Past Negative')
        : t('Bisa · 可能形', 'Potential · 可能形'),
      value: selectedVerb.forms.potential,
      reading: selectedVerb.formReadings?.potential,
    },
    {
      key: 'volitional' as const,
      tier: 'N4' as const,
      label: isAdjective
        ? t('Kata Keterangan', 'Adverbial')
        : t('Ajakan · 意向形', 'Volitional · 意向形'),
      value: selectedVerb.forms.volitional,
      reading: selectedVerb.formReadings?.volitional,
    },
    {
      key: 'passive' as const,
      tier: 'N4' as const,
      label: isAdjective
        ? t('Menjadi (〜なる)', 'Become (〜なる)')
        : t('Pasif · 受身形', 'Passive · 受身形'),
      value: selectedVerb.forms.passive,
      reading: selectedVerb.formReadings?.passive,
    },
    {
      key: 'causative' as const,
      tier: 'N4' as const,
      label: isAdjective
        ? t('Pengandaian (Jika)', 'Conditional (If)')
        : t('Menyuruh · 使役形', 'Causative · 使役形'),
      value: selectedVerb.forms.causative,
      reading: selectedVerb.formReadings?.causative,
    },
  ];

  const visibleConjugationRows =
    selectedLevel === 'N5' && !showAdvancedFormsInN5
      ? allConjugationRows.filter((row) => row.tier === 'N5')
      : allConjugationRows;

  const renderConjugationGuide = () => (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
      <aside className="rounded-2xl border border-outline-variant bg-surface-container-low p-3 lg:col-span-4">
        {/* Mobile compact strip */}
        <div className="space-y-2 lg:hidden">
          <p className="px-1 text-[11px] font-bold text-on-surface-variant">
            {t('Pilih Kata Contoh (12 Pola)', 'Choose Sample Word (12 Patterns)')}
          </p>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
            {CONJUGATION_ENTRIES.map((item) => {
              const active = item.id === selectedVerb.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setSelectedVerbId(item.id);
                  }}
                  className={`m3-tactile inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-left transition-colors ${
                    active
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant bg-surface text-on-surface'
                  }`}
                >
                  <span className="font-jp text-sm font-bold">{item.word}</span>
                  <span
                    className={`text-[11px] ${
                      active ? 'text-on-primary/85' : 'text-on-surface-variant'
                    }`}
                  >
                    {item.meaningId.replace(/\s*\(.*?\)/g, '')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop grouped selector */}
        <div className="hidden space-y-3 lg:block">
          <div>
            <p className="px-2 pb-1.5 text-[11px] font-bold text-on-surface-variant">
              {t('Kata Kerja (Grup 1–3)', 'Verbs (Group 1–3)')}
            </p>
            <div className="divide-y divide-outline-variant/60">
              {verbEntries.map((item) => {
                const active = item.id === selectedVerb.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setSelectedVerbId(item.id);
                    }}
                    className={`m3-tactile flex min-h-[46px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'bg-primary-container/75 text-on-surface'
                        : 'text-on-surface hover:bg-surface'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-jp text-sm font-bold">
                        {item.word}
                      </span>
                      <span className="ml-2 text-xs text-on-surface-variant">
                        {item.meaningId}
                      </span>
                    </div>
                    <span className="shrink-0 font-jp text-[11px] text-on-surface-variant">
                      {item.reading}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-outline-variant pt-3">
            <p className="px-2 pb-1.5 text-[11px] font-bold text-on-surface-variant">
              {t('Kata Sifat (い & な)', 'Adjectives (い & な)')}
            </p>
            <div className="divide-y divide-outline-variant/60">
              {adjEntries.map((item) => {
                const active = item.id === selectedVerb.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setSelectedVerbId(item.id);
                    }}
                    className={`m3-tactile flex min-h-[46px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'bg-primary-container/75 text-on-surface'
                        : 'text-on-surface hover:bg-surface'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-jp text-sm font-bold">
                        {item.word}
                      </span>
                      <span className="ml-2 text-xs text-on-surface-variant">
                        {item.meaningId}
                      </span>
                    </div>
                    <span className="shrink-0 font-jp text-[11px] text-on-surface-variant">
                      {item.reading}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6 lg:col-span-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant pb-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-primary">
              {selectedVerb.groupLabel}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h3 className="font-jp text-2xl font-extrabold text-on-surface sm:text-3xl">
                {selectedVerb.word}
              </h3>
              <span className="font-jp text-sm font-medium text-on-surface-variant">
                {selectedVerb.reading}
              </span>
              <span className="text-sm font-semibold text-on-surface-variant">
                · {selectedVerb.meaningId}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              speakJapanese(
                `${selectedVerb.forms.dictionary}、${selectedVerb.forms.polite}、${selectedVerb.forms.teForm}`,
              );
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>{t('Dengar 3 Bentuk Utama', 'Play Main Forms')}</span>
          </button>
        </div>

        <p className="rounded-xl bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-on-surface-variant">
          <strong className="text-on-surface">
            {t('Aturan kunci:', 'Key rule:')}
          </strong>{' '}
          {selectedVerb.ruleNoteId}
        </p>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {visibleConjugationRows.map((row) => (
            <button
              key={row.key}
              type="button"
              onClick={() => {
                vibrateTap();
                speakJapanese(cleanSpeechPhrase(row.value));
              }}
              className="m3-tactile group flex min-h-[76px] flex-col justify-between rounded-xl border border-outline-variant bg-surface p-3 text-left transition-colors hover:border-primary/50"
            >
              <div className="flex w-full items-start justify-between gap-1.5">
                <span className="text-[11px] font-medium leading-tight text-on-surface-variant">
                  {row.label}
                </span>
                <Volume2
                  className="h-3.5 w-3.5 shrink-0 text-on-surface-variant/70 transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-1.5">
                <p className="font-jp text-base font-bold leading-snug text-on-surface">
                  {row.value}
                </p>
                {row.reading && row.reading !== row.value && (
                  <p className="font-jp text-[11px] text-on-surface-variant">
                    {row.reading}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>

        {selectedLevel === 'N5' && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowAdvancedFormsInN5((prev) => !prev);
              }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {showAdvancedFormsInN5
                ? t(
                    'Sembunyikan 4 bentuk lanjutan (N4)',
                    'Hide 4 advanced (N4) forms',
                  )
                : t(
                    'Lihat juga 4 bentuk lanjutan (Bisa · Ajakan · Pasif · Menyuruh)',
                    'Also preview 4 N4 forms (Potential · Passive · Causative)',
                  )}
            </button>
          </div>
        )}
      </section>
    </div>
  );

  const renderCountersGuide = () => (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label={t('Kategori Counter Jepang', 'Japanese Counter Categories')}
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
      >
        {COUNTER_GROUPS.map((group) => {
          const active = group.id === activeCounterGroup.id;
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setSelectedCounterGroupId(group.id);
              }}
              className={`m3-tactile min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 font-jp text-xs font-bold transition-colors ${
                active
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-outline'
              }`}
            >
              {group.shortTab}
            </button>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
        <div className="space-y-1 border-b border-outline-variant p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-bold text-on-surface sm:text-lg">
              {activeCounterGroup.title}
            </h3>
            <span className="font-jp text-xs font-semibold text-primary">
              {t('Kata tanya:', 'Question:')} {activeCounterGroup.questionWord}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-on-surface-variant">
            {activeCounterGroup.usageId}
          </p>
          {activeCounterGroup.allSpecialNote && (
            <p className="pt-0.5 text-xs font-medium text-on-surface">
              {activeCounterGroup.allSpecialNote}
            </p>
          )}
        </div>

        {activeCounterGroup.kind === 'reference' ? (
          <div className="divide-y divide-outline-variant">
            {activeCounterGroup.entries.map((entry) => (
              <button
                key={`${activeCounterGroup.id}-${entry.num}`}
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(
                    entry.speechText ?? cleanSpeechPhrase(entry.kanji),
                  );
                }}
                className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface sm:px-5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-jp text-base font-bold text-on-surface">
                      {entry.kanji}
                    </span>
                    <span className="text-xs font-semibold text-primary">
                      · {entry.num}
                    </span>
                  </div>
                  <p className="font-jp text-xs leading-relaxed text-on-surface-variant">
                    {entry.reading}
                  </p>
                </div>
                <Volume2
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 divide-y divide-outline-variant sm:grid-cols-2 sm:divide-y-0">
            {activeCounterGroup.entries.map((entry, idx) => {
              const showSpecialTag =
                !activeCounterGroup.allSpecialNote && entry.irregular;
              return (
                <button
                  key={`${activeCounterGroup.id}-${entry.num}`}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    speakJapanese(
                      entry.speechText ?? cleanSpeechPhrase(entry.kanji),
                    );
                  }}
                  className={`flex min-h-[52px] w-full items-center justify-between gap-3 border-outline-variant px-4 py-2.5 text-left transition-colors hover:bg-surface sm:border-b sm:px-5 ${
                    idx % 2 === 0 ? 'sm:border-r' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-14 shrink-0 font-mono text-xs font-bold tabular-nums text-on-surface-variant">
                      {entry.num}
                    </span>
                    <span className="font-jp text-base font-bold text-on-surface">
                      {entry.kanji}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <span
                      className={`font-jp text-sm font-semibold ${
                        showSpecialTag
                          ? 'text-primary'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {entry.reading}
                    </span>
                    {showSpecialTag && (
                      <span className="text-[11px] font-semibold text-primary">
                        · khusus
                      </span>
                    )}
                    <Volume2
                      className="h-4 w-4 shrink-0 text-on-surface-variant"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  const renderBasicKeigoGuide = () => (
    <div className="space-y-4">
      <section className="grid grid-cols-1 divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="font-display text-sm font-bold text-on-surface">
            1. Teineigo (丁寧語)
          </p>
          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
            Bahasa sopan standar (<span className="font-jp">です・ます</span>). Aman dipakai ke siapa saja.
          </p>
        </div>
        <div className="p-4">
          <p className="font-display text-sm font-bold text-primary">
            2. Sonkeigo (尊敬語)
          </p>
          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
            Meninggikan tindakan <strong>lawan bicara / atasan / tamu</strong>. Pola umum:{' '}
            <span className="font-jp">お〜になる</span>.
          </p>
        </div>
        <div className="p-4">
          <p className="font-display text-sm font-bold text-on-surface">
            3. Kenjougo (謙譲語)
          </p>
          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
            Merendahkan tindakan <strong>diri sendiri / tim kita</strong> demi menghormati lawan. Pola umum:{' '}
            <span className="font-jp">お〜する</span>.
          </p>
        </div>
      </section>

      <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
        {KEIGO_TABLE.map((row) => (
          <div key={row.id} className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold capitalize text-on-surface sm:text-base">
                {row.meaningId}
              </h3>
              <span className="font-jp text-xs text-on-surface-variant">
                {row.plain} → {row.teineigo}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(cleanSpeechPhrase(row.sonkeigo));
                }}
                className="m3-tactile flex min-h-[54px] items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-primary">
                    Sonkeigo · Tindakan Lawan
                  </p>
                  <p className="mt-0.5 font-jp text-sm font-bold text-on-surface">
                    {row.sonkeigo}
                  </p>
                </div>
                <Volume2
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(cleanSpeechPhrase(row.kenjougo));
                }}
                className="m3-tactile flex min-h-[54px] items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-on-surface-variant">
                    Kenjougo · Tindakan Sendiri
                  </p>
                  <p className="mt-0.5 font-jp text-sm font-bold text-on-surface">
                    {row.kenjougo}
                  </p>
                </div>
                <Volume2
                  className="h-4 w-4 shrink-0 text-on-surface-variant"
                  aria-hidden="true"
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                speakJapanese(row.exampleJa);
              }}
              className="m3-tactile flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-outline-variant/80 bg-surface/60 px-3.5 py-2 text-left transition-colors hover:bg-surface"
            >
              <div className="min-w-0">
                <p className="font-jp text-xs font-bold text-on-surface sm:text-sm">
                  {row.exampleJa}
                </p>
                <p className="text-[11px] text-on-surface-variant">
                  {row.exampleId}
                </p>
              </div>
              <Volume2
                className="h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  // Resolve guide & quiz content cleanly by (selectedLevel, activeSlot)
  const renderSlotBody = () => {
    if (activeSlot === 'mini-practice') {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-on-surface">
              {t(`Latihan Singkat JLPT ${selectedLevel}`, `JLPT ${selectedLevel} Mini Practice`)}
            </p>
            <div className="inline-grid grid-cols-2 gap-1 rounded-xl bg-surface-container p-1">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  stopJapaneseSpeech();
                  setMiniKind('dokkai');
                }}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors ${
                  miniKind === 'dokkai'
                    ? 'bg-surface-container-low text-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dokkai ({levelDokkai.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  stopJapaneseSpeech();
                  setMiniKind('choukai');
                }}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors ${
                  miniKind === 'choukai'
                    ? 'bg-surface-container-low text-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Choukai ({levelChoukai.length})</span>
              </button>
            </div>
          </div>

          {miniKind === 'dokkai' ? (
            <div className="space-y-4">
              {levelDokkai.map((passage) => (
                <MiniDokkaiCard
                  key={passage.id}
                  passage={passage}
                  savedRecord={progress.fondasi.dokkai[passage.id]}
                  onComplete={(score, total) =>
                    recordMiniPracticeResult('dokkai', passage.id, score, total)
                  }
                  onAwardPracticeXp={onAwardPracticeXp}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {levelChoukai.map((dialogue) => (
                <MiniChoukaiCard
                  key={dialogue.id}
                  dialogue={dialogue}
                  savedRecord={progress.fondasi.choukai[dialogue.id]}
                  onComplete={(score, total) =>
                    recordMiniPracticeResult(
                      'choukai',
                      dialogue.id,
                      score,
                      total,
                    )
                  }
                  onAwardPracticeXp={onAwardPracticeXp}
                />
              ))}
            </div>
          )}
        </div>
      );
    }

    const quizKey = activeSlotMeta.quizKey!;

    // N5
    if (selectedLevel === 'N5') {
      if (activeSlot === 'slot1') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Konjugasi Dasar N5', 'N5 Basic Conjugation Drill')}
            items={CONJUGATION_QUIZ.slice(0, 6)}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          renderConjugationGuide()
        );
      }
      if (activeSlot === 'slot2') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Partikel Dasar N5', 'N5 Basic Particles Drill')}
            items={N5_PARTICLE_QUIZ}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <ComparisonGroupList groups={n5ParticleGroups} />
        );
      }
      return subMode === 'quiz' ? (
        <InlineFoundationQuiz
          title={t('Latihan Counter & Tanggal N5', 'N5 Counters & Dates Drill')}
          items={COUNTER_QUIZ}
          bestRecord={getQuizRecord(quizKey)}
          onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      ) : (
        renderCountersGuide()
      );
    }

    // N4
    if (selectedLevel === 'N4') {
      if (activeSlot === 'slot1') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Konjugasi Lanjutan N4', 'N4 Conjugation Drill')}
            items={CONJUGATION_QUIZ}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          renderConjugationGuide()
        );
      }
      if (activeSlot === 'slot2') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Penghubung & Partikel N4', 'N4 Connectors Drill')}
            items={N4_PARTICLE_QUIZ}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <ComparisonGroupList groups={n4ParticleGroups} />
        );
      }
      return subMode === 'quiz' ? (
        <InlineFoundationQuiz
          title={t('Latihan Keigo Dasar N4', 'N4 Basic Keigo Drill')}
          items={KEIGO_QUIZ}
          bestRecord={getQuizRecord(quizKey)}
          onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      ) : (
        renderBasicKeigoGuide()
      );
    }

    // N3
    if (selectedLevel === 'N3') {
      if (activeSlot === 'slot1') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Jidou · Tadoushi & Pasif N3', 'N3 Verb Pairs & Voice Drill')}
            items={N3_VERB_QUIZ}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <TransitivePairsView pairs={N3_TRANSITIVE_PAIRS} />
        );
      }
      if (activeSlot === 'slot2') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Partikel Majemuk N3', 'N3 Compound Particles Drill')}
            items={N3_PARTICLE_QUIZ}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <ComparisonGroupList groups={N3_PARTICLE_GROUPS} />
        );
      }
      return subMode === 'quiz' ? (
        <InlineFoundationQuiz
          title={t('Latihan Keigo Kerja N3', 'N3 Workplace Keigo Drill')}
          items={N3_KEIGO_QUIZ}
          bestRecord={getQuizRecord(quizKey)}
          onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      ) : (
        <KeigoPitfallsView items={N3_KEIGO_PITFALLS} />
      );
    }

    // N2
    if (selectedLevel === 'N2') {
      if (activeSlot === 'slot1') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Kata Kerja Majemuk N2', 'N2 Compound Verbs Drill')}
            items={N2_COMPOUND_QUIZ}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <PatternDeckView entries={N2_COMPOUND_VERBS} />
        );
      }
      if (activeSlot === 'slot2') {
        return subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Nuansa Penghubung N2', 'N2 Connector Nuances Drill')}
            items={N2_CONNECTOR_QUIZ}
            bestRecord={getQuizRecord(quizKey)}
            onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <ComparisonGroupList groups={N2_CONNECTOR_GROUPS} />
        );
      }
      return subMode === 'quiz' ? (
        <InlineFoundationQuiz
          title={t('Latihan Bahasa Tulis & Bisnis N2', 'N2 Written & Business Drill')}
          items={N2_WRITTEN_QUIZ}
          bestRecord={getQuizRecord(quizKey)}
          onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      ) : (
        <PatternDeckView entries={N2_WRITTEN_PATTERNS} />
      );
    }

    // N1
    if (activeSlot === 'slot1') {
      return subMode === 'quiz' ? (
        <InlineFoundationQuiz
          title={t('Latihan Bentuk Klasik & Sastra N1', 'N1 Classical Forms Drill')}
          items={N1_CLASSICAL_QUIZ}
          bestRecord={getQuizRecord(quizKey)}
          onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      ) : (
        <PatternDeckView entries={N1_CLASSICAL_PATTERNS} />
      );
    }
    if (activeSlot === 'slot2') {
      return subMode === 'quiz' ? (
        <InlineFoundationQuiz
          title={t('Latihan Nuansa Kontras N1', 'N1 Contrast Nuances Drill')}
          items={N1_CONTRAST_QUIZ}
          bestRecord={getQuizRecord(quizKey)}
          onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      ) : (
        <ComparisonGroupList groups={N1_CONTRAST_GROUPS} />
      );
    }
    return subMode === 'quiz' ? (
      <InlineFoundationQuiz
        title={t('Latihan Keigo Resmi N1', 'N1 Executive Keigo Drill')}
        items={N1_FORMAL_KEIGO_QUIZ}
        bestRecord={getQuizRecord(quizKey)}
        onComplete={(score, total) => saveQuizRecord(quizKey, score, total)}
        onAwardPracticeXp={onAwardPracticeXp}
      />
    ) : (
      <PatternDeckView entries={N1_FORMAL_KEIGO} />
    );
  };

  return (
    <div className="space-y-4">
      {/* Row 1: Level-Specific Fondasi Topic Tabs */}
      <div
        role="tablist"
        aria-label={t(
          `Topik Fondasi JLPT ${selectedLevel}`,
          `JLPT ${selectedLevel} Foundation Topics`,
        )}
        className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-surface-container p-1"
      >
        {levelSlots.map((meta) => {
          const active = activeSlot === meta.slot;
          const mastered = isSlotMastered(meta);
          return (
            <button
              key={`${selectedLevel}-${meta.slot}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setActiveSlot(meta.slot);
                setSubMode('guide');
              }}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {mastered && (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              <span>{t(meta.labelId, meta.labelEn)}</span>
            </button>
          );
        })}
      </div>

      {/* Row 2: Unified Slim Action & Level Progress Bar */}
      <div className="flex flex-col gap-3 border-b border-outline-variant pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs leading-relaxed text-on-surface-variant">
            {t(activeSlotMeta.descId, activeSlotMeta.descEn)}
          </p>
          <p className="text-[11px] text-on-surface-variant">
            {t(`Progres ${selectedLevel}:`, `${selectedLevel} Progress:`)}{' '}
            <span className="font-mono font-bold tabular-nums text-on-surface">
              {levelMasteredDrills}/3
            </span>{' '}
            {t('latihan dikuasai', 'drills mastered')} ·{' '}
            <span className="font-mono tabular-nums">
              {t('Bacaan', 'Reading')} {levelCompletedDokkai}/{levelDokkai.length}
            </span>{' '}
            ·{' '}
            <span className="font-mono tabular-nums">
              {t('Mendengar', 'Listening')} {levelCompletedChoukai}/{levelChoukai.length}
            </span>
          </p>
        </div>

        {activeSlot !== 'mini-practice' && (
          <div className="grid w-full grid-cols-2 gap-1 rounded-xl bg-surface-container p-1 sm:inline-grid sm:w-auto sm:shrink-0">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setSubMode('guide');
              }}
              className={`min-h-[38px] whitespace-nowrap rounded-lg px-3.5 text-xs font-bold transition-colors ${
                subMode === 'guide'
                  ? 'bg-surface-container-low text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('Panduan', 'Guide')}
            </button>
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setSubMode('quiz');
              }}
              className={`min-h-[38px] whitespace-nowrap rounded-lg px-3.5 text-xs font-bold transition-colors ${
                subMode === 'quiz'
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('Latihan', 'Drill')}
            </button>
          </div>
        )}
      </div>

      {/* Active Level-Specific Content */}
      {renderSlotBody()}
    </div>
  );
}
