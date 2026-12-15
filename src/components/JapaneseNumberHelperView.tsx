import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Coins,
  Volume2,
} from 'lucide-react';
import { vibrateTap } from '../utils/haptics';
import {
  convertDateToJapanese,
  convertNumberToJapanese,
  convertTimeToJapanese,
  SPECIAL_JAPANESE_DAYS,
} from '../utils/japaneseNumbers';
import {
  isJapaneseSpeechSupported,
  speakJapanese,
  stopJapaneseSpeech,
} from '../utils/japaneseSpeech';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

type HelperTab = 'yen' | 'time' | 'date';

interface JapaneseNumberHelperViewProps {
  onBack: () => void;
}

const YEN_PRESETS = [
  { label: '¥100', value: 100 },
  { label: '¥350', value: 350 },
  { label: '¥680', value: 680 },
  { label: '¥1.000', value: 1000 },
  { label: '¥3.500', value: 3500 },
  { label: '¥10.000', value: 10000 },
  { label: '¥50.000', value: 50000 },
  { label: '¥180.000', value: 180000 },
] as const;

const TIME_PRESETS = [
  { label: '07:00', h: 7, m: 0 },
  { label: '08:30', h: 8, m: 30 },
  { label: '12:00', h: 12, m: 0 },
  { label: '16:15', h: 16, m: 15 },
  { label: '19:45', h: 19, m: 45 },
  { label: '21:10', h: 21, m: 10 },
] as const;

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

export function JapaneseNumberHelperView({
  onBack,
}: JapaneseNumberHelperViewProps) {
  const [activeTab, setActiveTab] = useState<HelperTab>('yen');
  const [rawDigits, setRawDigits] = useState<string>('10000');
  const [asYen, setAsYen] = useState<boolean>(true);
  const [hour, setHour] = useState<number>(8);
  const [minute, setMinute] = useState<number>(30);
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [day, setDay] = useState<number>(() => new Date().getDate());
  const speechSupported = useMemo(() => isJapaneseSpeechSupported(), []);

  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  const numericValue = useMemo(() => {
    const cleaned = rawDigits.replace(/[^\d]/g, '');
    if (!cleaned) return 0;
    return Math.min(999_999_999, Number.parseInt(cleaned, 10) || 0);
  }, [rawDigits]);

  const numberResult = useMemo(
    () => convertNumberToJapanese(numericValue, { asYen }),
    [numericValue, asYen],
  );
  const timeResult = useMemo(
    () => convertTimeToJapanese(hour, minute),
    [hour, minute],
  );
  const dateResult = useMemo(
    () => convertDateToJapanese(month, day),
    [month, day],
  );

  const activeResult =
    activeTab === 'yen'
      ? numberResult
      : activeTab === 'time'
        ? timeResult
        : dateResult;

  return (
    <div className="mx-auto w-full max-w-[520px] space-y-5 px-4 pb-6 lg:max-w-5xl lg:px-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              stopJapaneseSpeech();
              onBack();
            }}
            className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface-container-low px-3.5 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-on-surface sm:text-xl">
              Angka, Jam, Tanggal &amp; Yen
            </h2>
            <p className="text-xs text-on-surface-variant">
              Ketik angka, harga, jam, atau tanggal untuk dengar cara bacanya.
            </p>
          </div>
        </div>
        {speechSupported && <QuickSpeechRateToggle compact />}
      </div>

      {/* Category Switcher */}
      <div
        role="tablist"
        aria-label="Pilih mode konverter"
        className="grid grid-cols-3 gap-1 rounded-xl bg-surface-container p-1"
      >
        {(
          [
            { id: 'yen', label: 'Angka & Yen', icon: Coins },
            { id: 'time', label: 'Jam & Menit', icon: Clock },
            { id: 'date', label: 'Tanggal', icon: Calendar },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setActiveTab(tab.id);
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-bold transition-colors sm:gap-1.5 sm:px-2 sm:text-sm ${
                active
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live Output Hero Card */}
      <section
        aria-label="Hasil bacaan bahasa Jepang"
        className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-xs font-semibold text-primary">
            {activeTab === 'yen'
              ? asYen
                ? 'Harga / Uang Yen'
                : 'Angka Biasa'
              : activeTab === 'time'
                ? `Pukul ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
                : `${day} ${MONTH_NAMES_ID[month - 1]}`}
          </p>

          {speechSupported && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                speakJapanese(activeResult.speechText);
              }}
              aria-label="Dengarkan pelafalan bahasa Jepang"
              className="m3-tactile inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary shadow-xs hover:bg-primary-hover sm:min-h-[44px] sm:gap-2 sm:px-4"
            >
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Dengar</span>
            </button>
          )}
        </div>

        <div className="min-w-0 space-y-1">
          <p
            lang="ja"
            className="font-jp text-[22px] font-extrabold leading-snug text-on-surface break-keep sm:text-3xl"
          >
            {activeResult.japanese}
          </p>
          <p
            lang="ja"
            className="font-jp text-base font-bold text-primary break-words"
          >
            {activeResult.kana}
          </p>
          <p className="font-mono text-sm font-semibold text-on-surface-variant break-words">
            {activeResult.romaji}
          </p>
        </div>

        {activeResult.tipId && (
          <p className="border-t border-outline-variant pt-3 text-xs leading-relaxed text-on-surface-variant">
            Catatan: {activeResult.tipId}
          </p>
        )}
      </section>

      {/* Controls per tab */}
      {activeTab === 'yen' && (
        <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="jp-number-input"
              className="text-xs font-bold text-on-surface"
            >
              Masukkan Angka (0 – 999.999.999)
            </label>
            <button
              type="button"
              role="switch"
              aria-checked={asYen}
              onClick={() => {
                vibrateTap();
                setAsYen((v) => !v);
              }}
              className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
                asYen
                  ? 'border-primary/40 bg-primary-container/50 text-primary'
                  : 'border-outline-variant bg-surface text-on-surface-variant'
              }`}
            >
              {asYen ? 'Mode Harga Yen (円): ON' : 'Mode Harga Yen (円): OFF'}
            </button>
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
              Contoh nominal yang sering dipakai di Jepang:
            </p>
            <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
              {YEN_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setRawDigits(String(preset.value));
                    setAsYen(true);
                  }}
                  className={`m3-tactile min-h-[42px] whitespace-nowrap rounded-xl border px-2 py-2 font-mono text-xs font-bold transition-colors ${
                    numericValue === preset.value
                      ? 'border-primary bg-primary-container/50 text-primary'
                      : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'time' && (
        <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="block text-xs font-bold text-on-surface">
                Jam (00–23)
              </span>
              <select
                value={hour}
                onChange={(e) => setHour(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-outline bg-surface px-3 py-2 font-mono text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
              >
                {Array.from({ length: 24 }, (_, idx) => (
                  <option key={idx} value={idx}>
                    {String(idx).padStart(2, '0')} ({idx < 12 ? 'Pagi' : 'Siang/Malam'})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-bold text-on-surface">
                Menit (00–59)
              </span>
              <select
                value={minute}
                onChange={(e) => setMinute(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-outline bg-surface px-3 py-2 font-mono text-sm font-bold text-on-surface focus:border-primary focus:outline-none"
              >
                {Array.from({ length: 60 }, (_, idx) => (
                  <option key={idx} value={idx}>
                    {String(idx).padStart(2, '0')} menit
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-on-surface-variant">
              Jam kerja &amp; jadwal harian:
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {TIME_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setHour(preset.h);
                    setMinute(preset.m);
                  }}
                  className={`m3-tactile min-h-[42px] rounded-xl border px-2 py-2 font-mono text-xs font-bold transition-colors ${
                    hour === preset.h && minute === preset.m
                      ? 'border-primary bg-primary-container/50 text-primary'
                      : 'border-outline-variant bg-surface text-on-surface hover:border-primary/40'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'date' && (
        <section className="space-y-4">
          <div className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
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
          </div>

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
        </section>
      )}
    </div>
  );
}
