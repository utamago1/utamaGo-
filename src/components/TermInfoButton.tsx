import { useEffect, useId, useRef, useState } from 'react';
import { Info, X } from 'lucide-react';
import { vibrateTap } from '../utils/haptics';

export type BeginnerTermKey = 'onyomi' | 'kunyomi' | 'furigana' | 'bunpou';

const TERM_DEFINITIONS: Record<
  BeginnerTermKey,
  { title: string; summary: string }
> = {
  onyomi: {
    title: "On'yomi",
    summary:
      'Cara baca kanji serapan Tionghoa yang sering muncul saat dua kanji atau lebih digabung menjadi satu kata.',
  },
  kunyomi: {
    title: "Kun'yomi",
    summary:
      'Cara baca asli bahasa Jepang yang biasanya dipakai saat kanji berdiri sendiri atau diikuti hiragana.',
  },
  furigana: {
    title: 'Furigana',
    summary:
      'Huruf hiragana kecil sebagai petunjuk cara membaca kanji agar kamu lebih mudah melafalkannya.',
  },
  bunpou: {
    title: 'Bunpou',
    summary:
      'Pola tata bahasa Jepang untuk menyusun kalimat dengan urutan dan nuansa yang tepat.',
  },
};

interface TermInfoButtonProps {
  term: BeginnerTermKey;
  className?: string;
}

export function TermInfoButton({ term, className = '' }: TermInfoButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const popoverId = useId();
  const info = TERM_DEFINITIONS[term];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <span
      ref={containerRef}
      className={`relative inline-flex items-center align-middle ${className}`}
    >
      <button
        type="button"
        aria-label={`Penjelasan ${info.title}`}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          vibrateTap();
          setOpen((prev) => !prev);
        }}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label={`Apa itu ${info.title}`}
          onClick={(e) => e.stopPropagation()}
          className="absolute top-full left-0 z-40 mt-1.5 w-64 max-w-[82vw] rounded-xl border border-outline-variant bg-surface-container-low p-3 text-left shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-on-surface">{info.title}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={`Tutup penjelasan ${info.title}`}
              className="-mr-1 -mt-1 inline-flex h-6 w-6 items-center justify-center rounded-lg text-on-surface-variant hover:text-on-surface"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
            {info.summary}
          </p>
        </div>
      )}
    </span>
  );
}
