import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Layers,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import {
  makeBeginnerChapterKey,
  markBeginnerItemStatus,
  recordBeginnerMiniQuizResult,
} from '../utils/beginnerProgress';
import {
  evaluateMiniQuiz,
  MINI_QUIZ_PASS_PERCENT,
  type ChapterMiniQuizQuestion,
} from '../utils/chapterMiniQuiz';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import { addKanjiBatchToAnkiQueue } from '../utils/kanjiAnkiQueue';
import { makeKanjiLessonId, type KanjiEntry } from '../utils/kanjiData';

interface ChapterMiniQuizModalProps {
  level: JlptLevel;
  chapterNumber: number;
  questions: ChapterMiniQuizQuestion[];
  chapterKanjiItems: KanjiEntry[];
  showRomaji: boolean;
  onClose: () => void;
  onNextChapter?: () => void;
}

export function ChapterMiniQuizModal({
  level,
  chapterNumber,
  questions,
  chapterKanjiItems,
  showRomaji,
  onClose,
  onNextChapter,
}: ChapterMiniQuizModalProps) {
  const [activeQuestions, setActiveQuestions] =
    useState<ChapterMiniQuizQuestion[]>(questions);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [isWrongRetryRound, setIsWrongRetryRound] = useState(false);
  const [ankiAddedMsg, setAnkiAddedMsg] = useState<string>('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const currentQuestion = activeQuestions[currentIndex] ?? null;
  const offerKanjiSlice = useMemo(
    () => chapterKanjiItems.slice(0, 10),
    [chapterKanjiItems],
  );

  const evaluation = useMemo(
    () => evaluateMiniQuiz(activeQuestions, answers),
    [activeQuestions, answers],
  );

  const handleSelectOption = (option: string) => {
    if (!currentQuestion || selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = option === currentQuestion.correctAnswer;
    if (isCorrect) {
      vibrateSuccess();
    } else {
      vibrateError();
    }
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: option }));
  };

  const handleContinue = () => {
    if (!currentQuestion || selectedOption === null) return;
    vibrateTap();

    if (currentIndex + 1 < activeQuestions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      return;
    }

    const finalAnswers = {
      ...answers,
      [currentQuestion.id]: selectedOption,
    };
    const finalEval = evaluateMiniQuiz(activeQuestions, finalAnswers);

    recordBeginnerMiniQuizResult({
      babKey: makeBeginnerChapterKey(level, chapterNumber),
      scorePercent: finalEval.scorePercent,
      passed: finalEval.passed,
      wrongItems: finalEval.wrongQuestions.map((q) => ({
        id: q.itemId,
        label: q.itemLabel,
        sublabel: q.itemSublabel,
        tipe: q.tipe,
      })),
    });

    setFinished(true);
  };

  const handleRetryWrongOnly = () => {
    if (evaluation.wrongQuestions.length === 0) return;
    vibrateTap();
    setActiveQuestions(evaluation.wrongQuestions);
    setAnswers({});
    setCurrentIndex(0);
    setSelectedOption(null);
    setFinished(false);
    setIsWrongRetryRound(true);
    setAnkiAddedMsg('');
  };

  const handleRetryAll = () => {
    vibrateTap();
    setActiveQuestions(questions);
    setAnswers({});
    setCurrentIndex(0);
    setSelectedOption(null);
    setFinished(false);
    setIsWrongRetryRound(false);
    setAnkiAddedMsg('');
  };

  const handleAddChapterKanjiToAnki = () => {
    if (offerKanjiSlice.length === 0) return;
    vibrateSuccess();
    const res = addKanjiBatchToAnkiQueue(offerKanjiSlice);
    for (const k of offerKanjiSlice) {
      markBeginnerItemStatus(makeKanjiLessonId(k.id), 'di_anki', {
        kind: 'kanji',
      });
    }
    if (res.addedCount === 0) {
      setAnkiAddedMsg('Semua kanji bab ini sudah ada di antrean Anki.');
    } else {
      setAnkiAddedMsg(
        `${res.addedCount} kanji ditambahkan ke antrean Anki (total ${res.totalQueued}).`,
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mini-quiz-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-y-auto rounded-t-3xl border border-outline-variant bg-surface p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] font-sans shadow-xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3.5">
          <div className="min-w-0">
            <h2
              id="mini-quiz-title"
              className="truncate text-base font-bold text-on-surface"
            >
              Mini Kuis {level} · Bab {chapterNumber}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {isWrongRetryRound
                ? 'Ulangi soal yang salah saja'
                : `Target lulus ≥${MINI_QUIZ_PASS_PERCENT}%`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup mini kuis"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Empty state */}
        {activeQuestions.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-base font-bold text-on-surface">
              Soal mini kuis belum cukup
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">
              Pelajari beberapa item pada bab ini terlebih dahulu.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Kembali ke Materi
            </button>
          </div>
        ) : !finished && currentQuestion ? (
          <div className="mt-4 space-y-5">
            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant tabular-nums">
                <span>
                  Soal {currentIndex + 1} / {activeQuestions.length}
                </span>
                <span className="uppercase">{currentQuestion.tipe}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-200"
                  style={{
                    width: `${Math.round(
                      ((currentIndex + 1) / activeQuestions.length) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Prompt Card */}
            <div className="rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-6 text-center">
              <p className="text-xs font-medium text-on-surface-variant">
                {currentQuestion.promptLabel}
              </p>
              <p
                lang="ja"
                className="mt-2 font-kanji text-3xl font-bold leading-snug text-on-surface sm:text-4xl"
              >
                {currentQuestion.promptMain}
              </p>
              {currentQuestion.promptReading && (
                <p
                  lang="ja"
                  className="mt-1.5 font-kanji text-sm text-on-surface-variant"
                >
                  {currentQuestion.promptReading}
                </p>
              )}
              {showRomaji && currentQuestion.promptRomaji && (
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  ({currentQuestion.promptRomaji})
                </p>
              )}
            </div>

            {/* Options */}
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt) => {
                const answered = selectedOption !== null;
                const isSelected = selectedOption === opt;
                const isCorrect = opt === currentQuestion.correctAnswer;

                let style =
                  'border-outline-variant bg-surface-container-low text-on-surface hover:border-outline';
                if (answered) {
                  if (isCorrect) {
                    style =
                      'border-success bg-success-container text-on-success-container font-semibold';
                  } else if (isSelected && !isCorrect) {
                    style =
                      'border-primary bg-primary/10 text-primary font-semibold';
                  } else {
                    style =
                      'border-outline-variant bg-surface text-on-surface-variant opacity-75';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(opt)}
                    className={`m3-tactile flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${style}`}
                  >
                    <span className="min-w-0 flex-1 leading-snug">{opt}</span>
                    {answered && isCorrect && (
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    {answered && isSelected && !isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <button
                type="button"
                onClick={handleContinue}
                className="m3-tactile inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
              >
                <span>
                  {currentIndex + 1 < activeQuestions.length
                    ? 'Soal Berikutnya'
                    : 'Lihat Hasil'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          /* Result summary */
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 text-center">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                  evaluation.passed
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-primary/10 text-primary'
                }`}
              >
                {evaluation.passed ? (
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-6 w-6" aria-hidden="true" />
                )}
              </div>

              <p className="mt-3 text-3xl font-extrabold text-on-surface tabular-nums">
                {evaluation.scorePercent}%
              </p>
              <p className="mt-1 text-sm font-bold text-on-surface">
                {evaluation.passed
                  ? `Lulus Bab ${chapterNumber}!`
                  : `Belum lulus (butuh ≥${MINI_QUIZ_PASS_PERCENT}%)`}
              </p>
              <p className="mt-0.5 text-xs text-on-surface-variant tabular-nums">
                Benar {evaluation.correctCount} dari {evaluation.total} soal.
              </p>
            </div>

            {/* Safe Anki prompt after chapter quiz */}
            {offerKanjiSlice.length > 0 && (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
                <p className="text-sm font-bold text-on-surface">
                  Tambah {offerKanjiSlice.length} kanji bab ini ke Anki?
                </p>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Disimpan rapi ke antrean Anki agar tidak menumpuk di hari
                  pertama.
                </p>
                <button
                  type="button"
                  onClick={handleAddChapterKanjiToAnki}
                  className="m3-tactile mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-4 text-sm font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary"
                >
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Tambah {offerKanjiSlice.length} kanji ini ke Anki
                  </span>
                </button>
                {ankiAddedMsg && (
                  <p role="status" className="mt-2 text-xs font-medium text-success">
                    {ankiAddedMsg}
                  </p>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div className="space-y-2.5">
              {evaluation.wrongQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={handleRetryWrongOnly}
                  className="m3-tactile inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Ulangi yang salah saja ({evaluation.wrongQuestions.length}{' '}
                    soal)
                  </span>
                </button>
              )}

              {evaluation.passed && onNextChapter ? (
                <button
                  type="button"
                  onClick={() => {
                    vibrateSuccess();
                    onNextChapter();
                  }}
                  className={`m3-tactile inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold ${
                    evaluation.wrongQuestions.length > 0
                      ? 'border border-outline-variant bg-surface-container-low text-on-surface hover:border-outline'
                      : 'bg-primary text-on-primary hover:bg-primary-hover'
                  }`}
                >
                  <span>Lanjut ke Bab {chapterNumber + 1}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRetryAll}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low px-4 text-sm font-semibold text-on-surface hover:border-outline"
                >
                  Ulangi Semua Soal
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-medium text-on-surface-variant hover:text-on-surface"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
