import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Mail,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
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

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  const tabs: ReadonlyArray<{
    id: LegalModalTab;
    label: string;
    shortLabel: string;
    icon: typeof ShieldCheck;
  }> = [
    {
      id: 'privacy',
      label: t('Kebijakan Privasi', 'Privacy Policy'),
      shortLabel: t('Privasi', 'Privacy'),
      icon: ShieldCheck,
    },
    {
      id: 'terms',
      label: t('Syarat & Disclaimer', 'Terms & Disclaimer'),
      shortLabel: t('Ketentuan', 'Terms'),
      icon: FileText,
    },
    {
      id: 'delete',
      label: t('Hapus Akun', 'Delete Account'),
      shortLabel: t('Hapus Akun', 'Delete'),
      icon: Trash2,
    },
  ];

  const modalNode = (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-zinc-950/60 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-privacy-modal-title"
        className="utamago-dialog-pop flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface shadow-2xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant bg-surface-container-low px-4 py-3.5 sm:px-5 sm:py-4">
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
              className="mt-0.5 font-display text-base font-extrabold leading-snug text-on-surface sm:text-lg"
            >
              {t('Privasi, Ketentuan & Keamanan Data', 'Privacy, Terms & Data Safety')}
            </h2>
            <p className="mt-0.5 text-[11px] text-on-surface-variant">
              {t(
                `Diperbarui ${LEGAL_EFFECTIVE_DATE_ID} · Menyesuaikan fitur ${APP_VERSION}`,
                `Updated ${LEGAL_EFFECTIVE_DATE_EN} · Reflects ${APP_VERSION}`,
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
        <div className="border-b border-outline-variant bg-surface-container-low/60 px-3 py-2 sm:px-5 sm:py-2.5">
          <div
            role="tablist"
            aria-label={t('Dokumen legal UtamaGo!', 'UtamaGo! legal documents')}
            className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-container p-1 sm:gap-1.5"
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
                  className={`m3-tactile inline-flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 py-2 text-[11px] font-bold transition-colors sm:min-h-[44px] sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    active
                      ? 'bg-surface-container-low text-on-surface shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-sm leading-relaxed text-on-surface-variant sm:px-5 sm:py-5">
          {activeTab === 'privacy' && (
            <>
              <section
                aria-label={t('Ringkasan Cepat Privasi', 'Quick Privacy Summary')}
                className="space-y-2 rounded-2xl border border-outline-variant bg-surface-container-low p-4"
              >
                <p className="font-display text-xs font-bold text-primary">
                  {t('Ringkasan Singkat Privasi', 'Privacy at a Glance')}
                </p>
                <ul className="space-y-1 text-xs leading-relaxed text-on-surface-variant">
                  <li>
                    ·{' '}
                    <strong className="text-on-surface">
                      {t('100% Gratis & Tanpa Iklan Pelacak:', '100% Free & No Ad Tracking:')}
                    </strong>{' '}
                    {t(
                      'Kami tidak menjual data pribadi dan tidak memasang pelacak iklan.',
                      'We never sell personal data or run third-party ad trackers.',
                    )}
                  </li>
                  <li>
                    ·{' '}
                    <strong className="text-on-surface">
                      {t('Progres Aman di Perangkat & Akunmu:', 'Progress Safe on Device & Account:')}
                    </strong>{' '}
                    {t(
                      'Hafalan, Tersimpan, catatan, dan skor latihan disimpan lokal & disinkronkan saat login.',
                      'Flashcards, Saved items, notes, and scores are stored locally and synced when signed in.',
                    )}
                  </li>
                  <li>
                    ·{' '}
                    <strong className="text-on-surface">
                      {t('Kendali Penuh:', 'Full Control:')}
                    </strong>{' '}
                    {t(
                      'Akun & seluruh data bisa dihapus permanen kapan saja langsung dari aplikasi.',
                      'Your account and all data can be permanently deleted anytime in-app.',
                    )}
                  </li>
                </ul>
              </section>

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
                      'Alamat email, username, nama panggilan (opsional), preferensi avatar, target level JLPT, dan target durasi belajar harian.',
                      'Email address, username, optional display name, avatar preference, target JLPT level, and daily study goal.',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Progres & Preferensi Belajar:', 'Study Progress & Preferences:')}
                    </strong>{' '}
                    {t(
                      'Riwayat Kartu Hafalan (Anki SRS), materi yang ditandai dipelajari, item Tersimpan (bookmark & catatan pribadi), riwayat Terakhir Dibuka, XP, streak harian, hasil kuis/Try Out, serta preferensi tampilan dan kecepatan suara. Data disimpan lokal di perangkat (localStorage) dan disinkronkan ke Firebase Cloud Firestore saat kamu masuk ke akun.',
                      'Flashcard (Anki SRS) review history, completed lessons, Saved items (bookmarks & personal notes), Recently Opened shortcuts, XP, daily streaks, quiz/Try Out scores, and display/audio preferences. Data is stored locally on your device (localStorage) and synced to Firebase Cloud Firestore when signed in.',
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
                  {t('2. Dasar Pemrosesan, Penggunaan & Perlindungan Data', '2. Legal Basis, Usage & Data Protection')}
                </h3>
                <p className="text-[13px]">
                  {t(
                    'Sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP), pemrosesan data dilakukan berdasarkan persetujuan eksplisit kamu saat mendaftar akun atau memakai fitur terkait. Data digunakan semata-mata untuk menyediakan layanan belajar bahasa Jepang di UtamaGo!, menjaga sinkronisasi progres lintas perangkat, pemulihan kata sandi, keamanan pembatasan trafik, serta menindaklanjuti laporan bug. Kami TIDAK menjual data pribadi, TIDAK menayangkan iklan pelacakan pihak ketiga, dan seluruh koneksi dienkripsi melalui HTTPS/TLS.',
                    'Under Indonesia Law No. 27 of 2022 on Personal Data Protection (UU PDP), personal data is processed based on your explicit consent when registering or using related features. Data is used solely to deliver Japanese learning features, sync progress across devices, recover passwords, protect service stability, and resolve bug reports. We DO NOT sell personal data, DO NOT run third-party ad tracking, and all connections use HTTPS/TLS encryption.',
                  )}
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('3. Layanan Pihak Ketiga & Transfer Data Lintas Negara', '3. Third-Party Services & Cross-Border Transfer')}
                </h3>
                <ul className="space-y-1.5 pl-4 text-[13px] list-disc">
                  <li>
                    <strong className="text-on-surface">Google Firebase &amp; Hosting Cloud:</strong>{' '}
                    {t(
                      'Autentikasi akun (Firebase Authentication), penyimpanan progres cloud (Cloud Firestore dengan aturan akses khusus pemilik akun), dan hosting web (Vercel/Google Cloud) dapat memproses data di server luar wilayah Indonesia dengan standar enkripsi dan keamanan internasional.',
                      'Account authentication (Firebase Authentication), owner-scoped cloud progress storage (Cloud Firestore), and web hosting (Vercel/Google Cloud) may process data on servers outside Indonesia under international security and encryption standards.',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Google Gemini API & Google Translate:', 'Google Gemini API & Google Translate:')}
                    </strong>{' '}
                    {t(
                      'Saat pengguna login memakai fitur Pembahasan AI Try Out, pembuat kuis bacaan Dokkai, atau kamus konteks, teks soal/kata dikirim ke Google Gemini API atau Google Translate tanpa menyertakan email/nama akun. Alamat IP pengguna juga diproses sementara di memori server untuk mencegah spam dan menjaga kuota harian (rate limiting), dan tidak disimpan permanen.',
                      'When signed-in users request AI Try Out explanations, Dokkai comprehension quizzes, or contextual lookups, question/word text is sent to Google Gemini API or Google Translate without your email or display name. IP addresses are processed transiently in server memory solely for abuse prevention and rate limiting, never stored permanently.',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Suara Pelafalan & Audio Try Out:', 'Pronunciation Audio & Try Out Audio:')}
                    </strong>{' '}
                    {t(
                      'Pelafalan kata Jepang memakai suara bawaan perangkat (Web Speech API). Audio Choukai Try Out berdurasi penuh dimuat dari server audio eksternal.',
                      'Japanese pronunciation uses your device built-in speech engine (Web Speech API). Full-length Try Out Choukai audio streams from external audio hosting.',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Data Urutan Goresan Kanji (KanjiVG):', 'Kanji Stroke Order Data (KanjiVG):')}
                    </strong>{' '}
                    {t(
                      'Animasi urutan goresan (kakijun) Kanji memuat file grafik SVG terbuka dari KanjiVG (lisensi CC BY-SA 3.0) dan menyimpannya di cache perangkat; tidak ada data pengguna yang dikirim.',
                      'Kanji stroke-order (kakijun) animations fetch open KanjiVG SVG stroke data (CC BY-SA 3.0) and cache it locally; no user data is transmitted.',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Tautan Eksternal UtamaGo!:', 'External UtamaGo! Links:')}
                    </strong>{' '}
                    {t(
                      'Tautan opsional ke UtamaGo! CV, UtamaGo! KK, sumber berita Jepang, dan Instagram pengajar dibuka di luar aplikasi dan tunduk pada kebijakan layanan masing-masing.',
                      'Optional links to UtamaGo! CV, UtamaGo! KK, Japanese news publishers, and teacher Instagram profiles open externally under their respective privacy policies.',
                    )}
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {t('4. Masa Simpan (Retensi) & Hak Subjek Data', '4. Data Retention & Your Rights')}
                </h3>
                <ul className="space-y-1.5 pl-4 text-[13px] list-disc">
                  <li>
                    <strong className="text-on-surface">
                      {t('Retensi Data:', 'Retention Period:')}
                    </strong>{' '}
                    {t(
                      'Data akun dan progres belajar disimpan selama akun aktif. Laporan bug beserta lampiran screenshot disimpan maksimal 90 hari untuk keperluan perbaikan lalu dihapus. Penghapusan akun melalui aplikasi menghapus data cloud segera (retensi 0 hari).',
                      'Account and study progress data are kept while your account remains active. Bug reports and optional screenshots are retained for up to 90 days for troubleshooting and then purged. In-app account deletion removes cloud data immediately (0-day retention).',
                    )}
                  </li>
                  <li>
                    <strong className="text-on-surface">
                      {t('Hak Akses, Koreksi, Portabilitas & Penghapusan:', 'Access, Correction, Portability & Deletion:')}
                    </strong>{' '}
                    {t(
                      'Kamu berhak mengakses dan memperbarui profil, mengunduh salinan progres belajar (portabilitas data) lewat Pengaturan → Unduh Cadangan (.json), serta menghapus akun beserta seluruh data secara permanen kapan saja melalui Profil / Pengaturan → Hapus Akun Permanen atau menghubungi email di bawah ini.',
                      'You have the right to access and update your profile, export a portable copy of your study data via Settings → Export Backup (.json), and permanently delete your account and all data anytime via Profile / Settings → Permanently Delete Account or by emailing us below.',
                    )}
                  </li>
                </ul>
              </section>

              <div className="grid grid-cols-1 gap-2 rounded-2xl border border-outline-variant bg-surface-container-low p-3 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 sm:p-3.5">
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline bg-surface px-3.5 py-2 font-semibold text-on-surface hover:border-primary/40 hover:text-primary sm:min-h-[40px] sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5"
                >
                  <Mail className="h-4 w-4 shrink-0 text-primary sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  <span className="truncate">{SUPPORT_EMAIL}</span>
                </a>
                <a
                  href={PRIVACY_POLICY_PATH}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline bg-surface px-3.5 py-2 font-semibold text-on-surface-variant hover:text-on-surface sm:min-h-[40px] sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5"
                >
                  <span>{t('Buka Versi Web', 'Open Web Version')}</span>
                  <ExternalLink className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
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
                    'Seluruh materi N5–N1, panduan Bahasa Kerja Jepang, Konverter Angka/Jam/Tanggal/Yen (dengan kurs perkiraan yang dapat diatur manual), skor Try Out, dan pembahasan di UtamaGo! bertujuan sebagai alat bantu belajar mandiri dan bukan sertifikat ataupun referensi transaksi keuangan resmi.',
                    'All N5–N1 lessons, Workplace Japanese guides, Number/Time/Date/Yen converters (using customizable estimate rates), Try Out scores, and explanations in UtamaGo! are for independent educational practice only and do not constitute official certification or financial rate advice.',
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
                    'Kami terus menyempurnakan materi N5–N1, animasi goresan, audio pelafalan, serta fitur latihan secara berkala. Riwayat perubahan aplikasi dapat dilihat kapan saja melalui Profil → Tentang UtamaGo! → Catatan Pembaruan.',
                    'We continuously refine N5–N1 materials, stroke animations, pronunciation audio, and study tools. Release history can be viewed anytime under Profile → About UtamaGo! → Changelog.',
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

                <div className="grid grid-cols-1 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
                  <a
                    href={DELETE_ACCOUNT_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:text-on-surface sm:min-h-[40px] sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5"
                  >
                    <span>
                      {t('Panduan Hapus Akun (Web)', 'Account Deletion Guide (Web)')}
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalNode;
  }

  return createPortal(modalNode, document.body);
}
