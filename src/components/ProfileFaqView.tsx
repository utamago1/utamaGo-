import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  History,
  Mail,
  MessageSquareText,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { FAQS } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import {
  APP_CHANGELOG,
  APP_VERSION,
  LEGAL_EFFECTIVE_DATE_EN,
  LEGAL_EFFECTIVE_DATE_ID,
  SUPPORT_EMAIL,
  type LegalModalTab,
} from '../utils/appLegal';
import { vibrateTap } from '../utils/haptics';

interface ProfileFaqViewProps {
  onBack: () => void;
  onOpenFeedback?: () => void;
  onOpenLegal?: (tab: LegalModalTab) => void;
  onOpenChangelog?: () => void;
}

export function ProfileFaqView({
  onBack,
  onOpenFeedback,
  onOpenLegal,
  onOpenChangelog,
}: ProfileFaqViewProps) {
  const { t } = useLanguage();
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    FAQS[0]?.id ?? null,
  );
  const [query, setQuery] = useState('');

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q),
    );
  }, [query]);

  const latestRelease = APP_CHANGELOG[0];

  return (
    <div className="space-y-6">
      {/* Sub-page navigation header */}
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            vibrateTap();
            onBack();
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('Kembali ke Profil', 'Back to Profile')}</span>
        </button>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
              {t('FAQ & Bantuan', 'FAQ & Help')}
            </h2>
            <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
              {APP_VERSION}
            </span>
          </div>
          <p className="text-[13px] text-on-surface-variant">
            {t(
              `Jawaban seputar fitur & cara belajar di UtamaGo! · Diperbarui ${LEGAL_EFFECTIVE_DATE_ID}.`,
              `Answers about UtamaGo! features and study workflow · Updated ${LEGAL_EFFECTIVE_DATE_EN}.`,
            )}
          </p>
        </div>
      </div>

      {/* Ringkasan Pembaruan Terbaru */}
      {latestRelease && (
        <section
          aria-label={t('Pembaruan Terbaru', 'Latest Updates')}
          className="space-y-2.5 rounded-2xl border border-outline-variant bg-surface-container-low p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-on-surface">
                {t('Yang Baru di', "What's New in")} {latestRelease.version}:{' '}
                {latestRelease.titleId}
              </h3>
            </div>
            <span className="text-xs text-on-surface-variant">
              {latestRelease.dateId}
            </span>
          </div>

          <ul className="space-y-1 text-xs leading-relaxed text-on-surface-variant">
            {latestRelease.changesId.map((line) => (
              <li key={line} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70"
                />
                <span>{line}</span>
              </li>
            ))}
          </ul>

          {onOpenChangelog && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenChangelog();
              }}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              <span>
                {t('Lihat semua Catatan Pembaruan', 'View full Changelog')}
              </span>
            </button>
          )}
        </section>
      )}

      {/* Pencarian cepat FAQ */}
      <div className="relative">
        <label htmlFor="faq-search-input" className="sr-only">
          {t(
            'Cari pertanyaan di FAQ & Bantuan',
            'Search questions in FAQ & Help',
          )}
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
          aria-hidden="true"
        />
        <input
          id="faq-search-input"
          type="text"
          inputMode="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            'Cari topik (mis. kakijun, suara, kuis, offline, try out)...',
            'Search topics (e.g. stroke order, audio, quiz, offline, mock exam)...',
          )}
          className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low py-2.5 pr-11 pl-10 text-sm text-on-surface placeholder:text-on-surface-variant transition-colors focus:border-primary focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setQuery('');
            }}
            aria-label={t('Hapus pencarian FAQ', 'Clear FAQ search')}
            className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Daftar FAQ accordion */}
      <section aria-label={t('Daftar Pertanyaan Umum', 'Frequently Asked Questions')}>
        {filteredFaqs.length === 0 ? (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center">
            <p className="text-sm font-semibold text-on-surface">
              {t(
                `Topik "${query}" tidak ditemukan`,
                `No FAQ matched "${query}"`,
              )}
            </p>
            <p className="mt-1 text-xs text-on-surface-variant">
              {t(
                'Coba kata kunci lain atau kirim pertanyaanmu lewat Lapor Bug & Saran di bawah.',
                'Try another keyword or send your question via Report Bug & Feedback below.',
              )}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
            {filteredFaqs.map((item) => {
              const isOpen = openFaqId === item.id || query.trim().length > 0;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      vibrateTap();
                      setOpenFaqId(openFaqId === item.id ? null : item.id);
                    }}
                    className="flex min-h-[54px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-surface"
                  >
                    <span className="font-display text-sm font-semibold leading-snug text-on-surface sm:text-[15px]">
                      {item.question}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-on-surface-variant transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-primary' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-on-surface-variant">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pintasan Bantuan Langsung */}
      <section
        aria-label={t('Butuh Bantuan Lebih Lanjut', 'Need More Help')}
        className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5"
      >
        <div>
          <h3 className="font-display text-sm font-bold text-on-surface">
            {t(
              'Masih ada pertanyaan atau kendala?',
              'Still have a question or issue?',
            )}
          </h3>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            {t(
              'Laporkan masalah materi/aplikasi, baca kebijakan privasi, atau kirim email langsung ke pengembang.',
              'Report a content or app issue, read the privacy policy, or email the developer directly.',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          {onOpenFeedback && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenFeedback();
              }}
              className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary transition-colors hover:bg-primary-hover sm:w-auto sm:px-3.5 sm:py-2"
            >
              <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('Lapor Bug & Saran', 'Report Bug & Feedback')}</span>
            </button>
          )}
          {onOpenLegal && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenLegal('privacy');
              }}
              className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-xs font-bold text-on-surface transition-colors hover:border-primary/40 hover:text-primary sm:w-auto sm:px-3.5 sm:py-2"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{t('Kebijakan Privasi', 'Privacy Policy')}</span>
            </button>
          )}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface sm:w-auto sm:px-3.5 sm:py-2"
          >
            <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{SUPPORT_EMAIL}</span>
          </a>
        </div>
      </section>

      <p className="text-xs text-on-surface-variant">
        {t(
          `*UtamaGo! ${APP_VERSION} · Bukan penyelenggara resmi JLPT. © 2026 UtamaGo!`,
          `*UtamaGo! ${APP_VERSION} · Not an official JLPT organizer. © 2026 UtamaGo!`,
        )}
      </p>
    </div>
  );
}
