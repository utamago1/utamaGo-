import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  PenTool,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  ALL_KANA_ENTRIES,
  KANA_DAKUTEN_ROWS,
  KANA_SEION_ROWS,
  KANA_SPECIAL_RULES,
  KANA_YOUON_ROWS,
  type KanaCharEntry,
  type KanaRowSpec,
  type KanaScript,
} from '../data/kanaCompleteData';
import { useLanguage } from '../i18n/LanguageContext';
import {
  countStudiedKanaForScript,
  isScoreMastered,
  loadFoundationsProgress,
  makeKanaStudiedKey,
  recordKanaCharStudied,
  recordKanaQuizResult,
  subscribeFoundationsProgress,
  type FoundationsProgressStore,
} from '../utils/foundationsProgress';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import { speakJapanese } from '../utils/japaneseSpeech';

type KanaSubView = 'seion' | 'dakuten' | 'youon' | 'rules' | 'quiz';

interface KanaQuizQuestion {
  target: KanaCharEntry;
  options: KanaCharEntry[];
}

interface KanaSectionProps {
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
  onOpenKanaWriting?: (mode: KanaScript) => void;
}

function buildKanaQuizBatch(
  pool: KanaCharEntry[],
  count = 10,
): KanaQuizQuestion[] {
  const uniqueByRomaji = new Map<string, KanaCharEntry>();
  for (const item of pool) {
    if (!uniqueByRomaji.has(item.romaji)) {
      uniqueByRomaji.set(item.romaji, item);
    }
  }
  const usable = Array.from(uniqueByRomaji.values());
  const shuffled = [...usable].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, Math.min(count, shuffled.length));

  return selected.map((target) => {
    const distractors = usable
      .filter((c) => c.romaji !== target.romaji)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);
    return { target, options };
  });
}

export function KanaSection({
  onAwardPracticeXp,
  onOpenKanaWriting,
}: KanaSectionProps) {
  const { t } = useLanguage();
  const [script, setScript] = useState<KanaScript>('hiragana');
  const [view, setView] = useState<KanaSubView>('seion');
  const [selectedChar, setSelectedChar] = useState<KanaCharEntry>(
    ALL_KANA_ENTRIES[0],
  );

  const [progress, setProgress] = useState<FoundationsProgressStore>(() =>
    loadFoundationsProgress(),
  );

  useEffect(() => subscribeFoundationsProgress(setProgress), []);

  const studiedKeySet = useMemo(
    () => new Set(progress.kana.studiedKeys),
    [progress.kana.studiedKeys],
  );
  const studiedCountForScript = useMemo(
    () => countStudiedKanaForScript(progress, script),
    [progress, script],
  );
  const scriptQuizRecord = progress.kana[script];
  const scriptMastered = isScoreMastered(scriptQuizRecord);

  // Quiz state
  const [quizScope, setQuizScope] = useState<'seion' | 'all'>('seion');
  const [quizQuestions, setQuizQuestions] = useState<KanaQuizQuestion[]>(() =>
    buildKanaQuizBatch(
      ALL_KANA_ENTRIES.filter((c) => c.category === 'seion'),
      10,
    ),
  );
  const [quizIndex, setQuizIndex] = useState(0);
  const [pickedRomaji, setPickedRomaji] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const activeRows: KanaRowSpec[] = useMemo(() => {
    if (view === 'seion') return KANA_SEION_ROWS;
    if (view === 'dakuten') return KANA_DAKUTEN_ROWS;
    return KANA_YOUON_ROWS;
  }, [view]);

  const startQuiz = useCallback((nextScope: 'seion' | 'all') => {
    vibrateTap();
    setQuizScope(nextScope);
    const pool =
      nextScope === 'seion'
        ? ALL_KANA_ENTRIES.filter((c) => c.category === 'seion')
        : ALL_KANA_ENTRIES;
    setQuizQuestions(buildKanaQuizBatch(pool, 10));
    setQuizIndex(0);
    setPickedRomaji(null);
    setQuizScore(0);
    setQuizFinished(false);
  }, []);

  const handleSelectCell = (entry: KanaCharEntry) => {
    vibrateTap();
    setSelectedChar(entry);
    recordKanaCharStudied(script, entry.romaji);
    speakJapanese(entry.hiragana);
  };

  const handleQuizAnswer = (choice: KanaCharEntry) => {
    if (pickedRomaji !== null || quizFinished) return;
    const current = quizQuestions[quizIndex];
    if (!current) return;

    setPickedRomaji(choice.romaji);
    const correct = choice.romaji === current.target.romaji;
    if (correct) {
      vibrateSuccess();
      setQuizScore((s) => s + 1);
    } else {
      vibrateError();
    }
    speakJapanese(current.target.hiragana);
  };

  const handleNextQuizQuestion = () => {
    vibrateTap();
    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizFinished(true);
      recordKanaQuizResult(script, quizScore, quizQuestions.length);
      const earnedXp = Math.max(10, quizScore * 3);
      onAwardPracticeXp?.(earnedXp, 'learn');
      return;
    }
    setQuizIndex((idx) => idx + 1);
    setPickedRomaji(null);
  };

  const displayChar = (entry: KanaCharEntry) =>
    script === 'hiragana' ? entry.hiragana : entry.katakana;
  const pairChar = (entry: KanaCharEntry) =>
    script === 'hiragana' ? entry.katakana : entry.hiragana;

  const subViews: ReadonlyArray<{ id: KanaSubView; label: string }> = [
    { id: 'seion', label: t('Dasar (46)', 'Basic (46)') },
    { id: 'dakuten', label: t('Dakuten (25)', 'Dakuten (25)') },
    { id: 'youon', label: t('Youon (33)', 'Youon (33)') },
    { id: 'rules', label: t('Aturan', 'Rules') },
    { id: 'quiz', label: t('Kuis', 'Quiz') },
  ];

  const currentQuestion = quizQuestions[quizIndex];

  return (
    <div className="space-y-4">
      {/* Top Controls: Script Toggle + Writing Studio CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label={t('Pilih aksara Kana', 'Choose Kana script')}
          className="inline-grid grid-cols-2 gap-1 rounded-xl bg-surface-container p-1"
        >
          {(
            [
              { id: 'hiragana', label: 'Hiragana あ' },
              { id: 'katakana', label: 'Katakana ア' },
            ] as const
          ).map((item) => {
            const active = script === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  vibrateTap();
                  setScript(item.id);
                }}
                className={`min-h-[44px] whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-surface-container-low text-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {onOpenKanaWriting && (
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onOpenKanaWriting(script);
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-xs font-bold text-on-surface transition-colors hover:border-primary/40 hover:text-primary"
          >
            <PenTool className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>
              {script === 'hiragana'
                ? t('Latihan Tulis Hiragana', 'Practice Writing Hiragana')
                : t('Latihan Tulis Katakana', 'Practice Writing Katakana')}
            </span>
          </button>
        )}
      </div>

      {/* Compact Editorial Mastery Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-outline-variant pb-2.5 text-xs text-on-surface-variant">
        <span>
          {script === 'hiragana' ? 'Hiragana' : 'Katakana'} ·{' '}
          <span className="font-mono font-bold tabular-nums text-on-surface">
            {studiedCountForScript}/{ALL_KANA_ENTRIES.length}
          </span>{' '}
          {t('huruf dipelajari', 'chars explored')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          {scriptMastered && (
            <CheckCircle2
              className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          )}
          <span>
            {scriptQuizRecord.attempts > 0 ? (
              <>
                {t('Skor kuis terbaik:', 'Best quiz:')}{' '}
                <strong className="font-mono tabular-nums text-on-surface">
                  {scriptQuizRecord.bestScore}/{scriptQuizRecord.total}
                </strong>
                {scriptMastered ? ` · ${t('Dikuasai', 'Mastered')}` : ''}
              </>
            ) : (
              t('Kuis belum dicoba', 'Quiz not attempted yet')
            )}
          </span>
        </span>
      </div>

      {/* Category Selector */}
      <div
        role="tablist"
        aria-label={t('Kategori Kana', 'Kana Categories')}
        className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-surface-container p-1"
      >
        {subViews.map((tab) => {
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                vibrateTap();
                setView(tab.id);
              }}
              className={`min-h-[44px] flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'bg-surface-container-low text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Chart Views (Seion, Dakuten, Youon) */}
      {(view === 'seion' || view === 'dakuten' || view === 'youon') && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          {/* Left / Main: Kana Grid */}
          <section
            aria-label={t('Tabel Huruf Kana', 'Kana Character Chart')}
            className="rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 sm:p-5 lg:col-span-8"
          >
            <div className="mb-3 flex items-center justify-between gap-2 text-xs text-on-surface-variant">
              <span>
                {t(
                  'Ketuk huruf untuk mendengar pelafalan & contoh kata.',
                  'Tap any character to hear pronunciation & example words.',
                )}
              </span>
              <span className="font-mono font-bold tabular-nums">
                {view === 'seion' ? '46' : view === 'dakuten' ? '25' : '33'}
              </span>
            </div>

            <div className="space-y-2">
              {activeRows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[2.25rem_1fr] items-center gap-2"
                >
                  <span className="font-mono text-[11px] font-bold text-on-surface-variant">
                    {row.label}
                  </span>
                  <div
                    className={`grid gap-1.5 ${
                      row.columns === 3 ? 'grid-cols-3' : 'grid-cols-5'
                    }`}
                  >
                    {row.cells.map((cell, idx) => {
                      if (!cell) {
                        return (
                          <div
                            key={`${row.id}-empty-${idx}`}
                            aria-hidden="true"
                            className="min-h-[54px] rounded-xl bg-surface/40"
                          />
                        );
                      }
                      const active =
                        selectedChar.hiragana === cell.hiragana &&
                        selectedChar.romaji === cell.romaji;
                      const studied = studiedKeySet.has(
                        makeKanaStudiedKey(script, cell.romaji),
                      );
                      return (
                        <button
                          key={`${row.id}-${cell.hiragana}`}
                          type="button"
                          onClick={() => handleSelectCell(cell)}
                          className={`m3-tactile relative flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-1 py-1.5 transition-colors ${
                            active
                              ? 'border-primary bg-primary-container/65 text-on-surface'
                              : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                          }`}
                        >
                          {studied && (
                            <span
                              aria-hidden="true"
                              className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500"
                            />
                          )}
                          <span className="font-jp text-lg font-bold leading-none sm:text-xl">
                            {displayChar(cell)}
                          </span>
                          <span className="mt-1 font-mono text-[11px] font-medium text-on-surface-variant">
                            {cell.romaji}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right / Inspector Card */}
          <aside className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5 lg:sticky lg:top-16 lg:col-span-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-on-surface-variant">
                  {script === 'hiragana' ? 'Hiragana' : 'Katakana'} ·{' '}
                  <span className="font-mono font-bold text-primary">
                    {selectedChar.romaji}
                  </span>
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-jp text-5xl font-extrabold text-on-surface">
                    {displayChar(selectedChar)}
                  </span>
                  <span className="font-jp text-2xl font-semibold text-on-surface-variant">
                    {pairChar(selectedChar)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(selectedChar.hiragana);
                }}
                aria-label={t('Putar pelafalan huruf', 'Play character audio')}
                className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary hover:bg-primary-hover"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 border-t border-outline-variant pt-3 text-xs leading-relaxed text-on-surface-variant">
              {selectedChar.tipId}
            </p>

            <div className="mt-4 border-t border-outline-variant pt-3">
              <p className="text-[11px] font-bold text-on-surface-variant">
                {t('Contoh Kata', 'Example Word')}
              </p>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(selectedChar.exampleJa);
                }}
                className="m3-tactile mt-2 flex min-h-[52px] w-full items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-primary/40"
              >
                <div className="min-w-0">
                  <p className="font-jp text-base font-bold text-on-surface">
                    {selectedChar.exampleJa}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    <span className="font-mono">{selectedChar.exampleReading}</span>{' '}
                    · {selectedChar.exampleId}
                  </p>
                </div>
                <Volume2
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Special Rules View */}
      {view === 'rules' && (
        <div className="space-y-4">
          {KANA_SPECIAL_RULES.map((rule) => (
            <section
              key={rule.id}
              className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t(rule.titleId, rule.titleEn)}
                </h3>
                <span className="font-jp text-sm font-bold text-primary">
                  {rule.symbol}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                {t(rule.summaryId, rule.summaryEn)}
              </p>

              <div className="mt-4 divide-y divide-outline-variant border-t border-outline-variant">
                {rule.examples.map((ex, idx) => (
                  <div
                    key={`${rule.id}-${idx}`}
                    className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        speakJapanese(ex.wordA);
                      }}
                      className="m3-tactile flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-left hover:border-primary/40"
                    >
                      <div className="min-w-0">
                        <p className="font-jp text-sm font-bold text-on-surface">
                          {ex.wordA}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          <span className="font-mono">{ex.readingA}</span> ·{' '}
                          {ex.meaningA}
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
                        speakJapanese(ex.wordB);
                      }}
                      className="m3-tactile flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-left hover:border-primary/40"
                    >
                      <div className="min-w-0">
                        <p className="font-jp text-sm font-bold text-on-surface">
                          {ex.wordB}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          <span className="font-mono">{ex.readingB}</span> ·{' '}
                          {ex.meaningB}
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
            </section>
          ))}
        </div>
      )}

      {/* Interactive Kana Quiz View */}
      {view === 'quiz' && (
        <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <div className="flex items-center gap-2 text-xs text-on-surface-variant">
              <span className="font-display font-bold text-on-surface">
                {t('Kuis Cepat Kana', 'Quick Kana Quiz')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {quizFinished
                  ? `${quizScore}/${quizQuestions.length}`
                  : `${quizIndex + 1}/${quizQuestions.length}`}
              </span>
            </div>

            <div className="inline-grid grid-cols-2 gap-1 rounded-xl bg-surface-container p-1">
              <button
                type="button"
                onClick={() => startQuiz('seion')}
                className={`min-h-[38px] rounded-lg px-2.5 text-xs font-bold ${
                  quizScope === 'seion'
                    ? 'bg-surface-container-low text-primary shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                {t('Dasar 46', 'Basic 46')}
              </button>
              <button
                type="button"
                onClick={() => startQuiz('all')}
                className={`min-h-[38px] rounded-lg px-2.5 text-xs font-bold ${
                  quizScope === 'all'
                    ? 'bg-surface-container-low text-primary shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                {t('Semua 104', 'All 104')}
              </button>
            </div>
          </div>

          {quizFinished ? (
            <div className="space-y-4 py-6 text-center">
              <p className="font-mono text-3xl font-extrabold tabular-nums text-primary">
                {quizScore} / {quizQuestions.length}
              </p>
              <p className="text-sm font-medium text-on-surface">
                {quizScore >= 8
                  ? t(
                      'Mantap! Penguasaan baca Kana-mu sudah sangat kuat.',
                      'Great job! Your Kana reading accuracy is strong.',
                    )
                  : t(
                      'Bagus! Ulangi latihan sebentar lagi agar makin otomatis.',
                      'Nice effort! Practice one more round to build speed.',
                    )}
              </p>
              <button
                type="button"
                onClick={() => startQuiz(quizScope)}
                className="m3-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{t('Ulangi Kuis 10 Soal', 'Play Again (10 Questions)')}</span>
              </button>
            </div>
          ) : currentQuestion ? (
            <div className="space-y-5 pt-5">
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                <p className="text-xs text-on-surface-variant">
                  {t('Pilih cara baca yang benar:', 'Choose the correct reading:')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    speakJapanese(currentQuestion.target.hiragana);
                  }}
                  className="m3-tactile flex h-28 w-28 flex-col items-center justify-center rounded-2xl border border-outline-variant bg-surface text-on-surface hover:border-primary/40"
                >
                  <span className="font-jp text-5xl font-extrabold">
                    {displayChar(currentQuestion.target)}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                    <span>{t('Dengar', 'Listen')}</span>
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {currentQuestion.options.map((opt) => {
                  const isPicked = pickedRomaji === opt.romaji;
                  const isCorrect =
                    opt.romaji === currentQuestion.target.romaji;
                  const answered = pickedRomaji !== null;
                  let toneClass =
                    'border-outline-variant bg-surface text-on-surface hover:border-outline';
                  if (answered && isCorrect) {
                    toneClass =
                      'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
                  } else if (answered && isPicked && !isCorrect) {
                    toneClass =
                      'border-red-600 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200';
                  }

                  return (
                    <button
                      key={opt.romaji}
                      type="button"
                      disabled={answered}
                      onClick={() => handleQuizAnswer(opt)}
                      className={`m3-tactile flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 font-mono text-base font-bold transition-colors ${toneClass}`}
                    >
                      {answered && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      {answered && isPicked && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{opt.romaji}</span>
                    </button>
                  );
                })}
              </div>

              {pickedRomaji !== null && (
                <div className="flex flex-col items-center justify-between gap-3 border-t border-outline-variant pt-4 sm:flex-row">
                  <p className="text-xs text-on-surface-variant">
                    <strong className="font-jp text-on-surface">
                      {currentQuestion.target.hiragana} /{' '}
                      {currentQuestion.target.katakana}
                    </strong>{' '}
                    ({currentQuestion.target.romaji}) —{' '}
                    {currentQuestion.target.exampleJa} (
                    {currentQuestion.target.exampleId})
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuizQuestion}
                    className="m3-tactile min-h-[46px] w-full shrink-0 rounded-2xl bg-primary px-5 py-2 text-xs font-extrabold text-on-primary hover:bg-primary-hover sm:w-auto"
                  >
                    {quizIndex + 1 >= quizQuestions.length
                      ? t('Lihat Skor', 'See Score')
                      : t('Soal Berikutnya', 'Next Question')}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
