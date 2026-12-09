export type JlptSection = 'Moji-Goi' | 'Bunpou' | 'Dokkai' | 'Choukai';

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export interface WhyItem {
  number: string;
  title: string;
  description: string;
}

export interface PillarItem {
  id: 'fondasi' | 'struktur' | 'penerapan' | 'evaluasi';
  step: string;
  label: string;
  title: string;
  description: string;
  bullets: string[];
}

export interface RoadmapStage {
  stage: 'EGG' | 'HATCH' | 'CHICK' | 'GROW' | 'FLY';
  level: JlptLevel;
  summary: string;
  available: boolean;
  illustrationPath: string;
  illustrationAlt: string;
  focus: string;
  milestones: string[];
}

export interface ReportSectionRow {
  section: JlptSection;
  score: number;
  recommendation: string;
}

export interface MiniTryOutQuestion {
  id: string;
  section: JlptSection;
  prompt: string;
  passage?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const BRAND_ASSETS = {
  logoPath: '/assets/brand/utamago-logo.webp',
  bannerPath: '/assets/brand/utamago-banner.webp',
};

export const SHOW_TESTIMONIALS = false;

export const WHY_UTAMAGO: WhyItem[] = [
  {
    number: '01',
    title: 'Terstruktur',
    description:
      'Materi disusun bertahap, jadi kamu tidak bingung harus mulai dari mana.',
  },
  {
    number: '02',
    title: 'Spaced Repetition',
    description:
      'Kanji dan kosakata diulang berjarak lewat Anki, supaya bertahan di ingatan jangka panjang.',
  },
  {
    number: '03',
    title: 'Latihan Terapan',
    description:
      'Bunpou dan Dokkai melatihmu memakai bahasa Jepang, bukan sekadar mengenalinya.',
  },
  {
    number: '04',
    title: 'Terukur',
    description:
      'Try Out dan Laporan Belajar menunjukkan kekuatan dan kelemahanmu dengan jelas.',
  },
];

export const PILLARS: PillarItem[] = [
  {
    id: 'fondasi',
    step: '01',
    label: 'FONDASI',
    title: 'Kanji & Moji-Goi (Anki)',
    description:
      'Bangun fondasi kosakata dan huruf lewat deck Anki dengan sistem pengulangan berjarak.',
    bullets: [
      'Pengenalan Kanji, arti, dan cara baca',
      'Penguasaan kosakata',
      'Contoh penggunaan dalam kalimat',
      'Pengulangan terjadwal',
    ],
  },
  {
    id: 'struktur',
    step: '02',
    label: 'STRUKTUR',
    title: 'Bunpou',
    description:
      'Pahami pola tata bahasa lewat penjelasan runtut, contoh kalimat, dan perbandingan pola yang mirip.',
    bullets: [
      'Makna dan fungsi tiap pola',
      'Perbedaan nuansa antarpola',
      'Latihan pemahaman',
    ],
  },
  {
    id: 'penerapan',
    step: '03',
    label: 'PENERAPAN',
    title: 'Dokkai',
    description:
      'Terapkan kosakata dan tata bahasa lewat latihan membaca bertahap.',
    bullets: [
      'Menemukan ide pokok dan informasi penting',
      'Memahami hubungan antarkalimat',
      'Menangkap maksud penulis',
      'Strategi menjawab soal Dokkai',
    ],
  },
  {
    id: 'evaluasi',
    step: '04',
    label: 'UJI & EVALUASI',
    title: 'Try Out JLPT & Laporan Belajar',
    description:
      'Kerjakan simulasi soal dengan batas waktu, ikuti sesi pembahasan, lalu terima Laporan Belajar berisi persentase kemampuan per bagian dan rekomendasi langkah berikutnya.',
    bullets: [
      'Simulasi soal dengan batas waktu nyata',
      'Sesi pembahasan mendalam per nomor',
      'Laporan Belajar berbasis persentase per bagian',
      'Rekomendasi latihan berikutnya yang terarah',
    ],
  },
];

export const ANKI_SAMPLE_CARDS = [
  {
    kanji: '把握',
    reading: 'はあく (haaku)',
    meaning: 'Memahami secara menyeluruh / menggenggam inti persoalan',
    example: '現状を正確に把握することが大切だ。',
    translation: 'Penting untuk memahami kondisi saat ini secara akurat.',
  },
  {
    kanji: '傾向',
    reading: 'けいこう (keikou)',
    meaning: 'Kecenderungan / tren',
    example: '最近の試験には新しい傾向が見られる。',
    translation: 'Pada ujian akhir-akhir ini terlihat kecenderungan baru.',
  },
];

export const BUNPOU_COMPARISON = [
  {
    pattern: '〜わけではない',
    nuance: 'Menyangkal kesimpulan penuh ("bukan berarti selalu...")',
    example: '日本に住んでいるからといって、漢字が全部読めるわけではない。',
    translation: 'Tinggal di Jepang bukan berarti bisa membaca semua Kanji.',
  },
  {
    pattern: '〜とは限らない',
    nuance: 'Menyatakan ada pengecualian ("belum tentu...")',
    example: '高い教材を買えば、必ず合格するとは限らない。',
    translation: 'Membeli materi mahal belum tentu menjamin pasti lulus.',
  },
];

export const ROADMAP_STAGES: RoadmapStage[] = [
  {
    stage: 'EGG',
    level: 'N5',
    summary: 'Membangun fondasi dasar bahasa Jepang.',
    available: true,
    illustrationPath: '/src/assets/images/stage_egg_n5_1795072569641.webp',
    illustrationAlt: 'Ilustrasi tahap EGG JLPT N5 — telur dengan hachimaki',
    focus: 'Deck Anki Kosakata JLPT N5 (654 kartu), Materi & Anki Bunpou N5 (72 pola dalam 12 bab TRY! JLPT N5) sudah tersedia gratis di aplikasi.',
    milestones: ['654 kartu Anki Kosakata N5', '72 pola Bunpou N5 (Materi & Anki)', '2 contoh kalimat & arti Indonesia'],
  },
  {
    stage: 'HATCH',
    level: 'N4',
    summary: 'Mulai memakai bahasa Jepang dalam situasi sehari-hari.',
    available: true,
    illustrationPath: '/src/assets/images/stage_hatch_n4_1795072570966.webp',
    illustrationAlt: 'Ilustrasi tahap HATCH JLPT N4 — anak ayam menetas dari cangkang',
    focus: 'Deck Anki Kosakata JLPT N4 (567 kartu), Materi & Anki Bunpou N4 (99 pola dalam 40 bab Shin Kanzen Master), dan tantangan level N4 tersedia gratis.',
    milestones: ['567 kartu Anki Kosakata N4', '99 pola Bunpou N4 (Materi & Anki)', 'Tantangan level Bab 2'],
  },
  {
    stage: 'CHICK',
    level: 'N3',
    summary: 'Memahami bahasa Jepang dalam berbagai konteks.',
    available: true,
    illustrationPath: '/src/assets/images/stage_chick_n3_1795072571171.webp',
    illustrationAlt: 'Ilustrasi tahap CHICK JLPT N3 — anak ayam keluar penuh semangat',
    focus: 'Deck Anki Kosakata JLPT N3 (1.641 kartu), Materi & Anki Bunpou N3 (144 pola), tantangan full Jepang N3, serta 5 paket Try Out JLPT N3 terverifikasi (2010.07–2012.12) lengkap kunci resmi, audio, & transkrip Choukai.',
    milestones: ['1.641 kartu Anki N3 + 144 pola Bunpou', '5 paket Try Out N3 terverifikasi (2010–2012)', 'Kunci resmi, ilustrasi & transkrip Choukai'],
  },
  {
    stage: 'GROW',
    level: 'N2',
    summary: 'Menguasai bahasa Jepang yang lebih kompleks.',
    available: true,
    illustrationPath: '/src/assets/images/stage_grow_n2_1795072570529.webp',
    illustrationAlt: 'Ilustrasi tahap GROW JLPT N2 — maskot belajar sambil memegang buku',
    focus: 'Deck Anki Kosakata N2 (1.685 kartu), Materi & Anki Bunpou N2 (141 pola), serta 6 paket Try Out JLPT N2 terverifikasi (2010.07–2012.12) lengkap kunci resmi, audio, & transkrip Choukai.',
    milestones: ['1.685 kartu Anki N2 + 141 pola Bunpou', '6 paket Try Out N2 terverifikasi (2010–2012)', 'Kunci resmi, audio & transkrip Choukai'],
  },
  {
    stage: 'FLY',
    level: 'N1',
    summary: 'Mencapai pemahaman tingkat lanjut.',
    available: true,
    illustrationPath: '/src/assets/images/stage_fly_n1_1795072570015.webp',
    illustrationAlt: 'Ilustrasi tahap FLY JLPT N1 — maskot terbang mengepakkan sayap',
    focus: 'Deck Anki Kosakata N1 (2.866 kartu), Materi & Anki Bunpou N1 (97 pola dalam 20 bab), tantangan full Jepang N1, serta 4 paket Try Out JLPT N1 terverifikasi (2010.07–2011.12) lengkap kunci resmi, audio, & transkrip Choukai.',
    milestones: ['2.866 kartu Anki N1 + 97 pola Bunpou', '4 paket Try Out N1 terverifikasi (2010–2011)', 'Kunci resmi, audio & transkrip Choukai'],
  },
];

export const SAMPLE_N3_REPORT: {
  title: string;
  average: number;
  rows: ReportSectionRow[];
  disclaimer: string;
} = {
  title: 'JLPT N3 — TRY OUT REPORT (Ilustrasi)',
  average: 60,
  rows: [
    {
      section: 'Moji-Goi',
      score: 70,
      recommendation: 'Pertahankan konsistensi pengulangan kosakata.',
    },
    {
      section: 'Bunpou',
      score: 65,
      recommendation: 'Perkuat pemahaman pola dan penggunaannya.',
    },
    {
      section: 'Dokkai',
      score: 45,
      recommendation: 'Latih pemahaman teks dan kecepatan membaca.',
    },
    {
      section: 'Choukai',
      score: 60,
      recommendation: 'Latih fokus menyimak poin inti dan transisi percakapan.',
    },
  ],
  disclaimer:
    'Angka di atas hanya ilustrasi tampilan laporan, bukan hasil peserta sebenarnya. Laporan ini adalah evaluasi UtamaGo! dan bukan skor resmi JLPT.',
};

export const MINI_TRYOUT_QUESTIONS: MiniTryOutQuestion[] = [
  {
    id: 'q-mojigoi',
    section: 'Moji-Goi',
    prompt: 'Pilih cara baca yang tepat untuk kata bergaris bawah: 「会議の日程を 変更 する。」',
    options: ['へんこう (henkou)', 'へんか (henka)', 'かいこう (kaikou)', 'かわる (kawaru)'],
    correctIndex: 0,
    explanation: '変更 dibaca へんこう (henkou) yang berarti "perubahan / mengubah jadwal atau rencana".',
  },
  {
    id: 'q-bunpou',
    section: 'Bunpou',
    prompt: 'Lengkapi kalimat berikut: 「毎日練習した＿＿＿＿、試合で勝つことができなかった。」',
    options: ['にもかかわらず', 'おかげで', 'ばかりに', 'ついでに'],
    correctIndex: 0,
    explanation: '〜にもかかわらず berarti "meskipun sudah..." dan menunjukkan hasil yang bertolak belakang dari usaha.',
  },
  {
    id: 'q-dokkai',
    section: 'Dokkai',
    passage:
      '新しいシステムは作業時間を短縮できる一方、慣れるまでは確認作業が増えるため、導入直後は負担が減らないこともある。',
    prompt: 'Berdasarkan teks singkat di atas, pernyataan mana yang sesuai?',
    options: [
      'Setelah sistem baru diterapkan, beban kerja tidak selalu langsung berkurang di awal.',
      'Sistem baru selalu gagal mempersingkat waktu pengerjaan.',
      'Semua karyawan langsung terbiasa tanpa perlu proses pengecekan tambahan.',
      'Sistem baru membuat waktu kerja menjadi dua kali lebih lama selamanya.',
    ],
    correctIndex: 0,
    explanation: 'Kalimat menyatakan bahwa hingga terbiasa (慣れるまで), pengecekan bertambah sehingga beban sesaat setelah pengenalan tidak selalu berkurang.',
  },
  {
    id: 'q-choukai',
    section: 'Choukai',
    passage:
      'Transkrip Audio — A:「資料の印刷、今からお願いできますか。」 B:「すみません、今プリンターの紙が切れていて。補充してからすぐやりますね。」',
    prompt: 'Apa yang akan dilakukan pembicara B setelah percakapan ini?',
    options: [
      'Mengisi kertas printer terlebih dahulu, lalu mencetak dokumen.',
      'Menolak permintaan pencetakan dokumen secara permanen.',
      'Meminta pembicara A membeli printer baru.',
      'Langsung menyerahkan dokumen yang sudah selesai dicetak.',
    ],
    correctIndex: 0,
    explanation: 'Frasa 「補充してからすぐやります」 berarti B akan mengisi ulang kertas dulu baru segera mencetak.',
  },
];

export const FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'Apa saja materi dan fitur gratis di UtamaGo! saat ini?',
    answer:
      'Semua fitur UtamaGo! 100% gratis dan seluruh level N5–N1 bisa langsung diakses: materi Kana (Hiragana & Katakana dengan animasi urutan goresan), Kanji N5–N1 + Non-JLPT (animasi kakijun otomatis, suara bacaan On\'yomi/Kun\'yomi, dan panduan Kanji Mirip), Kosakata N5–N1 (dengan Dengar Otomatis & Sembunyikan Arti), Bunpou N5–N1 (dengan pembeda pola mirip), Fondasi & Studio Partikel/Konjugasi, Materi Bacaan & Berita Jepang N5–N1 (furigana penuh di N5–N4, klik kosakata sulit untuk arti instan & langsung simpan ke Anki), Kartu Hafalan (Anki SRS Kosakata & Bunpou + kartu kustom), Kamus cepat, Kuis Cepat 5 soal di setiap bab, Arena Tantangan, 15 paket Try Out terverifikasi (N3, N2, N1) lengkap dengan Sertifikat PDF, Bahasa Kerja Jepang, serta Konverter Angka, Jam, Tanggal & Yen.',
  },
  {
    id: 'faq-2',
    question: 'Bagaimana cara memakai Kartu Hafalan (Anki) dan menambah kartu dari Bacaan?',
    answer:
      'Di tab Hafalan, pilih Kosakata atau Bunpou N5–N1 untuk mulai mengulang kartu tanpa perlu instal aplikasi tambahan. Geser kanan jika sudah hafal, geser kiri untuk mengulang, atau tekan tombol Lagi/Sulit/Bagus/Mudah. Saat membaca artikel di tab Bacaan, kamu juga bisa langsung mengetuk kosakata yang sulit untuk melihat artinya lalu menekan "Tambahkan ke Anki". Semua item favorit & catatanmu juga terkumpul rapi di halaman Tersimpan (menu Profil).',
  },
  {
    id: 'faq-3',
    question: 'Bagaimana cara melatih urutan goresan (kakijun) dan uji hafalan per bab?',
    answer:
      'Saat membuka detail huruf di materi Kana atau Kanji, animasi urutan goresan (kakijun) akan otomatis diputar dan bisa diulang, dijeda, dijalankan per langkah, atau diperlambat. Untuk menguji hafalan di dalam bab, aktifkan tombol "Sembunyikan Arti" di bab Kanji atau Kosakata, gunakan "Dengar Otomatis" di Kosakata untuk belajar sambil mendengarkan, lalu kerjakan "Kuis Cepat (5 soal)" yang tersedia di setiap bab Kanji, Kosakata, dan Bunpou.',
  },
  {
    id: 'faq-4',
    question: 'Paket Try Out JLPT apa saja yang tersedia & di mana melihat transkrip Choukai?',
    answer:
      'Saat ini tersedia 15 paket soal asli terverifikasi di tab Try Out: 5 paket JLPT N3 (2010.07–2012.12), 6 paket JLPT N2 (2010.07–2012.12), dan 4 paket JLPT N1 (2010.07–2011.12)—serta Try Out JLPT N5, N4, dan paket soal lainnya yang akan segera ditambahkan bertahap. Setiap paket mencakup Moji-Goi & Bunpou, Dokkai, serta Choukai dengan pemutar audio. Transkrip Choukai (聴力原文), pembahasan soal salah, serta tombol unduh Sertifikat PDF otomatis tersedia di halaman hasil setelah kamu mengumpulkan jawaban.',
  },
  {
    id: 'faq-5',
    question: 'Bagaimana cara mengatur kecepatan suara, suara Cowok/Cewek, dan Mode Malam?',
    answer:
      'Di halaman materi (Kana, Kosakata, Bunpou, Fondasi, Bahasa Kerja, dan Konverter Angka), kamu bisa langsung mengetuk tombol kecepatan suara (0.75x Lambat / 1x Normal) dalam 1 ketukan. Untuk pengaturan lebih lengkap—seperti suara Jepang Cowok/Cewek, kecepatan 0.6x–1.3x, ukuran huruf, Mode Mahir (sembunyikan romaji), dan Mode Terang/Malam—ketuk ikon Pengaturan (gerigi) di pojok kanan atas.',
  },
  {
    id: 'faq-6',
    question: 'Apakah UtamaGo! bisa dipakai offline & bagaimana data belajarku disimpan?',
    answer:
      'Ya! UtamaGo! memakai sistem lokal-dulu: tanpa login pun seluruh progres belajar tersimpan ringan di perangkatmu sendiri (100% gratis dan hemat server). Jika kamu masuk akun, progres penting seperti Anki, Kana, dan Fondasi ikut disinkronkan secara ringkas & bertahap ke cloud agar bisa dilanjutkan di perangkat lain. Materi Kana, Kanji, Kosakata, Bunpou, Fondasi, Kartu Hafalan, Kamus, Latihan Menulis, Bahasa Kerja, Konverter Angka/Yen, dan soal teks Try Out dapat dipakai offline, sedangkan berita bacaan baru dan audio Choukai penuh memerlukan koneksi internet.',
  },
  {
    id: 'faq-7',
    question: 'Bagaimana cara melihat pembaruan aplikasi, menghubungi pengajar, atau lapor bug?',
    answer:
      'Kamu bisa melihat daftar pembaruan terbaru di Profil → Tentang UtamaGo! → Catatan Pembaruan (Changelog). Jika menemukan kesalahan materi, bug, atau ingin bertanya seputar belajar bahasa Jepang, gunakan menu Lapor Bug & Saran, hubungi pengajar lewat Instagram @ryan_lief, atau kirim email ke utamaryan1@gmail.com.',
  },
  {
    id: 'faq-8',
    question: 'Apakah hasil Try Out UtamaGo! adalah skor resmi JLPT?',
    answer:
      'Tidak. UtamaGo! adalah aplikasi belajar mandiri gratis dan bukan penyelenggara resmi JLPT (tidak berafiliasi dengan The Japan Foundation maupun JEES). Skor Try Out, estimasi level, dan Analisis Kelemahan hanya digunakan sebagai bahan evaluasi latihan mandiri.',
  },
];
