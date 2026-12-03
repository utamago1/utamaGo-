import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Mail,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  APP_NAME,
  APP_VERSION,
  DELETE_ACCOUNT_PATH,
  LEGAL_EFFECTIVE_DATE_EN,
  LEGAL_EFFECTIVE_DATE_ID,
  PRIVACY_POLICY_PATH,
  SUPPORT_EMAIL,
  type LegalModalTab,
} from '../utils/appLegal';
import { vibrateTap } from '../utils/haptics';

interface LegalPrivacyModalProps {
  open: boolean;
  initialTab?: LegalModalTab;
  isSignedIn: boolean;
  onClose: () => void;
  onRequestDeleteAccount?: () => void;
}

export function LegalPrivacyModal({
  open,
  initialTab = 'privacy',
  isSignedIn,
  onClose,
  onRequestDeleteAccount,
}: LegalPrivacyModalProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<LegalModalTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const tabs: ReadonlyArray<{
    id: LegalModalTab;
    label: string;
    icon: typeof ShieldCheck;
  }> = [
    {
      id: 'privacy',
      label: t('Kebijakan Privasi', 'Privacy Policy'),
      icon: ShieldCheck,
    },
    {
      id: 'terms',
      label: t('Syarat & Disclaimer', 'Terms & Disclaimer'),
      icon: FileText,
    },
    {
      id: 'delete',
      label: t('Hapus Akun', 'Delete Account'),
      icon: Trash2,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[72] flex items-end justify-center bg-zinc-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-privacy-modal-title"
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant bg-surface-container-low px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-bold tracking-wider text-primary">
                {APP_NAME}
              </span>
              <span className="rounded-md border border-outline-variant bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-on-surface-variant">
                {APP_VERSION}
              </span>
            </div>
            <h2
              id="legal-privacy-modal-title"
              className="mt-0.5 font-display text-lg font-extrabold text-on-surface"
            >
              {t('Privasi, Ketentuan & Keamanan Data', 'Privacy, Terms & Data Safety')}
            </h2>
            <p className="text-[11px] text-on-surface-variant">
              {t(
                `Berlaku sejak ${LEGAL_EFFECTIVE_DATE_ID}`,
                `Effective ${LEGAL_EFFECTIVE_DATE_EN}`,
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label={t('Tutup jendela legal', 'Close legal dialog')}
            className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="border-b border-outline-variant bg-surface-container-low/60 px-4 py-2.5 sm:px-5">
          <div
            role="tablist"
            aria-label={t('Dokumen legal UtamaGo!', 'UtamaGo! legal documents')}
            className="grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-container p-1"
          >
            {tabs.map((tab) => {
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
                    setActiveTab(tab.id);
                  }}
                  className={`m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-surface-container-low text-on-surface shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active
                        ? tab.id === 'delete'
                          ? 'text-primary'
                          : 'text-primary'
                        : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-on-surface-variant">
          {activeTab === 'privacy' && (
            <>
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('1. Data yang Kami Kumpulkan', '1. Data We Collect')}
                </h3>
                <ul className="space-y-1.5 pl-4 text-[13px] list-disc">
                  <li>
                    <strong className="text-on-surface">
                      {t('Informasi Akun:', 'Account Information:')}
                    </strong>{' '}
                    {t(
                      'Alamat email, username, nama panggilan (opsional), preferensi avatar, serta target level JLPT dan durasi belajar harian.',
                      'Email address, username, optional display name, avatar preference, target JLPT level, and daily study goal.',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Progres Belajar:', 'Study Progress:')}
                    </strong>{' '}
                    {t(
                      'Riwayat review kartu Anki (SRS), XP, streak harian, dan hasil latihan disimpan di perangkat (localStorage) dan disinkronkan ke Firebase Cloud Firestore untuk akun yang masuk.',
                      'Anki SRS review history, XP, daily streaks, and practice results stored locally on your device and synced to Firebase Cloud Firestore when signed in.',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Laporan & Masukan (Opsional):', 'Feedback & Reports (Optional):')}
                    </strong>{' '}
                    {t(
                      'Pesan bug, saran materi, dan info teknis ringan (halaman aktif) hanya dikirim jika kamu secara sadar menekan tombol kirim laporan.',
                      'Bug reports, suggestions, and minimal context (active screen) are sent only when you explicitly submit feedback.',
                    )}
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('2. Penggunaan & Perlindungan Data', '2. How We Use & Protect Data')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'Data digunakan semata-mata untuk menyediakan layanan belajar bahasa Jepang di UtamaGo!, menjaga sinkronisasi progres lintas perangkat, pemulihan kata sandi, serta menindaklanjuti laporan bug. Kami TIDAK menjual data pribadi, TIDAK menayangkan iklan pelacakan pihak ketiga, dan seluruh koneksi dienkripsi melalui HTTPS/TLS.',
                    'Data is used solely to provide Japanese learning features in UtamaGo!, sync study progress across devices, support password recovery, and resolve bug reports. We DO NOT sell personal data, DO NOT run third-party ad tracking, and all traffic is encrypted over HTTPS/TLS.',
                  )}
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('3. Layanan Pihak Ketiga', '3. Third-Party Services')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'UtamaGo! menggunakan Google Firebase (Authentication & Cloud Firestore) untuk autentikasi akun dan penyimpanan progres belajar secara aman sesuai aturan akses pemilik akun.',
                    'UtamaGo! uses Google Firebase (Authentication & Cloud Firestore) for secure account authentication and owner-scoped progress storage.',
                  )}
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('4. Hak Pengguna & Penghapusan Data', '4. Your Rights & Data Deletion')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'Kamu berhak menghapus akun beserta seluruh data belajar secara permanen kapan saja langsung dari menu Profil / Pengaturan → Hapus Akun Permanen, atau menghubungi kami melalui email di bawah ini.',
                    'You may permanently delete your account and all associated study data at any time directly via Profile / Settings → Permanently Delete Account, or by contacting us via email below.',
                  )}
                </p>
              </section>

              <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-outline-variant bg-surface-container-low p-3.5 text-xs">
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline bg-surface px-3 py-1.5 font-semibold text-on-surface hover:border-primary/40 hover:text-primary"
                >
                  <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{SUPPORT_EMAIL}</span>
                </a>
                <a
                  href={PRIVACY_POLICY_PATH}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline bg-surface px-3 py-1.5 font-semibold text-on-surface-variant hover:text-on-surface"
                >
                  <span>{t('Buka Versi Web', 'Open Web Version')}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <section className="rounded-2xl border border-primary/30 bg-primary-container/25 p-4 space-y-2">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-on-surface">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    {t(
                      'Disclaimer Non-Afiliasi JLPT Resmi',
                      'Official JLPT Non-Affiliation Disclaimer',
                    )}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-on-surface-variant">
                  {t(
                    'UtamaGo! adalah aplikasi belajar mandiri independen dan BUKAN penyelenggara resmi ujian JLPT. UtamaGo! tidak berafiliasi, tidak disponsori, dan tidak disahkan oleh The Japan Foundation maupun Japan Educational Exchanges and Services (JEES).',
                    'UtamaGo! is an independent self-study application and is NOT an official JLPT organizer. UtamaGo! is not affiliated with, sponsored by, or endorsed by The Japan Foundation or Japan Educational Exchanges and Services (JEES).',
                  )}
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('1. Penggunaan untuk Pembelajaran', '1. Educational Purpose')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'Seluruh skor Try Out, indikator kesiapan, serta pembahasan soal di UtamaGo! bertujuan sebagai evaluasi latihan mandiri dan bukan sertifikat ataupun jaminan kelulusan ujian JLPT resmi.',
                    'All Try Out scores, readiness indicators, and explanations in UtamaGo! are for independent practice evaluation only and do not constitute an official certificate or guarantee of passing the JLPT.',
                  )}
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('2. Keamanan Akun', '2. Account Responsibility')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'Pengguna bertanggung jawab menjaga kerahasiaan kata sandi akun masing-masing dan menggunakan fitur laporan/masukan secara sopan tanpa mengirimkan spam atau konten yang melanggar hukum.',
                    'Users are responsible for keeping their account password confidential and using the feedback features respectfully without spam or unlawful content.',
                  )}
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('3. Pembaruan Materi & Layanan', '3. Content & Service Updates')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'Kami terus menyempurnakan materi N5–N1, perbaikan audio, serta fitur latihan secara berkala agar pengalaman belajarmu semakin akurat dan nyaman.',
                    'We continuously refine N5–N1 materials, audio, and study tools so your learning experience remains accurate and reliable.',
                  )}
                </p>
              </section>
            </>
          )}

          {activeTab === 'delete' && (
            <>
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('Penghapusan Akun & Data Permanen', 'Permanent Account & Data Deletion')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'Saat kamu menghapus akun di UtamaGo!, data berikut akan dihapus secara permanen dan segera (retensi 0 hari):',
                    'When you delete your UtamaGo! account, the following data is permanently and immediately deleted (0-day retention):',
                  )}
                </p>
                <ul className="space-y-1.5 pl-4 text-[13px] list-disc">
                  <li>
                    {t(
                      'Akun login Firebase Authentication (email & kredensial akses)',
                      'Firebase Authentication login account (email & credentials)',
                    )}
                  </li>
                  <li>
                    {t(
                      'Profil pengguna dan reservasi username di Cloud Firestore',
                      'User profile and username reservation in Cloud Firestore',
                    )}
                  </li>
                  <li>
                    {t(
                      'Seluruh jadwal dan kartu Anki tersinkronisasi (ankiDecks & ankiCards)',
                      'All synced Anki decks and card progress (ankiDecks & ankiCards)',
                    )}
                  </li>
                  <li>
                    {t(
                      'Laporan bug/saran yang pernah dikirim oleh akun ini',
                      'Bug reports or feedback submitted under this account',
                    )}
                  </li>
                  <li>
                    {t(
                      'Data belajar lokal yang tersimpan di perangkat ini',
                      'Local study progress stored on this device',
                    )}
                  </li>
                </ul>
              </section>

              <div className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4">
                {isSignedIn && onRequestDeleteAccount ? (
                  <>
                    <p className="text-xs leading-relaxed text-on-surface-variant">
                      {t(
                        'Tindakan ini tidak dapat dibatalkan. Kamu akan diminta verifikasi kata sandi sebelum penghapusan dijalankan.',
                        'This action cannot be undone. You will be asked to verify your password before deletion runs.',
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        onClose();
                        onRequestDeleteAccount();
                      }}
                      className="m3-tactile inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-red-500/40 bg-red-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-red-700"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {t('Lanjutkan Hapus Akun Permanen', 'Proceed to Permanently Delete Account')}
                      </span>
                    </button>
                  </>
                ) : (
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    {t(
                      `Untuk menghapus akun secara mandiri, masuk ke aplikasi lalu buka Profil / Pengaturan → Hapus Akun Permanen. Atau kirim permintaan penghapusan dari email akunmu ke ${SUPPORT_EMAIL}.`,
                      `To delete your account directly, sign in and open Profile / Settings → Permanently Delete Account. Or email your deletion request from your registered address to ${SUPPORT_EMAIL}.`,
                    )}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={DELETE_ACCOUNT_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                  >
                    <span>
                      {t('Panduan Hapus Akun (Web)', 'Account Deletion Guide (Web)')}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
