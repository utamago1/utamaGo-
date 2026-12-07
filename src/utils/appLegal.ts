export const APP_NAME = 'UtamaGo!';
export const APP_VERSION = 'v1.2.1';
export const LEGAL_EFFECTIVE_DATE_ID = '6 Desember 2026';
export const LEGAL_EFFECTIVE_DATE_EN = 'December 6, 2026';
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
    version: 'v1.2.1',
    dateId: '6 Desember 2026',
    titleId: 'Filter Kamus Lebih Lega di HP & Akses Cepat Catatan Pembaruan',
    changesId: [
      'Baris filter Kamus di layar HP diringkas jadi 1 baris praktis (Filter Level & tombol Favorit) supaya daftar hasil pencarian tampil lebih lega.',
      'Tombol dengar suara dan simpan di tiap baris hasil Kamus dibuat lebih rapi dan mudah disentuh tanpa tombol panah ganda.',
      'Nomor versi di bagian atas Pengaturan kini bisa diketuk untuk langsung membuka Catatan Pembaruan.',
    ],
  },
  {
    version: 'v1.2.0',
    dateId: '6 Desember 2026',
    titleId: 'Konverter Angka & Yen, Tampilan Makin Ringkas & Bebas Istilah Rumit',
    changesId: [
      'Alat baru "Angka, Jam, Tanggal & Uang Yen": ketik angka, harga ¥, jam, atau tanggal untuk langsung lihat tulisan Jepang, cara baca Latin, dan suaranya.',
      'Daftar Try Out kini hanya menampilkan paket soal yang sudah siap dikerjakan tanpa deretan paket terkunci.',
      'Pengaturan Kartu Hafalan, Arena Tantangan, dan Panduan Bantuan (?) disederhanakan memakai bahasa Indonesia sehari-hari tanpa istilah teknis.',
      'Semua level tantangan bebas (Kejar Waktu & Tahan 3 Nyawa) kini langsung terbuka untuk N5–N1.',
      'Ditambahkan Catatan Pembaruan (Changelog) resmi di halaman Tentang Aplikasi.',
    ],
  },
  {
    version: 'v1.1.0',
    dateId: '6 Desember 2026',
    titleId: 'Bahasa Kerja Jepang, Dengar Otomatis & Penyederhanaan Menu',
    changesId: [
      'Fitur baru "Bahasa Kerja & Wawancara": urutan Perkenalan (Jikoshoukai), Tanya Jawab (Mensetsu), dan frasa tempat kerja dengan audio + tautan langsung ke UtamaGo! CV & KK.',
      'Halaman terpadu "Tersimpan & Perlu Diulang" yang menyatukan seluruh kata sulit dan materi tersimpan di satu tempat.',
      'Pintasan "Terakhir dibuka" di Beranda agar bisa langsung lanjut ke bab terakhir tanpa mencari lagi.',
      'Mode "Dengar Otomatis" per bab di Kosakata untuk belajar sambil mendengarkan.',
      'Semua level JLPT N5–N1 kini bebas diakses tanpa gembok, dan menu Profil serta Pengaturan dirapikan tanpa duplikasi.',
    ],
  },
  {
    version: 'v1.0.0',
    dateId: '2 Desember 2026',
    titleId: 'Rilis Perdana UtamaGo!',
    changesId: [
      'Materi lengkap JLPT N5–N1: Huruf Kana, Kanji dengan latihan menulis, Kosakata, Tata Bahasa (Bunpou), dan Fondasi per level.',
      'Kartu Hafalan pintar dengan jadwal ulang otomatis, Kamus N5–N1, Arena Tantangan, dan simulasi Try Out lengkap audio Choukai.',
      'Tautan ekosistem aplikasi gratis UtamaGo! CV (Rirekisho) dan UtamaGo! KK (Penerjemah Kartu Keluarga).',
    ],
  },
];

export type LegalModalTab = 'privacy' | 'terms' | 'delete';

export function isDeleteConfirmationMatch(raw: string): boolean {
  const normalized = raw.trim().toUpperCase();
  return normalized === 'HAPUS' || normalized === 'DELETE';
}
