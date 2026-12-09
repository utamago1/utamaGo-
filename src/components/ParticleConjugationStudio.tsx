import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  RotateCcw,
  Shuffle,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import {
  loadFoundationsProgress,
  recordFondasiLevelQuizResult,
  recordFondasiQuizResult,
  subscribeFoundationsProgress,
  type FoundationsProgressStore,
} from '../utils/foundationsProgress';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import { speakJapanese, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import { JLPT_LEVELS_ASC } from '../utils/levelProgression';
import {
  buildConjugationDrillSession,
  buildParticleDrillSession,
  CONJUGATION_FORM_META,
  DEFAULT_FORMS_BY_LEVEL,
  type ConjugationDrillItem,
  type ConjugationTargetFormKey,
  type DrillModeTab,
  type ParticleDrillItem,
} from '../utils/particleConjugationDrill';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

interface ParticleConjugationStudioProps {
  initialLevel?: JlptLevel;
  initialMode?: DrillModeTab;
  onBack?: () => void;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

const SESSION_LENGTH = 8;

export function ParticleConjugationStudio({
  initialLevel = 'N5',
  initialMode = 'partikel',
  onBack,
  onAwardPracticeXp,
}: ParticleConjugationStudioProps) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<DrillModeTab>(initialMode);
  const [level, setLevel] = useState<JlptLevel>(initialLevel);
  const [seed, setSeed] = useState<number>(() => Date.now());
  const [selectedForms, setSelectedForms] = useState<
    ConjugationTargetFormKey[]
  >(() => DEFAULT_FORMS_BY_LEVEL[initialLevel]);
  const [conjugationStyle, setConjugationStyle] = useState<'choice' | 'flip'>(
    'choice',
  );

  // Active session state
  const [index, setIndex] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [flipRevealed, setFlipRevealed] = useState(false);
  const [flipResult, setFlipResult] = useState<'known' | 'missed' | null>(null);
  const [score, setScore] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [retryOnlyIds, setRetryOnlyIds] = useState<string[] | null>(null);
  const [done, setDone] = useState(false);

  const [progress, setProgress] = useState<FoundationsProgressStore>(() =>
    loadFoundationsProgress(),
  );

  useEffect(() => {
    const unsub = subscribeFoundationsProgress(setProgress);
    return () => {
      unsub();
      stopJapaneseSpeech();
    };
  }, []);

  const particleQuestions = useMemo<ParticleDrillItem[]>(() => {
    const base = buildParticleDrillSession({
      level,
      count: SESSION_LENGTH,
      seed,
    });
    if (retryOnlyIds && retryOnlyIds.length > 0) {
      const set = new Set(retryOnlyIds);
      const filtered = base.filter((q) => set.has(q.id));
      if (filtered.length > 0) return filtered;
    }
    return base;
  }, [level, seed, retryOnlyIds]);

  const conjugationQuestions = useMemo<ConjugationDrillItem[]>(() => {
    const base = buildConjugationDrillSession({
      level,
      selectedForms,
      count: SESSION_LENGTH,
      seed,
    });
    if (retryOnlyIds && retryOnlyIds.length > 0) {
      const set = new Set(retryOnlyIds);
      const filtered = base.filter((q) => set.has(q.id));
      if (filtered.length > 0) return filtered;
    }
    return base;
  }, [level, selectedForms, seed, retryOnlyIds]);

  const totalCount =
    mode === 'partikel'
      ? particleQuestions.length
      : conjugationQuestions.length;
  const activeParticle =
    mode === 'partikel' ? particleQuestions[index] ?? null : null;
  const activeConjugation =
    mode === 'konjugasi' ? conjugationQuestions[index] ?? null : null;

  const resetRoundState = useCallback(
    (nextSeed?: number, nextRetryIds: string[] | null = null) => {
      stopJapaneseSpeech();
      if (typeof nextSeed === 'number') setSeed(nextSeed);
      setRetryOnlyIds(nextRetryIds);
      setIndex(0);
      setPickedOption(null);
      setFlipRevealed(false);
      setFlipResult(null);
      setScore(0);
      setMissedIds([]);
      setDone(false);
    },
    [],
  );

  const handleSelectLevel = (nextLevel: JlptLevel) => {
    vibrateTap();
    setLevel(nextLevel);
    setSelectedForms(DEFAULT_FORMS_BY_LEVEL[nextLevel]);
    resetRoundState(Date.now(), null);
  };

  const handleSwitchMode = (nextMode: DrillModeTab) => {
    vibrateTap();
    setMode(nextMode);
    resetRoundState(Date.now(), null);
  };

  const handleToggleForm = (formKey: ConjugationTargetFormKey) => {
    vibrateTap();
    setSelectedForms((prev) => {
      const exists = prev.includes(formKey);
      if (exists && prev.length === 1) {
        return prev; // Keep at least 1 form active
      }
      const next = exists
        ? prev.filter((k) => k !== formKey)
        : [...prev, formKey];
      return next;
    });
    resetRoundState(Date.now(), null);
  };

  const finishSession = (finalScore: number, total: number) => {
    setDone(true);
    vibrateSuccess();
    recordFondasiQuizResult(
      mode === 'partikel' ? 'partikel' : 'konjugasi',
      finalScore,
      total,
    );
    recordFondasiLevelQuizResult(
      `${level.toLowerCase()}-${mode === 'partikel' ? 'partikel-studio' : 'konjugasi-studio'}`,
      finalScore,
      total,
    );
    const earnedXp = Math.max(10, Math.round((finalScore / Math.max(1, total)) * 25));
    onAwardPracticeXp?.(earnedXp, 'learn');
  };

  const handlePickChoice = (optIndex: number) => {
    if (pickedOption !== null) return;
    const isCorrect =
      mode === 'partikel'
        ? activeParticle?.correctIndex === optIndex
        : activeConjugation?.correctIndex === optIndex;
    const currentId =
      mode === 'partikel' ? activeParticle?.id : activeConjugation?.id;

    setPickedOption(optIndex);
    if (isCorrect) {
      vibrateSuccess();
      setScore((prev) => prev + 1);
    } else {
      vibrateError();
      if (currentId) {
        setMissedIds((prev) =>
          prev.includes(currentId) ? prev : [...prev, currentId],
        );
      }
    }
  };

  const handleFlipSelfGrade = (grade: 'known' | 'missed') => {
    if (flipResult !== null || !activeConjugation) return;
    setFlipResult(grade);
    if (grade === 'known') {
      vibrateSuccess();
      setScore((prev) => prev + 1);
    } else {
      vibrateError();
      setMissedIds((prev) =>
        prev.includes(activeConjugation.id)
          ? prev
          : [...prev, activeConjugation.id],
      );
    }
  };

  const handleNext = () => {
    vibrateTap();
    stopJapaneseSpeech();
    const isLast = index + 1 >= totalCount;
    if (isLast) {
      finishSession(score, totalCount);
      return;
    }
    setIndex((prev) => prev + 1);
    setPickedOption(null);
    setFlipRevealed(false);
    setFlipResult(null);
  };

  const levelBestRecord =
    progress.fondasi.levelQuizzes?.[
      `${level.toLowerCase()}-${mode === 'partikel' ? 'partikel-studio' : 'konjugasi-studio'}`
    ];

  const isAnswered =
    mode === 'partikel' || conjugationStyle === 'choice'
      ? pickedOption !== null
      : flipResult !== null;

  return (
    <div className="mx-auto w-full max-w-[520px] space-y-5 px-4 pb-8 lg:max-w-5xl lg:px-10">
      {/* Header & Back */}
      <div className="space-y-3 border-b border-outline-variant pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {onBack ? (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                onBack();
              }}
              className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('Kembali', 'Back')}</span>
            </button>
          ) : (
            <span />
          )}

          <QuickSpeechRateToggle />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-primary">
              {t('Latihan Inti · JLPT N5–N1', 'Core Drills · JLPT N5–N1')}
            </p>
            <h2 className="mt-0.5 font-display text-xl font-extrabold tracking-tight text-on-surface sm:text-2xl">
              {t(
                'Partikel & Konjugasi Kata Kerja',
                'Particles & Verb Conjugation',
              )}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
              {t(
                'Latih pembedaan partikel kontekstual dan perubahan bentuk kata kerja tanpa batas.',
                'Practice choosing contextual particles and transforming Japanese verb forms.',
              )}
            </p>
          </div>

          {levelBestRecord && levelBestRecord.total > 0 && (
            <p className="shrink-0 font-mono text-xs tabular-nums text-on-surface-variant">
              {t('Terbaik', 'Best')} {level}:{' '}
              <strong className="font-bold text-on-surface">
                {levelBestRecord.bestScore}/{levelBestRecord.total}
              </strong>
            </p>
          )}
        </div>

        {/* Mode Switcher + Level Selector */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label={t('Pilih mode latihan inti', 'Choose core drill mode')}
            className="inline-grid w-full grid-cols-2 rounded-xl border border-outline-variant bg-surface-container p-1 sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'partikel'}
              onClick={() => handleSwitchMode('partikel')}
              className={`min-h-[44px] sm:min-h-[40px] whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                mode === 'partikel'
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('Latihan Partikel', 'Particle Drill')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'konjugasi'}
              onClick={() => handleSwitchMode('konjugasi')}
              className={`min-h-[44px] sm:min-h-[40px] whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                mode === 'konjugasi'
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('Konjugasi Kata', 'Verb Conjugation')}
            </button>
          </div>

          <div
            role="group"
            aria-label={t('Pilih level JLPT', 'Select JLPT level')}
            className="grid grid-cols-5 gap-1 rounded-xl border border-outline-variant bg-surface-container p-1 sm:inline-flex"
          >
            {JLPT_LEVELS_ASC.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => handleSelectLevel(lvl)}
                className={`min-h-[44px] sm:min-h-[38px] whitespace-nowrap rounded-lg px-3 py-1 font-mono text-xs font-bold transition-colors ${
                  level === lvl
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Responsive 2-Zone Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left/Main Interactive Drill Stage */}
        <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-6 lg:col-span-8">
          {done ? (
            <div className="space-y-5 py-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-primary">
                  {t('Sesi Selesai', 'Session Complete')} · {level} ·{' '}
                  {mode === 'partikel'
                    ? t('Partikel', 'Particles')
                    : t('Konjugasi', 'Conjugation')}
                </p>
                <h3 className="font-display text-2xl font-extrabold text-on-surface">
                  {t('Skor', 'Score')}{' '}
                  <span className="font-mono tabular-nums text-primary">
                    {score}/{totalCount}
                  </span>
                </h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  {score === totalCount
                    ? t(
                        'Semua benar. Pola dan perubahan bentuk ini sudah sangat kuat.',
                        'All correct. You have a solid grip on these patterns and forms.',
                      )
                    : score >= Math.ceil(totalCount * 0.7)
                      ? t(
                          'Hasil bagus. Ulangi beberapa soal yang terlewat supaya makin refleks.',
                          'Good run. Retry the missed questions to build faster recall.',
                        )
                      : t(
                          'Pelajari catatan aturan di tiap soal lalu ulangi yang masih salah.',
                          'Check the rule note on each item, then retry the ones you missed.',
                        )}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 border-t border-outline-variant pt-4 sm:flex-row">
                {missedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      resetRoundState(undefined, missedIds);
                    }}
                    className="m3-tactile inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {t('Ulangi yang Salah', 'Retry Missed')} ({missedIds.length})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    resetRoundState(Date.now(), null);
                  }}
                  className={`m3-tactile inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold ${
                    missedIds.length > 0
                      ? 'border border-outline bg-surface text-on-surface hover:bg-surface-container'
                      : 'bg-primary text-on-primary hover:bg-primary-hover'
                  }`}
                >
                  <Shuffle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('Sesi Baru (Acak)', 'New Shuffled Set')}</span>
                </button>
              </div>
            </div>
          ) : mode === 'partikel' && activeParticle ? (
            <div className="space-y-5">
              {/* Progress Bar & Quiet Metadata */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                  <span>
                    {level} · {activeParticle.pairFocus}
                    {retryOnlyIds ? t(' · Ulang Salah', ' · Retry Missed') : ''}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-on-surface">
                    {t('Soal', 'Q')} {index + 1}/{totalCount} ·{' '}
                    {t('Benar', 'Correct')} {score}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-200"
                    style={{
                      width: `${Math.round(((index + (isAnswered ? 1 : 0)) / Math.max(1, totalCount)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Prompt */}
              <div className="space-y-2 pt-1">
                <p className="font-kanji text-xl font-bold leading-relaxed text-on-surface sm:text-2xl">
                  {activeParticle.prompt}
                </p>
                {activeParticle.subPrompt && (
                  <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                    {activeParticle.subPrompt}
                  </p>
                )}
              </div>

              {/* 4 Choice Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                {activeParticle.options.map((opt, optIdx) => {
                  const isPicked = pickedOption === optIdx;
                  const isCorrectOpt = optIdx === activeParticle.correctIndex;
                  let toneClass =
                    'border-outline-variant bg-surface text-on-surface hover:border-outline hover:bg-surface-container';
                  if (pickedOption !== null) {
                    if (isCorrectOpt) {
                      toneClass =
                        'border-success bg-success-container text-on-success-container';
                    } else if (isPicked) {
                      toneClass =
                        'border-primary bg-primary-container text-on-primary-container';
                    } else {
                      toneClass =
                        'border-outline-variant/60 bg-surface text-on-surface-variant opacity-65';
                    }
                  }

                  return (
                    <button
                      key={`${activeParticle.id}-${optIdx}`}
                      type="button"
                      disabled={pickedOption !== null}
                      onClick={() => handlePickChoice(optIdx)}
                      className={`m3-tactile flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left font-kanji text-base font-bold transition-colors ${toneClass}`}
                    >
                      <span>{opt}</span>
                      {pickedOption !== null && isCorrectOpt && (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-success"
                          aria-hidden="true"
                        />
                      )}
                      {pickedOption !== null && isPicked && !isCorrectOpt && (
                        <XCircle
                          className="h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Post-Answer Explanation & Audio */}
              {pickedOption !== null && (
                <div className="space-y-3 border-t border-outline-variant pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                        pickedOption === activeParticle.correctIndex
                          ? 'text-success'
                          : 'text-primary'
                      }`}
                    >
                      {pickedOption === activeParticle.correctIndex ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{t('Benar', 'Correct')}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {t('Jawaban tepat', 'Correct answer')}:{' '}
                            {activeParticle.options[activeParticle.correctIndex]}
                          </span>
                        </>
                      )}
                    </p>

                    {activeParticle.speechText && (
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          speakJapanese(activeParticle.speechText!);
                        }}
                        className="m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-outline"
                      >
                        <Volume2
                          className="h-3.5 w-3.5 text-primary"
                          aria-hidden="true"
                        />
                        <span>{t('Dengar Kalimat', 'Listen')}</span>
                      </button>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                    {activeParticle.explanationId}
                  </p>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="m3-tactile inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover sm:w-auto"
                  >
                    <span>
                      {index + 1 >= totalCount
                        ? t('Lihat Hasil Sesi', 'View Results')
                        : t('Soal Berikutnya', 'Next Question')}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : activeConjugation ? (
            <div className="space-y-5">
              {/* Progress & Quiet Metadata */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                  <span>
                    {activeConjugation.groupLabel}
                    {retryOnlyIds ? t(' · Ulang Salah', ' · Retry Missed') : ''}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-on-surface">
                    {t('Soal', 'Q')} {index + 1}/{totalCount} ·{' '}
                    {t('Benar', 'Correct')} {score}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-200"
                    style={{
                      width: `${Math.round(((index + (isAnswered ? 1 : 0)) / Math.max(1, totalCount)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Base Word + Target Transformation Prompt */}
              <div className="flex flex-col gap-3 rounded-xl bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs text-on-surface-variant">
                    {t('Kata dasar', 'Base word')} · {activeConjugation.meaningId}
                  </p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-kanji text-3xl font-extrabold text-on-surface">
                      {activeConjugation.baseWord}
                    </span>
                    <span className="font-kanji text-sm text-on-surface-variant">
                      ({activeConjugation.baseReading})
                    </span>
                  </div>
                </div>

                <div className="border-t border-outline-variant pt-2.5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 sm:text-right">
                  <p className="text-xs font-semibold text-primary">
                    {t('Ubah ke bentuk:', 'Change to form:')}
                  </p>
                  <p className="mt-0.5 font-display text-lg font-extrabold text-on-surface">
                    {activeConjugation.targetFormLabelJa}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {activeConjugation.targetFormLabelId}
                  </p>
                </div>
              </div>

              {/* Choice vs Flip Mode */}
              {conjugationStyle === 'choice' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {activeConjugation.options.map((opt, optIdx) => {
                    const isPicked = pickedOption === optIdx;
                    const isCorrectOpt =
                      optIdx === activeConjugation.correctIndex;
                    let toneClass =
                      'border-outline-variant bg-surface text-on-surface hover:border-outline hover:bg-surface-container';
                    if (pickedOption !== null) {
                      if (isCorrectOpt) {
                        toneClass =
                          'border-success bg-success-container text-on-success-container';
                      } else if (isPicked) {
                        toneClass =
                          'border-primary bg-primary-container text-on-primary-container';
                      } else {
                        toneClass =
                          'border-outline-variant/60 bg-surface text-on-surface-variant opacity-65';
                      }
                    }

                    return (
                      <button
                        key={`${activeConjugation.id}-${optIdx}`}
                        type="button"
                        disabled={pickedOption !== null}
                        onClick={() => handlePickChoice(optIdx)}
                        className={`m3-tactile flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left font-kanji text-base font-bold transition-colors ${toneClass}`}
                      >
                        <span>{opt}</span>
                        {pickedOption !== null && isCorrectOpt && (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-success"
                            aria-hidden="true"
                          />
                        )}
                        {pickedOption !== null && isPicked && !isCorrectOpt && (
                          <XCircle
                            className="h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : !flipRevealed ? (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setFlipRevealed(true);
                    speakJapanese(activeConjugation.speechText);
                  }}
                  className="m3-tactile flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-outline bg-surface px-4 py-3 text-sm font-bold text-on-surface hover:bg-surface-container"
                >
                  <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>
                    {t(
                      'Tampilkan Jawaban & Dengar Suara',
                      'Show Answer & Play Audio',
                    )}
                  </span>
                </button>
              ) : (
                <div className="space-y-3 rounded-xl border border-outline-variant bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-on-surface-variant">
                        {t('Jawaban benar', 'Correct answer')}
                      </p>
                      <p className="font-kanji text-2xl font-extrabold text-primary">
                        {activeConjugation.correctAnswer}{' '}
                        <span className="text-sm font-medium text-on-surface-variant">
                          ({activeConjugation.correctReading})
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        speakJapanese(activeConjugation.speechText);
                      }}
                      className="m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface"
                    >
                      <Volume2
                        className="h-4 w-4 text-primary"
                        aria-hidden="true"
                      />
                      <span>{t('Putar', 'Play')}</span>
                    </button>
                  </div>

                  {flipResult === null && (
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleFlipSelfGrade('missed')}
                        className="m3-tactile min-h-[46px] rounded-xl border border-outline bg-surface-container-low px-3 py-2 text-xs font-bold text-on-surface hover:border-primary hover:text-primary"
                      >
                        {t('Belum Ingat (Ulang)', 'Missed (Retry)')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFlipSelfGrade('known')}
                        className="m3-tactile min-h-[46px] rounded-xl bg-success px-3 py-2 text-xs font-bold text-white hover:opacity-95"
                      >
                        {t('Sudah Tepat', 'Got It Right')}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Post-Answer Rule Explanation */}
              {isAnswered && (
                <div className="space-y-3 border-t border-outline-variant pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                        (conjugationStyle === 'choice' &&
                          pickedOption === activeConjugation.correctIndex) ||
                        flipResult === 'known'
                          ? 'text-success'
                          : 'text-primary'
                      }`}
                    >
                      {(conjugationStyle === 'choice' &&
                        pickedOption === activeConjugation.correctIndex) ||
                      flipResult === 'known' ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {t('Tepat:', 'Correct:')}{' '}
                            {activeConjugation.correctAnswer} (
                            {activeConjugation.correctReading})
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {t('Bentuk benar:', 'Correct form:')}{' '}
                            {activeConjugation.correctAnswer} (
                            {activeConjugation.correctReading})
                          </span>
                        </>
                      )}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        speakJapanese(activeConjugation.speechText);
                      }}
                      className="m3-tactile inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-outline"
                    >
                      <Volume2
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>{t('Dengar', 'Listen')}</span>
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                    {activeConjugation.ruleNoteId}
                  </p>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="m3-tactile inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover sm:w-auto"
                  >
                    <span>
                      {index + 1 >= totalCount
                        ? t('Lihat Hasil Sesi', 'View Results')
                        : t('Soal Berikutnya', 'Next Question')}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </section>

        {/* Right Zone: Control Deck & Quick Reference */}
        <aside className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-4">
          {mode === 'konjugasi' ? (
            <>
              <div className="space-y-2.5">
                <p className="font-display text-sm font-bold text-on-surface">
                  {t('Gaya Latihan', 'Drill Style')}
                </p>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-outline-variant bg-surface-container p-1">
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setConjugationStyle('choice');
                      resetRoundState(undefined, retryOnlyIds);
                    }}
                    className={`min-h-[44px] sm:min-h-[38px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                      conjugationStyle === 'choice'
                        ? 'bg-surface-container-low text-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {t('Pilihan Ganda', 'Multiple Choice')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setConjugationStyle('flip');
                      resetRoundState(undefined, retryOnlyIds);
                    }}
                    className={`min-h-[44px] sm:min-h-[38px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                      conjugationStyle === 'flip'
                        ? 'bg-surface-container-low text-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {t('Tebak Mandiri', 'Self Recall')}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-outline-variant pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-on-surface">
                    {t('Filter Bentuk Perubahan', 'Target Forms')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setSelectedForms(DEFAULT_FORMS_BY_LEVEL[level]);
                      resetRoundState(Date.now(), null);
                    }}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    {t('Standar', 'Default')} {level}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {CONJUGATION_FORM_META.map((meta) => {
                    const active = selectedForms.includes(meta.key);
                    return (
                      <button
                        key={meta.key}
                        type="button"
                        onClick={() => handleToggleForm(meta.key)}
                        aria-pressed={active}
                        className={`m3-tactile min-h-[44px] rounded-xl border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-primary bg-primary-container/50 text-on-surface'
                            : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline'
                        }`}
                      >
                        <span className="block font-kanji text-xs font-bold">
                          {meta.labelJa}
                        </span>
                        <span className="block truncate text-[11px] opacity-80">
                          {meta.labelId.replace(/\s*\(.*\)/, '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="font-display text-sm font-bold text-on-surface">
                {t('Tips Cepat Partikel', 'Quick Particle Notes')} {level}
              </p>
              <ul className="space-y-2.5 text-xs leading-relaxed text-on-surface-variant">
                {level === 'N5' && (
                  <>
                    <li>
                      <strong className="text-on-surface">は vs が:</strong>{' '}
                      {t(
                        'は menandai topik umum, が menandai subjek baru, keberadaan (います/あります), dan objek 好き・上手.',
                        'は marks the broad topic; が marks a new subject, existence (います/あります), and objects of 好き or 上手.',
                      )}
                    </li>
                    <li>
                      <strong className="text-on-surface">に vs で:</strong>{' '}
                      {t(
                        'に untuk titik lokasi diam/tujuan/jam, で untuk tempat aktivitas & alat.',
                        'に marks static location, destination, or exact time; で marks the place of an action or tool used.',
                      )}
                    </li>
                  </>
                )}
                {level === 'N4' && (
                  <>
                    <li>
                      <strong className="text-on-surface">まで vs までに:</strong>{' '}
                      {t(
                        'まで berarti berlangsung terus sampai jam tertentu; までに berarti tenggat paling lambat.',
                        'まで means continuing up until a time; までに sets a deadline ("by").',
                      )}
                    </li>
                    <li>
                      <strong className="text-on-surface">のに vs ので:</strong>{' '}
                      {t(
                        'ので = karena (sebab alami); のに = padahal (hasil bertentangan).',
                        'ので states a natural cause ("because"); のに expresses contrast ("even though").',
                      )}
                    </li>
                  </>
                )}
                {level === 'N3' && (
                  <>
                    <li>
                      <strong className="text-on-surface">にとって vs に対して:</strong>{' '}
                      {t(
                        'にとって = sudut pandang "bagi…"; に対して = sasaran sikap "terhadap…".',
                        'にとって gives a perspective ("for/to"); に対して marks the target of an attitude ("toward").',
                      )}
                    </li>
                    <li>
                      <strong className="text-on-surface">おかげで vs せいで:</strong>{' '}
                      {t(
                        'おかげで sebab positif ("berkat"); せいで sebab negatif ("gara-gara").',
                        'おかげで gives a positive cause ("thanks to"); せいで gives a negative cause ("because of").',
                      )}
                    </li>
                  </>
                )}
                {level === 'N2' && (
                  <>
                    <li>
                      <strong className="text-on-surface">ものの vs くせに:</strong>{' '}
                      {t(
                        'ものの bernada objektif ("meski sudah…"); くせに bernada menyindir.',
                        'ものの is neutral concession ("although"); くせに carries criticism or blame.',
                      )}
                    </li>
                    <li>
                      <strong className="text-on-surface">をめぐって vs に応じて:</strong>{' '}
                      {t(
                        'をめぐって = perdebatan seputar topik; に応じて = menyesuaikan kondisi.',
                        'をめぐって marks debate surrounding an issue; に応じて means adjusting according to a condition.',
                      )}
                    </li>
                  </>
                )}
                {level === 'N1' && (
                  <>
                    <li>
                      <strong className="text-on-surface">を問わず vs をよそに:</strong>{' '}
                      {t(
                        'を問わず = tanpa memandang syarat; をよそに = mengabaikan reaksi sekitar.',
                        'を問わず means regardless of; をよそに means ignoring others\' reactions or worries.',
                      )}
                    </li>
                    <li>
                      <strong className="text-on-surface">をもって vs を踏まえて:</strong>{' '}
                      {t(
                        'をもって = batas resmi/sarana formal; を踏まえて = berdasar fakta sebelumnya.',
                        'をもって marks a formal cutoff or means; を踏まえて means based on prior facts.',
                      )}
                    </li>
                  </>
                )}
              </ul>
            </div>
          )}

          <div className="border-t border-outline-variant pt-3">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                resetRoundState(Date.now(), null);
              }}
              className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
            >
              <Shuffle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{t('Acak Soal Baru', 'Shuffle New Set')}</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
