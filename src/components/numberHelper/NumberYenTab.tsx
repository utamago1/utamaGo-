import { useMemo, useState } from 'react';
import {
  convertFractionToJapanese,
  convertPercentToJapanese,
  formatIndonesianInteger,
  FRACTION_EXTRA_PRESETS,
  FRACTION_PRESETS,
  NUMBER_PRESETS,
  PERCENT_PRESETS,
  PERCENT_SPECIAL_PRESETS,
  YEN_PRESETS,
} from '../../data/japaneseNumberConverterData';
import { vibrateTap } from '../../utils/haptics';
import { convertNumberToJapanese } from '../../utils/japaneseNumbers';
import { stopJapaneseSpeech } from '../../utils/japaneseSpeech';
import { ResultDisplayCard } from './ResultDisplayCard';

type NumberYenMode = 'number' | 'yen' | 'percent' | 'fraction';

interface NumberYenTabProps {
  speechSupported: boolean;
}

const MODE_CHIPS: ReadonlyArray<{ id: NumberYenMode; label: string }> = [
  { id: 'number', label: 'Angka' },
  { id: 'yen', label: 'Yen (円)' },
  { id: 'percent', label: 'Persen' },
  { id: 'fraction', label: 'Pecahan' },
];

export function NumberYenTab({ speechSupported }: NumberYenTabProps) {
  const [mode, setMode] = useState<NumberYenMode>('yen');
  const [rawDigits, setRawDigits] = useState<string>('10000');
  const [percentInput, setPercentInput] = useState<string>('30');
  const [numeratorInput, setNumeratorInput] = useState<string>('3');
  const [denominatorInput, setDenominatorInput] = useState<string>('4');

  const numericValue = useMemo(() => {
    const cleaned = rawDigits.replace(/[^\d]/g, '');
    if (!cleaned) return 0;
    return Math.min(999_999_999, Number.parseInt(cleaned, 10) || 0);
  }, [rawDigits]);

  const numberResult = useMemo(
    () => convertNumberToJapanese(numericValue, { asYen: mode === 'yen' }),
    [numericValue, mode],
  );

  const percentResult = useMemo(
    () => convertPercentToJapanese(percentInput),
    [percentInput],
  );

  const fractionResult = useMemo(
    () => convertFractionToJapanese(numeratorInput, denominatorInput),
    [numeratorInput, denominatorInput],
  );

  const activeResult =
    mode === 'percent'
      ? percentResult
      : mode === 'fraction'
        ? fractionResult
        : numberResult;

  const activeLabel =
    mode === 'yen'
      ? 'Harga / Uang Yen'
      : mode === 'number'
        ? 'Angka Biasa'
        : mode === 'percent'
          ? 'Persentase (％)'
          : 'Pecahan (分数)';

  return (
    <div className="space-y-4">
      {/* Sub-mode Segmented Chips */}
      <div
        role="group"
        aria-label="Pilih mode Angka dan Yen"
        className="grid grid-cols-4 gap-1 rounded-xl border border-outline-variant bg-surface-container p-1"
      >
        {MODE_CHIPS.map((chip) => {
          const active = mode === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setMode(chip.id);
              }}
              className={`min-h-[38px] whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition-colors sm:text-xs ${
                active
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Result Card */}
      <ResultDisplayCard
        label={activeLabel}
        result={activeResult}
        speechSupported={speechSupported}
      />

      {/* Mode 1 & 2: Angka & Yen */}
      {(mode === 'number' || mode === 'yen') && (
        <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="jp-number-input"
              className="text-xs font-bold text-on-surface"
            >
              Masukkan Angka (0 – 999.999.999)
            </label>
            <span className="rounded-md border border-outline-variant bg-surface px-2 py-0.5 font-mono text-xs font-bold text-primary">
              {mode === 'yen'
                ? `¥${formatIndonesianInteger(numericValue)}`
                : formatIndonesianInteger(numericValue)}
            </span>
          </div>

          <input
            id="jp-number-input"
            type="text"
            inputMode="numeric"
            value={rawDigits}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/[^\d]/g, '').slice(0, 9);
              setRawDigits(digitsOnly);
            }}
            placeholder="Contoh: 150000"
            className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-4 py-2.5 font-mono text-lg font-bold text-on-surface focus:border-primary focus:outline-none"
          />

          <div className="space-y-2">
            <p className="text-xs font-semibold text-on-surface-variant">
              {mode === 'yen'
                ? 'Nominal Yen yang sering dipakai di Jepang:'
                : 'Contoh angka (termasuk bacaan khusus 300, 600, 800, 3.000, 8.000):'}
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {(mode === 'yen' ? YEN_PRESETS : NUMBER_PRESETS).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setRawDigits(String(preset));
                  }}
                  className={`m3-tactile min-h-[42px] whitespace-nowrap rounded-xl border px-2 py-2 font-mono text-xs font-bold transition-colors ${
                    numericValue === preset
                      ? 'border-primary bg-primary-container/50 text-primary'
                      : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                  }`}
                >
                  {mode === 'yen'
                    ? `¥${formatIndonesianInteger(preset)}`
                    : formatIndonesianInteger(preset)}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Mode 3: Persen */}
      {mode === 'percent' && (
        <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
          <div className="space-y-1.5">
            <label
              htmlFor="jp-percent-input"
              className="block text-xs font-bold text-on-surface"
            >
              Masukkan Persen (bisa desimal, mis. 3,5)
            </label>
            <div className="relative">
              <input
                id="jp-percent-input"
                type="text"
                inputMode="decimal"
                value={percentInput}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .replace(/[^\d.,]/g, '')
                    .replace(/\./g, ',');
                  const parts = cleaned.split(',');
                  const sanitized =
                    parts.length > 1
                      ? `${parts[0].slice(0, 6)},${parts.slice(1).join('').slice(0, 4)}`
                      : cleaned.slice(0, 6);
                  setPercentInput(sanitized);
                }}
                placeholder="Contoh: 3,5 atau 30"
                className="min-h-[48px] w-full rounded-xl border border-outline bg-surface py-2.5 pl-4 pr-11 font-mono text-lg font-bold text-on-surface focus:border-primary focus:outline-none"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-base font-extrabold text-primary">
                %
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-on-surface-variant">
              Preset umum:
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {PERCENT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setPercentInput(preset);
                  }}
                  className={`m3-tactile min-h-[42px] whitespace-nowrap rounded-xl border px-1.5 py-2 font-mono text-xs font-bold transition-colors ${
                    percentInput === preset
                      ? 'border-primary bg-primary-container/50 text-primary'
                      : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-on-surface-variant">
              Latihan bacaan khusus, desimal &amp; 割 (wari):
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {PERCENT_SPECIAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setPercentInput(preset);
                  }}
                  className={`m3-tactile min-h-[40px] whitespace-nowrap rounded-xl border px-1.5 py-1.5 font-mono text-xs font-bold transition-colors ${
                    percentInput === preset
                      ? 'border-primary bg-primary-container/50 text-primary'
                      : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Mode 4: Pecahan */}
      {mode === 'fraction' && (
        <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2.5">
            <label className="space-y-1.5">
              <span className="block text-xs font-bold text-on-surface">
                Pembilang (atas)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={numeratorInput}
                onChange={(e) =>
                  setNumeratorInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                }
                placeholder="3"
                className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-3.5 py-2 font-mono text-lg font-bold text-on-surface focus:border-primary focus:outline-none"
              />
            </label>

            <span
              className="pb-2.5 font-mono text-2xl font-extrabold text-on-surface-variant"
              aria-hidden="true"
            >
              /
            </span>

            <label className="space-y-1.5">
              <span className="block text-xs font-bold text-on-surface">
                Penyebut (bawah)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={denominatorInput}
                onChange={(e) =>
                  setDenominatorInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                }
                placeholder="4"
                className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-3.5 py-2 font-mono text-lg font-bold text-on-surface focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-on-surface-variant">
              Pecahan yang paling sering dipakai:
            </p>
            <div className="grid grid-cols-4 gap-2">
              {FRACTION_PRESETS.map((preset) => {
                const active =
                  numeratorInput === String(preset.num) &&
                  denominatorInput === String(preset.den);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setNumeratorInput(String(preset.num));
                      setDenominatorInput(String(preset.den));
                    }}
                    className={`m3-tactile min-h-[42px] rounded-xl border px-2 py-2 font-mono text-xs font-bold transition-colors ${
                      active
                        ? 'border-primary bg-primary-container/50 text-primary'
                        : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 pt-0.5">
              {FRACTION_EXTRA_PRESETS.map((preset) => {
                const active =
                  numeratorInput === String(preset.num) &&
                  denominatorInput === String(preset.den);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setNumeratorInput(String(preset.num));
                      setDenominatorInput(String(preset.den));
                    }}
                    className={`m3-tactile min-h-[38px] rounded-xl border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
                      active
                        ? 'border-primary bg-primary-container/50 text-primary'
                        : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
