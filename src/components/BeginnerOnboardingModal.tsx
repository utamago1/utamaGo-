import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { BRAND_ASSETS, type JlptLevel } from '../data/utamagoContent';
import {
  DAILY_TARGET_OPTIONS,
  type DailyTargetTier,
} from '../utils/beginnerProgress';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';

interface BeginnerOnboardingModalProps {
  initialLevel?: JlptLevel;
  initialTargetHarian?: DailyTargetTier;
  onFinish: (result: {
    level: JlptLevel;
    mulaiDariNol: boolean;
    targetHarian: DailyTargetTier;
    openFirstLesson: boolean;
  }) => void;
  onSkip: () => void;
  onOpenLogin?: () => void;
}

const OTHER_LEVELS: ReadonlyArray<{
  level: JlptLevel;
  title: string;
  desc: string;
}> = [
  { level: 'N5', title: 'JLPT N5', desc: 'Sudah kenal hiragana/katakana, belajar dasar' },
  { level: 'N4', title: 'JLPT N4', desc: 'Paham dasar N5, lanjut percakapan sehari-hari' },
  { level: 'N3', title: 'JLPT N3', desc: 'Menengah, bacaan & kosakata harian' },
  { level: 'N2', title: 'JLPT N2', desc: 'Menengah atas, persiapan kerja/kuliah' },
  { level: 'N1', title: 'JLPT N1', desc: 'Mahir, bacaan akademis & berita' },
];

export function BeginnerOnboardingModal({
  initialLevel = 'N5',
  initialTargetHarian = 10,
  onFinish,
  onSkip,
  onOpenLogin,
}: BeginnerOnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [mulaiDariNol, setMulaiDariNol] = useState<boolean>(
    initialLevel === 'N5',
  );
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel>(initialLevel);
  const [targetHarian, setTargetHarian] =
    useState<DailyTargetTier>(initialTargetHarian);

  const effectiveLevel: JlptLevel = mulaiDariNol ? 'N5' : selectedLevel;
  const chosenTargetOption =
    DAILY_TARGET_OPTIONS.find((opt) => opt.value === targetHarian) ??
    DAILY_TARGET_OPTIONS[1];

  return (
    <div className="flex min-h-dvh flex-col bg-surface font-sans text-on-surface pt-safe pb-safe pl-safe pr-safe">
      {/* Top header */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-4 pt-4 pb-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-outline-variant bg-[#f6f5f0] p-0.5 dark:border-white/15 dark:bg-[#eae7df]">
            <img
              src={BRAND_ASSETS.logoPath}
              alt="Logo UtamaGo!"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain mix-blend-multiply"
            />
          </div>
          <span className="text-base font-extrabold tracking-tight text-on-surface">
            Utama<span className="text-primary">Go!</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-on-surface-variant tabular-nums">
            {step} / 3
          </span>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onSkip();
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-sm font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
          >
            Lewati
          </button>
        </div>
      </header>

      {/* Progress indicator */}
      <div className="mx-auto w-full max-w-md px-4 pt-1">
        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= step ? 'bg-primary' : 'bg-surface-container-high'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main Step Content */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-6 px-4 py-6">
        {step === 1 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
                Pilih level belajarmu
              </h1>
              <p className="text-sm text-on-surface-variant">
                Bisa langsung mulai tanpa login. Level bisa diubah kapan saja.
              </p>
            </div>

            {/* Highlighted: Mulai dari nol */}
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setMulaiDariNol(true);
                setSelectedLevel('N5');
              }}
              aria-pressed={mulaiDariNol}
              className={`m3-tactile flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                mulaiDariNol
                  ? 'border-primary bg-surface-container-low ring-2 ring-primary/25'
                  : 'border-outline-variant bg-surface-container-low hover:border-outline'
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-primary">
                  Disarankan untuk pemula
                </p>
                <p className="mt-0.5 text-base font-bold text-on-surface">
                  Mulai dari nol
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                  Mulai dari N5 dengan romaji aktif dan penjelasan istilah dasar.
                </p>
              </div>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                  mulaiDariNol
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface'
                }`}
              >
                {mulaiDariNol && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              </span>
            </button>

            <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
              {OTHER_LEVELS.map((opt) => {
                const active = !mulaiDariNol && selectedLevel === opt.level;
                return (
                  <button
                    key={opt.level}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      vibrateTap();
                      setMulaiDariNol(false);
                      setSelectedLevel(opt.level);
                    }}
                    className={`flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                      active ? 'bg-surface' : 'hover:bg-surface'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-on-surface">
                        {opt.title}
                      </p>
                      <p className="truncate text-xs text-on-surface-variant">
                        {opt.desc}
                      </p>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        active
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-outline-variant bg-surface'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
                Pilih target harian
              </h1>
              <p className="text-sm text-on-surface-variant">
                Menentukan batas kartu baru Anki dan target checklist harianmu.
              </p>
            </div>

            <div className="space-y-2.5">
              {DAILY_TARGET_OPTIONS.map((opt) => {
                const active = targetHarian === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      vibrateTap();
                      setTargetHarian(opt.value);
                    }}
                    className={`m3-tactile flex min-h-[76px] w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-primary bg-surface-container-low ring-2 ring-primary/25'
                        : 'border-outline-variant bg-surface-container-low hover:border-outline'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular-nums ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'border border-outline-variant bg-surface text-on-surface'
                        }`}
                      >
                        {opt.value}
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-bold text-on-surface">
                          {opt.label}
                          {opt.value === 10 && (
                            <span className="ml-2 text-xs font-semibold text-primary">
                              Disarankan
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-on-surface-variant">
                          {opt.subtitle}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                        active
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-outline-variant bg-surface'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
                Jalur belajarmu siap
              </h1>
              <p className="text-sm text-on-surface-variant">
                Ikuti urutan bab secara bertahap agar hafalan lebih tahan lama.
              </p>
            </div>

            <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
              <div className="flex items-center gap-3 px-4 py-3.5">
                <GraduationCap className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-on-surface-variant">Level Awal</p>
                  <p className="text-sm font-bold text-on-surface">
                    {mulaiDariNol
                      ? 'Mulai dari nol (JLPT N5 · Mode Pemula)'
                      : `JLPT ${effectiveLevel}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 px-4 py-3.5">
                <Clock className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-on-surface-variant">Target Harian</p>
                  <p className="text-sm font-bold text-on-surface">
                    {chosenTargetOption.label} ({chosenTargetOption.value} item/hari)
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 px-4 py-3.5">
                <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-on-surface-variant">Urutan Tiap Bab</p>
                  <p className="text-sm font-semibold text-on-surface">
                    Kanji → Kosakata → Bunpou → Mini Kuis
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Footer navigation buttons */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2.5">
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setStep((prev) => (prev === 3 ? 2 : 1));
                }}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-4 text-sm font-semibold text-on-surface transition-colors hover:border-outline"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali</span>
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setStep((prev) => (prev === 1 ? 2 : 3));
                }}
                className="m3-tactile inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <span>Lanjut</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  vibrateSuccess();
                  onFinish({
                    level: effectiveLevel,
                    mulaiDariNol,
                    targetHarian,
                    openFirstLesson: true,
                  });
                }}
                className="m3-tactile inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <span>Mulai Pelajaran Pertama</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {onOpenLogin && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onOpenLogin();
                }}
                className="inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold text-on-surface-variant hover:text-primary hover:underline"
              >
                Sudah punya akun? Masuk di sini
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
