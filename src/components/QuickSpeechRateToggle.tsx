import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { vibrateTap } from '../utils/haptics';
import {
  formatSpeechRateLabel,
  isJapaneseSpeechSupported,
  loadSpeechPreferences,
  saveSpeechPreferences,
  subscribeSpeechPreferences,
  type SpeechPreferences,
} from '../utils/japaneseSpeech';

interface QuickSpeechRateToggleProps {
  className?: string;
  compact?: boolean;
}

const QUICK_RATE_OPTIONS = [
  { rate: 0.75, labelId: '0.75x Lambat', labelEn: '0.75x Slow' },
  { rate: 1.0, labelId: '1x Normal', labelEn: '1x Normal' },
] as const;

export function QuickSpeechRateToggle({
  className = '',
  compact = false,
}: QuickSpeechRateToggleProps) {
  const { t } = useLanguage();
  const [prefs, setPrefs] = useState<SpeechPreferences>(() =>
    loadSpeechPreferences(),
  );

  useEffect(() => subscribeSpeechPreferences(setPrefs), []);

  if (!isJapaneseSpeechSupported()) return null;

  const isSlow = prefs.rate < 0.9;

  if (compact) {
    const nextRate = isSlow ? 1.0 : 0.75;
    return (
      <button
        type="button"
        onClick={() => {
          vibrateTap();
          saveSpeechPreferences({ rate: nextRate });
        }}
        aria-label={t(
          `Kecepatan suara ${formatSpeechRateLabel(prefs.rate)}. Ketuk untuk ubah ke ${nextRate === 0.75 ? '0.75x lambat' : '1x normal'}`,
          `Audio speed ${formatSpeechRateLabel(prefs.rate)}. Tap to switch to ${nextRate === 0.75 ? '0.75x slow' : '1x normal'}`,
        )}
        title={t(
          'Ketuk untuk ubah kecepatan suara (0.75x / 1x)',
          'Tap to toggle audio speed (0.75x / 1x)',
        )}
        className={`m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-bold tabular-nums transition-colors ${
          isSlow
            ? 'border-primary/40 bg-primary-container/35 text-primary'
            : 'border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface'
        } ${className}`}
      >
        <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{formatSpeechRateLabel(prefs.rate)}</span>
      </button>
    );
  }

  const isCustomRate =
    Math.abs(prefs.rate - 0.75) >= 0.03 && Math.abs(prefs.rate - 1.0) >= 0.03;

  return (
    <div
      role="group"
      aria-label={t('Kecepatan suara pelafalan Jepang', 'Japanese audio playback speed')}
      className={`inline-flex items-center gap-1 rounded-xl bg-surface-container p-1 ${className}`}
    >
      <span
        className="inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-on-surface-variant whitespace-nowrap"
        title={t('Kecepatan suara Jepang', 'Japanese speech speed')}
      >
        <Volume2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span className="hidden sm:inline">{t('Suara', 'Audio')}</span>
      </span>

      {QUICK_RATE_OPTIONS.map((opt) => {
        const active = Math.abs(prefs.rate - opt.rate) < 0.03;
        return (
          <button
            key={opt.rate}
            type="button"
            aria-pressed={active}
            onClick={() => {
              vibrateTap();
              saveSpeechPreferences({ rate: opt.rate });
            }}
            className={`min-h-[36px] whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold tabular-nums transition-colors ${
              active
                ? 'bg-surface-container-low text-primary shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {t(opt.labelId, opt.labelEn)}
          </button>
        );
      })}

      {isCustomRate && (
        <span className="px-1.5 font-mono text-[11px] font-bold tabular-nums text-primary">
          {formatSpeechRateLabel(prefs.rate)}
        </span>
      )}
    </div>
  );
}
