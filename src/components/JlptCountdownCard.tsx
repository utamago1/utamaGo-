import { useMemo } from 'react';
import { CalendarDays } from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import { vibrateTap } from '../utils/haptics';
import {
  resolveNextJlptExam,
  type JlptExamSessionPreference,
} from '../utils/jlptCountdown';

interface JlptCountdownCardProps {
  targetLevel: JlptLevel;
  dailyMinutes: number;
  sessionPreference: JlptExamSessionPreference;
  onChangeSessionPreference: (next: JlptExamSessionPreference) => void;
  embedded?: boolean;
  variant?: 'card' | 'banner';
}

const SESSION_OPTIONS: ReadonlyArray<{
  id: JlptExamSessionPreference;
  label: string;
}> = [
  { id: 'auto', label: 'Terdekat' },
  { id: 'july', label: 'Juli' },
  { id: 'december', label: 'Desember' },
];

export function JlptCountdownCard({
  targetLevel,
  dailyMinutes,
  sessionPreference,
  onChangeSessionPreference,
  embedded = false,
  variant = 'card',
}: JlptCountdownCardProps) {
  const { lang, t } = useLanguage();
  const countdown = useMemo(
    () => resolveNextJlptExam(sessionPreference, dailyMinutes),
    [sessionPreference, dailyMinutes],
  );
  const formattedExamDate = useMemo(() => {
    if (lang !== 'en') return countdown.formattedDateId;
    return countdown.examDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [countdown.examDate, countdown.formattedDateId, lang]);

  if (variant === 'banner') {
    return (
      <section
        aria-label={t('Hitung Mundur Ujian JLPT', 'JLPT Exam Countdown')}
        className="w-full min-w-0 rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3.5 sm:px-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Left: Countdown metric + target + date */}
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="shrink-0">
              <p className="font-mono text-2xl font-extrabold leading-none tracking-tight tabular-nums text-primary sm:text-[26px]">
                {countdown.isExamDay
                  ? t('Hari H', 'Exam Day')
                  : `${t('H', 'D')}-${countdown.daysRemaining}`}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-on-surface-variant">
                Target {targetLevel}
              </p>
            </div>

            <div
              aria-hidden="true"
              className="h-9 w-px shrink-0 bg-outline-variant"
            />

            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold text-on-surface sm:text-sm">
                <CalendarDays
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="truncate">{formattedExamDate}</span>
              </p>
              <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                {countdown.isExamDay ? (
                  t(
                    'Semoga lancar mengerjakan ujian JLPT hari ini!',
                    'Best of luck on your JLPT exam today!',
                  )
                ) : countdown.estimatedTotalHours > 0 ? (
                  <>
                    {countdown.weeksRemaining >= 2
                      ? t(
                          `${countdown.weeksRemaining} minggu lagi`,
                          `${countdown.weeksRemaining} weeks left`,
                        )
                      : t(
                          `${countdown.daysRemaining} hari lagi`,
                          `${countdown.daysRemaining} days left`,
                        )}{' '}
                    · Est.{' '}
                    <span className="font-mono font-semibold tabular-nums text-on-surface">
                      ~{countdown.estimatedTotalHours} {t('jam', 'hrs')}
                    </span>{' '}
                    ({dailyMinutes} {t('mnt/hari', 'min/day')})
                  </>
                ) : (
                  <>
                    {t('Hitung mundur ujian JLPT', 'JLPT exam countdown')} ·{' '}
                    {dailyMinutes} {t('mnt/hari', 'min/day')}
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Right: Compact 3-way session selector */}
          <div
            role="radiogroup"
            aria-label={t('Pilih periode ujian JLPT', 'Select JLPT exam session')}
            className="grid w-full shrink-0 grid-cols-3 gap-1 rounded-xl bg-surface-container p-1 sm:w-auto sm:min-w-[232px]"
          >
            {SESSION_OPTIONS.map((opt) => {
              const active = sessionPreference === opt.id;
              const label =
                opt.id === 'auto'
                  ? t('Terdekat', 'Next')
                  : opt.id === 'july'
                    ? t('Juli', 'July')
                    : t('Desember', 'December');
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    vibrateTap();
                    onChangeSessionPreference(opt.id);
                  }}
                  className={`m3-tactile min-h-[38px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-surface-container-low text-on-surface shadow-xs'
                      : 'text-[#4b4b53] hover:text-on-surface dark:text-[#b4b4c0]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t('Hitung Mundur Ujian JLPT', 'JLPT Exam Countdown')}
      className={
        embedded
          ? 'w-full min-w-0 space-y-3.5'
          : 'w-full min-w-0 space-y-3.5 rounded-2xl border border-outline-variant bg-surface-container-low p-4'
      }
    >
      {/* Row 1: Single-line title & target level */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold text-on-surface">
          <CalendarDays
            className="h-3.5 w-3.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="truncate">{t('Hitung mundur JLPT', 'JLPT countdown')}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap font-mono text-xs font-bold text-primary">
          Target {targetLevel}
        </span>
      </div>

      {/* Row 2: Balanced metric + exam date & study estimate */}
      <div className="flex items-center gap-3.5">
        <div className="shrink-0">
          <p className="font-mono text-[28px] font-extrabold leading-none tracking-tight tabular-nums text-on-surface sm:text-3xl">
            {countdown.isExamDay
              ? t('Hari H', 'Exam Day')
              : `${t('H', 'D')}-${countdown.daysRemaining}`}
          </p>
          <p className="mt-1 text-xs font-medium text-[#4b4b53] dark:text-[#b4b4c0]">
            {countdown.isExamDay
              ? t('Hari ujian', 'Exam day')
              : countdown.weeksRemaining >= 2
                ? t(
                    `${countdown.weeksRemaining} minggu lagi`,
                    `${countdown.weeksRemaining} weeks left`,
                  )
                : t(
                    `${countdown.daysRemaining} hari lagi`,
                    `${countdown.daysRemaining} days left`,
                  )}
          </p>
        </div>

        <div
          aria-hidden="true"
          className="h-10 w-px shrink-0 bg-outline-variant"
        />

        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate text-sm font-bold leading-snug text-on-surface">
            {formattedExamDate}
          </p>
          <p className="text-xs leading-snug text-[#4b4b53] dark:text-[#b4b4c0]">
            {countdown.isExamDay ? (
              t(
                'Semoga lancar mengerjakan ujian hari ini!',
                'Best of luck on your exam today!',
              )
            ) : countdown.estimatedTotalHours > 0 ? (
              <>
                Est.{' '}
                <span className="font-mono font-semibold tabular-nums text-on-surface">
                  ~{countdown.estimatedTotalHours} {t('jam', 'hrs')}
                </span>{' '}
                {t('latihan', 'study')} ({dailyMinutes} {t('mnt/hari', 'min/day')})
              </>
            ) : (
              <>
                {t('Target rutin', 'Daily goal')} {dailyMinutes}{' '}
                {t('menit/hari', 'min/day')}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Row 3: Full-width segmented session selector */}
      <div
        role="radiogroup"
        aria-label={t('Pilih periode ujian JLPT', 'Select JLPT exam session')}
        className="grid w-full grid-cols-3 gap-1 rounded-xl bg-surface-container p-1"
      >
        {SESSION_OPTIONS.map((opt) => {
          const active = sessionPreference === opt.id;
          const label =
            opt.id === 'auto'
              ? t('Terdekat', 'Next')
              : opt.id === 'july'
                ? t('Juli', 'July')
                : t('Desember', 'December');
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                vibrateTap();
                onChangeSessionPreference(opt.id);
              }}
              className={`m3-tactile min-h-[44px] whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                active
                  ? 'bg-surface-container-low text-on-surface shadow-xs'
                  : 'text-[#4b4b53] hover:text-on-surface dark:text-[#b4b4c0]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
