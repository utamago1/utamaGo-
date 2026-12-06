import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
  PARTICLE_QUIZ,
  type FoundationQuizItem,
} from '../data/jlptFoundationsData';
import {
  MINI_CHOUKAI_DIALOGUES,
  MINI_DOKKAI_PASSAGES,
  type MiniChoukaiDialogue,
  type MiniDokkaiPassage,
} from '../data/miniPracticeData';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getFondasiMasteryCounts,
  isScoreMastered,
  loadFoundationsProgress,
  recordFondasiQuizResult,
  recordMiniPracticeResult,
  subscribeFoundationsProgress,
  type FondasiQuizTopicId,
  type FoundationsProgressStore,
  type MasteryScoreRecord,
} from '../utils/foundationsProgress';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import { speakJapanese, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

type FondasiTopic =
  | 'konjugasi'
  | 'partikel'
  | 'counter'
  | 'keigo'
  | 'mini-practice';

interface FondasiSectionProps {
  selectedLevel: JlptLevel;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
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
  const [isRetryMode, setIsRetryMode] = useState(false);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missedItems, setMissedItems] = useState<FoundationQuizItem[]>([]);
  const [done, setDone] = useState(false);

  const reset = () => {
    vibrateTap();
    setActiveItems(items);
    setIsRetryMode(false);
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
    setIsRetryMode(true);
    setIndex(0);
    setPicked(null);
    setScore(0);
    setMissedItems([]);
    setDone(false);
  };

  const current = activeItems[index];
  if (!current) return null;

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
          {isRetryMode && (
            <span className="text-[11px] font-semibold text-primary">
              · {t('Ulangi yang Salah', 'Retry Missed')}
            </span>
          )}
          {!isRetryMode && bestRecord && bestRecord.attempts > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-on-surface-variant">
              · {t('Terbaik', 'Best')} {bestRecord.bestScore}/{bestRecord.total}
            </span>
          )}
        </div>
        <span className="font-mono font-bold tabular-nums">
          {done
            ? `${score}/${activeItems.length}`
            : `${index + 1}/${activeItems.length}`}
        </span>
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
            <div className="rounded-xl border border-outline-variant bg-surface p-3.5 text-left">
              <p className="text-xs font-bold text-on-surface">
                {t(
                  `Perlu Diulang (${missedItems.length} soal)`,
                  `Needs Review (${missedItems.length} items)`,
                )}
              </p>
              <ul className="mt-2.5 divide-y divide-outline-variant/70">
                {missedItems.map((item) => (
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
                    {item.speechText && (
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          speakJapanese(item.speechText!);
                        }}
                        aria-label={t('Putar audio jawaban', 'Play answer audio')}
                        className="m3-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-primary hover:border-primary/40"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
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
          )}
        </div>
      )}
    </section>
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
              · {t(`Bacaan ~${passage.readTimeMin} mnt`, `~${passage.readTimeMin} min read`)}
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
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface hover:border-primary/40 hover:text-primary"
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
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface-variant hover:text-on-surface"
          >
            {showTranslation ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{showTranslation ? t('Tutup Arti', 'Hide') : t('Terjemahan', 'Translate')}</span>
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

      {/* Key vocabulary line (zero pill boxes) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-outline-variant pt-3 text-xs text-on-surface-variant">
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

      {/* Comprehension questions */}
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

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={playFullDialogue}
            className={`m3-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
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

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setShowScript((prev) => !prev);
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface-variant hover:text-on-surface"
          >
            {showScript ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{showScript ? t('Tutup Transkrip', 'Hide Script') : t('Transkrip', 'Script')}</span>
          </button>
        </div>
      </div>

      {showScript ? (
        <div className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface">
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
                className={`flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left transition-colors ${
                  active ? 'bg-primary-container/45' : 'hover:bg-surface-container-low'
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
        <p className="rounded-xl bg-surface px-4 py-3 text-xs text-on-surface-variant">
          {t(
            'Tip Choukai: Dengarkan dialognya dulu tanpa melihat transkrip, jawab soalnya, lalu buka Transkrip untuk mengecek kata yang terlewat.',
            'Listening tip: Play the dialogue first without reading the script, answer the question, then reveal the script to verify.',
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
      </div>
    </article>
  );
}

export function FondasiSection({
  selectedLevel,
  onAwardPracticeXp,
}: FondasiSectionProps) {
  const { t } = useLanguage();
  const [topic, setTopic] = useState<FondasiTopic>('konjugasi');
  const [subMode, setSubMode] = useState<'guide' | 'quiz'>('guide');
  const [selectedVerbId, setSelectedVerbId] = useState<string>(
    CONJUGATION_ENTRIES[0].id,
  );
  const [miniKind, setMiniKind] = useState<'dokkai' | 'choukai'>('dokkai');
  const [progress, setProgress] = useState<FoundationsProgressStore>(() =>
    loadFoundationsProgress(),
  );

  useEffect(() => subscribeFoundationsProgress(setProgress), []);

  const masteryCounts = useMemo(
    () => getFondasiMasteryCounts(progress),
    [progress],
  );

  const isTopicMastered = (id: FondasiTopic) => {
    if (id === 'mini-practice') {
      return (
        masteryCounts.completedDokkai >= MINI_DOKKAI_PASSAGES.length &&
        masteryCounts.completedChoukai >= MINI_CHOUKAI_DIALOGUES.length
      );
    }
    return isScoreMastered(progress.fondasi.quizzes[id as FondasiQuizTopicId]);
  };

  const selectedVerb = useMemo(
    () =>
      CONJUGATION_ENTRIES.find((item) => item.id === selectedVerbId) ??
      CONJUGATION_ENTRIES[0],
    [selectedVerbId],
  );

  const levelDokkai = useMemo(
    () => MINI_DOKKAI_PASSAGES.filter((p) => p.level === selectedLevel),
    [selectedLevel],
  );
  const levelChoukai = useMemo(
    () => MINI_CHOUKAI_DIALOGUES.filter((d) => d.level === selectedLevel),
    [selectedLevel],
  );

  const topics: ReadonlyArray<{ id: FondasiTopic; label: string }> = [
    { id: 'konjugasi', label: t('Konjugasi', 'Conjugation') },
    { id: 'partikel', label: t('Partikel', 'Particles') },
    { id: 'counter', label: t('Counter & Waktu', 'Counters & Time') },
    { id: 'keigo', label: 'Keigo' },
    { id: 'mini-practice', label: t('Dokkai · Choukai Mini', 'Mini Reading · Listening') },
  ];

  const handleChangeTopic = (next: FondasiTopic) => {
    vibrateTap();
    stopJapaneseSpeech();
    setTopic(next);
    setSubMode('guide');
  };

  const conjugationRows = [
    { label: '辞書形 · Kamus', value: selectedVerb.forms.dictionary },
    { label: 'ます形 · Sopan', value: selectedVerb.forms.polite },
    { label: 'て形 · Sambung', value: selectedVerb.forms.teForm },
    { label: 'ない形 · Negatif', value: selectedVerb.forms.naiForm },
    { label: 'た形 · Lampau', value: selectedVerb.forms.taForm },
    {
      label:
        selectedVerb.group === 'i-adj' || selectedVerb.group === 'na-adj'
          ? 'Lampau Negatif'
          : '可能形 · Bisa',
      value: selectedVerb.forms.potential,
    },
    {
      label:
        selectedVerb.group === 'i-adj' || selectedVerb.group === 'na-adj'
          ? 'Keterangan'
          : '意向形 · Ajakan',
      value: selectedVerb.forms.volitional,
    },
    {
      label:
        selectedVerb.group === 'i-adj' || selectedVerb.group === 'na-adj'
          ? 'Menjadi'
          : '受身形 · Pasif',
      value: selectedVerb.forms.passive,
    },
    {
      label:
        selectedVerb.group === 'i-adj' || selectedVerb.group === 'na-adj'
          ? 'Pengandaian'
          : '使役形 · Menyuruh',
      value: selectedVerb.forms.causative,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Topic Selector */}
      <div
        role="tablist"
        aria-label={t('Topik Fondasi JLPT', 'JLPT Foundation Topics')}
        className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-surface-container p-1"
      >
        {topics.map((item) => {
          const active = topic === item.id;
          const mastered = isTopicMastered(item.id);
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleChangeTopic(item.id)}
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
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Compact Editorial Mastery Strip + Quick Audio Speed */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-variant pb-2.5 text-xs text-on-surface-variant">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            {t('Progres Fondasi', 'Foundations Progress')} ·{' '}
            <strong className="font-mono tabular-nums text-on-surface">
              {masteryCounts.masteredQuizzes}/{masteryCounts.totalQuizzes}
            </strong>{' '}
            {t('latihan dikuasai', 'drills mastered')}
          </span>
          <span className="font-mono tabular-nums">
            Dokkai {masteryCounts.completedDokkai}/{MINI_DOKKAI_PASSAGES.length} ·
            Choukai {masteryCounts.completedChoukai}/{MINI_CHOUKAI_DIALOGUES.length}
          </span>
        </div>
        <QuickSpeechRateToggle />
      </div>

      {/* Mode Switch (Panduan vs Latihan Cepat) for the 4 foundation guides */}
      {topic !== 'mini-practice' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-on-surface-variant">
            {topic === 'konjugasi' &&
              t(
                'Aturan perubahan kata kerja Grup 1–3 & kata sifat dengan audio.',
                'Verb Group 1–3 & adjective conjugation reference with audio.',
              )}
            {topic === 'partikel' &&
              t(
                'Perbandingan partikel JLPT yang paling sering tertukar.',
                'Side-by-side guide for commonly confused JLPT particles.',
              )}
            {topic === 'counter' &&
              t(
                'Bacaan khusus tanggal, jam, menit, dan kata bantu bilangan.',
                'Irregular readings for dates, time, and Japanese counters.',
              )}
            {topic === 'keigo' &&
              t(
                'Tabel Sonkeigo (meninggikan lawan) vs Kenjougo (merendahkan diri).',
                'Respectful (Sonkeigo) vs Humble (Kenjougo) verb table.',
              )}
          </p>

          <div className="inline-grid grid-cols-2 gap-1 rounded-xl bg-surface-container p-1">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setSubMode('guide');
              }}
              className={`min-h-[40px] whitespace-nowrap rounded-lg px-3 text-xs font-bold ${
                subMode === 'guide'
                  ? 'bg-surface-container-low text-on-surface shadow-xs'
                  : 'text-on-surface-variant'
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
              className={`min-h-[40px] whitespace-nowrap rounded-lg px-3 text-xs font-bold ${
                subMode === 'quiz'
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              {t('Latihan', 'Drill')}
            </button>
          </div>
        </div>
      )}

      {/* 1. KONJUGASI */}
      {topic === 'konjugasi' &&
        (subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Cepat Konjugasi', 'Conjugation Quick Drill')}
            items={CONJUGATION_QUIZ}
            bestRecord={progress.fondasi.quizzes.konjugasi}
            onComplete={(score, total) =>
              recordFondasiQuizResult('konjugasi', score, total)
            }
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
            {/* Word selector list */}
            <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-3 lg:col-span-4">
              <p className="px-2 pb-2 text-xs font-bold text-on-surface-variant">
                {t('Pilih Kata Contoh (12 Pola)', 'Choose Sample Word (12 Patterns)')}
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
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
                      className={`m3-tactile flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-primary bg-primary-container/60 text-on-surface'
                          : 'border-transparent bg-surface text-on-surface hover:border-outline-variant'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-jp text-sm font-bold">
                          {item.word}
                        </p>
                        <p className="truncate text-[11px] text-on-surface-variant">
                          {item.meaningId}
                        </p>
                      </div>
                      <span className="shrink-0 font-jp text-[11px] text-on-surface-variant">
                        {item.reading}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conjugation table */}
            <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant pb-4">
                <div>
                  <p className="text-xs font-semibold text-primary">
                    {selectedVerb.groupLabel}
                  </p>
                  <h3 className="mt-0.5 font-jp text-2xl font-extrabold text-on-surface">
                    {selectedVerb.word}{' '}
                    <span className="text-base font-medium text-on-surface-variant">
                      ({selectedVerb.reading})
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    {selectedVerb.meaningId} · {selectedVerb.ruleNoteId}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    speakJapanese(
                      `${selectedVerb.word}、${selectedVerb.forms.polite}、${selectedVerb.forms.teForm}`,
                    );
                  }}
                  className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t('Dengar', 'Listen')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {conjugationRows.map((row) => (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      speakJapanese(row.value.replace(/\s*\(.*?\)/g, ''));
                    }}
                    className="m3-tactile flex min-h-[60px] flex-col justify-between rounded-xl border border-outline-variant bg-surface p-3 text-left hover:border-primary/40"
                  >
                    <span className="text-[11px] font-medium text-on-surface-variant">
                      {row.label}
                    </span>
                    <span className="mt-1 font-jp text-base font-bold text-on-surface">
                      {row.value}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ))}

      {/* 2. PARTIKEL */}
      {topic === 'partikel' &&
        (subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Pilih Partikel JLPT', 'JLPT Particle Drill')}
            items={PARTICLE_QUIZ}
            bestRecord={progress.fondasi.quizzes.partikel}
            onComplete={(score, total) =>
              recordFondasiQuizResult('partikel', score, total)
            }
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <div className="space-y-4">
            {PARTICLE_COMPARISON_GROUPS.map((group) => (
              <section
                key={group.id}
                className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-on-surface">
                    <span className="mr-2 font-jp text-primary">
                      {group.pairLabel}
                    </span>
                    {t(group.titleId, group.titleEn)}
                  </h3>
                  <span className="font-mono text-xs font-bold text-on-surface-variant">
                    {group.levelTag}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {group.items.map((item) => (
                    <div
                      key={item.particle}
                      className="flex flex-col justify-between space-y-2.5 rounded-xl border border-outline-variant bg-surface p-3.5"
                    >
                      <div>
                        <p className="font-jp text-sm font-extrabold text-primary">
                          {item.particle}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                          {item.roleId}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          speakJapanese(item.exampleJa);
                        }}
                        className="m3-tactile flex min-h-[48px] items-center justify-between gap-2 rounded-lg bg-surface-container-low px-3 py-2 text-left hover:bg-surface-container"
                      >
                        <div className="min-w-0">
                          <p className="font-jp text-sm font-bold text-on-surface">
                            {item.exampleJa}
                          </p>
                          <p className="text-[11px] text-on-surface-variant">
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

                <p className="border-t border-outline-variant pt-2.5 text-xs font-medium text-on-surface">
                  {group.memoryTrickId}
                </p>
              </section>
            ))}
          </div>
        ))}

      {/* 3. COUNTER & WAKTU */}
      {topic === 'counter' &&
        (subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Counter & Tanggal', 'Counters & Dates Drill')}
            items={COUNTER_QUIZ}
            bestRecord={progress.fondasi.quizzes.counter}
            onComplete={(score, total) =>
              recordFondasiQuizResult('counter', score, total)
            }
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {COUNTER_GROUPS.map((group) => (
              <section
                key={group.id}
                className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5"
              >
                <div>
                  <h3 className="font-display text-base font-bold text-on-surface">
                    {group.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-on-surface-variant">
                    {group.usageId}
                  </p>
                  <p className="mt-1 font-jp text-xs font-semibold text-primary">
                    {t('Kata tanya:', 'Question:')} {group.questionWord}
                  </p>
                </div>

                <div className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface">
                  {group.entries.map((entry) => (
                    <button
                      key={`${group.id}-${entry.num}`}
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        speakJapanese(entry.kanji.replace(/\s*\(.*?\)/g, ''));
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-surface-container-low"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="w-12 shrink-0 font-mono font-bold tabular-nums text-on-surface-variant">
                          {entry.num}
                        </span>
                        <span className="font-jp text-sm font-bold text-on-surface">
                          {entry.kanji}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-right">
                        <span className="font-jp font-semibold text-on-surface-variant">
                          {entry.reading}
                        </span>
                        {entry.irregular && (
                          <span className="font-mono text-[10px] font-bold text-primary">
                            *Khusus
                          </span>
                        )}
                        <Volume2
                          className="h-3.5 w-3.5 shrink-0 text-on-surface-variant"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ))}

      {/* 4. KEIGO */}
      {topic === 'keigo' &&
        (subMode === 'quiz' ? (
          <InlineFoundationQuiz
            title={t('Latihan Keigo (Sonkeigo vs Kenjougo)', 'Keigo Quick Drill')}
            items={KEIGO_QUIZ}
            bestRecord={progress.fondasi.quizzes.keigo}
            onComplete={(score, total) =>
              recordFondasiQuizResult('keigo', score, total)
            }
            onAwardPracticeXp={onAwardPracticeXp}
          />
        ) : (
          <div className="space-y-4">
            <section className="grid grid-cols-1 gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:grid-cols-3 sm:p-5">
              <div>
                <p className="font-display text-sm font-bold text-on-surface">
                  1. Teineigo (丁寧語)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                  Bahasa sopan standar (<span className="font-jp">です・ます</span>). Aman dipakai ke siapa saja.
                </p>
              </div>
              <div>
                <p className="font-display text-sm font-bold text-primary">
                  2. Sonkeigo (尊敬語)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                  Meninggikan tindakan <strong>lawan bicara / atasan / tamu</strong>. Pola umum: <span className="font-jp">お〜になる</span>.
                </p>
              </div>
              <div>
                <p className="font-display text-sm font-bold text-on-surface">
                  3. Kenjougo (謙譲語)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                  Merendahkan tindakan <strong>diri sendiri / tim kita</strong> demi menghormati lawan. Pola umum: <span className="font-jp">お〜する</span>.
                </p>
              </div>
            </section>

            <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
              {KEIGO_TABLE.map((row) => (
                <div key={row.id} className="space-y-2.5 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-on-surface">
                      {row.meaningId}
                    </h3>
                    <span className="font-jp text-xs text-on-surface-variant">
                      {row.plain} → {row.teineigo}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-xl border border-outline-variant bg-surface px-3 py-2.5">
                      <p className="text-[11px] font-bold text-primary">
                        Sonkeigo (Tindakan Lawan)
                      </p>
                      <p className="mt-0.5 font-jp text-sm font-bold text-on-surface">
                        {row.sonkeigo}
                      </p>
                    </div>
                    <div className="rounded-xl border border-outline-variant bg-surface px-3 py-2.5">
                      <p className="text-[11px] font-bold text-on-surface-variant">
                        Kenjougo (Tindakan Diri Sendiri)
                      </p>
                      <p className="mt-0.5 font-jp text-sm font-bold text-on-surface">
                        {row.kenjougo}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      speakJapanese(row.exampleJa);
                    }}
                    className="m3-tactile flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-left hover:bg-surface-container"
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
        ))}

      {/* 5. DOKKAI & CHOUKAI MINI */}
      {topic === 'mini-practice' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-on-surface-variant">
              {t(
                `Latihan singkat 3 menit untuk level JLPT ${selectedLevel}. Ganti level N5–N1 di bilah atas.`,
                `Quick 3-minute practice for JLPT ${selectedLevel}. Switch N5–N1 above.`,
              )}
            </p>
            <div className="inline-grid grid-cols-2 gap-1 rounded-xl bg-surface-container p-1">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  stopJapaneseSpeech();
                  setMiniKind('dokkai');
                }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold ${
                  miniKind === 'dokkai'
                    ? 'bg-surface-container-low text-primary shadow-xs'
                    : 'text-on-surface-variant'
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
                className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold ${
                  miniKind === 'choukai'
                    ? 'bg-surface-container-low text-primary shadow-xs'
                    : 'text-on-surface-variant'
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
      )}
    </div>
  );
}
