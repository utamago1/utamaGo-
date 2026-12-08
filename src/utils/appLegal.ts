export const APP_NAME = 'UtamaGo!';
export const APP_VERSION = 'v1.2.0';
export const LEGAL_EFFECTIVE_DATE_ID = '7 Desember 2026';
export const LEGAL_EFFECTIVE_DATE_EN = 'December 7, 2026';
export const SUPPORT_EMAIL = 'utamaryan1@gmail.com';
export const PRIVACY_POLICY_PATH = '/privacy-policy';
export const DELETE_ACCOUNT_PATH = '/delete-account';
export const DELETE_CONFIRM_KEYWORD = 'HAPUS';

export interface AppChangelogRelease {
  version: string;
  dateId: string;
  titleId: string;
  changesId: string[];
}

export const APP_CHANGELOG: readonly AppChangelogRelease[] = [
  {
    version: 'v1.2.0',
    dateId: '7 Desember 2026',
    titleId: 'Animasi Kakijun, Kuis Cepat & Sertifikat Try Out PDF',
    changesId: [
      'Animasi urutan goresan (kakijun) otomatis di Kanji & Kana, suara bacaan, dan Kanji Mirip.',
      'Kuis Cepat Bab (5 soal) di setiap bab Kanji, Kosakata, dan Bunpou.',
      'Mode "Sembunyikan Arti" di Kanji & Kosakata, serta nama tab Fondasi lebih mudah dipahami.',
      'Unduh Sertifikat Try Out PDF (A4) ala UtamaGo! setelah menyelesaikan 3 bagian Try Out.',
    ],
  },
  {
    version: 'v1.1.0',
    dateId: '6 Desember 2026',
    titleId: 'Alat Praktis & Tampilan Lebih Ramah Pemula',
    changesId: [
      'Fitur baru Bahasa Kerja Jepang & Konverter Angka, Jam, Tanggal, Yen.',
      'Mode Dengar Otomatis Kosakata, pintasan Terakhir Dibuka, & halaman Tersimpan.',
      'Penyederhanaan istilah teknis, filter Kamus lebih lega di HP, & akses level terbuka.',
    ],
  },
  {
    version: 'v1.0.0',
    dateId: '2 Desember 2026',
    titleId: 'Rilis Perdana UtamaGo!',
    changesId: [
      'Materi JLPT N5–N1, Kartu Hafalan, Kamus, Arena Tantangan, dan Try Out.',
      'Tautan aplikasi gratis UtamaGo! CV dan UtamaGo! KK.',
    ],
  },
];

export type LegalModalTab = 'privacy' | 'terms' | 'delete';

export function isDeleteConfirmationMatch(raw: string): boolean {
  const normalized = raw.trim().toUpperCase();
  return normalized === 'HAPUS' || normalized === 'DELETE';
}
