import { useMemo, useState } from 'react';
import { AlertCircle, ArrowRightLeft, Info, Volume2 } from 'lucide-react';
import {
  convertEraToGregorian,
  convertGregorianToEra,
  getEraYearPresets,
  JAPANESE_ERAS,
  type JapaneseEraId,
} from '../../data/japaneseNumberConverterData';
import { vibrateTap } from '../../utils/haptics';
import {
  convertDateToJapanese,
  SPECIAL_JAPANESE_DAYS,
} from '../../utils/japaneseNumbers';
import { speakJapanese, stopJapaneseSpeech } from '../../utils/japaneseSpeech';
import { ResultDisplayCard } from './ResultDisplayCard';

type DateSubMode = 'date' | 'era';
type EraDirection = 'masehi-to-era' | 'era-to-masehi';

interface DateEraTabProps {
  speechSupported: boolean;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export function DateEraTab({ speechSupported }: DateEraTabProps) {
  const [subMode, setSubMode] = useState<DateSubMode>('date');

  // Tanggal state
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [day, setDay] = useState<number>(() => new Date().getDate());

  // Tahun Era state
  const [direction, setDirection] = useState<EraDirection>('masehi-to-era');
  const [gregorianYearInput, setGregorianYearInput] = useState<string>(() =>
    String(new Date().getFullYear()),
  );
  const [optionalMonth, setOptionalMonth] = useState<string>('');
  const [optionalDay, setOptionalDay] = useState<string>('');

  const [selectedEraId, setSelectedEraId] = useState<JapaneseEraId>('reiwa');
  const [eraYearInput, setEraYearInput] = useState<string>('1');

  const eraPresets = useMemo(() => getEraYearPresets(), []);

  const dateResult = useMemo(
    () => convertDateToJapanese(month, day),
    [month, day],
  );

  const gregorianToEraResponse = useMemo(() => {
    const m = optionalMonth ? Number.parseInt(optionalMonth, 10) : null;
    const d = optionalDay ? Number.parseInt(optionalDay, 10) : null;
    return convertGregorianToEra(gregorianYearInput, m, d);
  }, [gregorianYearInput, optionalMonth, optionalDay]);

  const eraToGregorianResponse = useMemo(
    () => convertEraToGregorian(selectedEraId, eraYearInput),
    [selectedEraId, eraYearInput],
  );

  const selectedEraInfo = useMemo(
    () => JAPANESE_ERAS.find((e) => e.id === selectedEraId) ?? JAPANESE_ERAS[0],
    [selectedEraId],
  );

  return (
    <div className="space-y-4">
      {/* Sub-mode Segmented Chips */}
      <div
        role="group"
        aria-label="Pilih mode Tanggal atau Tahun Era"
        className="grid grid-cols-2 gap-1 rounded-xl border border-outline-variant bg-surface-container p-1"
      >
        {(
          [
            { id: 'date', label: 'Tanggal' },
            { id: 'era', label: 'Tahun Era' },
          ] as const
        ).map((chip) => {
          const active = subMode === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setSubMode(chip.id);
              }}
              className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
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

      {/* MODE 1: TANGGAL */}
      {subMode === 'date' && (
        <div className="space-y-4">
          <ResultDisplayCard
            label={`${day} ${MONTH_NAMES_ID[month - 1]}`}
            result={dateResult}
            speechSupported={speechSupported}
          />

          <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="block text-xs font-bold text-on-surface">
                  Bulan
                </span>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="min-h-[46px] w-full rounded-xl border border-outline bg-surface px-3 py-2 text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
                >
                  {MONTH_NAMES_ID.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {idx + 1}. {name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="block text-xs font-bold text-on-surface">
                  Tanggal (1–31)
                </span>
                <select
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                  className="min-h-[46px] w-full rounded-xl border border-outline bg-surface px-3 py-2 font-mono text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
                >
                  {Array.from({ length: 31 }, (_, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      Tanggal {idx + 1}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* Quick Reference: Tricky Japanese Dates */}
          <div className="space-y-2.5">
            <h3 className="px-0.5 font-display text-sm font-bold text-on-surface">
              Tanggal Bacaan Khusus (Ketuk untuk Dengar)
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SPECIAL_JAPANESE_DAYS.map((item) => (
                <button
                  key={item.day}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setDay(item.day);
                    if (speechSupported) {
                      speakJapanese(item.kana);
                    }
                  }}
                  className={`m3-tactile flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    day === item.day
                      ? 'border-primary bg-primary-container/40'
                      : 'border-outline-variant bg-surface-container-low hover:border-primary/40'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-jp text-sm font-bold text-on-surface">
                      {item.kanji}{' '}
                      <span className="text-xs font-semibold text-primary">
                        {item.kana}
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-on-surface-variant">
                      {item.romaji}
                    </p>
                  </div>
                  {speechSupported && (
                    <Volume2
                      className="h-3.5 w-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: TAHUN ERA */}
      {subMode === 'era' && (
        <div className="space-y-4">
          {/* Direction Switcher */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface-container-low p-1.5">
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setDirection('masehi-to-era');
              }}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                direction === 'masehi-to-era'
                  ? 'bg-primary-container/70 text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>Masehi → Era</span>
            </button>
            <ArrowRightLeft
              className="h-3.5 w-3.5 shrink-0 text-on-surface-variant"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setDirection('era-to-masehi');
              }}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                direction === 'era-to-masehi'
                  ? 'bg-primary-container/70 text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>Era → Masehi</span>
            </button>
          </div>

          {/* Direction A: Masehi → Era */}
          {direction === 'masehi-to-era' && (
            <div className="space-y-4">
              {gregorianToEraResponse.error ? (
                <section className="flex items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary-container/30 p-4 text-xs leading-relaxed text-on-surface">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <p className="font-medium">{gregorianToEraResponse.error}</p>
                </section>
              ) : (
                <div className="space-y-3">
                  {gregorianToEraResponse.transitionNotice && (
                    <div className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary-container/25 px-3.5 py-2.5 text-xs leading-relaxed text-on-surface">
                      <Info
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <p>{gregorianToEraResponse.transitionNotice}</p>
                    </div>
                  )}

                  {gregorianToEraResponse.preMeijiNote && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-600/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-on-surface">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300"
                        aria-hidden="true"
                      />
                      <p>{gregorianToEraResponse.preMeijiNote}</p>
                    </div>
                  )}

                  {gregorianToEraResponse.items.map((item) => (
                    <ResultDisplayCard
                      key={`${item.eraId}-${item.eraYear}`}
                      label={`Era ${item.eraName}${item.isMatchedByDate ? ' · Cocok dengan tanggal' : ''}`}
                      result={item}
                      speechSupported={speechSupported}
                      extraBadge={item.abbreviation}
                      periodBadge={item.periodNote}
                      highlighted={Boolean(item.isMatchedByDate)}
                    />
                  ))}
                </div>
              )}

              {/* Input Card */}
              <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="jp-gregorian-year-input"
                    className="block text-xs font-bold text-on-surface"
                  >
                    Masukkan Tahun Masehi (mulai 1868)
                  </label>
                  <input
                    id="jp-gregorian-year-input"
                    type="text"
                    inputMode="numeric"
                    value={gregorianYearInput}
                    onChange={(e) => {
                      const next = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
                      setGregorianYearInput(next);
                      setOptionalMonth('');
                      setOptionalDay('');
                    }}
                    placeholder="Contoh: 2026"
                    className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-4 py-2.5 font-mono text-lg font-bold text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                {/* Optional Date Picker for Transition Years */}
                {gregorianToEraResponse.isTransitionYear && (
                  <div className="space-y-2 rounded-xl border border-outline-variant bg-surface p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-on-surface">
                        Pilih tanggal opsional (tahun peralihan {gregorianYearInput})
                      </span>
                      {(optionalMonth || optionalDay) && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            setOptionalMonth('');
                            setOptionalDay('');
                          }}
                          className="text-[11px] font-bold text-primary hover:underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label="Bulan opsional"
                        value={optionalMonth}
                        onChange={(e) => {
                          setOptionalMonth(e.target.value);
                          if (e.target.value && !optionalDay) {
                            setOptionalDay('1');
                          }
                        }}
                        className="min-h-[42px] w-full rounded-lg border border-outline bg-surface-container-low px-2.5 py-1.5 text-xs font-bold text-on-surface focus:border-primary focus:outline-none"
                      >
                        <option value="">Bulan (opsional)</option>
                        {MONTH_NAMES_ID.map((name, idx) => (
                          <option key={name} value={String(idx + 1)}>
                            {idx + 1}. {name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Tanggal opsional"
                        value={optionalDay}
                        onChange={(e) => setOptionalDay(e.target.value)}
                        disabled={!optionalMonth}
                        className="min-h-[42px] w-full rounded-lg border border-outline bg-surface-container-low px-2.5 py-1.5 font-mono text-xs font-bold text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                      >
                        <option value="">Tanggal</option>
                        {Array.from({ length: 31 }, (_, idx) => (
                          <option key={idx + 1} value={String(idx + 1)}>
                            {idx + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Year Presets */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-on-surface-variant">
                    Preset tahun penting:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {eraPresets.map((preset) => {
                      const active = gregorianYearInput === String(preset.year);
                      return (
                        <button
                          key={preset.year}
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            setGregorianYearInput(String(preset.year));
                            setOptionalMonth('');
                            setOptionalDay('');
                          }}
                          className={`m3-tactile min-h-[40px] rounded-xl border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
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
            </div>
          )}

          {/* Direction B: Era → Masehi */}
          {direction === 'era-to-masehi' && (
            <div className="space-y-4">
              {eraToGregorianResponse.error || !eraToGregorianResponse.item ? (
                <section className="flex items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary-container/30 p-4 text-xs leading-relaxed text-on-surface">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <p className="font-medium">
                    {eraToGregorianResponse.error ?? 'Masukkan tahun era yang valid.'}
                  </p>
                </section>
              ) : (
                <ResultDisplayCard
                  label={`Tahun Masehi: ${eraToGregorianResponse.item.gregorianYear}`}
                  result={eraToGregorianResponse.item}
                  speechSupported={speechSupported}
                  extraBadge={`${eraToGregorianResponse.item.gregorianYear} Masehi`}
                  periodBadge={eraToGregorianResponse.item.periodNote}
                />
              )}

              <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-on-surface">
                    Pilih Era Jepang
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {JAPANESE_ERAS.map((era) => {
                      const active = selectedEraId === era.id;
                      return (
                        <button
                          key={era.id}
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            setSelectedEraId(era.id);
                            const currentVal = Number.parseInt(eraYearInput, 10) || 1;
                            if (era.maxYear && currentVal > era.maxYear) {
                              setEraYearInput(String(era.maxYear));
                            }
                          }}
                          className={`m3-tactile flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition-colors ${
                            active
                              ? 'border-primary bg-primary-container/50 text-primary'
                              : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                          }`}
                        >
                          <span lang="ja" className="font-jp text-sm font-extrabold leading-tight">
                            {era.kanji}
                          </span>
                          <span className="text-[11px] font-semibold leading-tight">
                            {era.displayName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="jp-era-year-input"
                      className="text-xs font-bold text-on-surface"
                    >
                      Tahun ke- ({selectedEraInfo.displayName}
                      {selectedEraInfo.maxYear
                        ? `, 1–${selectedEraInfo.maxYear}`
                        : ', mulai 1'}
                      )
                    </label>
                    <span className="font-mono text-[11px] font-semibold text-on-surface-variant">
                      1 = 元年 (gannen)
                    </span>
                  </div>
                  <input
                    id="jp-era-year-input"
                    type="text"
                    inputMode="numeric"
                    value={eraYearInput}
                    onChange={(e) =>
                      setEraYearInput(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                    }
                    placeholder="1"
                    className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-4 py-2.5 font-mono text-lg font-bold text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { val: 1, label: '1 (元年)' },
                    { val: 4, label: '4年' },
                    { val: 7, label: '7年' },
                    { val: 9, label: '9年' },
                    ...(selectedEraInfo.maxYear
                      ? [{ val: selectedEraInfo.maxYear, label: `${selectedEraInfo.maxYear}年 (akhir)` }]
                      : [{ val: new Date().getFullYear() - 2018, label: 'Tahun ini' }]),
                  ]
                    .filter(
                      (btn, idx, arr) =>
                        (!selectedEraInfo.maxYear || btn.val <= selectedEraInfo.maxYear) &&
                        arr.findIndex((b) => b.val === btn.val) === idx,
                    )
                    .map((btn) => (
                      <button
                        key={btn.val}
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          setEraYearInput(String(btn.val));
                        }}
                        className={`m3-tactile min-h-[38px] rounded-xl border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
                          eraYearInput === String(btn.val)
                            ? 'border-primary bg-primary-container/50 text-primary'
                            : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                </div>
              </section>
            </div>
          )}

          {/* Compact 5-Era Reference Table */}
          <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
            <div className="border-b border-outline-variant px-4 py-3">
              <h3 className="font-display text-sm font-bold text-on-surface">
                Daftar Era Jepang (和暦)
              </h3>
              <p className="text-[11px] text-on-surface-variant">
                Rumus cepat: Tahun era = Tahun Masehi − (tahun mulai era − 1)
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-outline-variant bg-surface-container/60 text-[11px] font-bold text-on-surface-variant">
                  <tr>
                    <th className="px-3 py-2">Era</th>
                    <th className="px-2 py-2">Kode</th>
                    <th className="px-3 py-2">Mulai – Berakhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {JAPANESE_ERAS.map((era) => (
                    <tr key={era.id} className="hover:bg-surface/60">
                      <td className="px-3 py-2.5">
                        <div className="flex items-baseline gap-1.5">
                          <span lang="ja" className="font-jp text-sm font-extrabold text-on-surface">
                            {era.kanji}
                          </span>
                          <span className="font-semibold text-on-surface">
                            {era.displayName}
                          </span>
                        </div>
                        <p lang="ja" className="font-jp text-[11px] font-semibold text-primary">
                          {era.kana}
                        </p>
                      </td>
                      <td className="px-2 py-2.5 font-mono font-bold text-on-surface">
                        {era.code}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-on-surface-variant">
                        <p className="font-medium text-on-surface">
                          {era.startDateLabel} – {era.endDateLabel}
                        </p>
                        <p className="font-mono text-[10px]">
                          Tahun 1 = {era.startYear}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
