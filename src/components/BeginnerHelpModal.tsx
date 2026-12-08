import { useEffect } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Home,
  Layers,
  SlidersHorizontal,
  Type,
  User,
  X,
} from 'lucide-react';
import { APP_VERSION } from '../utils/appLegal';
import { vibrateTap } from '../utils/haptics';

interface BeginnerHelpModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToKana: () => void;
  onJumpToAnki: () => void;
  onJumpToLearn: () => void;
  onJumpToTryOut: () => void;
  onOpenSettings: () => void;
}

const MENU_GUIDE_ITEMS = [
  {
    icon: Home,
    name: 'Beranda',
    desc: 'Halaman utama untuk melihat target harian, lanjutan materi, dan ringkasan belajarmu.',
  },
  {
    icon: Layers,
    name: 'Hafalan',
    desc: 'Kartu bolak-balik pintar yang otomatis mengulang kosakata & tata bahasa sebelum kamu lupa.',
  },
  {
    icon: BookOpen,
    name: 'Materi',
    desc: 'Tempat belajar huruf Kana, Kanji, Kosakata, Tata Bahasa (Bunpou), dan Fondasi dari nol.',
  },
  {
    icon: ClipboardCheck,
    name: 'Tryout',
    desc: 'Simulasi ujian JLPT lengkap dengan penghitung waktu agar kamu terbiasa dengan soal asli.',
  },
  {
    icon: User,
    name: 'Profil',
    desc: 'Catatan kemajuan belajar, riwayat latihan, serta pengaturan akun dan sinkronisasi.',
  },
];

export function BeginnerHelpModal({
  open,
  onClose,
  onJumpToKana,
  onJumpToAnki,
  onJumpToLearn,
  onJumpToTryOut,
  onOpenSettings,
}: BeginnerHelpModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const quickSteps = [
    {
      step: '01',
      question: 'Belum bisa baca huruf Jepang sama sekali?',
      detail:
        'Mulai dari Hiragana & Katakana lengkap dengan suara, bacaan latin, dan animasi urutan goresan (kakijun).',
      cta: 'Buka Huruf Kana',
      onClick: () => {
        vibrateTap();
        onClose();
        onJumpToKana();
      },
    },
    {
      step: '02',
      question: 'Ingin hafalan kosakata tidak cepat lupa?',
      detail:
        'Latih 10–15 kartu hafalan tiap hari. Cukup ketuk kartu untuk melihat arti, lalu pilih seberapa ingat kamu.',
      cta: 'Buka Kartu Hafalan',
      onClick: () => {
        vibrateTap();
        onClose();
        onJumpToAnki();
      },
    },
    {
      step: '03',
      question: 'Ingin belajar Kanji, Kosakata & Tata Bahasa?',
      detail:
        'Buka halaman Materi per bab: ada animasi kakijun Kanji, mode Sembunyikan Arti, Dengar Otomatis, dan Kuis Cepat 5 soal di tiap bab.',
      cta: 'Buka Materi Belajar',
      onClick: () => {
        vibrateTap();
        onClose();
        onJumpToLearn();
      },
    },
    {
      step: '04',
      question: 'Sudah siap menguji kemampuan?',
      detail: 'Coba simulasi Try Out JLPT untuk melihat bagian mana yang sudah kuat dan mana yang perlu diulang.',
      cta: 'Buka Try Out',
      onClick: () => {
        vibrateTap();
        onClose();
        onJumpToTryOut();
      },
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="beginner-help-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface text-on-surface shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="beginner-help-modal-title"
                className="font-display text-lg font-extrabold tracking-tight text-on-surface sm:text-xl"
              >
                Panduan Cara Pakai
              </h2>
              <span className="rounded-md border border-outline-variant bg-surface-container-low px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                {APP_VERSION}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-on-surface-variant sm:text-sm">
              Penjelasan singkat biar langsung paham tanpa bingung.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label="Tutup panduan"
            className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Section 1: 4-Step Quick Start */}
          <section aria-labelledby="help-quickstart-heading" className="space-y-3">
            <h3
              id="help-quickstart-heading"
              className="font-display text-sm font-bold text-on-surface sm:text-base"
            >
              Bingung Mulai dari Mana?
            </h3>

            <ol className="divide-y divide-outline-variant rounded-2xl border border-outline-variant bg-surface-container-low">
              {quickSteps.map((item) => (
                <li
                  key={item.step}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 shrink-0 font-mono text-xs font-bold tabular-nums text-primary">
                      {item.step}.
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface">
                        {item.question}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface transition-colors hover:border-primary hover:text-primary"
                  >
                    <span>{item.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          </section>

          {/* Section 2: Arti 5 Menu Utama */}
          <section aria-labelledby="help-menus-heading" className="space-y-3">
            <h3
              id="help-menus-heading"
              className="font-display text-sm font-bold text-on-surface sm:text-base"
            >
              Arti 5 Menu Utama
            </h3>

            <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant bg-surface-container-low">
              {MENU_GUIDE_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.name} className="flex items-start gap-3 p-3.5">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                        {item.desc}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Section 3: Tips Nyaman untuk Pemula */}
          <section aria-labelledby="help-tips-heading" className="space-y-3">
            <h3
              id="help-tips-heading"
              className="font-display text-sm font-bold text-on-surface sm:text-base"
            >
              Tips Biar Belajar Lebih Nyaman
            </h3>

            <div className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-xs leading-relaxed text-on-surface-variant">
              <div className="flex items-start gap-2.5">
                <SlidersHorizontal
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <p>
                  <strong className="font-semibold text-on-surface">
                    Bacaan latin, suara pelan 0.75x &amp; dengar otomatis:
                  </strong>{' '}
                  Di halaman Materi, nyalakan{' '}
                  <span className="font-semibold text-on-surface">Latin: ON</span>{' '}
                  jika masih butuh cara baca, ketuk tombol{' '}
                  <span className="font-semibold text-on-surface">0.75x / 1x</span>{' '}
                  untuk memperlambat suara, atau pakai{' '}
                  <span className="font-semibold text-on-surface">Dengar Otomatis</span>{' '}
                  di bab Kosakata. Untuk keperluan sehari-hari, ada juga{' '}
                  <span className="font-semibold text-on-surface">Bahasa Kerja</span>{' '}
                  dan{' '}
                  <span className="font-semibold text-on-surface">Konverter Angka &amp; Yen</span>{' '}
                  di Beranda/Profil.
                </p>
              </div>
              <div className="flex items-start gap-2.5 border-t border-outline-variant pt-3">
                <Type
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p>
                    <strong className="font-semibold text-on-surface">
                      Tulisan terasa terlalu kecil?
                    </strong>{' '}
                    Kamu bisa memperbesar ukuran huruf aplikasi (Normal / Besar /
                    Ekstra) kapan saja lewat Pengaturan.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      onOpenSettings();
                    }}
                    className="m3-tactile mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-surface px-3.5 py-2 text-xs font-bold text-primary border border-outline-variant hover:border-primary"
                  >
                    <span>Atur Ukuran Teks di Pengaturan</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-outline-variant bg-surface-container/50 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            className="m3-tactile inline-flex min-h-[46px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
          >
            Mengerti, Mulai Belajar
          </button>
        </div>
      </div>
    </div>
  );
}
