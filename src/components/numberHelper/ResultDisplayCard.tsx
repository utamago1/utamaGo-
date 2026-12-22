import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { ExtendedReadingResult } from '../../data/japaneseNumberConverterData';
import { vibrateTap } from '../../utils/haptics';
import { speakJapanese } from '../../utils/japaneseSpeech';

interface ResultDisplayCardProps {
  label: string;
  result: ExtendedReadingResult;
  speechSupported: boolean;
  periodBadge?: string;
  extraBadge?: string;
  highlighted?: boolean;
}

type CopyField = 'japanese' | 'kana' | 'romaji';

export function ResultDisplayCard({
  label,
  result,
  speechSupported,
  periodBadge,
  extraBadge,
  highlighted = false,
}: ResultDisplayCardProps) {
  const [copiedField, setCopiedField] = useState<CopyField | null>(null);

  useEffect(() => {
    if (!copiedField) return;
    const timer = window.setTimeout(() => setCopiedField(null), 1500);
    return () => window.clearTimeout(timer);
  }, [copiedField]);

  const handleCopy = (field: CopyField, value: string) => {
    if (!value || value === '—') return;
    vibrateTap();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).then(
        () => setCopiedField(field),
        () => {},
      );
    }
  };

  if (result.error) {
    return (
      <section
        aria-label="Peringatan konversi"
        className="flex items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary-container/30 p-4 text-xs leading-relaxed text-on-surface"
      >
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <p className="font-medium">{result.error}</p>
      </section>
    );
  }

  return (
    <section
      aria-label="Hasil bacaan bahasa Jepang"
      className={`space-y-3 rounded-2xl border p-4 transition-colors sm:p-5 ${
        highlighted
          ? 'border-primary bg-primary-container/20'
          : 'border-outline-variant bg-surface-container-low'
      }`}
    >
      {/* Top Row: Label, Badges, Dengar */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <p className="text-xs font-semibold text-primary">{label}</p>
          {extraBadge && (
            <span className="inline-flex items-center rounded-md border border-outline-variant bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold text-on-surface">
              {extraBadge}
            </span>
          )}
          {periodBadge && (
            <span className="inline-flex items-center rounded-md border border-primary/30 bg-primary-container/40 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
              {periodBadge}
            </span>
          )}
          {result.isIrregular && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-600/30 bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-200">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Bacaan khusus</span>
            </span>
          )}
        </div>

        {speechSupported && result.speechText && (
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              speakJapanese(result.speechText);
            }}
            aria-label="Dengarkan pelafalan bahasa Jepang"
            className="m3-tactile inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary shadow-xs hover:bg-primary-hover sm:min-h-[44px] sm:gap-2 sm:px-4"
          >
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Dengar</span>
          </button>
        )}
      </div>

      {/* 3-Line Reading Display */}
      <div className="min-w-0 space-y-1">
        <p
          lang="ja"
          className="font-jp text-[22px] font-extrabold leading-snug text-on-surface break-words sm:text-3xl"
        >
          {result.japanese}
        </p>
        <p
          lang="ja"
          className="font-jp text-base font-bold text-primary break-words"
        >
          {result.kana}
        </p>
        <p className="font-mono text-sm font-semibold text-on-surface-variant break-words">
          {result.romaji}
        </p>
        {result.subLabel && (
          <p className="pt-0.5 font-mono text-xs text-on-surface-variant">
            {result.subLabel}
          </p>
        )}
      </div>

      {/* Compact Copy Actions */}
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <span className="mr-0.5 text-[11px] font-semibold text-on-surface-variant">
          Salin:
        </span>
        {(
          [
            { key: 'japanese', label: 'Kanji', value: result.japanese },
            { key: 'kana', label: 'Kana', value: result.kana },
            { key: 'romaji', label: 'Romaji', value: result.romaji },
          ] as const
        ).map((item) => {
          const isCopied = copiedField === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleCopy(item.key, item.value)}
              className="m3-tactile inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-outline-variant bg-surface px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:border-primary/40 hover:text-on-surface"
            >
              {isCopied ? (
                <>
                  <Check className="h-3 w-3 text-primary" aria-hidden="true" />
                  <span className="text-primary">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>{item.label}</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Irregular Explanation Callout */}
      {result.isIrregular && result.irregularReason && (
        <div className="rounded-xl border border-amber-600/25 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-on-surface">
          <span className="font-bold text-amber-900 dark:text-amber-200">
            Kenapa berubah:{' '}
          </span>
          <span>{result.irregularReason}</span>
        </div>
      )}

      {/* Optional Alternate Form (e.g. 割/分, 半分, 20歳 reguler) */}
      {result.alternate && (
        <div className="space-y-1.5 rounded-xl border border-outline-variant bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-on-surface-variant">
              {result.alternate.label}
            </span>
            {speechSupported && result.alternate.speechText && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  speakJapanese(result.alternate!.speechText);
                }}
                className="m3-tactile inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-primary/30 bg-primary-container/40 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary-container/70"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dengar</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span lang="ja" className="font-jp text-lg font-extrabold text-on-surface">
              {result.alternate.japanese}
            </span>
            <span lang="ja" className="font-jp text-sm font-bold text-primary">
              {result.alternate.kana}
            </span>
            <span className="font-mono text-xs font-semibold text-on-surface-variant">
              {result.alternate.romaji}
            </span>
          </div>
          {result.alternate.note && (
            <p className="text-[11px] leading-relaxed text-on-surface-variant">
              {result.alternate.note}
            </p>
          )}
        </div>
      )}

      {/* General Footnote Tip */}
      {(result.tipId || result.extraNote) && (
        <p className="border-t border-outline-variant pt-3 text-xs leading-relaxed text-on-surface-variant">
          Catatan: {result.tipId || result.extraNote}
        </p>
      )}
    </section>
  );
}
