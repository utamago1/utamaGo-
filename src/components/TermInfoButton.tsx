import { useEffect, useId, useRef, useState } from 'react';
import { Info, X } from 'lucide-react';
import { vibrateTap } from '../utils/haptics';

export type BeginnerTermKey =
  | 'onyomi'
  | 'kunyomi'
  | 'furigana'
  | 'bunpou'
  | 'anki'
  | 'srs'
  | 'dokkai'
  | 'choukai'
  | 'keigo'
  | 'seion'
  | 'dakuten'
  | 'youon';

export const TERM_DEFINITIONS: Record<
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
      'Huruf hiragana kecil di atas atau samping kanji sebagai petunjuk cara membacanya.',
  },
  bunpou: {
    title: 'Bunpou (Tata Bahasa)',
    summary:
      'Pola kalimat bahasa Jepang untuk menyusun kata dengan urutan dan nuansa yang tepat.',
  },
  anki: {
    title: 'Anki (Kartu Hafalan Pintar)',
    summary:
      'Metode kartu bolak-balik yang otomatis menjadwalkan ulang kartu tepat sebelum kamu lupa, jadi hafalan lebih cepat menempel.',
  },
  srs: {
    title: 'Pengulangan Berkala (SRS)',
    summary:
      'Kartu yang masih sulit akan muncul lagi lebih cepat, sedangkan kartu yang sudah kamu ingat akan muncul beberapa hari kemudian.',
  },
  dokkai: {
    title: 'Dokkai (Membaca)',
    summary:
      'Latihan memahami isi bacaan bahasa Jepang, mulai dari pengumuman singkat sampai artikel panjang.',
  },
  choukai: {
    title: 'Choukai (Mendengarkan)',
    summary:
      'Latihan mendengarkan percakapan dan pengumuman bahasa Jepang lalu menjawab pertanyaan dari audio.',
  },
  keigo: {
    title: 'Keigo (Bahasa Sopan)',
    summary:
      'Tingkatan bahasa hormat Jepang yang dipakai saat berbicara dengan atasan, pelanggan, atau dalam situasi kerja formal.',
  },
  seion: {
    title: 'Seion (Huruf Dasar)',
    summary:
      '46 huruf dasar Hiragana atau Katakana sebelum diberi tanda titik dua atau gabungan huruf kecil.',
  },
  dakuten: {
    title: 'Dakuten & Handakuten',
    summary:
      'Tanda titik dua (゛) atau lingkaran kecil (゜) di kanan atas huruf kana untuk mengubah bunyinya, misalnya か (ka) jadi が (ga).',
  },
  youon: {
    title: 'Youon (Huruf Gabungan)',
    summary:
      'Gabungan huruf kana dengan や・ゆ・よ kecil untuk membuat bunyi baru, misalnya き + ゃ menjadi きゃ (kya).',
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
