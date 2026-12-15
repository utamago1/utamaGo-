import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ExternalLink,
  FileText,
  History,
  Instagram,
  Lock,
  Mail,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { BRAND_ASSETS } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import {
  APP_CHANGELOG,
  APP_VERSION,
  SUPPORT_EMAIL,
  type LegalModalTab,
} from '../utils/appLegal';
import { vibrateTap } from '../utils/haptics';
import {
  PARTNER_INSTAGRAM_HANDLE,
  PARTNER_INSTAGRAM_URL,
  TEACHER_INSTAGRAM_HANDLE,
  TEACHER_INSTAGRAM_URL,
} from '../utils/jlptReport';

const FOUNDER_MOTTO = 'Muda berkelana, Tua bercerita「若旅、老語」';
const PARTNER_PROFILE_LOCKED = true;

const OTHER_UTAMAGO_APPS = [
  {
    id: 'cv',
    name: 'UtamaGo! CV',
    badgeId: 'Pembuat CV Rirekisho · 100% Gratis',
    badgeEn: 'Rirekisho CV Builder · 100% Free',
    descriptionId:
      'Bantu susun CV Rirekisho Tokutei Ginou (特定技能履歴書) dengan terjemahan bahasa Jepang otomatis, riwayat sekolah & kerja, serta gabung lampiran sertifikat ke 1 file PDF A4.',
    descriptionEn:
      'Build Japanese Tokutei Ginou Rirekisho CVs (特定技能履歴書) with automatic Japanese translation, education & work history, and combined A4 PDF certificate attachments.',
    url: 'https://utamago-cv.vercel.app/',
    displayHost: 'utamago-cv.vercel.app',
    ctaId: 'Buka Pembuat CV',
    ctaEn: 'Open CV Builder',
    icon: FileText,
  },
  {
    id: 'kk',
    name: 'UtamaGo! KK',
    badgeId: 'Penerjemah Kartu Keluarga · 100% Gratis',
    badgeEn: 'Family Card Translator · 100% Free',
    descriptionId:
      'Alat bantu praktis untuk menerjemahkan Kartu Keluarga (KK) Indonesia ke format bahasa Jepang (戸籍謄本) secara cepat, rapi, dan 100% gratis.',
    descriptionEn:
      'A practical, 100% free tool to translate Indonesian Family Cards (KK) into clean Japanese format (戸籍謄本).',
    url: 'https://utamago-kk.vercel.app/',
    displayHost: 'utamago-kk.vercel.app',
    ctaId: 'Buka Penerjemah KK',
    ctaEn: 'Open KK Translator',
    icon: Users,
  },
] as const;

interface ProfileAboutViewProps {
  onBack: () => void;
  onOpenLegal?: (tab: LegalModalTab) => void;
  onOpenDeleteAccount?: () => void;
  focusChangelogNonce?: number;
}

export function ProfileAboutView({
  onBack,
  onOpenLegal,
  focusChangelogNonce,
}: ProfileAboutViewProps) {
  const { t } = useLanguage();
  const [logoFailed, setLogoFailed] = useState(false);
  const [showAllChangelog, setShowAllChangelog] = useState(false);
  const changelogSectionRef = useRef<HTMLElement | null>(null);
  const visibleReleases = showAllChangelog
    ? APP_CHANGELOG
    : APP_CHANGELOG.slice(0, 1);

  useEffect(() => {
    if (!focusChangelogNonce) return;
    const timer = window.setTimeout(() => {
      changelogSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [focusChangelogNonce]);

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

        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-on-surface sm:text-2xl">
            {t('Tentang UtamaGo!', 'About UtamaGo!')}
          </h2>
          <p className="mt-1 text-[13px] text-on-surface-variant">
            {t(
              'Informasi aplikasi, tim pengajar, disclaimer JLPT, dan kebijakan privasi.',
              'App overview, teaching team, JLPT disclaimer, and privacy information.',
            )}
          </p>
        </div>
      </div>

      {/* App Overview */}
      <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-outline-variant bg-paper-art p-2 dark:border-white/15">
            {!logoFailed ? (
              <img
                src={BRAND_ASSETS.logoPath}
                alt="Logo resmi UtamaGo!"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-contain mix-blend-multiply"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-display text-sm font-extrabold text-zinc-900">
                Utama<span className="text-red-600">Go!</span>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-bold text-on-surface">
                Utama<span className="text-primary">Go!</span>
              </h3>
              <span className="rounded-md border border-outline-variant bg-surface px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-on-surface-variant">
                {APP_VERSION}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              {t(
                'UtamaGo! adalah ruang belajar JLPT N5–N1 gratis yang menyatukan kartu hafalan Anki, Kana & Fondasi, Kanji (kakijun), Kosakata & Kamus, Bunpou, Materi Bacaan Berita Jepang ber-furigana (klik kata sulit → Anki), Bahasa Kerja & Konverter Angka/Yen, Arena Tantangan, hingga 15 paket Try Out lengkap dengan audio, pembahasan, dan sertifikat PDF.',
                'UtamaGo! is a free JLPT N5–N1 study companion uniting Anki flashcards, Kana & Foundations, Kanji (kakijun), Vocabulary & Dictionary, Bunpou grammar, Japanese News Reading with furigana (tap hard words → Anki), Workplace Japanese & Number/Yen Helper, Challenge Arena, and 15 JLPT Try Out exams with audio, explanations, and PDF certificates.',
              )}
            </p>
            <p className="text-xs leading-relaxed text-on-surface-variant">
              {t(
                'Filosofi nama: UtamaGo! menggabungkan nama pendiri (Utama) dengan kata Jepang "Tamago" (telur), sebagai tanda langkah awal belajar bahasa Jepang.',
                'Name philosophy: UtamaGo! pairs the founder\'s name (Utama) with the Japanese word "Tamago" (egg), marking the first step in learning Japanese.',
              )}
            </p>
            <p className="font-display text-sm font-semibold text-primary">
              {t(
                'Belajar rutin dari dasar sampai siap menghadapi JLPT.',
                'Steady daily practice from the basics to JLPT exam day.',
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Catatan Pembaruan (Changelog) */}
      <section
        ref={changelogSectionRef}
        id="catatan-pembaruan"
        aria-label="Catatan Pembaruan Aplikasi"
        className="scroll-mt-20 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-on-surface">
              Catatan Pembaruan (Changelog)
            </h3>
          </div>
          <span className="font-mono text-xs font-semibold text-primary">
            Terbaru: {APP_VERSION}
          </span>
        </div>

        <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
          {visibleReleases.map((release, idx) => (
            <article key={release.version} className="space-y-2.5 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                      idx === 0
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface-variant'
                    }`}
                  >
                    {release.version}
                  </span>
                  <h4 className="font-display text-sm font-bold text-on-surface">
                    {release.titleId}
                  </h4>
                </div>
                <span className="text-xs text-on-surface-variant">
                  {release.dateId}
                </span>
              </div>

              <ul className="space-y-1.5 text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
                {release.changesId.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}

          {APP_CHANGELOG.length > 1 && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowAllChangelog((prev) => !prev);
              }}
              aria-expanded={showAllChangelog}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 bg-surface/60 px-4 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-surface"
            >
              <span>
                {showAllChangelog
                  ? 'Tutup Riwayat Versi Sebelumnya'
                  : `Lihat Riwayat Versi Sebelumnya (${APP_CHANGELOG.length - 1} versi)`}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  showAllChangelog ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </section>

      {/* Other UtamaGo! Apps */}
      <section
        aria-label={t('Aplikasi Lain UtamaGo!', 'Other UtamaGo! Apps')}
        className="space-y-3"
      >
        <div>
          <h3 className="font-display text-base font-bold text-on-surface">
            {t('Aplikasi Lain UtamaGo!', 'Other UtamaGo! Apps')}
          </h3>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            {t(
              'Alat bantu gratis lainnya dari UtamaGo! untuk persiapan kerja ke Jepang. Ketuk kartu untuk langsung membuka.',
              'Other free tools from UtamaGo! for preparing work documents for Japan. Tap a card to open directly.',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low md:grid-cols-2 md:divide-x md:divide-y-0">
          {OTHER_UTAMAGO_APPS.map((app) => {
            const Icon = app.icon;
            return (
              <a
                key={app.id}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => vibrateTap()}
                className="group flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-surface sm:p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container/70 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="font-display text-base font-bold text-on-surface group-hover:text-primary">
                        {app.name}
                      </h4>
                      <p className="text-xs font-semibold text-primary">
                        {t(app.badgeId, app.badgeEn)}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
                    {t(app.descriptionId, app.descriptionEn)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-outline-variant/70 pt-3">
                  <span className="truncate font-mono text-[11px] text-on-surface-variant">
                    {app.displayHost}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-outline-variant bg-surface px-3 py-1.5 text-xs font-bold text-on-surface transition-colors group-hover:border-primary/40 group-hover:text-primary">
                    <span>{t(app.ctaId, app.ctaEn)}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* Official Non-Affiliation Disclaimer & Legal Shortcuts */}
      <section
        aria-label={t('Disclaimer dan Dokumen Legal', 'Disclaimer & Legal Documents')}
        className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container/70 text-primary">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-on-surface sm:text-base">
              {t('Disclaimer Non-Afiliasi JLPT', 'JLPT Non-Affiliation Disclaimer')}
            </h3>
            <p className="text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
              {t(
                'UtamaGo! adalah aplikasi belajar mandiri independen dan BUKAN penyelenggara resmi ujian JLPT. UtamaGo! tidak berafiliasi dengan The Japan Foundation maupun Japan Educational Exchanges and Services (JEES). Skor Try Out dan estimasi kesiapan hanya untuk evaluasi latihan mandiri.',
                'UtamaGo! is an independent self-study app and is NOT an official JLPT organizer. UtamaGo! is not affiliated with The Japan Foundation or Japan Educational Exchanges and Services (JEES). Try Out scores and readiness estimates are for independent practice only.',
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 pt-1 sm:flex sm:flex-wrap">
          {onOpenLegal && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onOpenLegal('privacy');
              }}
              className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-xs font-bold text-on-surface hover:border-primary/40 hover:text-primary sm:w-auto sm:px-3.5 sm:py-2"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{t('Kebijakan Privasi & Ketentuan', 'Privacy Policy & Terms')}</span>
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

      {/* Founder & Teaching Community */}
      <section
        aria-label={t('Profil Pendiri & Pengajar', 'Founder & Teacher Profiles')}
        className="space-y-3"
      >
        <h3 className="font-display text-base font-bold text-on-surface">
          {t('Pendiri & Pengajar', 'Founder & Teachers')}
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Founder 1: Ryan */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="relative flex h-24 w-24 shrink-0 items-end justify-center overflow-hidden rounded-2xl border border-outline-variant/80 bg-paper-art p-1 shadow-2xs ring-1 ring-black/5 dark:border-white/15 dark:ring-1 dark:ring-white/10 sm:h-28 sm:w-28">
                  <img
                    src="/assets/founders/founder-ryan.webp?v=2"
                    alt="Animasi pendiri UtamaGo!, Ryan Alief Utama"
                    width={112}
                    height={112}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="h-full w-full select-none object-contain object-bottom mix-blend-multiply"
                  />
                </div>
                <div className="min-w-0">
                  <h4 className="font-display text-base font-bold text-on-surface">
                    Ryan Alief Utama
                  </h4>
                  <p className="mt-0.5 text-xs font-semibold text-primary">
                    {t(
                      'Pendiri UtamaGo! & Pengajar Bahasa Jepang',
                      'Founder of UtamaGo! & Japanese Teacher',
                    )}
                  </p>
                  {FOUNDER_MOTTO && (
                    <p className="mt-1.5 text-xs italic leading-relaxed text-on-surface-variant">
                      {FOUNDER_MOTTO}
                    </p>
                  )}
                </div>
              </div>
              <ul className="space-y-1.5 text-sm leading-relaxed text-on-surface-variant">
                <li>
                  ·{' '}
                  {t(
                    'Lulusan Pendidikan Bahasa Jepang, Universitas Negeri Surabaya',
                    'B.Ed. in Japanese Language Education, State University of Surabaya',
                  )}
                </li>
                <li>
                  · {t('Pemegang sertifikasi JLPT N1', 'JLPT N1 certified')}
                </li>
                <li>
                  ·{' '}
                  {t(
                    'Bekerja sebagai penerjemah di perusahaan Jepang',
                    'Works as a translator at a Japanese company',
                  )}
                </li>
              </ul>
            </div>

            <a
              href={TEACHER_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => vibrateTap()}
              className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface transition-colors hover:border-primary/40 hover:text-primary sm:w-auto"
            >
              <Instagram className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Instagram · {TEACHER_INSTAGRAM_HANDLE}</span>
              <ExternalLink
                className="h-3.5 w-3.5 text-on-surface-variant"
                aria-hidden="true"
              />
            </a>
          </div>

          {/* Partner Utama: Annisa Maulidiyah Rohmawati */}
          <div className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-6">
            <div
              aria-hidden={PARTNER_PROFILE_LOCKED ? 'true' : undefined}
              className={`flex h-full flex-col justify-between gap-4 ${
                PARTNER_PROFILE_LOCKED
                  ? 'pointer-events-none select-none opacity-30 blur-[6px]'
                  : ''
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="relative flex h-24 w-24 shrink-0 items-end justify-center overflow-hidden rounded-2xl border border-outline-variant/80 bg-paper-art p-1 shadow-2xs ring-1 ring-black/5 dark:border-white/15 dark:ring-1 dark:ring-white/10 sm:h-28 sm:w-28">
                    <img
                      src="/assets/founders/founder-annisa.webp?v=2"
                      alt="Animasi Partner Utama UtamaGo!, Annisa Maulidiyah Rohmawati"
                      width={112}
                      height={112}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="h-full w-full select-none object-contain object-bottom mix-blend-multiply"
                    />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-display text-base font-bold text-on-surface">
                      Annisa Maulidiyah Rohmawati
                    </h4>
                    <p className="mt-0.5 text-xs font-semibold text-primary">
                      {t('Partner Utama UtamaGo!', 'Main Partner of UtamaGo!')}
                    </p>
                  </div>
                </div>
                <ul className="space-y-1.5 text-sm leading-relaxed text-on-surface-variant">
                  <li>
                    · {t('Pemegang sertifikasi JLPT N2', 'JLPT N2 certified')}
                  </li>
                  <li>
                    ·{' '}
                    {t(
                      'Bekerja sebagai staf front di hotel di Jepang',
                      'Works as front-desk staff at a hotel in Japan',
                    )}
                  </li>
                </ul>
              </div>

              <a
                href={PARTNER_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={PARTNER_PROFILE_LOCKED ? -1 : undefined}
                onClick={() => vibrateTap()}
                className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface transition-colors hover:border-primary/40 hover:text-primary sm:w-auto"
              >
                <Instagram className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Instagram · {PARTNER_INSTAGRAM_HANDLE}</span>
                <ExternalLink
                  className="h-3.5 w-3.5 text-on-surface-variant"
                  aria-hidden="true"
                />
              </a>
            </div>

            {PARTNER_PROFILE_LOCKED && (
              <div
                role="status"
                aria-label={t(
                  'Profil Partner Utama masih dikunci',
                  'Main Partner profile is currently locked',
                )}
                className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-surface-container-low/95 p-6 text-center"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-outline-variant bg-surface text-on-surface-variant shadow-xs">
                  <Lock className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="font-display text-sm font-bold text-on-surface">
                    {t('Partner Utama', 'Main Partner')}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {t('Profil masih dikunci', 'Profile currently locked')}
                  </p>
                </div>
              </div>
            )}
          </div>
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
