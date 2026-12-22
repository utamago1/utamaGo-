import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Coins,
  Hash,
  Volume2,
} from 'lucide-react';
import { vibrateTap } from '../utils/haptics';
import { convertTimeToJapanese } from '../utils/japaneseNumbers';
import {
  isJapaneseSpeechSupported,
  speakJapanese,
  stopJapaneseSpeech,
} from '../utils/japaneseSpeech';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';
import { CounterTab } from './numberHelper/CounterTab';
import { DateEraTab } from './numberHelper/DateEraTab';
import { NumberYenTab } from './numberHelper/NumberYenTab';

type HelperTab = 'yen' | 'time' | 'date' | 'counter';

interface JapaneseNumberHelperViewProps {
  onBack: () => void;
}

const TIME_PRESETS = [
  { label: '07:00', h: 7, m: 0 },
  { label: '08:30', h: 8, m: 30 },
  { label: '12:00', h: 12, m: 0 },
  { label: '16:15', h: 16, m: 15 },
  { label: '19:45', h: 19, m: 45 },
  { label: '21:10', h: 21, m: 10 },
] as const;

export function JapaneseNumberHelperView({
  onBack,
}: JapaneseNumberHelperViewProps) {
  const [activeTab, setActiveTab] = useState<HelperTab>('yen');
  const [hour, setHour] = useState<number>(8);
  const [minute, setMinute] = useState<number>(30);
  const speechSupported = useMemo(() => isJapaneseSpeechSupported(), []);

  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  const timeResult = useMemo(
    () => convertTimeToJapanese(hour, minute),
    [hour, minute],
  );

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
              Konverter angka, ¥, persen, pecahan, jam, era &amp; counter + suara.
            </p>
          </div>
        </div>
        {speechSupported && <QuickSpeechRateToggle compact />}
      </div>

      {/* Category Switcher (4 Tabs, fits 360px mobile cleanly) */}
      <div
        role="tablist"
        aria-label="Pilih mode konverter"
        className="grid grid-cols-4 gap-1 rounded-xl bg-surface-container p-1"
      >
        {(
          [
            { id: 'yen', label: 'Angka & Yen', icon: Coins },
            { id: 'time', label: 'Jam & Menit', icon: Clock },
            { id: 'date', label: 'Tanggal', icon: Calendar },
            { id: 'counter', label: 'Counter', icon: Hash },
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
              className={`inline-flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-center text-[10px] font-bold leading-tight transition-colors min-[400px]:text-[11px] sm:flex-row sm:gap-1.5 sm:px-2 sm:text-sm ${
                active
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Angka & Yen (+ Persen, Pecahan) */}
      {activeTab === 'yen' && (
        <NumberYenTab speechSupported={speechSupported} />
      )}

      {/* Tab 2: Jam & Menit (preserved verbatim) */}
      {activeTab === 'time' && (
        <>
          <section
            aria-label="Hasil bacaan bahasa Jepang"
            className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-xs font-semibold text-primary">
                {`Pukul ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`}
              </p>

              {speechSupported && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    speakJapanese(timeResult.speechText);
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
                {timeResult.japanese}
              </p>
              <p
                lang="ja"
                className="font-jp text-base font-bold text-primary break-words"
              >
                {timeResult.kana}
              </p>
              <p className="font-mono text-sm font-semibold text-on-surface-variant break-words">
                {timeResult.romaji}
              </p>
            </div>

            {timeResult.tipId && (
              <p className="border-t border-outline-variant pt-3 text-xs leading-relaxed text-on-surface-variant">
                Catatan: {timeResult.tipId}
              </p>
            )}
          </section>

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
        </>
      )}

      {/* Tab 3: Tanggal & Tahun Era */}
      {activeTab === 'date' && (
        <DateEraTab speechSupported={speechSupported} />
      )}

      {/* Tab 4: Counter */}
      {activeTab === 'counter' && (
        <CounterTab speechSupported={speechSupported} />
      )}
    </div>
  );
}
