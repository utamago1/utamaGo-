export const APP_NAME = 'UtamaGo!';
export const APP_VERSION = 'v1.4.0';
export const LEGAL_EFFECTIVE_DATE_ID = '8 Desember 2026';
export const LEGAL_EFFECTIVE_DATE_EN = 'December 8, 2026';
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
    version: 'v1.4.0',
    dateId: '20 Desember 2026',
    titleId: '3 Paket Try Out JLPT N1 Baru & Tampilan Tryout Lebih Ringkas',
    changesId: [
      'Tambahan 3 paket Try Out JLPT N1 lengkap dengan kunci jawaban dan transkrip Choukai: Desember 2015, Desember 2017, dan Juli 2018.',
      'Tampilan halaman Try Out dirapikan khusus layar HP: tab lebih ringkas, kartu Estimasi Skor lebih mudah dipahami pemula, pemutar audio dipusatkan di halaman kerjakan, dan navigasi halaman ujian lebih nyaman disentuh.',
      'Pembaruan otomatis aplikasi lebih cepat mendeteksi versi terbaru saat halaman dimuat ulang.',
    ],
  },
  {
    version: 'v1.3.0',
    dateId: '8 Desember 2026',
    titleId: 'Bacaan N5–N4 Ber-Furigana, Kamus Klik & Sinkronisasi Hemat',
    changesId: [
      'Materi Bacaan (Berita Jepang & Dokkai) level N5–N4 kini dilengkapi furigana penuh; klik kosakata sulit untuk melihat arti instan dan langsung tambahkan ke deck Anki.',
      'Penyempurnaan tampilan antarmuka yang lebih bersih, ringan, dan fokus belajar di semua halaman.',
      'Optimasi penyimpanan lokal-dulu & sinkronisasi cloud bertahap agar tetap cepat dan hemat server untuk banyak pengguna.',
    ],
  },
  {
    version: 'v1.2.0',
    dateId: '7 Desember 2026',
    titleId: 'Kakijun, Latihan Inti N5–N1 & Sertifikat PDF',
    changesId: [
      'Animasi urutan goresan (kakijun) otomatis di Kanji & Kana + Kuis Cepat 5 soal per bab.',
      'Studio Latihan Partikel & Konjugasi Kata Kerja (N5–N1) serta 20 Bacaan Pendek Dokkai ber-Furigana.',
      'Beranda lebih ringkas untuk pemula & Unduh Sertifikat Try Out PDF (A4) ala UtamaGo!.',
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
