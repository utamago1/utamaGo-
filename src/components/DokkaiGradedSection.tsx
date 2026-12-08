import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Newspaper,
  Play,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  getGradedDokkaiByLevel,
  parseRubyMarkup,
  type GradedDokkaiPassage,
} from '../data/dokkaiGradedData';
import type { JlptLevel } from '../data/utamagoContent';
import {
  isScoreMastered,
  loadFoundationsProgress,
  recordMiniPracticeResult,
  subscribeFoundationsProgress,
  type FoundationsProgressStore,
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
import { LiveJapaneseNewsReader } from './LiveJapaneseNewsReader';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

interface DokkaiGradedSectionProps {
  selectedLevel: JlptLevel;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

function RubyPassageText({
  markup,
  showFurigana,
  className = '',
}: {
  markup: string;
  showFurigana: boolean;
  className?: string;
}) {
  const segments = useMemo(() => parseRubyMarkup(markup), [markup]);
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.reading && showFurigana ? (
          <ruby key={i} className="ruby-align">
            {seg.text}
            <rp>(</rp>
            <rt className="font-kanji text-[0.58em] font-medium text-on-surface-variant select-none">
              {seg.reading}
            </rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </span>
  );
}

export function DokkaiGradedSection({
  selectedLevel,
  onAwardPracticeXp,
}: DokkaiGradedSectionProps) {
  const passages = useMemo(
    () => getGradedDokkaiByLevel(selectedLevel),
    [selectedLevel],
  );

  const [readingMode, setReadingMode] = useState<'curated' | 'live-news'>(
    'curated',
  );
  const [activePassageId, setActivePassageId] = useState<string | null>(null);
  const [showFurigana, setShowFurigana] = useState<boolean>(
    selectedLevel === 'N5' || selectedLevel === 'N4',
  );
  const [showTranslation, setShowTranslation] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [recordedIds, setRecordedIds] = useState<Record<string, boolean>>({});

  const [progress, setProgress] = useState<FoundationsProgressStore>(() =>
    loadFoundationsProgress(),
  );
  const [studyNotes, setStudyNotes] = useState<StudyNotesStore>(() =>
    loadStudyNotes(),
  );

  useEffect(() => {
    const unsubProgress = subscribeFoundationsProgress(setProgress);
    const unsubNotes = subscribeStudyNotes(setStudyNotes);
    return () => {
      unsubProgress();
      unsubNotes();
      stopJapaneseSpeech();
    };
  }, []);

  // Reset active passage and default furigana posture when switching JLPT level
  useEffect(() => {
    stopJapaneseSpeech();
    setIsSpeaking(false);
    setActivePassageId(null);
    setShowTranslation(false);
    setShowFurigana(selectedLevel === 'N5' || selectedLevel === 'N4');
  }, [selectedLevel]);

  const activePassage: GradedDokkaiPassage | null = useMemo(
    () => passages.find((p) => p.id === activePassageId) ?? null,
    [passages, activePassageId],
  );

  const completedInLevel = useMemo(
    () =>
      passages.filter((p) => Boolean(progress.fondasi.dokkai[p.id]?.attempts))
        .length,
    [passages, progress.fondasi.dokkai],
  );

  const handleOpenPassage = (passage: GradedDokkaiPassage) => {
    vibrateTap();
    stopJapaneseSpeech();
    setIsSpeaking(false);
    setActivePassageId(passage.id);
    setShowTranslation(false);
    setAnswers({});
  };

  const handleToggleAudio = (passage: GradedDokkaiPassage) => {
    vibrateTap();
    if (isSpeaking) {
      stopJapaneseSpeech();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakJapanese(passage.bodyJa, {
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleAnswerQuestion = (
    passage: GradedDokkaiPassage,
    questionId: string,
    optionIndex: number,
  ) => {
    if (answers[questionId] !== undefined) return;
    const question = passage.questions.find((q) => q.id === questionId);
    if (!question) return;

    const nextAnswers = { ...answers, [questionId]: optionIndex };
    setAnswers(nextAnswers);

    if (optionIndex === question.correctIndex) {
      vibrateSuccess();
    } else {
      vibrateError();
    }

    const allAnswered = passage.questions.every(
      (q) => nextAnswers[q.id] !== undefined,
    );
    if (allAnswered && !recordedIds[passage.id]) {
      const correctCount = passage.questions.filter(
        (q) => nextAnswers[q.id] === q.correctIndex,
      ).length;
      recordMiniPracticeResult(
        'dokkai',
        passage.id,
        correctCount,
        passage.questions.length,
      );
      setRecordedIds((prev) => ({ ...prev, [passage.id]: true }));
      const xp = correctCount === passage.questions.length ? 25 : 15;
      onAwardPracticeXp?.(xp, 'learn');
    }
  };

  const handleResetPassageQuestions = (passage: GradedDokkaiPassage) => {
    vibrateTap();
    setAnswers({});
    setRecordedIds((prev) => ({ ...prev, [passage.id]: false }));
  };

  if (readingMode === 'live-news') {
    return (
      <section
        aria-label={`Bacaan Berita Jepang Live ${selectedLevel}`}
        className="space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-primary">
              Bacaan Berita Asli · Rekomendasi {selectedLevel === 'N5' || selectedLevel === 'N4' ? 'Yasashii Asahi' : 'Google News Jepang'}
            </p>
            <h3 className="mt-0.5 font-display text-lg font-extrabold text-on-surface sm:text-xl">
              Latihan Membaca Berita Jepang
            </h3>
          </div>

          <div
            role="tablist"
            aria-label="Mode latihan bacaan"
            className="grid w-full grid-cols-2 gap-1 rounded-xl bg-surface-container p-1 sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={false}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setIsSpeaking(false);
                setReadingMode('curated');
              }}
              className="m3-tactile inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold text-on-surface-variant transition-colors hover:text-on-surface"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Dokkai JLPT</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={true}
              onClick={() => vibrateTap()}
              className="m3-tactile inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-surface-container-low px-3 py-1.5 text-xs font-bold text-on-surface shadow-xs transition-colors"
            >
              <Newspaper
                className="h-3.5 w-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>Berita Live</span>
            </button>
          </div>
        </div>

        <LiveJapaneseNewsReader
          selectedLevel={selectedLevel}
          onAwardPracticeXp={onAwardPracticeXp}
        />
      </section>
    );
  }

  if (!activePassage) {
    return (
      <section
        aria-label={`Daftar Bacaan Dokkai ${selectedLevel}`}
        className="space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-primary">
              Bacaan Pendek · JLPT {selectedLevel}
            </p>
            <h3 className="mt-0.5 font-display text-lg font-extrabold text-on-surface sm:text-xl">
              Latihan Membaca (Dokkai) {selectedLevel}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
              Pilih teks soal bergaya JLPT atau baca berita Jepang asli dari
              Yasashii Asahi &amp; Google News.
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <div
              role="tablist"
              aria-label="Mode latihan bacaan"
              className="grid w-full grid-cols-2 gap-1 rounded-xl bg-surface-container p-1 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={true}
                onClick={() => vibrateTap()}
                className="m3-tactile inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-surface-container-low px-3 py-1.5 text-xs font-bold text-on-surface shadow-xs transition-colors"
              >
                <BookOpen
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Dokkai JLPT</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={false}
                onClick={() => {
                  vibrateTap();
                  stopJapaneseSpeech();
                  setIsSpeaking(false);
                  setReadingMode('live-news');
                }}
                className="m3-tactile inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold text-on-surface-variant transition-colors hover:text-on-surface"
              >
                <Newspaper className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Berita Live</span>
              </button>
            </div>

            <p className="shrink-0 font-mono text-xs tabular-nums text-on-surface-variant">
              <strong className="font-bold text-on-surface">
                {completedInLevel}/{passages.length}
              </strong>{' '}
              bacaan selesai
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {passages.map((passage, idx) => {
            const record = progress.fondasi.dokkai[passage.id];
            const mastered = isScoreMastered(record);
            const hasAttempt = Boolean(record && record.attempts > 0);

            return (
              <button
                key={passage.id}
                type="button"
                onClick={() => handleOpenPassage(passage)}
                className="m3-tactile group flex min-h-[132px] w-full flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-left transition-colors hover:border-outline sm:p-5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                    <span>
                      0{idx + 1}. {passage.categoryId} · {passage.readTimeMin}{' '}
                      mnt · {passage.questions.length} soal
                    </span>
                    {hasAttempt && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 font-mono font-bold tabular-nums ${
                          mastered ? 'text-success' : 'text-primary'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {record.bestScore}/{record.total}
                        </span>
                      </span>
                    )}
                  </div>

                  <p className="font-kanji text-lg font-extrabold text-on-surface group-hover:text-primary">
                    {passage.titleJa}
                  </p>
                  <p className="text-xs font-medium text-on-surface-variant">
                    {passage.titleId}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-outline-variant pt-3 text-xs font-bold text-primary">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{hasAttempt ? 'Baca & Latih Lagi' : 'Mulai Baca'}</span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  const activeIndex = passages.findIndex((p) => p.id === activePassage.id);
  const nextPassage =
    activeIndex >= 0 && activeIndex + 1 < passages.length
      ? passages[activeIndex + 1]
      : null;
  const allQuestionsAnswered = activePassage.questions.every(
    (q) => answers[q.id] !== undefined,
  );
  const currentScore = activePassage.questions.filter(
    (q) => answers[q.id] === q.correctIndex,
  ).length;

  return (
    <section
      aria-label={`Bacaan ${activePassage.titleId}`}
      className="space-y-5"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3.5">
        <button
          type="button"
          onClick={() => {
            vibrateTap();
            stopJapaneseSpeech();
            setIsSpeaking(false);
            setActivePassageId(null);
          }}
          className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Daftar Bacaan {selectedLevel}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setShowFurigana((prev) => !prev);
            }}
            aria-pressed={showFurigana}
            className={`m3-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
              showFurigana
                ? 'border-primary bg-primary-container/60 text-on-surface'
                : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline'
            }`}
          >
            {showFurigana ? (
              <Eye className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Furigana {showFurigana ? 'Aktif' : 'Mati'}</span>
          </button>

          <QuickSpeechRateToggle />
        </div>
      </div>

      {/* 2-Zone Reading Desk */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Reading Sheet + Translation + Vocab */}
        <article className="space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-7 lg:col-span-7">
          <header className="space-y-1 border-b border-outline-variant pb-4">
            <p className="text-xs text-on-surface-variant">
              {selectedLevel} · {activePassage.categoryId} ·{' '}
              {activePassage.readTimeMin} menit baca
            </p>
            <h3 className="font-kanji text-xl font-extrabold leading-relaxed text-on-surface sm:text-2xl">
              <RubyPassageText
                markup={activePassage.titleRuby}
                showFurigana={showFurigana}
              />
            </h3>
            <p className="text-xs font-medium text-on-surface-variant sm:text-sm">
              {activePassage.titleId}
            </p>
          </header>

          {/* Audio Play Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleToggleAudio(activePassage)}
              className="m3-tactile inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
            >
              {isSpeaking ? (
                <>
                  <Square
                    className="h-3.5 w-3.5 fill-current"
                    aria-hidden="true"
                  />
                  <span>Hentikan Suara</span>
                </>
              ) : (
                <>
                  <Play
                    className="h-3.5 w-3.5 fill-current"
                    aria-hidden="true"
                  />
                  <span>Dengarkan Bacaan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowTranslation((prev) => !prev);
              }}
              className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface hover:border-outline"
            >
              {showTranslation ? (
                <EyeOff className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              )}
              <span>
                {showTranslation ? 'Sembunyikan Arti' : 'Lihat Terjemahan'}
              </span>
            </button>
          </div>

          {/* Japanese Body Text with Generous Line-Height for Ruby */}
          <div className="rounded-xl bg-surface p-4 sm:p-5">
            <p className="font-kanji text-base leading-[2.25] tracking-wide text-on-surface sm:text-[17px]">
              <RubyPassageText
                markup={activePassage.bodyRuby}
                showFurigana={showFurigana}
              />
            </p>
          </div>

          {showTranslation && (
            <div className="space-y-1 border-t border-outline-variant pt-4">
              <p className="text-xs font-bold text-primary">
                Terjemahan Bahasa Indonesia
              </p>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {activePassage.translationId}
              </p>
            </div>
          )}

          {/* Key Vocabulary Glossary */}
          <div className="space-y-2.5 border-t border-outline-variant pt-4">
            <p className="font-display text-sm font-bold text-on-surface">
              Kosakata Kunci
            </p>
            <ul className="divide-y divide-outline-variant">
              {activePassage.keyVocab.map((vocab, vIdx) => {
                const saveKey = `dokkai-${activePassage.id}-${vIdx}`;
                const saved = isStudyItemSaved(studyNotes, 'fondasi', saveKey);

                return (
                  <li
                    key={saveKey}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-kanji text-sm font-bold text-on-surface">
                        {vocab.ja}{' '}
                        <span className="font-normal text-on-surface-variant">
                          ({vocab.reading})
                        </span>
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {vocab.id}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Dengar ${vocab.ja}`}
                        onClick={() => {
                          vibrateTap();
                          speakJapanese(vocab.ja);
                        }}
                        className="m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-primary"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={
                          saved
                            ? `Hapus ${vocab.ja} dari tersimpan`
                            : `Simpan ${vocab.ja}`
                        }
                        aria-pressed={saved}
                        onClick={() => {
                          vibrateTap();
                          toggleStudyBookmark('fondasi', saveKey);
                        }}
                        className={`m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                          saved
                            ? 'text-primary'
                            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                        }`}
                      >
                        <Bookmark
                          className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </article>

        {/* Right: Comprehension Questions */}
        <aside className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <h4 className="font-display text-sm font-bold text-on-surface">
              Soal Pemahaman ({activePassage.questions.length} soal)
            </h4>
            {allQuestionsAnswered && (
              <span className="font-mono text-xs font-bold tabular-nums text-success">
                Skor {currentScore}/{activePassage.questions.length}
              </span>
            )}
          </div>

          <div className="space-y-6">
            {activePassage.questions.map((q, qIdx) => {
              const picked = answers[q.id];
              const isDone = picked !== undefined;
              const isCorrect = picked === q.correctIndex;

              return (
                <div key={q.id} className="space-y-2.5">
                  <div className="space-y-0.5">
                    <p className="font-kanji text-sm font-bold leading-relaxed text-on-surface">
                      {qIdx + 1}. {q.questionJa}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {q.questionId}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = picked === optIdx;
                      const isCorrectOpt = optIdx === q.correctIndex;
                      let tone =
                        'border-outline-variant bg-surface text-on-surface hover:border-outline';
                      if (isDone) {
                        if (isCorrectOpt) {
                          tone =
                            'border-success bg-success-container text-on-success-container';
                        } else if (isPicked) {
                          tone =
                            'border-primary bg-primary-container text-on-primary-container';
                        } else {
                          tone =
                            'border-outline-variant/60 bg-surface text-on-surface-variant opacity-65';
                        }
                      }

                      return (
                        <button
                          key={`${q.id}-${optIdx}`}
                          type="button"
                          disabled={isDone}
                          onClick={() =>
                            handleAnswerQuestion(activePassage, q.id, optIdx)
                          }
                          className={`m3-tactile flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left font-kanji text-xs font-semibold transition-colors sm:text-sm ${tone}`}
                        >
                          <span>{opt}</span>
                          {isDone && isCorrectOpt && (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-success"
                              aria-hidden="true"
                            />
                          )}
                          {isDone && isPicked && !isCorrectOpt && (
                            <XCircle
                              className="h-4 w-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {isDone && (
                    <p
                      className={`text-xs leading-relaxed ${
                        isCorrect
                          ? 'text-on-surface-variant'
                          : 'text-on-surface'
                      }`}
                    >
                      <strong
                        className={isCorrect ? 'text-success' : 'text-primary'}
                      >
                        {isCorrect ? 'Benar · ' : 'Pembahasan · '}
                      </strong>
                      {q.explanationId}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {allQuestionsAnswered && (
            <div className="flex flex-col gap-2 border-t border-outline-variant pt-4 sm:flex-row">
              <button
                type="button"
                onClick={() => handleResetPassageQuestions(activePassage)}
                className="m3-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ulangi Soal</span>
              </button>

              {nextPassage && (
                <button
                  type="button"
                  onClick={() => handleOpenPassage(nextPassage)}
                  className="m3-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                >
                  <span>Bacaan Berikutnya</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
