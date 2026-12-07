import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Headphones,
  RotateCcw,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  buildKosakataListeningQuiz,
  type KosakataListeningQuestion,
} from '../utils/audioListeningQuiz';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  isJapaneseSpeechSupported,
  resolveWordSpeechText,
  speakJapanese,
  stopJapaneseSpeech,
} from '../utils/japaneseSpeech';
import { kanaToRomaji } from '../utils/kanjiData';
import type { KosakataEntry } from '../utils/kosakataData';
import {
  isStudyItemSaved,
  loadStudyNotes,
  subscribeStudyNotes,
  toggleStudyBookmark,
  type StudyNotesStore,
} from '../utils/studyNotes';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

interface AudioListeningDrillModalProps {
  title: string;
  sourceEntries: KosakataEntry[];
  distractorPool: KosakataEntry[];
  showRomaji?: boolean;
  onClose: () => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

const DEFAULT_QUESTION_COUNT = 10;

export function AudioListeningDrillModal({
  title,
  sourceEntries,
  distractorPool,
  showRomaji = true,
  onClose,
  onAwardPracticeXp,
}: AudioListeningDrillModalProps) {
  const { t } = useLanguage();
  const speechSupported = isJapaneseSpeechSupported();

  const [questions, setQuestions] = useState<KosakataListeningQuestion[]>(() =>
    buildKosakataListeningQuiz(sourceEntries, {
      count: DEFAULT_QUESTION_COUNT,
      distractorPool,
    }),
  );
  const [isRetryMode, setIsRetryMode] = useState(false);
  const [index, setIndex] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [missedEntries, setMissedEntries] = useState<KosakataEntry[]>([]);
  const [done, setDone] = useState(false);
  const [playCount, setPlayCount] = useState(0);
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );

  useEffect(() => subscribeStudyNotes(setStudyNotes), []);

  const scoreRef = useRef(0);
  scoreRef.current = score;

  const current = questions[index] ?? null;
  const answered = pickedId !== null;

  const playTargetAudio = useCallback(
    (entry: KosakataEntry | null | undefined) => {
      if (!entry || !speechSupported) return;
      const speechText = resolveWordSpeechText(entry.kata, entry.baca);
      if (!speechText) return;
      speakJapanese(speechText);
      setPlayCount((c) => c + 1);
    },
    [speechSupported],
  );

  // Auto-play audio when moving to a new unanswered question
  useEffect(() => {
    if (done || !current || !speechSupported) return;
    const timer = window.setTimeout(() => {
      playTargetAudio(current.target);
    }, 140);
    return () => {
      window.clearTimeout(timer);
    };
  }, [done, index, current, speechSupported, playTargetAudio]);

  // Stop speech cleanly on unmount
  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  const handleClose = useCallback(() => {
    stopJapaneseSpeech();
    onClose();
  }, [onClose]);

  const handlePick = useCallback(
    (optionId: string, isCorrect: boolean) => {
      if (pickedId !== null || done || !current) return;
      setPickedId(optionId);
      if (isCorrect) {
        vibrateSuccess();
        setScore((prev) => prev + 1);
      } else {
        vibrateError();
        setMissedEntries((prev) =>
          prev.some((entry) => entry.id === current.target.id)
            ? prev
            : [...prev, current.target],
        );
      }
    },
    [pickedId, done, current],
  );

  const handleNext = useCallback(() => {
    if (!current || pickedId === null) return;
    vibrateTap();
    stopJapaneseSpeech();
    if (index + 1 >= questions.length) {
      setDone(true);
      onAwardPracticeXp?.(Math.max(8, scoreRef.current * 3), 'learn');
      return;
    }
    setIndex((prev) => prev + 1);
    setPickedId(null);
  }, [current, pickedId, index, questions.length, onAwardPracticeXp]);

  const startFreshSession = useCallback(() => {
    vibrateTap();
    stopJapaneseSpeech();
    const next = buildKosakataListeningQuiz(sourceEntries, {
      count: DEFAULT_QUESTION_COUNT,
      distractorPool,
    });
    setQuestions(next);
    setIsRetryMode(false);
    setIndex(0);
    setPickedId(null);
    setScore(0);
    setMissedEntries([]);
    setDone(false);
  }, [sourceEntries, distractorPool]);

  const startRetryMissed = useCallback(() => {
    if (missedEntries.length === 0) return;
    vibrateTap();
    stopJapaneseSpeech();
    const next = buildKosakataListeningQuiz(sourceEntries, {
      distractorPool,
      targetIds: missedEntries.map((entry) => entry.id),
    });
    setQuestions(next);
    setIsRetryMode(true);
    setIndex(0);
    setPickedId(null);
    setScore(0);
    setMissedEntries([]);
    setDone(false);
  }, [missedEntries, sourceEntries, distractorPool]);

  // Desktop keyboard shortcuts: 1-4 answer, R/Space replay, Enter next, Esc close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (done || !current) return;

      if (e.key === 'r' || e.key === 'R' || e.key === ' ') {
        e.preventDefault();
        vibrateTap();
        playTargetAudio(current.target);
        return;
      }

      if (!answered && e.key >= '1' && e.key <= '4') {
        const optIdx = Number(e.key) - 1;
        const opt = current.options[optIdx];
        if (opt) {
          e.preventDefault();
          handlePick(opt.id, opt.isCorrect);
        }
        return;
      }

      if (answered && e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    done,
    current,
    answered,
    handleClose,
    playTargetAudio,
    handlePick,
    handleNext,
  ]);

  const accuracyPct = useMemo(() => {
    if (questions.length === 0) return 0;
    return Math.round((score / questions.length) * 100);
  }, [score, questions.length]);

  const selectedOption = current?.options.find((opt) => opt.id === pickedId);
  const wasCorrect = Boolean(selectedOption?.isCorrect);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-listening-modal-title"
      onClick={handleClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-outline-variant bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <Headphones className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="audio-listening-modal-title"
                className="truncate font-display text-sm font-bold text-on-surface sm:text-base"
              >
                {title}
              </h2>
              <p className="text-[11px] font-medium text-on-surface-variant">
                {isRetryMode
                  ? t('Mode Ulangi yang Salah', 'Retry Missed Words')
                  : t(
                      'Dengar audio tanpa melihat huruf, lalu pilih artinya',
                      'Listen without seeing text, then pick the meaning',
                    )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {questions.length > 0 && (
              <span className="font-mono text-xs font-bold tabular-nums text-on-surface-variant">
                {done
                  ? `${score}/${questions.length}`
                  : `${index + 1}/${questions.length}`}
              </span>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label={t('Tutup latihan Tebak Suara', 'Close listening drill')}
              className="m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          {questions.length === 0 ? (
            <div className="space-y-4 py-8 text-center">
              <p className="text-sm font-semibold text-on-surface">
                {t(
                  'Kosakata belum cukup untuk memulai kuis Tebak Suara.',
                  'Not enough vocabulary items to start a listening quiz yet.',
                )}
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="m3-tactile inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary"
              >
                {t('Tutup', 'Close')}
              </button>
            </div>
          ) : done ? (
            <div className="space-y-5 py-2">
              <div className="space-y-1.5 text-center">
                <p className="font-mono text-3xl font-extrabold tabular-nums text-primary sm:text-4xl">
                  {score} / {questions.length}
                </p>
                <p className="text-xs font-semibold tabular-nums text-on-surface-variant">
                  {t('Akurasi', 'Accuracy')} {accuracyPct}%
                </p>
                <p className="pt-1 text-sm text-on-surface">
                  {missedEntries.length === 0
                    ? t(
                        'Mantap! Telingamu menangkap semua kosakata dengan tepat.',
                        'Awesome! Your ears caught every single word accurately.',
                      )
                    : accuracyPct >= 75
                      ? t(
                          'Bagus! Tinggal ulangi beberapa kata yang masih tertukar di bawah.',
                          'Nice work! Just review the few missed words below.',
                        )
                      : t(
                          'Latihan yang bagus! Dengarkan ulang kata yang salah lalu coba lagi.',
                          'Good practice! Replay the missed words below and try again.',
                        )}
                </p>
              </div>

              {missedEntries.length > 0 && (
                <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-3.5">
                  <p className="text-xs font-bold text-on-surface">
                    {t(
                      `Perlu Diulang (${missedEntries.length} kata)`,
                      `Needs Review (${missedEntries.length} words)`,
                    )}
                  </p>
                  <ul className="mt-2.5 divide-y divide-outline-variant/70">
                    {missedEntries.map((entry) => {
                      const saved = isStudyItemSaved(studyNotes, 'vocab', entry.id);
                      return (
                        <li
                          key={entry.id}
                          className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="font-jp text-base font-bold text-on-surface">
                                {entry.kata}
                              </span>
                              {entry.baca && entry.baca !== entry.kata && (
                                <span className="font-jp text-xs text-on-surface-variant">
                                  {entry.baca}
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              {entry.arti}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                vibrateTap();
                                toggleStudyBookmark('vocab', entry.id);
                              }}
                              aria-pressed={saved}
                              aria-label={
                                saved
                                  ? t('Hapus kata dari favorit', 'Remove word from saved')
                                  : t('Simpan kata untuk diulang', 'Save word for review')
                              }
                              title={
                                saved
                                  ? t('Tersimpan di Favorit Kamus', 'Saved in Dictionary Favorites')
                                  : t('Simpan ke Favorit untuk diulang', 'Save to Favorites for review')
                              }
                              className={`m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                                saved
                                  ? 'border-amber-500/50 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                  : 'border-outline-variant bg-surface text-on-surface-variant hover:border-primary/40 hover:text-on-surface'
                              }`}
                            >
                              <Bookmark
                                className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                            </button>
                            {speechSupported && (
                              <button
                                type="button"
                                onClick={() => {
                                  vibrateTap();
                                  playTargetAudio(entry);
                                }}
                                aria-label={t(
                                  `Putar suara ${entry.kata}`,
                                  `Play audio for ${entry.kata}`,
                                )}
                                className="m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant bg-surface text-primary hover:border-primary/40"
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
                {missedEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={startRetryMissed}
                    className="m3-tactile inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-primary px-5 py-2.5 text-xs font-extrabold text-on-primary hover:bg-primary-hover"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {t(
                        `Ulangi yang Salah Saja (${missedEntries.length})`,
                        `Retry Missed Only (${missedEntries.length})`,
                      )}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={startFreshSession}
                  className={`m3-tactile inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 py-2.5 text-xs font-extrabold ${
                    missedEntries.length > 0
                      ? 'border border-outline-variant bg-surface-container-low text-on-surface hover:border-outline'
                      : 'bg-primary text-on-primary hover:bg-primary-hover'
                  }`}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('Sesi Baru', 'New Session')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="m3-tactile inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-2xl border border-outline-variant bg-surface px-4 py-2.5 text-xs font-bold text-on-surface-variant hover:text-on-surface"
                >
                  {t('Tutup', 'Close')}
                </button>
              </div>
            </div>
          ) : current ? (
            <div className="space-y-4">
              {/* Progress bar */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{
                    width: `${Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100)}%`,
                  }}
                />
              </div>

              {/* Audio Focal Card */}
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-on-surface-variant">
                    {answered
                      ? t('Jawaban & Pelafalan', 'Answer & Pronunciation')
                      : t('Dengarkan baik-baik', 'Listen carefully')}
                  </span>
                  <QuickSpeechRateToggle compact />
                </div>

                {!speechSupported ? (
                  <p className="mt-4 rounded-xl border border-outline-variant bg-surface px-3.5 py-3 text-xs text-on-surface-variant">
                    {t(
                      'Browser ini belum mendukung audio pelafalan Jepang otomatis.',
                      'This browser does not support built-in Japanese speech playback.',
                    )}
                  </p>
                ) : !answered ? (
                  <div className="mt-4 flex flex-col items-center justify-center gap-3 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        playTargetAudio(current.target);
                      }}
                      className="m3-tactile inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-2xl bg-primary px-6 py-3 text-sm font-extrabold text-on-primary shadow-sm hover:bg-primary-hover"
                    >
                      <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>
                        {playCount > 0
                          ? t('Putar Ulang Suara', 'Replay Audio')
                          : t('Putar Suara', 'Play Audio')}
                      </span>
                    </button>
                    <p className="text-[11px] text-on-surface-variant">
                      {t(
                        'Tulisan Jepang muncul setelah kamu memilih jawaban.',
                        'Japanese text appears after you pick an answer.',
                      )}
                      <span className="hidden sm:inline">
                        {' · '}
                        {t(
                          'Keyboard: R putar, 1–4 pilih',
                          'Keys: R replay, 1–4 choose',
                        )}
                      </span>
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-outline-variant pt-3.5">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-jp text-2xl font-extrabold text-on-surface sm:text-3xl">
                        {current.target.kata}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-on-surface-variant">
                        {current.target.baca &&
                          current.target.baca !== current.target.kata && (
                            <span className="font-jp font-semibold text-on-surface">
                              {current.target.baca}
                            </span>
                          )}
                        {showRomaji && (
                          <span className="font-mono text-[11px]">
                            {kanaToRomaji(
                              current.target.baca || current.target.kata,
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        playTargetAudio(current.target);
                      }}
                      aria-label={t('Putar ulang pelafalan', 'Replay pronunciation')}
                      className="m3-tactile inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-primary hover:border-primary/40"
                    >
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {/* 4 Indonesian Meaning Options */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {current.options.map((opt, optIdx) => {
                  const isPicked = pickedId === opt.id;
                  let tone =
                    'border-outline-variant bg-surface-container-low text-on-surface hover:border-primary/50';
                  if (answered && opt.isCorrect) {
                    tone =
                      'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
                  } else if (answered && isPicked && !opt.isCorrect) {
                    tone =
                      'border-red-600 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200';
                  } else if (answered) {
                    tone =
                      'border-outline-variant/60 bg-surface text-on-surface-variant opacity-75';
                  }

                  return (
                    <button
                      key={`${current.target.id}-${opt.id}`}
                      type="button"
                      disabled={answered}
                      onClick={() => handlePick(opt.id, opt.isCorrect)}
                      className={`m3-tactile flex min-h-[54px] items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition-colors ${tone}`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 font-mono text-[11px] font-bold tabular-nums sm:inline-flex">
                          {optIdx + 1}
                        </span>
                        <span className="leading-snug">{opt.label}</span>
                      </span>
                      {answered && opt.isCorrect && (
                        <CheckCircle2
                          className="h-4.5 w-4.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      {answered && isPicked && !opt.isCorrect && (
                        <XCircle
                          className="h-4.5 w-4.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Feedback & Next CTA */}
              {answered && (() => {
                const currentSaved = isStudyItemSaved(
                  studyNotes,
                  'vocab',
                  current.target.id,
                );
                return (
                  <div className="flex flex-col gap-3 border-t border-outline-variant pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      {wasCorrect ? (
                        <>
                          <CheckCircle2
                            className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span className="text-emerald-700 dark:text-emerald-300">
                            {t('Benar! Cocok dengan audionya.', 'Correct! Matches the audio.')}
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle
                            className="h-4.5 w-4.5 shrink-0 text-red-600 dark:text-red-400"
                            aria-hidden="true"
                          />
                          <span className="text-red-700 dark:text-red-300">
                            {t('Arti yang tepat:', 'Correct meaning:')}{' '}
                            {current.target.arti}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          toggleStudyBookmark('vocab', current.target.id);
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
                            ? t('Tersimpan', 'Saved')
                            : t('Simpan untuk Diulang', 'Save for Review')}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleNext}
                        className="m3-tactile inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-2xl bg-primary px-5 py-2.5 text-xs font-extrabold text-on-primary hover:bg-primary-hover"
                      >
                        {index + 1 >= questions.length
                          ? t('Selesai & Lihat Skor', 'Finish & See Score')
                          : t('Soal Berikutnya', 'Next Question')}
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
