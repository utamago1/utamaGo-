import { useMemo, useState } from 'react';
import { HelpCircle, Minus, Plus, Sparkles, Volume2 } from 'lucide-react';
import {
  convertCounterToJapanese,
  getCounterById,
  getCounterReferenceRows,
  JAPANESE_COUNTERS,
  type CounterId,
} from '../../data/japaneseNumberConverterData';
import { vibrateTap } from '../../utils/haptics';
import { speakJapanese, stopJapaneseSpeech } from '../../utils/japaneseSpeech';
import { ResultDisplayCard } from './ResultDisplayCard';

interface CounterTabProps {
  speechSupported: boolean;
}

const QUICK_COUNTS = [1, 2, 3, 4, 6, 8, 10, 20] as const;

export function CounterTab({ speechSupported }: CounterTabProps) {
  const [counterId, setCounterId] = useState<CounterId>('hon');
  const [countRaw, setCountRaw] = useState<string>('3');

  const activeDef = useMemo(() => getCounterById(counterId), [counterId]);
  const numericCount = useMemo(() => {
    const cleaned = countRaw.replace(/[^\d]/g, '');
    if (!cleaned) return 0;
    return Math.max(0, Math.min(99, Number.parseInt(cleaned, 10) || 0));
  }, [countRaw]);

  const result = useMemo(
    () => convertCounterToJapanese(counterId, countRaw),
    [counterId, countRaw],
  );

  const referenceRows = useMemo(
    () => getCounterReferenceRows(counterId),
    [counterId],
  );

  const adjustCount = (delta: number) => {
    vibrateTap();
    const next = Math.max(0, Math.min(99, numericCount + delta));
    setCountRaw(String(next));
  };

  return (
    <div className="space-y-4">
      {/* Counter Selector Chips */}
      <section className="space-y-2.5 rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 sm:p-4">
        <p className="text-xs font-bold text-on-surface">
          Pilih Satuan Hitung (Counter / 助数詞)
        </p>
        <div
          role="group"
          aria-label="Pilih counter bahasa Jepang"
          className="flex flex-wrap gap-1.5"
        >
          {JAPANESE_COUNTERS.map((counter) => {
            const active = counter.id === counterId;
            return (
              <button
                key={counter.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  vibrateTap();
                  stopJapaneseSpeech();
                  setCounterId(counter.id);
                  if (counter.id === 'tsu' && numericCount > 10) {
                    setCountRaw('3');
                  }
                }}
                className={`m3-tactile inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-primary bg-primary text-on-primary shadow-xs'
                    : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                }`}
              >
                <span lang="ja" className="font-jp text-sm font-extrabold">
                  {counter.kanji}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    active ? 'text-on-primary/90' : 'text-on-surface-variant'
                  }`}
                >
                  {counter.romajiLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Counter Info Box */}
        <div className="rounded-xl border border-outline-variant bg-surface px-3 py-2.5 text-xs">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span lang="ja" className="font-jp text-sm font-extrabold text-primary">
              {activeDef.kanji}（{activeDef.kanaLabel}）
            </span>
            <span className="font-bold text-on-surface">
              — {activeDef.titleId}
            </span>
          </div>
          <p className="mt-1 leading-relaxed text-on-surface-variant">
            {activeDef.usageId}
          </p>
          <p className="mt-1 text-[11px] text-on-surface-variant">
            <span className="font-semibold text-on-surface">Contoh benda:</span>{' '}
            {activeDef.examplesId}
          </p>
        </div>
      </section>

      {/* Result Card */}
      <ResultDisplayCard
        label={`Counter ${activeDef.kanji} · ${activeDef.titleId}`}
        result={result}
        speechSupported={speechSupported}
      />

      {/* Quantity Input + Stepper + Quick Chips */}
      <section className="space-y-3.5 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="jp-counter-qty-input"
            className="text-xs font-bold text-on-surface"
          >
            Jumlah (0–99{activeDef.maxRecommended ? `, ideal 1–${activeDef.maxRecommended}` : ''})
          </label>
          <span className="font-mono text-[11px] font-semibold text-on-surface-variant">
            {numericCount} {activeDef.kanji}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => adjustCount(-1)}
            disabled={numericCount <= 0}
            aria-label="Kurangi jumlah"
            className="m3-tactile inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-xl border border-outline bg-surface text-on-surface hover:border-primary/40 disabled:opacity-40"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>

          <input
            id="jp-counter-qty-input"
            type="text"
            inputMode="numeric"
            value={countRaw}
            onChange={(e) =>
              setCountRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 2))
            }
            placeholder="3"
            className="min-h-[46px] w-full rounded-xl border border-outline bg-surface px-4 py-2 text-center font-mono text-lg font-bold text-on-surface focus:border-primary focus:outline-none"
          />

          <button
            type="button"
            onClick={() => adjustCount(1)}
            disabled={numericCount >= 99}
            aria-label="Tambah jumlah"
            className="m3-tactile inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-xl border border-outline bg-surface text-on-surface hover:border-primary/40 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
          {QUICK_COUNTS.map((qty) => {
            const active = countRaw === String(qty);
            return (
              <button
                key={qty}
                type="button"
                onClick={() => {
                  vibrateTap();
                  setCountRaw(String(qty));
                }}
                className={`m3-tactile min-h-[40px] rounded-xl border px-2 py-1.5 font-mono text-xs font-bold transition-colors ${
                  active
                    ? 'border-primary bg-primary-container/50 text-primary'
                    : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                }`}
              >
                {qty}
              </button>
            );
          })}
        </div>
      </section>

      {/* Question Form Card */}
      <section className="flex items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-on-surface-variant">
            <HelpCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Bentuk pertanyaan ("Berapa...?")</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span lang="ja" className="font-jp text-lg font-extrabold text-on-surface">
              {activeDef.questionForm.japanese}
            </span>
            <span lang="ja" className="font-jp text-sm font-bold text-primary">
              {activeDef.questionForm.kana}
            </span>
            <span className="font-mono text-xs font-semibold text-on-surface-variant">
              {activeDef.questionForm.romaji}
            </span>
          </div>
          <p className="text-xs text-on-surface-variant">
            {activeDef.questionForm.meaningId}
          </p>
        </div>

        {speechSupported && (
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              speakJapanese(activeDef.questionForm.kana);
            }}
            aria-label={`Dengarkan bentuk pertanyaan ${activeDef.questionForm.japanese}`}
            className="m3-tactile inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary-container/40 px-3 py-2 text-xs font-bold text-primary hover:bg-primary-container/70"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>Dengar</span>
          </button>
        )}
      </section>

      {/* 1–10 Reference Table */}
      <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-3">
          <div>
            <h3 className="font-display text-sm font-bold text-on-surface">
              Tabel Bacaan 1–10 ({activeDef.kanji})
            </h3>
            <p className="text-[11px] text-on-surface-variant">
              Ketuk baris untuk memilih angka &amp; dengar suaranya.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-600/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Disorot = bacaan khusus</span>
          </span>
        </div>

        <div className="divide-y divide-outline-variant/60">
          {referenceRows.map((row) => {
            const isSelected = numericCount === row.count;
            return (
              <button
                key={row.count}
                type="button"
                onClick={() => {
                  vibrateTap();
                  setCountRaw(String(row.count));
                  if (speechSupported) {
                    speakJapanese(row.speechText);
                  }
                }}
                className={`m3-tactile flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-primary-container/35'
                    : row.isIrregular
                      ? 'bg-amber-500/8 hover:bg-amber-500/15'
                      : 'hover:bg-surface/70'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    lang="ja"
                    className="w-12 shrink-0 font-jp text-sm font-extrabold text-on-surface"
                  >
                    {row.japanese}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span lang="ja" className="font-jp text-sm font-bold text-primary">
                        {row.kana}
                      </span>
                      {row.isIrregular && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                          khusus
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-on-surface-variant">
                      {row.romaji}
                    </p>
                  </div>
                </div>

                {speechSupported && (
                  <Volume2
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Concise Sound-Change Pattern Note */}
        <div className="border-t border-outline-variant bg-surface px-4 py-3 text-xs leading-relaxed text-on-surface-variant">
          <span className="font-bold text-on-surface">Pola cepat perubahan bunyi: </span>
          Counter berawalan <span className="font-mono font-bold">h</span> (本・匹・杯) sering berubah menjadi{' '}
          <span className="font-mono font-bold">p</span> (1, 6, 8, 10) atau{' '}
          <span className="font-mono font-bold">b</span> (3). Angka{' '}
          <span className="font-mono font-bold">1, 6, 8, 10</span> paling sering memunculkan bunyi dobel{' '}
          <span lang="ja" className="font-jp font-bold text-primary">っ</span>.
        </div>
      </section>
    </div>
  );
}
