# Dokumen Review Teknis — UtamaGo!

Dokumen ini disusun untuk reviewer luar yang tidak memiliki akses langsung ke repositori proyek. Seluruh penjelasan di bawah ini merujuk langsung pada kode dan file yang benar-benar ada di dalam proyek. Informasi sensitif seperti API key, kata sandi, alamat email pribadi, dan data pribadi telah diganti dengan `[DIHAPUS]`.

---

## 1. Tujuan Aplikasi dan Pengguna

### Tujuan Aplikasi
**UtamaGo!** adalah aplikasi web belajar bahasa Jepang mandiri dan persiapan ujian **JLPT (Japanese-Language Proficiency Test)** dari level **N5 hingga N1** secara gratis dan tanpa iklan (tercantum pada `index.html`, `metadata.json`, `src/App.tsx`, dan `src/components/ProfileAboutView.tsx`). Aplikasi ini menggabungkan materi dasar (Hiragana, Katakana, Kanji, Kosakata, Tata Bahasa/Bunpou, Fondasi), sistem hafalan berulang berkala (*Spaced Repetition System* / SRS ala Anki), bacaan bertingkat dan berita Jepang, simulasi Try Out JLPT, kuis tantangan, hingga alat bantu konversi angka/jam/tanggal/era/counter bahasa Jepang.

### Target Pengguna
- **Pengguna utama**: Pelajar bahasa Jepang berbahasa Indonesia, mulai dari pemula total yang baru mengenal huruf Hiragana/Katakana hingga peserta persiapan ujian JLPT tingkat lanjut (N1).
- **Dukungan bahasa antarmuka**: Bahasa utama seluruh UI adalah bahasa Indonesia, dengan opsi terjemahan antarmuka otomatis ke bahasa Inggris (`src/i18n/LanguageContext.tsx`, `src/i18n/domAutoTranslator.ts`, `src/i18n/staticEnDict.ts`).
- **Perangkat & platform**: Dirancang sebagai aplikasi web responsif (*Single Page Application*) sekaligus **PWA (Progressive Web App)** yang bisa dipasang ke layar utama HP/desktop (`vite.config.ts`, `src/hooks/usePWAInstall.ts`, `src/components/PWAInstallButton.tsx`). Konfigurasi **Capacitor** (`capacitor.config.ts` dengan App ID `com.utamago.jlpt`) sudah disiapkan untuk pembungkusan ke aplikasi mobile, namun proyek native `android/` dan `ios/` belum dibuat.

---

## 2. Daftar Fitur dan Alur Pemakaian (Langkah demi Langkah)

Navigasi utama dikelola oleh `src/App.tsx`, `src/components/AppShellNav.tsx`, dan utilitas rute URL `src/utils/urlRouting.ts`.

### 2.1. Masuk Akun, Mode Tamu, dan Onboarding
- **File terkait**: `src/components/LoginScreen.tsx`, `src/components/OnboardingFlow.tsx`, `src/components/BeginnerOnboardingModal.tsx`, `src/services/accountAuth.ts`, `src/utils/accountValidation.ts`.
- **Alur pemakaian**:
  1. Pengguna membuka aplikasi dan melihat layar masuk (`LoginScreen.tsx`).
  2. Pengguna memilih salah satu dari tiga cara: (a) Daftar/Masuk dengan Email + Password, (b) Masuk dengan Google (*popup*), atau (c) Masuk sebagai **Tamu** (data hanya disimpan di browser lokal).
  3. Untuk pengguna baru, muncul alur onboarding (`OnboardingFlow.tsx` / `BeginnerOnboardingModal.tsx`) untuk mengisi nama panggilan, memilih maskot (`cowok` atau `cewek`), menilai level awal (`selfAssessedLevel`), menentukan target JLPT (`targetLevel`), dan target durasi belajar harian (`dailyMinutes`).
  4. Profil disimpan ke Firestore (jika login akun) dan cache lokal, lalu pengguna masuk ke Beranda.

### 2.2. Beranda (Home)
- **File terkait**: `src/components/HomeScreen.tsx`, `src/components/HomeGreetingCard.tsx`, `src/components/JlptCountdownCard.tsx`, `src/components/WeaknessDetectorCard.tsx`, `src/components/MascotAvatar.tsx`, `src/utils/homeSummary.ts`, `src/utils/jlptCountdown.ts`, `src/utils/weaknessDetector.ts`, `src/utils/lastVisitedStudy.ts`, `src/utils/levelProgression.ts`, `src/utils/mascotDialog.ts`.
- **Alur pemakaian**:
  1. Pengguna melihat sapaan personal bersama maskot yang berevolusi 5 tahap sesuai level/XP (`MascotAvatar.tsx`, `src/utils/mascotAssets.ts`).
  2. Beranda menampilkan ringkasan progres harian (XP, level, streak harian), kartu hitung mundur jadwal JLPT (`JlptCountdownCard.tsx`), kartu deteksi kelemahan belajar (`WeaknessDetectorCard.tsx`), serta pintasan untuk melanjutkan materi yang terakhir dibuka (`lastVisitedStudy.ts`).
  3. Dari Beranda, pengguna bisa langsung melompat ke Hafalan SRS, Materi Belajar, Try Out, Arena Tantangan, atau Alat Bantu Angka/Jam/Tanggal/Counter.

### 2.3. Hafalan SRS ala Anki
- **File terkait**: `src/components/AnkiN5Section.tsx`, `src/components/AnkiCardEditorModal.tsx`, `src/components/UnifiedReviewHubView.tsx`, `src/components/DifficultDrillModal.tsx`, `src/utils/ankiEngine.ts`, `src/utils/ankiSrs.ts`, `src/utils/ankiParser.ts`, `src/utils/ankiCustomCards.ts`, `src/utils/ankiCache.ts`, `src/services/ankiPersistence.ts`.
- **Alur pemakaian**:
  1. Pengguna membuka menu Hafalan dan memilih salah satu dari **10 deck** yang tersedia: Kosakata (`N5`, `N4`, `N3`, `N2`, `N1`) dan Tata Bahasa/Bunpou (`N5_BUNPOU`, `N4_BUNPOU`, `N3_BUNPOU`, `N2_BUNPOU`, `N1_BUNPOU`). Sumber kartu dimuat dari file teks di `public/assets/aistudio/` dan di-cache di IndexedDB (`ankiCache.ts`).
  2. Pengguna dapat mengatur batas kartu baru harian dan batas ulasan harian per deck.
  3. Pengguna memulai sesi: melihat sisi depan kartu (kanji/kalimat) → menekan untuk membalik kartu (bacaan, arti, contoh) → menekan tombol suara untuk mendengar pelafalan Jepang (`japaneseSpeech.ts`).
  4. Pengguna menilai tingkat ingatan dengan 4 tombol: `again` (ulangi), `hard` (sulit), `good` (baik), atau `easy` (mudah).
  5. Mesin SRS (`ankiEngine.ts`, `ankiSrs.ts`) menghitung interval berikutnya lalu menyimpan progres ke Firestore (jika login) melalui `ankiPersistence.ts` dan/atau `localStorage`.
  6. Pengguna juga dapat menambah, mengubah, atau menghapus kartu kustom (`AnkiCardEditorModal.tsx`, `ankiCustomCards.ts`), serta mengulang khusus kartu yang sering salah lewat modal latihan kartu sulit (`DifficultDrillModal.tsx`, `UnifiedReviewHubView.tsx`).

### 2.4. Materi Belajar (6 Sub-menu)
Dikelola oleh `src/components/LearnScreen.tsx`:
1. **Kana** (`KanaSection.tsx`, `StrokeOrderPlayer.tsx`, `WritingStudioModal.tsx`, `src/data/kanaCompleteData.ts`, `src/data/kanaStrokeData.ts`):
   - Memilih tabel Hiragana/Katakana → klik huruf untuk mendengar suara → melihat animasi urutan goresan (`StrokeOrderPlayer.tsx`) → latihan menulis langsung di kanvas (`WritingStudioModal.tsx`) → mengerjakan kuis Kana.
2. **Kanji** (`KanjiSection.tsx`, `public/data/kanji/kanji-n0..n5.json`, `src/data/kanjiReadings.ts`, `src/data/similarKanji.ts`, `src/utils/kanjiData.ts`, `src/utils/kanjiAnkiQueue.ts`):
   - Memilih level JLPT atau mencari kanji → melihat arti, bacaan *on'yomi* & *kun'yomi*, contoh kata, dan daftar kanji yang bentuknya mirip → mengirim kanji pilihan ke antrean Hafalan Anki.
3. **Kosakata** (`KosakataSection.tsx`, `VocabDictionaryModal.tsx`, `public/data/kosakata/kosakata-n1..n5.json`, `src/utils/kosakataData.ts`, `src/utils/japaneseRomajiSearch.ts`, `src/utils/kosakataAnkiQueue.ts`):
   - Mencari kata dengan romaji, kana, kanji, atau arti bahasa Indonesia → mendengar pelafalan → mengirim kata pilihan ke antrean Hafalan Anki. Kamus cepat juga bisa dibuka lewat pintasan `Ctrl+K`.
4. **Bunpou (Tata Bahasa)** (`BunpouSection.tsx`, `BunpouFormula.tsx`, `BunpouExplanation.tsx`, `src/utils/bunpouComparison.ts`, `src/utils/bunpouTaxonomy.ts`, `src/utils/bunpouFormulaFormatter.ts`, `src/utils/bunpouExplanationFormatter.ts`):
   - Memilih level N5–N1 atau kategori tata bahasa → membaca rumus sambungan, penjelasan, contoh kalimat, serta perbandingan dengan pola tata bahasa lain yang mirip.
5. **Bacaan (Dokkai & Berita Jepang)** (`DokkaiGradedSection.tsx`, `LiveJapaneseNewsReader.tsx`, `ReadingVocabDialog.tsx`, `RubyReading.tsx`, `src/utils/readingBatchPlanner.ts`, `src/utils/readingLocalGlossary.ts`, `src/utils/readingQuizFallback.ts`):
   - Memilih level N5–N1 → membuka bacaan bertingkat atau paket berita Jepang live (dimuat dari `/api/reading-batch` dengan cadangan seed lokal) → menghidupkan/mematikan Furigana (`RubyReading.tsx`) → memutar suara bacaan → mengklik kata di teks untuk membuka kamus kata (`ReadingVocabDialog.tsx` via `/api/reading-news/lookup` dan `readingLocalGlossary.ts`) → mengerjakan kuis pemahaman (`/api/reading-news/quiz` atau cadangan `readingQuizFallback.ts`).
6. **Fondasi** (`FondasiSection.tsx`, `ParticleConjugationStudio.tsx`, `ChapterMiniQuizModal.tsx`, `StudyNotePanel.tsx`, `src/data/jlptFoundationsData.ts`, `src/data/jlptLevelFoundationsData.ts`, `src/services/foundationsPersistence.ts`):
   - Membaca modul dasar (partikel, konjugasi kata kerja/sifat, counter, keigo) → berlatih di studio partikel & konjugasi → mengerjakan mini-kuis bab (`ChapterMiniQuizModal.tsx`) → menulis catatan belajar pribadi (`StudyNotePanel.tsx`, `src/utils/studyNotes.ts`) dan menandai bab selesai.

### 2.5. Try Out JLPT dan Laporan Skor
- **File terkait**: `src/components/TryOutFormRunner.tsx`, `src/components/ChoukaiAudioPlayer.tsx`, `src/components/ChoukaiTranscriptPanel.tsx`, `src/components/TryOutWrongReviewSection.tsx`, `src/components/TryOutComparisonChart.tsx`, `src/components/TryOutCertificateModal.tsx`, `src/components/ReportAndSimSection.tsx`, `src/data/tryOutPacketLoader.ts`, `src/data/tryOutN1VerifiedPackets.json`, `src/data/tryOutN2VerifiedPackets.json`, `src/data/tryOutN3VerifiedPackets.json`, `src/utils/jlptN1Scoring.ts`, `src/utils/jlptN2Scoring.ts`, `src/utils/jlptN3Scoring.ts`, `src/utils/tryOutCertificate.ts`, `src/services/tryOutExplanation.ts`.
- **Alur pemakaian**:
  1. Pengguna membuka menu Try Out dan memilih level (**N3**, **N2**, atau **N1**) beserta paket ujian yang tersedia.
  2. Pengguna mengerjakan bagian Moji-Goi (huruf & kosakata), Bunpou (tata bahasa), Dokkai (membaca), dan Choukai (mendengarkan dengan pemutar audio `ChoukaiAudioPlayer.tsx` dari `public/audio/choukai/` atau proxy audio di `server.ts`).
  3. Setelah menekan tombol selesai, aplikasi menghitung estimasi skor dan status kelulusan per bagian (`jlptN1Scoring.ts`, `jlptN2Scoring.ts`, `jlptN3Scoring.ts`).
  4. Pengguna melihat grafik perbandingan hasil (`TryOutComparisonChart.tsx`), meninjau soal yang salah (`TryOutWrongReviewSection.tsx`), membaca transkrip Choukai (`ChoukaiTranscriptPanel.tsx`), meminta penjelasan AI untuk soal yang salah (`/api/tryout/explain` via `tryOutExplanation.ts`), dan mengunduh sertifikat PDF (`TryOutCertificateModal.tsx`, `tryOutCertificate.ts` memakai `jspdf`).

### 2.6. Arena Tantangan dan Latihan Mendengar
- **File terkait**: `src/components/ChallengeArenaView.tsx`, `src/components/ChallengeRunnerModal.tsx`, `src/components/AudioListeningDrillModal.tsx`, `src/data/challengeArenaData.ts`, `src/data/challengeLevels.ts`, `src/utils/challengeArenaGenerator.ts`, `src/utils/audioListeningQuiz.ts`, `src/utils/gameSfx.ts`, `src/utils/haptics.ts`.
- **Alur pemakaian**:
  1. Pengguna memilih tantangan berjenjang atau latihan mendengar cepat.
  2. Soal pilihan ganda berwaktu dijalankan di modal (`ChallengeRunnerModal.tsx` / `AudioListeningDrillModal.tsx`) dengan umpan balik suara efek (`gameSfx.ts`) dan getaran perangkat (`haptics.ts`).
  3. Skor dan XP ditambahkan ke profil pengguna setelah sesi selesai.

### 2.7. Alat Bantu: Angka, Jam, Tanggal, Tahun Era, dan Counter
- **File terkait**: `src/components/JapaneseNumberHelperView.tsx`, `src/components/numberHelper/NumberYenTab.tsx`, `src/components/numberHelper/DateEraTab.tsx`, `src/components/numberHelper/CounterTab.tsx`, `src/components/numberHelper/ResultDisplayCard.tsx`, `src/data/japaneseNumberConverterData.ts`, `src/utils/japaneseNumbers.ts`.
- **Alur pemakaian**:
  1. Pengguna memilih salah satu dari **4 tab**:
     - **Tab 1 (Angka & Yen)**: memilih mode chip `Angka`, `Yen (円)`, `Persen` (mendukung angka desimal dan konversi diskon `割`/`分`), atau `Pecahan` (`pembilang/penyebut`), atau menekan preset cepat.
     - **Tab 2 (Jam & Menit)**: memasukkan jam dan menit untuk melihat cara baca Jepang.
     - **Tab 3 (Tanggal & Tahun Era)**: memilih mode `Tanggal` atau `Tahun Era` dua arah (Masehi ↔ Era Reiwa/Heisei/Shōwa/Taishō/Meiji, termasuk aturan `元年` dan tampilan 2 era untuk tahun peralihan seperti 2019/1989/1926/1912/1868).
     - **Tab 4 (Counter)**: memilih salah satu dari 11 jenis counter (`つ`, `個`, `本`, `枚`, `匹`, `台`, `冊`, `杯`, `階`, `人`, `歳`), mengisi jumlah 0–99, serta melihat tabel pola 1–10 dan pengecualian bacaan.
  2. Setiap hasil menampilkan 3 baris (kanji/angka, hiragana, romaji), penanda bacaan khusus, tombol **Dengar** (suara Jepang + pengatur kecepatan), dan tombol **Salin**.

### 2.8. Bahasa Kerja dan Wawancara
- **File terkait**: `src/components/WorkInterviewView.tsx`, `src/data/workInterviewData.ts`.
- **Alur pemakaian**: Pengguna dapat membuka materi ungkapan kerja dan wawancara bahasa Jepang dari tautan yang masih terpasang di `App.tsx`, `HomeScreen.tsx`, `ProfileScreen.tsx`, dan `BeginnerHelpModal.tsx`. *(Catatan: lihat Bagian 8 mengenai status fitur ini).*

### 2.9. Profil, Pengaturan, Cadangan Data, Umpan Balik, dan Panel Admin
- **File terkait**: `src/components/ProfileScreen.tsx`, `src/components/SettingsModal.tsx`, `src/components/DeleteAccountModal.tsx`, `src/components/LegalPrivacyModal.tsx`, `src/components/ProfileFaqView.tsx`, `src/components/ProfileAboutView.tsx`, `src/components/AppUpdatePopup.tsx`, `src/components/BetaFeedbackModal.tsx`, `src/components/AdminLoginModal.tsx`, `src/components/AdminDashboardScreen.tsx`, `src/components/AdminMessagesScreen.tsx`, `src/utils/backupExport.ts`, `src/services/betaFeedback.ts`, `src/services/feedbackInboxApi.ts`, `src/services/adminUsersApi.ts`.
- **Alur pemakaian**:
  1. Di halaman Profil (`ProfileScreen.tsx`), pengguna melihat info akun, FAQ (`ProfileFaqView.tsx`), Tentang Aplikasi (`ProfileAboutView.tsx`), serta Kebijakan Privasi & Ketentuan (`LegalPrivacyModal.tsx`).
  2. Di modal Pengaturan (`SettingsModal.tsx`), pengguna mengatur kecepatan suara Jepang, pilihan voice perangkat, tema terang/gelap (`useThemeMode.ts`), skala teks (`useTextScale.ts`), bahasa UI ID/EN (`LanguageContext.tsx`), memeriksa pembaruan aplikasi (`AppUpdatePopup.tsx`, `appAutoUpdate.ts`), mengunduh/memulihkan cadangan `.json` (`backupExport.ts`), mereset progres, atau menghapus akun permanen (`DeleteAccountModal.tsx`).
  3. Pengguna dapat mengirim laporan bug/saran lewat `BetaFeedbackModal.tsx` (disimpan ke Firestore melalui `betaFeedback.ts` dan/atau ke endpoint server melalui `feedbackInboxApi.ts`).
  4. Admin dapat masuk melalui `AdminLoginModal.tsx` untuk membuka dasbor pengguna (`AdminDashboardScreen.tsx`, `adminUsersApi.ts`) dan kotak masuk pesan/feedback (`AdminMessagesScreen.tsx`).

---

## 3. Struktur Folder dan Fungsi Tiap File

### 3.1. File di Folder Utama (Root)
| File / Folder | Fungsi |
| :--- | :--- |
| `package.json` | Daftar dependensi, metadata proyek, dan skrip (`dev`, `build`, `preview`, `lint`, `test`, dll.). |
| `server.ts` | Server backend Express: menyediakan seluruh endpoint `/api/*` (Gemini AI, berita/bacaan, terjemahan UI, proxy audio Choukai, feedback inbox, auth admin) dan melayani Vite middleware saat dev atau `dist/` saat produksi. |
| `index.html` | Halaman HTML utama, metadata SEO/OpenGraph, dan skrip inisialisasi tema (`public/theme-init.js`). |
| `vite.config.ts` | Konfigurasi Vite, React, Tailwind CSS, dan PWA (`vite-plugin-pwa`). |
| `tsconfig.json` | Konfigurasi compiler TypeScript. |
| `eslint.config.mjs` | Konfigurasi linter ESLint termasuk aturan keamanan Firestore (`@firebase/eslint-plugin-security-rules`). |
| `firestore.rules` | Aturan keamanan akses database Cloud Firestore (743 baris). |
| `firebase-applet-config.json` | Konfigurasi publik proyek Firebase klien (nilai kredensial spesifik proyek tidak ditampilkan di dokumen ini — `[DIHAPUS]`). |
| `firebase-blueprint.json` | Rancangan skema koleksi dan entitas Firestore. |
| `capacitor.config.ts` | Konfigurasi Capacitor untuk target build aplikasi mobile (`com.utamago.jlpt`). |
| `vercel.json` | Konfigurasi rewrite SPA statis untuk Vercel (`/(.*) -> /index.html`). |
| `metadata.json` | Metadata aplikasi di lingkungan AI Studio. |
| `.env.example` | Contoh daftar variabel lingkungan (tanpa nilai rahasia). |
| `REVIEW.md` | Dokumen review teknis ini. |
| `public/` | Aset statis, data JSON publik, deck teks, audio Choukai, ikon PWA. |
| `scripts/` | Skrip Node.js untuk membangun/memvalidasi dataset Kanji & Kosakata serta menjalankan unit test. |
| `src/` | Kode sumber frontend React + TypeScript. |
| `.utamago-data/`, `node_modules/`, `dev-dist/` | Folder runtime/dependensi/hasil build lokal. |

### 3.2. Folder `public/`
- `public/robots.txt`, `public/sitemap.xml`: Pengaturan indeks mesin pencari.
- `public/theme-init.js`: Skrip cepat sebelum render untuk mencegah kedipan tema terang/gelap.
- `public/pwa-*.png`, `public/og-card.jpg`, `public/assets/brand/`: Ikon PWA, logo merek, dan kartu pratinjau media sosial.
- `public/assets/mascots/`: 10 gambar maskot `.webp` untuk evolusi maskot; `public/assets/mascot/`: aset maskot lama.
- `public/assets/founders/`: 2 foto `.webp` pendiri (nama pribadi: `[DIHAPUS]`).
- `public/assets/aistudio/`: Sumber deck hafalan teks N5–N1 (`.txt`), file PDF soal, dan lampiran gambar.
- `public/assets/tryout/`: File teks soal dan gambar pendukung Try Out JLPT N1, N2, dan N3.
- `public/audio/choukai/`: File audio `.m4a` untuk soal mendengarkan (Choukai) Try Out N1, N2, dan N3.
- `public/data/kanji/kanji-n0.json` sampai `kanji-n5.json`: Dataset kanji terstruktur per level JLPT.
- `public/data/kosakata/kosakata-n1.json` sampai `kosakata-n5.json`: Dataset kosakata terstruktur per level JLPT.
- `public/data/reading-batch-seed.json`, `public/data/reading-quiz-seed.json`: Data bacaan dan kuis cadangan statis (saat offline atau API tidak tersedia).

### 3.3. Folder `scripts/`
- `scripts/build-kanji-data.mjs`, `scripts/validate-kanji-data.mjs`: Membangun dan memvalidasi JSON Kanji dari `scripts/kanji-id/*.json`.
- `scripts/build-kosakata-data.mjs`, `scripts/validate-kosakata-data.mjs`: Membangun dan memvalidasi JSON Kosakata dari `scripts/raw-sources/*.txt`.
- `scripts/run-tests.mjs`: Menjalankan unit test TypeScript di `src/utils/*.test.ts`.

### 3.4. Folder `src/`
#### File Inti `src/`
- `src/main.tsx`: Titik masuk React, memasang `LanguageProvider`, `AppErrorBoundary`, dan `App`.
- `src/App.tsx`: Komponen utama aplikasi, manajemen state global, sinkronisasi akun, navigasi antar halaman/tab, dan modal global.
- `src/index.css`: Gaya global dan impor Tailwind CSS (`@import "tailwindcss";`).
- `src/vite-env.d.ts`: Deklarasi tipe lingkungan Vite.
- `src/assets/images/`: Gambar statis yang dibundel Vite.

#### `src/components/` (64 File + Subfolder `numberHelper/`)
- **Navigasi, Layout & Sistem**: `AppErrorBoundary.tsx` (penangkap error React), `AppShellNav.tsx` (navigasi bawah/sidebar), `OfflineStatusBanner.tsx` (banner status offline), `PWAInstallButton.tsx` (tombol install PWA), `AppUpdatePopup.tsx` (popup pembaruan aplikasi), `ConfirmDialog.tsx` (dialog konfirmasi), `SkeletonLoaders.tsx` (tampilan loading), `TermInfoButton.tsx` (penjelasan istilah singkat), `QuickSpeechRateToggle.tsx` & `SpeechControlBar.tsx` (kontrol kecepatan & pemutaran suara).
- **Auth & Onboarding**: `LoginScreen.tsx`, `OnboardingFlow.tsx`, `BeginnerOnboardingModal.tsx`, `BeginnerHelpModal.tsx`, `DeleteAccountModal.tsx`.
- **Beranda**: `HomeScreen.tsx`, `HomeGreetingCard.tsx`, `JlptCountdownCard.tsx`, `WeaknessDetectorCard.tsx`, `MascotAvatar.tsx`.
- **Hafalan Anki SRS**: `AnkiN5Section.tsx`, `AnkiCardEditorModal.tsx`, `UnifiedReviewHubView.tsx`, `DifficultDrillModal.tsx`.
- **Materi Belajar**: `LearnScreen.tsx`, `KanaSection.tsx`, `StrokeOrderPlayer.tsx`, `WritingStudioModal.tsx`, `KanjiSection.tsx`, `KosakataSection.tsx`, `VocabDictionaryModal.tsx`, `BunpouSection.tsx`, `BunpouFormula.tsx`, `BunpouExplanation.tsx`, `HighlightedJapaneseText.tsx`, `DokkaiGradedSection.tsx`, `LiveJapaneseNewsReader.tsx`, `ReadingVocabDialog.tsx`, `RubyReading.tsx`, `FondasiSection.tsx`, `ParticleConjugationStudio.tsx`, `ChapterMiniQuizModal.tsx`, `StudyNotePanel.tsx`.
- **Try Out & Laporan**: `TryOutFormRunner.tsx`, `ChoukaiAudioPlayer.tsx`, `ChoukaiTranscriptPanel.tsx`, `TryOutWrongReviewSection.tsx`, `TryOutComparisonChart.tsx`, `TryOutCertificateModal.tsx`, `ReportAndSimSection.tsx`.
- **Latihan & Arena**: `ChallengeArenaView.tsx`, `ChallengeRunnerModal.tsx`, `AudioListeningDrillModal.tsx`.
- **Alat Bantu Angka/Jam/Tanggal/Counter**: `JapaneseNumberHelperView.tsx` serta subfolder `src/components/numberHelper/` (`NumberYenTab.tsx`, `DateEraTab.tsx`, `CounterTab.tsx`, `ResultDisplayCard.tsx`).
- **Kerja & Wawancara**: `WorkInterviewView.tsx`.
- **Profil, Legal, Feedback & Admin**: `ProfileScreen.tsx`, `SettingsModal.tsx`, `LegalPrivacyModal.tsx`, `ProfileFaqView.tsx`, `ProfileAboutView.tsx`, `BetaFeedbackModal.tsx`, `AdminLoginModal.tsx`, `AdminDashboardScreen.tsx`, `AdminMessagesScreen.tsx`.

#### `src/data/` (23 File)
- **Materi Utama**: `utamagoContent.ts` (konten inti), `kanaCompleteData.ts`, `kanaStrokeData.ts`, `kanjiReadings.ts`, `similarKanji.ts`, `jlptFoundationsData.ts`, `jlptLevelFoundationsData.ts`, `dokkaiGradedData.ts`, `workInterviewData.ts`, `japaneseNumberConverterData.ts`.
- **Latihan & Bacaan Cadangan**: `challengeArenaData.ts`, `challengeLevels.ts`, `miniPracticeData.ts`, `readingBatchSeed.json`, `readingQuizSeed.json`.
- **Try Out JLPT**: `tryOutPacketLoader.ts`, `tryOutN1Data.ts`, `tryOutN1VerifiedPackets.json`, `tryOutN2Data.ts`, `tryOutN2_2Data.ts`, `tryOutN2AllPackets.ts`, `tryOutN2VerifiedPackets.json`, `tryOutN3VerifiedPackets.json`.

#### `src/hooks/` (6 File)
- `useGlobalModalFocusTrap.ts`: Mengunci fokus keyboard di dalam dialog/modal yang aktif.
- `useGlobalModalScrollLock.ts`: Mematikan scroll halaman belakang saat modal/pop-up terbuka.
- `useOnlineStatus.ts`: Memantau status koneksi internet (`navigator.onLine`).
- `usePWAInstall.ts`: Menangani event `beforeinstallprompt` untuk instalasi PWA.
- `useTextScale.ts`: Mengatur dan menyimpan preferensi ukuran teks UI.
- `useThemeMode.ts`: Mengatur dan menyimpan mode tampilan terang/gelap.

#### `src/i18n/` (3 File)
- `LanguageContext.tsx`: Context React untuk pilihan bahasa UI (`id` / `en`).
- `domAutoTranslator.ts`: Penerjemah DOM otomatis ke bahasa Inggris yang memanggil `/api/translate-batch` dengan kamus lokal.
- `staticEnDict.ts`: Kamus statis frasa Indonesia → Inggris agar istilah umum langsung diterjemahkan tanpa memanggil API.

#### `src/services/` (9 File)
- `firebaseClient.ts`: Inisialisasi Firebase App, Firebase Auth, dan Firestore (dengan cache offline multi-tab IndexedDB).
- `firebaseLazyBridge.ts`: Jembatan pemuatan tunda (*lazy load*) modul Firebase.
- `accountAuth.ts`: Registrasi, login email/Google, mode tamu, pemuatan/pembaruan profil, dan penghapusan akun permanen.
- `ankiPersistence.ts`: Baca/tulis progres deck, kartu SRS, dan kartu kustom ke/dari Firestore.
- `foundationsPersistence.ts`: Baca/tulis progres modul Fondasi ke/dari Firestore.
- `tryOutExplanation.ts`: Memanggil `/api/tryout/explain` dan menyimpan cache penjelasan soal Try Out di `localStorage`.
- `betaFeedback.ts`: Mengirim dan membaca feedback dari koleksi `betaFeedback` di Firestore.
- `feedbackInboxApi.ts`: Klien HTTP untuk kotak masuk feedback & autentikasi admin di `server.ts`.
- `adminUsersApi.ts`: Membaca daftar pengguna dan data terkait untuk `AdminDashboardScreen.tsx`.

#### `src/utils/` (129 File: ~69 Modul Utilitas + ~60 File Unit Test `*.test.ts`)
- **Akun, Penyimpanan & Keamanan**: `accountValidation.ts`, `storage.ts`, `backupExport.ts`, `contentProtection.ts`, `appAutoUpdate.ts`, `appLegal.ts`, `urlRouting.ts`, `aiQuotaGuard.ts`.
- **Hafalan Anki SRS**: `ankiEngine.ts`, `ankiSrs.ts`, `ankiParser.ts`, `ankiCustomCards.ts`, `ankiCache.ts`.
- **Materi Bahasa Jepang**: `japaneseSpeech.ts`, `japaneseNumbers.ts`, `japaneseHighlight.ts`, `japaneseRomajiSearch.ts`, `kanjiData.ts`, `kanjiAnkiQueue.ts`, `similarKanji.ts`, `kosakataData.ts`, `kosakataAnkiQueue.ts`, `strokeOrder.ts`, `writingPractice.ts`, `bunpouComparison.ts`, `bunpouExplanationFormatter.ts`, `bunpouFormulaFormatter.ts`, `bunpouN2Parser.ts`, `bunpouTaxonomy.ts`, `foundationsProgress.ts`, `foundationsSearch.ts`, `studyNotes.ts`.
- **Bacaan & Berita**: `readingBatchPlanner.ts`, `readingLocalGlossary.ts`, `readingQuizFallback.ts`, `readingVocabMatcher.ts`, `japaneseNewsFeed.ts`, `antiSlopFilter.ts`.
- **Try Out & Analitik**: `tryOutPacket.ts`, `tryOutVerifiedParser.ts`, `tryOutAnalytics.ts`, `tryOutAnalyticsCore.ts`, `tryOutCertificate.ts`, `jlptN1Scoring.ts`, `jlptN2Scoring.ts`, `jlptN3Scoring.ts`, `jlptReport.ts`, `studyAnalytics.ts`, `weaknessDetector.ts`, `weaknessDetectorCore.ts`, `homeSummary.ts`, `jlptCountdown.ts`, `lastVisitedStudy.ts`, `levelProgression.ts`, `beginnerProgress.ts`.
- **Kuis, Audio & UX**: `audioListeningQuiz.ts`, `challengeArenaGenerator.ts`, `chapterMiniQuiz.ts`, `particleConjugationDrill.ts`, `practiceGenerators.ts`, `gameSfx.ts`, `haptics.ts`, `notifications.ts`, `mascotAssets.ts`, `mascotDialog.ts`, `materiPrefs.ts`, `recentSearches.ts`, `screenshotCompress.ts`.

---

## 4. Teknologi dan Library yang Dipakai

Daftar di bawah diambil langsung dari `package.json`:

- **Frontend & UI**:
  - `react` (`^19.0.1`) dan `react-dom` (`^19.0.1`)
  - `typescript` (`^7.0.2`)
  - `vite` (`^8.3.0`) dan `@vitejs/plugin-react` (`^6.1.1`)
  - `tailwindcss` (`^4.3.3`), `@tailwindcss/vite` (`^4.3.3`), `autoprefixer` (`^10.4.21`)
  - `motion` (`^12.23.24`) untuk animasi
  - `lucide-react` (`^0.546.0`) untuk ikon
  - `jspdf` (`^4.2.1`) untuk membuat sertifikat Try Out dalam format PDF
  - Font lokal via Fontsource: `@fontsource/dm-sans`, `@fontsource/ibm-plex-mono`, `@fontsource/plus-jakarta-sans` (`^5.3.0`)
- **Backend & AI**:
  - `express` (`^4.21.2`)
  - `compression` (`^1.8.2`) untuk kompresi respons HTTP
  - `dotenv` (`^17.2.3`) untuk membaca variabel lingkungan
  - `tsx` (`^4.21.0`) untuk menjalankan `server.ts`
  - `@google/genai` (`^3.6.1`) sebagai SDK resmi Gemini API
- **Database & Autentikasi**:
  - `firebase` (`^13.4.0`) untuk Firebase Authentication dan Cloud Firestore (termasuk cache offline IndexedDB)
- **PWA & Persiapan Mobile (Capacitor)**:
  - `vite-plugin-pwa` (`^2.0.0`)
  - `@capacitor/core` (`^8.6.2`), `@capacitor/app` (`^8.1.2`), `@capacitor/haptics` (`^8.0.2`), `@capacitor/local-notifications` (`^8.3.1`), `@capacitor/status-bar` (`^8.0.4`)
- **Build & Kualitas Kode**:
  - `esbuild` (`^0.25.0`), `eslint` (`^10.15.0`), `@firebase/eslint-plugin-security-rules` (`^0.0.2`), serta paket `@types/*` (`@types/express`, `@types/compression`, `@types/node`).

---

## 5. Alur Data, Pemanggilan Gemini API, Model, dan Penyimpanan

### 5.1. Di Mana Gemini API Dipanggil?
- **100% di sisi server** (`server.ts`) menggunakan `@google/genai` dengan kunci lingkungan `process.env.GEMINI_API_KEY`.
- **Tidak ada** pemanggilan langsung Gemini API dan tidak ada API key di kode browser (`src/`). Browser hanya memanggil endpoint lokal `/api/*` di server yang sama.

### 5.2. Endpoint dan Model Gemini yang Dipakai (`server.ts`)
1. **Generasi Teks & Analisis**:
   - Endpoint:
     - `POST /api/tryout/explain` — menjelaskan soal Try Out yang salah.
     - `POST /api/reading-news/quiz` — membuat soal pemahaman dari bacaan/berita.
     - `POST /api/reading-news/lookup` — menjelaskan kosakata dari bacaan/berita.
     - `GET /api/reading-batch` — menyusun/menyesuaikan paket bacaan berita Jepang ke level N5–N1.
     - `POST /api/translate-batch` — menerjemahkan teks UI (hanya memakai Gemini jika `ENABLE_GEMINI_UI_TRANSLATE=true`; secara default **nonaktif** dan memakai layanan publik Google Translate GTX).
   - Model:
     - **Utama**: `gemini-4-hydrogen`
     - **Cadangan (fallback otomatis)**: `gemini-3.5-flash-lite` (dipakai otomatis disertai cooldown jika model utama gagal atau terkena batas kuota).
2. **Suara / Text-to-Speech (TTS)**:
   - Endpoint: `/api/tts` dan `/api/tts/stream`.
   - Model yang dikonfigurasi: `gemini-3.8-flash-lite-tts` dan `gemini-3.8-flash-tts`.
   - **Status default**: **NONAKTIF** (`ENABLE_GEMINI_TTS=false`). Secara default browser memakai **Web Speech API** bawaan perangkat (`ja-JP`) lewat `src/utils/japaneseSpeech.ts`.
3. **Batas Kuota AI di Server** (`.env.example`, `server.ts`):
   - `GEMINI_DAILY_GLOBAL_CAP=300` (batas global harian)
   - `GEMINI_DAILY_USER_EXPLAIN_CAP=15` (penjelasan Try Out per pengguna per hari)
   - `GEMINI_DAILY_USER_QUIZ_CAP=10` (kuis bacaan per pengguna per hari)
   - `GEMINI_DAILY_USER_LOOKUP_CAP=25` (kamus bacaan per pengguna per hari)

### 5.3. Data Apa yang Disimpan dan Di Mana?
1. **Cloud Firestore (Cloud — untuk pengguna yang login akun)** (`firebaseClient.ts`, `accountAuth.ts`, `ankiPersistence.ts`, `foundationsPersistence.ts`, `betaFeedback.ts`):
   - `/users/{userId}`: profil akun (nama, username, email, gender maskot, level, target JLPT, target menit, ringkasan progres, status onboarding).
   - `/usernames/{username}`: pemetaan username unik ke `uid` untuk cek ketersediaan username.
   - `/users/{userId}/ankiDecks/{deckId}`: pengaturan dan statistik per deck Anki.
   - `/users/{userId}/ankiCards/{cardDocId}`: status jadwal SRS per kartu (ease, interval, due date, jumlah ulasan).
   - `/users/{userId}/ankiCustomCards/{cardDocId}`: kartu hafalan buatan pengguna sendiri.
   - `/users/{userId}/foundationsProgress/main`: progres bab Fondasi dan hasil mini-kuis.
   - `/betaFeedback/{feedbackId}`: laporan bug/saran dari pengguna.
   - `/admins/{adminId}`: daftar UID admin tambahan.
   - `/test/connection`: dokumen uji koneksi Firestore.
2. **Browser `localStorage` (Lokal perangkat — untuk tamu & cache pengguna login)**:
   - `utamago_app_state_v2` / `utamago_app_state_v2_<uid>`: state utama belajar (XP, streak, riwayat latihan/Try Out, pengaturan).
   - `utamago_tryout_explanations_v1`: cache penjelasan AI soal Try Out.
   - `utamago_foundations_progress_v1`, `utamago_beginner_progress_v1`, `utamago_study_notes_v1`: progres fondasi, pemula, dan catatan belajar.
   - `utamago_kanji_anki_queue_v1`, `utamago_kosakata_anki_queue_v1`: antrean kartu Kanji/Kosakata yang dikirim ke Anki.
   - `utamago_daily_drill_done_date`: penanda latihan harian selesai.
   - `utamago_cached_profile_v1`, `utamago_profile_cache_v1_<uid>`: cache profil untuk pemuatan cepat & mode offline.
   - `utamago_live_news_quiz_progress_v1`, `utamago_reading_quiz_cache_v4`: progres & cache kuis bacaan.
   - `utamago_lang_v1`: pilihan bahasa antarmuka (`id`/`en`).
   - `utamago_catbox_keepalive_at`: stempel waktu keepalive proxy audio.
3. **Browser `IndexedDB`**:
   - Cache offline multi-tab resmi Firestore (`firebaseClient.ts`).
   - Cache deck teks Anki agar tidak selalu mengunduh ulang (`src/utils/ankiCache.ts`).
4. **Server RAM & Direktori Temporer `os.tmpdir()` (`server.ts`)**:
   - Di RAM: penghitung rate-limit per IP, `AiDailyQuotaManager`, dan `adminSessions`.
   - Di `os.tmpdir()`: cache audio (`utamago-audio-cache`), kotak masuk feedback file (`utamago-inbox-data/feedback-inbox.json`), kredensial admin server (`utamago-inbox-data/admin-auth.json`), cache paket bacaan (`utamago-reading-3day-batch-v3.json`), dan cache kuis bacaan (`utamago-reading-quizzes-v4.json`).

---

## 6. Autentikasi dan Aturan Akses Database

### 6.1. Mekanisme Autentikasi
- **Autentikasi Pengguna** (`src/services/accountAuth.ts`, `src/services/firebaseClient.ts`):
  - Memakai **Firebase Authentication** dengan 2 metode aktif: **Email & Password** serta **Google Sign-In** (melalui popup).
  - Tersedia **Mode Tamu** tanpa akun (seluruh data hanya tersimpan di browser lokal).
  - Meskipun nama fungsi di `accountAuth.ts` adalah `loginWithUsernameOrEmail`, login hanya menggunakan username sengaja ditolak (pengguna diminta memasukkan alamat email) demi menjaga privasi agar email akun tidak bisa diintip dari username.
- **Autentikasi Admin (Terbagi Dua Jalur)**:
  1. **Jalur Firestore** (`firestore.rules`): mengecek apakah akun login adalah bootstrap admin dengan email terverifikasi (`isVerifiedBootstrapAdmin()`, email pribadi di baris 97 diganti `[DIHAPUS]` di bawah) atau terdaftar pada koleksi `/admins/{uid}`.
  2. **Jalur Server Express** (`server.ts`, `src/services/feedbackInboxApi.ts`): memiliki mekanisme autentikasi admin terpisah (`/api/admin/setup`, `/api/admin/login`, `/api/admin/logout`) yang menyimpan kredensial di `os.tmpdir()/utamago-inbox-data/admin-auth.json` dan token sesi di RAM (`adminSessions`).

### 6.2. Isi Lengkap Aturan Akses Database (`firestore.rules`)

Berikut salinan utuh file `firestore.rules` (743 baris), dengan alamat email pribadi pada fungsi `isVerifiedBootstrapAdmin()` diganti menjadi `[DIHAPUS]`:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }

    function isValidId(id) {
      return id is string && id.size() >= 1 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\-]+
```

---

## 7. Penanganan Error

### 7.1. Saat Input Kosong atau Tidak Valid
- **Form akun (daftar/login/profil)** (`src/utils/accountValidation.ts`, `src/components/LoginScreen.tsx`): memeriksa email kosong/format tidak valid, panjang password, aturan karakter username, dan menampilkan pesan error berbahasa Indonesia sebelum mengirim ke Firebase.
- **Alat bantu Angka, Jam, Tanggal, Tahun Era & Counter** (`src/components/numberHelper/*.tsx`, `src/utils/japaneseNumbers.ts`): memvalidasi input kosong, bilangan negatif, pembagi 0 pada pecahan, tahun di luar rentang (sebelum 1868 pada mode Era), dan batas 0–99 pada Counter; menampilkan pesan error singkat berbahasa Indonesia tanpa crash.
- **Form Feedback** (`src/components/BetaFeedbackModal.tsx`, `firestore.rules`, `server.ts`): memvalidasi isi pesan wajib diisi serta batas panjang karakter di sisi klien, server (HTTP `400`), dan aturan Firestore.
- **API Server** (`server.ts`): menolak payload tidak valid atau tidak terautentikasi dengan status HTTP `400`, `401`, atau `403`.
- **Error tak terduga di tampilan React** (`src/components/AppErrorBoundary.tsx`): menangkap error render agar halaman tidak kosong total, dan menyediakan tombol muat ulang.

### 7.2. Saat Koneksi Internet Putus (Offline)
- **Deteksi & indikator**: `src/hooks/useOnlineStatus.ts` memantau event `online`/`offline` browser dan menampilkan spanduk peringatan melalui `src/components/OfflineStatusBanner.tsx`.
- **Data akun & hafalan**: Firestore menggunakan cache persisten multi-tab IndexedDB (`src/services/firebaseClient.ts`), ditambah cache profil di `localStorage` (`accountAuth.ts`) dan cache deck Anki di IndexedDB (`ankiCache.ts`).
- **Aset & materi statis**: Service worker PWA (`vite-plugin-pwa` di `vite.config.ts`) menyimpan aset utama sehingga Kana, Kanji, Kosakata, Bunpou, Fondasi, dan Alat Bantu Angka tetap dapat dipakai.
- **Bacaan & kuis bacaan**: Jika `/api/reading-batch` gagal dijangkau, aplikasi otomatis beralih ke data bawaan lokal (`public/data/reading-batch-seed.json`, `public/data/reading-quiz-seed.json`). Klik kamus kata beralih ke glosarium lokal (`src/utils/readingLocalGlossary.ts`), dan kuis bacaan beralih ke generator cadangan lokal (`src/utils/readingQuizFallback.ts`).

### 7.3. Saat Kuota API Habis atau Rate Limit (HTTP 429)
- **Kontrol kuota & rate limit di server** (`server.ts`):
  - Rate limiter berbasis IP mencegah banjir permintaan ke endpoint `/api/*`.
  - `AiDailyQuotaManager` membatasi pemanggilan Gemini harian secara global (`GEMINI_DAILY_GLOBAL_CAP`) dan per pengguna (`EXPLAIN`, `QUIZ`, `LOOKUP`). Jika batas tercapai, server mengembalikan HTTP `429` dengan pesan ramah.
- **Fallback model Gemini** (`server.ts`): Jika model utama (`gemini-4-hydrogen`) gagal atau terkena batas kuota dari Google, server otomatis mengaktifkan masa cooldown dan beralih ke model cadangan (`gemini-3.5-flash-lite`).
- **Penanganan di sisi klien**:
  - `src/utils/aiQuotaGuard.ts` dan `src/services/tryOutExplanation.ts` membaca respons `429` lalu menampilkan pesan bahwa kuota harian telah habis serta tetap menampilkan penjelasan yang sudah tersimpan di cache `localStorage`.
  - Untuk kuis bacaan dan kamus bacaan, klien tetap dapat memakai fallback lokal (`readingQuizFallback.ts` dan `readingLocalGlossary.ts`).
  - Untuk suara (TTS), karena Gemini TTS nonaktif secara default (`ENABLE_GEMINI_TTS=false`), aplikasi tetap bersuara menggunakan Web Speech API browser (`japaneseSpeech.ts`) tanpa menghabiskan kuota API.

---

## 8. Bug, Keterbatasan, dan Fitur yang Belum Selesai

Daftar berikut seluruhnya ditemukan langsung dari pemeriksaan kode sumber proyek:

1. **Jadwal pembaruan bacaan masih per 3 hari, belum harian**: `READING_CYCLE_DAYS = 3` di `src/utils/readingBatchPlanner.ts` dan file cache `utamago-reading-3day-batch-v3.json` di `server.ts` masih memakai siklus 3 hari.
2. **Fitur Bahasa Kerja & Wawancara masih terpasang di beberapa halaman**: Komponen `src/components/WorkInterviewView.tsx` masih dihubungkan dan dapat diakses dari `src/App.tsx`, `src/components/HomeScreen.tsx`, `src/components/ProfileScreen.tsx`, dan `src/components/BeginnerHelpModal.tsx`.
3. **Penghapusan akun permanen belum menghapus subkoleksi kartu kustom Anki**: Fungsi `deleteCurrentAccountPermanently` di `src/services/accountAuth.ts` menghapus dokumen profil, username, `ankiDecks`, `ankiCards`, dan `foundationsProgress`, tetapi belum menghapus dokumen di subkoleksi `users/{uid}/ankiCustomCards`.
4. **Penamaan fungsi login kurang sesuai perilakunya**: Di `src/services/accountAuth.ts`, fungsi `loginWithUsernameOrEmail` menolak input username dan hanya menerima email (disengaja demi privasi, tetapi nama fungsi dapat membingungkan developer lain).
5. **Nomor versi dan nama paket tidak konsisten antar file**: `package.json` mencatat `"name": "react-example"` dan `"version": "1.2.0"`, `server.ts` dan `src/services/betaFeedback.ts` memakai `1.3.0`, sedangkan `src/utils/appLegal.ts` menampilkan `v1.4.0`.
6. **Penyimpanan di server bersifat sementara (ephemeral)**: Sesi login admin, penghitung kuota AI harian, rate-limiter (di RAM), serta inbox feedback file, kredensial admin server, cache bacaan, dan cache audio (di `os.tmpdir()` pada `server.ts`) akan hilang setiap kali server/container restart atau di-redeploy.
7. **Konfigurasi `vercel.json` hanya cocok untuk SPA statis**: `vercel.json` me-rewrite semua path `/(.*)` ke `/index.html`. Jika dideploy ke Vercel hanya sebagai static site tanpa serverless/backend Express terpisah, seluruh endpoint `/api/*` di `server.ts` tidak akan berjalan.
8. **Proyek native mobile Capacitor belum dibuat**: `capacitor.config.ts` dan dependensi `@capacitor/*` sudah ada di `package.json`, tetapi folder native `android/` dan `ios/` belum ada di proyek.
9. **Try Out JLPT belum tersedia untuk level N5 dan N4**: Paket soal Try Out terverifikasi dan modul penilaian saat ini hanya tersedia untuk **N3, N2, dan N1** (`tryOutN3VerifiedPackets.json`, `tryOutN2VerifiedPackets.json`, `tryOutN1VerifiedPackets.json`, `jlptN3Scoring.ts`, `jlptN2Scoring.ts`, `jlptN1Scoring.ts`).
10. **Query Firestore memakai batas `limit(...)` tetap tanpa paginasi**: Pembacaan daftar kartu Anki (`ankiPersistence.ts`), daftar pengguna admin (`adminUsersApi.ts`), dan feedback (`betaFeedback.ts`) menggunakan batas jumlah tetap sehingga data berisiko terpotong jika jumlah dokumen melampaui batas.
11. **Konfigurasi hak admin di `firestore.rules` kurang simetris dan meng-hardcode email**: Email bootstrap admin ditulis langsung di baris 97 `firestore.rules` (disamarkan sebagai `[DIHAPUS]` di dokumen ini). Selain itu, hak `allow list` pada koleksi `/users`, subkoleksi Anki untuk admin, dan `/betaFeedback` hanya diberikan kepada bootstrap admin, bukan kepada admin yang ditambahkan melalui koleksi `/admins/{uid}`.
12. **Sistem feedback dan admin terpecah dua**: Sebagian alur feedback/admin menggunakan Firestore (`betaFeedback.ts`, `adminUsersApi.ts`), sementara jalur lain menggunakan endpoint file JSON lokal di Express (`feedbackInboxApi.ts`, `server.ts`), sehingga data bisa tidak sinkron di satu tempat.
13. **Proxy audio Choukai bergantung pada layanan eksternal**: Selain file lokal `public/audio/choukai/`, `server.ts` menyediakan proxy `/api/audio/drive/*` dan `/api/audio/catbox/*` yang rentan gagal jika tautan atau kebijakan layanan pihak ketiga berubah.
14. **Kualitas suara Jepang bergantung pada perangkat pengguna**: Karena `ENABLE_GEMINI_TTS=false` secara default, pelafalan mengandalkan Web Speech API (`src/utils/japaneseSpeech.ts`). Pada browser/perangkat yang tidak memiliki paket suara `ja-JP`, suara bisa terdengar kurang natural atau tidak keluar.
15. **Terjemahan antarmuka ID → EN memodifikasi DOM di klien**: `src/i18n/domAutoTranslator.ts` memindai node teks DOM dan memanggil `/api/translate-batch` (default Google Translate GTX), yang berpotensi menimbulkan kedipan teks saat berganti halaman atau terjemahan konteks yang kurang konsisten dibandingkan sistem i18n berbasis kamus penuh.
);
    }

    function isValidUsername(username) {
      return username is string && username.size() >= 3 && username.size() <= 24 && username.matches('^[a-z0-9_.]+
```

---

## 7. Penanganan Error

### 7.1. Saat Input Kosong atau Tidak Valid
- **Form akun (daftar/login/profil)** (`src/utils/accountValidation.ts`, `src/components/LoginScreen.tsx`): memeriksa email kosong/format tidak valid, panjang password, aturan karakter username, dan menampilkan pesan error berbahasa Indonesia sebelum mengirim ke Firebase.
- **Alat bantu Angka, Jam, Tanggal, Tahun Era & Counter** (`src/components/numberHelper/*.tsx`, `src/utils/japaneseNumbers.ts`): memvalidasi input kosong, bilangan negatif, pembagi 0 pada pecahan, tahun di luar rentang (sebelum 1868 pada mode Era), dan batas 0–99 pada Counter; menampilkan pesan error singkat berbahasa Indonesia tanpa crash.
- **Form Feedback** (`src/components/BetaFeedbackModal.tsx`, `firestore.rules`, `server.ts`): memvalidasi isi pesan wajib diisi serta batas panjang karakter di sisi klien, server (HTTP `400`), dan aturan Firestore.
- **API Server** (`server.ts`): menolak payload tidak valid atau tidak terautentikasi dengan status HTTP `400`, `401`, atau `403`.
- **Error tak terduga di tampilan React** (`src/components/AppErrorBoundary.tsx`): menangkap error render agar halaman tidak kosong total, dan menyediakan tombol muat ulang.

### 7.2. Saat Koneksi Internet Putus (Offline)
- **Deteksi & indikator**: `src/hooks/useOnlineStatus.ts` memantau event `online`/`offline` browser dan menampilkan spanduk peringatan melalui `src/components/OfflineStatusBanner.tsx`.
- **Data akun & hafalan**: Firestore menggunakan cache persisten multi-tab IndexedDB (`src/services/firebaseClient.ts`), ditambah cache profil di `localStorage` (`accountAuth.ts`) dan cache deck Anki di IndexedDB (`ankiCache.ts`).
- **Aset & materi statis**: Service worker PWA (`vite-plugin-pwa` di `vite.config.ts`) menyimpan aset utama sehingga Kana, Kanji, Kosakata, Bunpou, Fondasi, dan Alat Bantu Angka tetap dapat dipakai.
- **Bacaan & kuis bacaan**: Jika `/api/reading-batch` gagal dijangkau, aplikasi otomatis beralih ke data bawaan lokal (`public/data/reading-batch-seed.json`, `public/data/reading-quiz-seed.json`). Klik kamus kata beralih ke glosarium lokal (`src/utils/readingLocalGlossary.ts`), dan kuis bacaan beralih ke generator cadangan lokal (`src/utils/readingQuizFallback.ts`).

### 7.3. Saat Kuota API Habis atau Rate Limit (HTTP 429)
- **Kontrol kuota & rate limit di server** (`server.ts`):
  - Rate limiter berbasis IP mencegah banjir permintaan ke endpoint `/api/*`.
  - `AiDailyQuotaManager` membatasi pemanggilan Gemini harian secara global (`GEMINI_DAILY_GLOBAL_CAP`) dan per pengguna (`EXPLAIN`, `QUIZ`, `LOOKUP`). Jika batas tercapai, server mengembalikan HTTP `429` dengan pesan ramah.
- **Fallback model Gemini** (`server.ts`): Jika model utama (`gemini-4-hydrogen`) gagal atau terkena batas kuota dari Google, server otomatis mengaktifkan masa cooldown dan beralih ke model cadangan (`gemini-3.5-flash-lite`).
- **Penanganan di sisi klien**:
  - `src/utils/aiQuotaGuard.ts` dan `src/services/tryOutExplanation.ts` membaca respons `429` lalu menampilkan pesan bahwa kuota harian telah habis serta tetap menampilkan penjelasan yang sudah tersimpan di cache `localStorage`.
  - Untuk kuis bacaan dan kamus bacaan, klien tetap dapat memakai fallback lokal (`readingQuizFallback.ts` dan `readingLocalGlossary.ts`).
  - Untuk suara (TTS), karena Gemini TTS nonaktif secara default (`ENABLE_GEMINI_TTS=false`), aplikasi tetap bersuara menggunakan Web Speech API browser (`japaneseSpeech.ts`) tanpa menghabiskan kuota API.

---

## 8. Bug, Keterbatasan, dan Fitur yang Belum Selesai

Daftar berikut seluruhnya ditemukan langsung dari pemeriksaan kode sumber proyek:

1. **Jadwal pembaruan bacaan masih per 3 hari, belum harian**: `READING_CYCLE_DAYS = 3` di `src/utils/readingBatchPlanner.ts` dan file cache `utamago-reading-3day-batch-v3.json` di `server.ts` masih memakai siklus 3 hari.
2. **Fitur Bahasa Kerja & Wawancara masih terpasang di beberapa halaman**: Komponen `src/components/WorkInterviewView.tsx` masih dihubungkan dan dapat diakses dari `src/App.tsx`, `src/components/HomeScreen.tsx`, `src/components/ProfileScreen.tsx`, dan `src/components/BeginnerHelpModal.tsx`.
3. **Penghapusan akun permanen belum menghapus subkoleksi kartu kustom Anki**: Fungsi `deleteCurrentAccountPermanently` di `src/services/accountAuth.ts` menghapus dokumen profil, username, `ankiDecks`, `ankiCards`, dan `foundationsProgress`, tetapi belum menghapus dokumen di subkoleksi `users/{uid}/ankiCustomCards`.
4. **Penamaan fungsi login kurang sesuai perilakunya**: Di `src/services/accountAuth.ts`, fungsi `loginWithUsernameOrEmail` menolak input username dan hanya menerima email (disengaja demi privasi, tetapi nama fungsi dapat membingungkan developer lain).
5. **Nomor versi dan nama paket tidak konsisten antar file**: `package.json` mencatat `"name": "react-example"` dan `"version": "1.2.0"`, `server.ts` dan `src/services/betaFeedback.ts` memakai `1.3.0`, sedangkan `src/utils/appLegal.ts` menampilkan `v1.4.0`.
6. **Penyimpanan di server bersifat sementara (ephemeral)**: Sesi login admin, penghitung kuota AI harian, rate-limiter (di RAM), serta inbox feedback file, kredensial admin server, cache bacaan, dan cache audio (di `os.tmpdir()` pada `server.ts`) akan hilang setiap kali server/container restart atau di-redeploy.
7. **Konfigurasi `vercel.json` hanya cocok untuk SPA statis**: `vercel.json` me-rewrite semua path `/(.*)` ke `/index.html`. Jika dideploy ke Vercel hanya sebagai static site tanpa serverless/backend Express terpisah, seluruh endpoint `/api/*` di `server.ts` tidak akan berjalan.
8. **Proyek native mobile Capacitor belum dibuat**: `capacitor.config.ts` dan dependensi `@capacitor/*` sudah ada di `package.json`, tetapi folder native `android/` dan `ios/` belum ada di proyek.
9. **Try Out JLPT belum tersedia untuk level N5 dan N4**: Paket soal Try Out terverifikasi dan modul penilaian saat ini hanya tersedia untuk **N3, N2, dan N1** (`tryOutN3VerifiedPackets.json`, `tryOutN2VerifiedPackets.json`, `tryOutN1VerifiedPackets.json`, `jlptN3Scoring.ts`, `jlptN2Scoring.ts`, `jlptN1Scoring.ts`).
10. **Query Firestore memakai batas `limit(...)` tetap tanpa paginasi**: Pembacaan daftar kartu Anki (`ankiPersistence.ts`), daftar pengguna admin (`adminUsersApi.ts`), dan feedback (`betaFeedback.ts`) menggunakan batas jumlah tetap sehingga data berisiko terpotong jika jumlah dokumen melampaui batas.
11. **Konfigurasi hak admin di `firestore.rules` kurang simetris dan meng-hardcode email**: Email bootstrap admin ditulis langsung di baris 97 `firestore.rules` (disamarkan sebagai `[DIHAPUS]` di dokumen ini). Selain itu, hak `allow list` pada koleksi `/users`, subkoleksi Anki untuk admin, dan `/betaFeedback` hanya diberikan kepada bootstrap admin, bukan kepada admin yang ditambahkan melalui koleksi `/admins/{uid}`.
12. **Sistem feedback dan admin terpecah dua**: Sebagian alur feedback/admin menggunakan Firestore (`betaFeedback.ts`, `adminUsersApi.ts`), sementara jalur lain menggunakan endpoint file JSON lokal di Express (`feedbackInboxApi.ts`, `server.ts`), sehingga data bisa tidak sinkron di satu tempat.
13. **Proxy audio Choukai bergantung pada layanan eksternal**: Selain file lokal `public/audio/choukai/`, `server.ts` menyediakan proxy `/api/audio/drive/*` dan `/api/audio/catbox/*` yang rentan gagal jika tautan atau kebijakan layanan pihak ketiga berubah.
14. **Kualitas suara Jepang bergantung pada perangkat pengguna**: Karena `ENABLE_GEMINI_TTS=false` secara default, pelafalan mengandalkan Web Speech API (`src/utils/japaneseSpeech.ts`). Pada browser/perangkat yang tidak memiliki paket suara `ja-JP`, suara bisa terdengar kurang natural atau tidak keluar.
15. **Terjemahan antarmuka ID → EN memodifikasi DOM di klien**: `src/i18n/domAutoTranslator.ts` memindai node teks DOM dan memanggil `/api/translate-batch` (default Google Translate GTX), yang berpotensi menimbulkan kedipan teks saat berganti halaman atau terjemahan konteks yang kurang konsisten dibandingkan sistem i18n berbasis kamus penuh.
);
    }

    function isValidJlptLevel(level) {
      return level is string && level in ['N5', 'N4', 'N3', 'N2', 'N1'];
    }

    function isValidGender(gender) {
      return gender is string && gender in ['cowok', 'cewek'];
    }

    function isValidAnkiDeckId(deckId) {
      return deckId is string && deckId in [
        'N5', 'N4', 'N3', 'N2', 'N1',
        'N5_BUNPOU', 'N4_BUNPOU', 'N3_BUNPOU', 'N2_BUNPOU', 'N1_BUNPOU'
      ];
    }

    function isValidAnkiCategory(cat) {
      return cat is string && cat in ['kosakata', 'bunpou'];
    }

    function isValidAnkiCardState(st) {
      return st is string && st in ['new', 'learning', 'review', 'relearning', 'suspended'];
    }

    function isValidAnkiRating(rating) {
      return rating is string && rating in ['again', 'hard', 'good', 'easy'];
    }

    function isValidAnkiCustomCardAction(act) {
      return act is string && act in ['custom', 'edit', 'delete'];
    }

    function isValidDateKey(key) {
      return key is string && key.size() == 10 && key.matches('^\\d{4}-\\d{2}-\\d{2}
```

---

## 7. Penanganan Error

### 7.1. Saat Input Kosong atau Tidak Valid
- **Form akun (daftar/login/profil)** (`src/utils/accountValidation.ts`, `src/components/LoginScreen.tsx`): memeriksa email kosong/format tidak valid, panjang password, aturan karakter username, dan menampilkan pesan error berbahasa Indonesia sebelum mengirim ke Firebase.
- **Alat bantu Angka, Jam, Tanggal, Tahun Era & Counter** (`src/components/numberHelper/*.tsx`, `src/utils/japaneseNumbers.ts`): memvalidasi input kosong, bilangan negatif, pembagi 0 pada pecahan, tahun di luar rentang (sebelum 1868 pada mode Era), dan batas 0–99 pada Counter; menampilkan pesan error singkat berbahasa Indonesia tanpa crash.
- **Form Feedback** (`src/components/BetaFeedbackModal.tsx`, `firestore.rules`, `server.ts`): memvalidasi isi pesan wajib diisi serta batas panjang karakter di sisi klien, server (HTTP `400`), dan aturan Firestore.
- **API Server** (`server.ts`): menolak payload tidak valid atau tidak terautentikasi dengan status HTTP `400`, `401`, atau `403`.
- **Error tak terduga di tampilan React** (`src/components/AppErrorBoundary.tsx`): menangkap error render agar halaman tidak kosong total, dan menyediakan tombol muat ulang.

### 7.2. Saat Koneksi Internet Putus (Offline)
- **Deteksi & indikator**: `src/hooks/useOnlineStatus.ts` memantau event `online`/`offline` browser dan menampilkan spanduk peringatan melalui `src/components/OfflineStatusBanner.tsx`.
- **Data akun & hafalan**: Firestore menggunakan cache persisten multi-tab IndexedDB (`src/services/firebaseClient.ts`), ditambah cache profil di `localStorage` (`accountAuth.ts`) dan cache deck Anki di IndexedDB (`ankiCache.ts`).
- **Aset & materi statis**: Service worker PWA (`vite-plugin-pwa` di `vite.config.ts`) menyimpan aset utama sehingga Kana, Kanji, Kosakata, Bunpou, Fondasi, dan Alat Bantu Angka tetap dapat dipakai.
- **Bacaan & kuis bacaan**: Jika `/api/reading-batch` gagal dijangkau, aplikasi otomatis beralih ke data bawaan lokal (`public/data/reading-batch-seed.json`, `public/data/reading-quiz-seed.json`). Klik kamus kata beralih ke glosarium lokal (`src/utils/readingLocalGlossary.ts`), dan kuis bacaan beralih ke generator cadangan lokal (`src/utils/readingQuizFallback.ts`).

### 7.3. Saat Kuota API Habis atau Rate Limit (HTTP 429)
- **Kontrol kuota & rate limit di server** (`server.ts`):
  - Rate limiter berbasis IP mencegah banjir permintaan ke endpoint `/api/*`.
  - `AiDailyQuotaManager` membatasi pemanggilan Gemini harian secara global (`GEMINI_DAILY_GLOBAL_CAP`) dan per pengguna (`EXPLAIN`, `QUIZ`, `LOOKUP`). Jika batas tercapai, server mengembalikan HTTP `429` dengan pesan ramah.
- **Fallback model Gemini** (`server.ts`): Jika model utama (`gemini-4-hydrogen`) gagal atau terkena batas kuota dari Google, server otomatis mengaktifkan masa cooldown dan beralih ke model cadangan (`gemini-3.5-flash-lite`).
- **Penanganan di sisi klien**:
  - `src/utils/aiQuotaGuard.ts` dan `src/services/tryOutExplanation.ts` membaca respons `429` lalu menampilkan pesan bahwa kuota harian telah habis serta tetap menampilkan penjelasan yang sudah tersimpan di cache `localStorage`.
  - Untuk kuis bacaan dan kamus bacaan, klien tetap dapat memakai fallback lokal (`readingQuizFallback.ts` dan `readingLocalGlossary.ts`).
  - Untuk suara (TTS), karena Gemini TTS nonaktif secara default (`ENABLE_GEMINI_TTS=false`), aplikasi tetap bersuara menggunakan Web Speech API browser (`japaneseSpeech.ts`) tanpa menghabiskan kuota API.

---

## 8. Bug, Keterbatasan, dan Fitur yang Belum Selesai

Daftar berikut seluruhnya ditemukan langsung dari pemeriksaan kode sumber proyek:

1. **Jadwal pembaruan bacaan masih per 3 hari, belum harian**: `READING_CYCLE_DAYS = 3` di `src/utils/readingBatchPlanner.ts` dan file cache `utamago-reading-3day-batch-v3.json` di `server.ts` masih memakai siklus 3 hari.
2. **Fitur Bahasa Kerja & Wawancara masih terpasang di beberapa halaman**: Komponen `src/components/WorkInterviewView.tsx` masih dihubungkan dan dapat diakses dari `src/App.tsx`, `src/components/HomeScreen.tsx`, `src/components/ProfileScreen.tsx`, dan `src/components/BeginnerHelpModal.tsx`.
3. **Penghapusan akun permanen belum menghapus subkoleksi kartu kustom Anki**: Fungsi `deleteCurrentAccountPermanently` di `src/services/accountAuth.ts` menghapus dokumen profil, username, `ankiDecks`, `ankiCards`, dan `foundationsProgress`, tetapi belum menghapus dokumen di subkoleksi `users/{uid}/ankiCustomCards`.
4. **Penamaan fungsi login kurang sesuai perilakunya**: Di `src/services/accountAuth.ts`, fungsi `loginWithUsernameOrEmail` menolak input username dan hanya menerima email (disengaja demi privasi, tetapi nama fungsi dapat membingungkan developer lain).
5. **Nomor versi dan nama paket tidak konsisten antar file**: `package.json` mencatat `"name": "react-example"` dan `"version": "1.2.0"`, `server.ts` dan `src/services/betaFeedback.ts` memakai `1.3.0`, sedangkan `src/utils/appLegal.ts` menampilkan `v1.4.0`.
6. **Penyimpanan di server bersifat sementara (ephemeral)**: Sesi login admin, penghitung kuota AI harian, rate-limiter (di RAM), serta inbox feedback file, kredensial admin server, cache bacaan, dan cache audio (di `os.tmpdir()` pada `server.ts`) akan hilang setiap kali server/container restart atau di-redeploy.
7. **Konfigurasi `vercel.json` hanya cocok untuk SPA statis**: `vercel.json` me-rewrite semua path `/(.*)` ke `/index.html`. Jika dideploy ke Vercel hanya sebagai static site tanpa serverless/backend Express terpisah, seluruh endpoint `/api/*` di `server.ts` tidak akan berjalan.
8. **Proyek native mobile Capacitor belum dibuat**: `capacitor.config.ts` dan dependensi `@capacitor/*` sudah ada di `package.json`, tetapi folder native `android/` dan `ios/` belum ada di proyek.
9. **Try Out JLPT belum tersedia untuk level N5 dan N4**: Paket soal Try Out terverifikasi dan modul penilaian saat ini hanya tersedia untuk **N3, N2, dan N1** (`tryOutN3VerifiedPackets.json`, `tryOutN2VerifiedPackets.json`, `tryOutN1VerifiedPackets.json`, `jlptN3Scoring.ts`, `jlptN2Scoring.ts`, `jlptN1Scoring.ts`).
10. **Query Firestore memakai batas `limit(...)` tetap tanpa paginasi**: Pembacaan daftar kartu Anki (`ankiPersistence.ts`), daftar pengguna admin (`adminUsersApi.ts`), dan feedback (`betaFeedback.ts`) menggunakan batas jumlah tetap sehingga data berisiko terpotong jika jumlah dokumen melampaui batas.
11. **Konfigurasi hak admin di `firestore.rules` kurang simetris dan meng-hardcode email**: Email bootstrap admin ditulis langsung di baris 97 `firestore.rules` (disamarkan sebagai `[DIHAPUS]` di dokumen ini). Selain itu, hak `allow list` pada koleksi `/users`, subkoleksi Anki untuk admin, dan `/betaFeedback` hanya diberikan kepada bootstrap admin, bukan kepada admin yang ditambahkan melalui koleksi `/admins/{uid}`.
12. **Sistem feedback dan admin terpecah dua**: Sebagian alur feedback/admin menggunakan Firestore (`betaFeedback.ts`, `adminUsersApi.ts`), sementara jalur lain menggunakan endpoint file JSON lokal di Express (`feedbackInboxApi.ts`, `server.ts`), sehingga data bisa tidak sinkron di satu tempat.
13. **Proxy audio Choukai bergantung pada layanan eksternal**: Selain file lokal `public/audio/choukai/`, `server.ts` menyediakan proxy `/api/audio/drive/*` dan `/api/audio/catbox/*` yang rentan gagal jika tautan atau kebijakan layanan pihak ketiga berubah.
14. **Kualitas suara Jepang bergantung pada perangkat pengguna**: Karena `ENABLE_GEMINI_TTS=false` secara default, pelafalan mengandalkan Web Speech API (`src/utils/japaneseSpeech.ts`). Pada browser/perangkat yang tidak memiliki paket suara `ja-JP`, suara bisa terdengar kurang natural atau tidak keluar.
15. **Terjemahan antarmuka ID → EN memodifikasi DOM di klien**: `src/i18n/domAutoTranslator.ts` memindai node teks DOM dan memanggil `/api/translate-batch` (default Google Translate GTX), yang berpotensi menimbulkan kedipan teks saat berganti halaman atau terjemahan konteks yang kurang konsisten dibandingkan sistem i18n berbasis kamus penuh.
);
    }

    function isValidFeedbackCategory(cat) {
      return cat is string && cat in ['bug', 'typo', 'suggestion', 'other'];
    }

    function isValidFeedbackScreen(scr) {
      return scr is string && scr in [
        'home', 'anki', 'kana', 'fondasi', 'kanji', 'kosakata', 'bunpou',
        'reading', 'learn', 'challenge', 'tryout', 'tools', 'profile', 'other'
      ];
    }

    function isValidFeedbackStatus(st) {
      return st is string && st in ['open', 'reviewed', 'resolved'];
    }

    function isValidScreenshotDataUrl(val) {
      return val is string &&
        val.size() <= 260000 &&
        (
          val == '' ||
          (val.size() >= 23 && val[0:23] == 'data:image/jpeg;base64,') ||
          (val.size() >= 22 && val[0:22] == 'data:image/png;base64,') ||
          (val.size() >= 23 && val[0:23] == 'data:image/webp;base64,')
        );
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return isSignedIn() && request.auth.uid == userId;
    }

    function isVerifiedBootstrapAdmin() {
      return isSignedIn() &&
        request.auth.token.email_verified == true &&
        request.auth.token.email is string &&
        request.auth.token.email.lower() == '[DIHAPUS]';
    }

    function isAdmin() {
      return isVerifiedBootstrapAdmin() ||
        (isSignedIn() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)));
    }

    function isValidUserProgressSummary(p) {
      return p is map &&
        p.keys().hasAll([
          'xp',
          'learnerLevel',
          'streakDays',
          'ankiReviewedTotal',
          'ankiMasteredTotal',
          'tryOutCompletedCount',
          'challengeClearedCount',
          'lastActiveDate'
        ]) &&
        p.keys().hasOnly([
          'xp',
          'learnerLevel',
          'streakDays',
          'ankiReviewedTotal',
          'ankiMasteredTotal',
          'tryOutCompletedCount',
          'challengeClearedCount',
          'lastActiveDate'
        ]) &&
        p.xp is number && p.xp >= 0 && p.xp <= 10000000 &&
        p.learnerLevel is number && p.learnerLevel >= 1 && p.learnerLevel <= 999 &&
        p.streakDays is number && p.streakDays >= 0 && p.streakDays <= 10000 &&
        p.ankiReviewedTotal is number && p.ankiReviewedTotal >= 0 && p.ankiReviewedTotal <= 1000000 &&
        p.ankiMasteredTotal is number && p.ankiMasteredTotal >= 0 && p.ankiMasteredTotal <= 100000 &&
        p.tryOutCompletedCount is number && p.tryOutCompletedCount >= 0 && p.tryOutCompletedCount <= 500 &&
        p.challengeClearedCount is number && p.challengeClearedCount >= 0 && p.challengeClearedCount <= 500 &&
        p.lastActiveDate is string && p.lastActiveDate.size() <= 10 &&
        (p.lastActiveDate == '' || isValidDateKey(p.lastActiveDate));
    }

    function isValidUserProfile(data) {
      return data.keys().hasAll([
          'uid',
          'username',
          'email',
          'name',
          'gender',
          'selfAssessedLevel',
          'targetLevel',
          'dailyMinutes',
          'onboardingCompleted',
          'createdAt',
          'updatedAt'
        ]) &&
        data.keys().hasOnly([
          'uid',
          'username',
          'email',
          'name',
          'gender',
          'selfAssessedLevel',
          'targetLevel',
          'dailyMinutes',
          'onboardingCompleted',
          'progressSummary',
          'createdAt',
          'updatedAt'
        ]) &&
        isValidId(data.uid) &&
        data.uid == request.auth.uid &&
        isValidUsername(data.username) &&
        data.email is string &&
        data.email.size() >= 3 &&
        data.email.size() <= 120 &&
        data.email == request.auth.token.email &&
        data.name is string &&
        data.name.size() <= 60 &&
        isValidGender(data.gender) &&
        isValidJlptLevel(data.selfAssessedLevel) &&
        isValidJlptLevel(data.targetLevel) &&
        data.dailyMinutes is number &&
        data.dailyMinutes >= 5 &&
        data.dailyMinutes <= 240 &&
        data.onboardingCompleted is bool &&
        (!('progressSummary' in data) || isValidUserProgressSummary(data.progressSummary)) &&
        data.createdAt is timestamp &&
        data.updatedAt is timestamp;
    }

    function isValidUsernameLookup(data) {
      return data.keys().hasAll(['uid', 'createdAt']) &&
        data.keys().hasOnly(['uid', 'createdAt']) &&
        isValidId(data.uid) &&
        data.uid == request.auth.uid &&
        data.createdAt is timestamp;
    }

    function isValidAnkiDeckSettings(s) {
      return s is map &&
        s.keys().hasAll([
          'dailyNewLimit',
          'maxReviewsPerDay',
          'targetRetention',
          'learningStepsMinutes',
          'relearningStepsMinutes',
          'newCardOrder',
          'reviewCardOrder',
          'resumeInterruptedSession'
        ]) &&
        s.keys().hasOnly([
          'dailyNewLimit',
          'maxReviewsPerDay',
          'targetRetention',
          'learningStepsMinutes',
          'relearningStepsMinutes',
          'newCardOrder',
          'reviewCardOrder',
          'resumeInterruptedSession'
        ]) &&
        s.dailyNewLimit is number && s.dailyNewLimit >= 0 && s.dailyNewLimit <= 200 &&
        s.maxReviewsPerDay is number && s.maxReviewsPerDay >= 0 && s.maxReviewsPerDay <= 2000 &&
        s.targetRetention is number && s.targetRetention >= 75 && s.targetRetention <= 97 &&
        s.learningStepsMinutes is list && s.learningStepsMinutes.size() >= 1 && s.learningStepsMinutes.size() <= 6 && s.learningStepsMinutes[0] is number &&
        s.relearningStepsMinutes is list && s.relearningStepsMinutes.size() >= 1 && s.relearningStepsMinutes.size() <= 6 && s.relearningStepsMinutes[0] is number &&
        s.newCardOrder is string && s.newCardOrder in ['random', 'sequential'] &&
        s.reviewCardOrder is string && s.reviewCardOrder in ['oldest_due', 'random'] &&
        s.resumeInterruptedSession is bool;
    }

    function isValidAnkiDeckDaily(d) {
      return d is map &&
        d.keys().hasAll([
          'dateKey',
          'newCardIdsToday',
          'reviewedCardIdsToday',
          'reviewCompletionsToday',
          'extraReviewQuotaToday',
          'dailyNewOrderDateKey',
          'dailyNewOrderIds'
        ]) &&
        d.keys().hasOnly([
          'dateKey',
          'newCardIdsToday',
          'reviewedCardIdsToday',
          'reviewCompletionsToday',
          'extraReviewQuotaToday',
          'dailyNewOrderDateKey',
          'dailyNewOrderIds'
        ]) &&
        isValidDateKey(d.dateKey) &&
        d.newCardIdsToday is list && d.newCardIdsToday.size() <= 250 && (d.newCardIdsToday.size() == 0 || d.newCardIdsToday[0] is string) &&
        d.reviewedCardIdsToday is list && d.reviewedCardIdsToday.size() <= 2000 && (d.reviewedCardIdsToday.size() == 0 || d.reviewedCardIdsToday[0] is string) &&
        d.reviewCompletionsToday is number && d.reviewCompletionsToday >= 0 && d.reviewCompletionsToday <= 5000 &&
        d.extraReviewQuotaToday is number && d.extraReviewQuotaToday >= 0 && d.extraReviewQuotaToday <= 1000 &&
        d.dailyNewOrderDateKey is string && d.dailyNewOrderDateKey.size() <= 10 &&
        d.dailyNewOrderIds is list && d.dailyNewOrderIds.size() <= 300 && (d.dailyNewOrderIds.size() == 0 || d.dailyNewOrderIds[0] is string);
    }

    function isValidAnkiSession(sess, expectedDeckId) {
      return sess == null || (
        sess is map &&
        sess.keys().hasAll([
          'sessionId',
          'deckId',
          'scope',
          'dateKey',
          'queueCardIds',
          'currentIndex',
          'completedCardIds',
          'startedAt',
          'updatedAt'
        ]) &&
        sess.keys().hasOnly([
          'sessionId',
          'deckId',
          'scope',
          'dateKey',
          'queueCardIds',
          'currentIndex',
          'completedCardIds',
          'startedAt',
          'updatedAt'
        ]) &&
        sess.sessionId is string && sess.sessionId.size() >= 1 && sess.sessionId.size() <= 120 &&
        sess.deckId == expectedDeckId &&
        sess.scope is string && sess.scope in ['due', 'all'] &&
        isValidDateKey(sess.dateKey) &&
        sess.queueCardIds is list && sess.queueCardIds.size() <= 500 && (sess.queueCardIds.size() == 0 || sess.queueCardIds[0] is string) &&
        sess.currentIndex is number && sess.currentIndex >= 0 && sess.currentIndex <= 500 &&
        sess.completedCardIds is list && sess.completedCardIds.size() <= 500 && (sess.completedCardIds.size() == 0 || sess.completedCardIds[0] is string) &&
        sess.startedAt is string && sess.startedAt.size() <= 40 &&
        sess.updatedAt is string && sess.updatedAt.size() <= 40
      );
    }

    function isValidAnkiDeckState(data, userId, deckId) {
      return data.keys().hasAll([
          'userId',
          'deckId',
          'category',
          'jlptLevel',
          'settings',
          'daily',
          'activeSession',
          'updatedAt'
        ]) &&
        data.keys().hasOnly([
          'userId',
          'deckId',
          'category',
          'jlptLevel',
          'settings',
          'daily',
          'activeSession',
          'updatedAt'
        ]) &&
        isValidId(data.userId) &&
        data.userId == userId &&
        data.userId == request.auth.uid &&
        isValidAnkiDeckId(data.deckId) &&
        data.deckId == deckId &&
        isValidAnkiCategory(data.category) &&
        isValidJlptLevel(data.jlptLevel) &&
        isValidAnkiDeckSettings(data.settings) &&
        isValidAnkiDeckDaily(data.daily) &&
        isValidAnkiSession(data.activeSession, deckId) &&
        data.updatedAt is timestamp &&
        data.updatedAt == request.time;
    }

    function isValidAnkiCardProgress(data, userId) {
      return data.keys().hasAll([
          'userId',
          'cardId',
          'deckId',
          'category',
          'jlptLevel',
          'state',
          'previousStateBeforeSuspend',
          'easeFactor',
          'intervalDays',
          'repetitions',
          'lapses',
          'learningStepIndex',
          'dueDate',
          'dueAt',
          'lastReviewedAt',
          'lastRating',
          'isMastered',
          'reviewHistory',
          'updatedAt'
        ]) &&
        data.keys().hasOnly([
          'userId',
          'cardId',
          'deckId',
          'category',
          'jlptLevel',
          'state',
          'previousStateBeforeSuspend',
          'easeFactor',
          'intervalDays',
          'repetitions',
          'lapses',
          'learningStepIndex',
          'dueDate',
          'dueAt',
          'lastReviewedAt',
          'lastRating',
          'isMastered',
          'reviewHistory',
          'updatedAt'
        ]) &&
        isValidId(data.userId) &&
        data.userId == userId &&
        data.userId == request.auth.uid &&
        data.cardId is string && data.cardId.size() >= 1 && data.cardId.size() <= 200 &&
        isValidAnkiDeckId(data.deckId) &&
        isValidAnkiCategory(data.category) &&
        isValidJlptLevel(data.jlptLevel) &&
        isValidAnkiCardState(data.state) &&
        data.previousStateBeforeSuspend is string &&
        data.previousStateBeforeSuspend in ['', 'new', 'learning', 'review', 'relearning'] &&
        data.easeFactor is number && data.easeFactor >= 1.3 && data.easeFactor <= 4.0 &&
        data.intervalDays is number && data.intervalDays >= 0 && data.intervalDays <= 36500 &&
        data.repetitions is number && data.repetitions >= 0 && data.repetitions <= 10000 &&
        data.lapses is number && data.lapses >= 0 && data.lapses <= 10000 &&
        data.learningStepIndex is number && data.learningStepIndex >= 0 && data.learningStepIndex <= 10 &&
        isValidDateKey(data.dueDate) &&
        data.dueAt is number && data.dueAt >= 0 && data.dueAt <= 9999999999999 &&
        data.lastReviewedAt is string && data.lastReviewedAt.size() <= 40 &&
        isValidAnkiRating(data.lastRating) &&
        data.isMastered is bool &&
        data.reviewHistory is list && data.reviewHistory.size() <= 50 && (data.reviewHistory.size() == 0 || data.reviewHistory[0] is map) &&
        data.updatedAt is timestamp &&
        data.updatedAt == request.time;
    }

    function isValidAnkiCustomCard(data, userId) {
      return data.keys().hasAll([
          'userId',
          'cardId',
          'deckId',
          'action',
          'word',
          'readingTerm',
          'furigana',
          'meaning',
          'partOfSpeech',
          'formula',
          'note',
          'exampleJp',
          'exampleId',
          'updatedAt'
        ]) &&
        data.keys().hasOnly([
          'userId',
          'cardId',
          'deckId',
          'action',
          'word',
          'readingTerm',
          'furigana',
          'meaning',
          'partOfSpeech',
          'formula',
          'note',
          'exampleJp',
          'exampleId',
          'updatedAt'
        ]) &&
        isValidId(data.userId) &&
        data.userId == userId &&
        data.userId == request.auth.uid &&
        data.cardId is string && data.cardId.size() >= 1 && data.cardId.size() <= 200 &&
        isValidAnkiDeckId(data.deckId) &&
        isValidAnkiCustomCardAction(data.action) &&
        data.word is string && data.word.size() <= 120 &&
        data.readingTerm is string && data.readingTerm.size() <= 250 &&
        data.furigana is string && data.furigana.size() <= 120 &&
        data.meaning is string && data.meaning.size() <= 300 &&
        data.partOfSpeech is string && data.partOfSpeech.size() <= 60 &&
        data.formula is string && data.formula.size() <= 240 &&
        data.note is string && data.note.size() <= 400 &&
        data.exampleJp is string && data.exampleJp.size() <= 260 &&
        data.exampleId is string && data.exampleId.size() <= 260 &&
        data.updatedAt is timestamp &&
        data.updatedAt == request.time;
    }

    function isValidMasteryScore(s) {
      return s is map &&
        s.keys().hasAll(['bestScore', 'total', 'attempts', 'lastCompletedAt']) &&
        s.keys().hasOnly(['bestScore', 'total', 'attempts', 'lastCompletedAt']) &&
        s.bestScore is number && s.bestScore >= 0 && s.bestScore <= 1000 &&
        s.total is number && s.total >= 0 && s.total <= 1000 &&
        s.attempts is number && s.attempts >= 0 && s.attempts <= 100000 &&
        s.lastCompletedAt is string && s.lastCompletedAt.size() <= 40;
    }

    function isValidFoundationsProgress(data, userId) {
      return data.keys().hasAll(['userId', 'version', 'kana', 'fondasi', 'updatedAt']) &&
        data.keys().hasOnly(['userId', 'version', 'kana', 'fondasi', 'updatedAt']) &&
        isValidId(data.userId) &&
        data.userId == userId &&
        data.userId == request.auth.uid &&
        data.version is number &&
        data.version == 1 &&
        data.kana is map &&
        data.kana.keys().hasAll(['hiragana', 'katakana', 'studiedKeys']) &&
        data.kana.keys().hasOnly(['hiragana', 'katakana', 'studiedKeys']) &&
        isValidMasteryScore(data.kana.hiragana) &&
        isValidMasteryScore(data.kana.katakana) &&
        data.kana.studiedKeys is list &&
        data.kana.studiedKeys.size() <= 250 &&
        (data.kana.studiedKeys.size() == 0 || (data.kana.studiedKeys[0] is string && data.kana.studiedKeys[0].size() <= 32)) &&
        data.fondasi is map &&
        data.fondasi.keys().hasAll(['quizzes', 'dokkai', 'choukai']) &&
        data.fondasi.keys().hasOnly(['quizzes', 'dokkai', 'choukai']) &&
        data.fondasi.quizzes is map &&
        data.fondasi.quizzes.keys().hasAll(['konjugasi', 'partikel', 'counter', 'keigo']) &&
        data.fondasi.quizzes.keys().hasOnly(['konjugasi', 'partikel', 'counter', 'keigo']) &&
        isValidMasteryScore(data.fondasi.quizzes.konjugasi) &&
        isValidMasteryScore(data.fondasi.quizzes.partikel) &&
        isValidMasteryScore(data.fondasi.quizzes.counter) &&
        isValidMasteryScore(data.fondasi.quizzes.keigo) &&
        data.fondasi.dokkai is map &&
        data.fondasi.dokkai.size() <= 60 &&
        data.fondasi.choukai is map &&
        data.fondasi.choukai.size() <= 60 &&
        data.updatedAt is timestamp &&
        data.updatedAt == request.time;
    }

    function isValidBetaFeedback(data) {
      return data.keys().hasAll([
          'userId',
          'username',
          'category',
          'screen',
          'title',
          'description',
          'status',
          'adminNote',
          'jlptLevel',
          'appVersion',
          'createdAt',
          'updatedAt'
        ]) &&
        data.keys().hasOnly([
          'userId',
          'username',
          'category',
          'screen',
          'title',
          'description',
          'status',
          'adminNote',
          'jlptLevel',
          'appVersion',
          'screenshotDataUrl',
          'createdAt',
          'updatedAt'
        ]) &&
        isValidId(data.userId) &&
        isValidUsername(data.username) &&
        isValidFeedbackCategory(data.category) &&
        isValidFeedbackScreen(data.screen) &&
        data.title is string && data.title.size() >= 5 && data.title.size() <= 100 &&
        data.description is string && data.description.size() >= 10 && data.description.size() <= 1000 &&
        isValidFeedbackStatus(data.status) &&
        data.adminNote is string && data.adminNote.size() <= 300 &&
        isValidJlptLevel(data.jlptLevel) &&
        data.appVersion is string && data.appVersion.size() >= 1 && data.appVersion.size() <= 24 &&
        (!('screenshotDataUrl' in data) || isValidScreenshotDataUrl(data.screenshotDataUrl)) &&
        data.createdAt is timestamp &&
        data.updatedAt is timestamp;
    }

    match /users/{userId} {
      allow get: if (isOwner(userId) || isAdmin()) && isValidId(userId);
      allow list: if isVerifiedBootstrapAdmin();
      allow create: if isOwner(userId) &&
        isValidId(userId) &&
        isValidUserProfile(incoming()) &&
        incoming().createdAt == request.time &&
        incoming().updatedAt == request.time;
      allow update: if isOwner(userId) &&
        isValidId(userId) &&
        isValidUserProfile(incoming()) &&
        incoming().uid == existing().uid &&
        incoming().username == existing().username &&
        incoming().email == existing().email &&
        incoming().createdAt == existing().createdAt &&
        incoming().updatedAt == request.time &&
        incoming().diff(existing()).affectedKeys().hasOnly([
          'name',
          'gender',
          'selfAssessedLevel',
          'targetLevel',
          'dailyMinutes',
          'onboardingCompleted',
          'progressSummary',
          'updatedAt'
        ]);
      allow delete: if isOwner(userId) && isValidId(userId);

      match /ankiDecks/{deckId} {
        allow get: if (isOwner(userId) || isAdmin()) && isValidId(userId) && isValidAnkiDeckId(deckId);
        allow list: if (isOwner(userId) && isValidId(userId) && resource.data.userId == request.auth.uid) ||
          (isVerifiedBootstrapAdmin() && isValidId(userId));
        allow create: if isOwner(userId) &&
          isValidId(userId) &&
          isValidAnkiDeckId(deckId) &&
          isValidAnkiDeckState(incoming(), userId, deckId);
        allow update: if isOwner(userId) &&
          isValidId(userId) &&
          isValidAnkiDeckId(deckId) &&
          isValidAnkiDeckState(incoming(), userId, deckId) &&
          incoming().userId == existing().userId &&
          incoming().deckId == existing().deckId &&
          incoming().diff(existing()).affectedKeys().hasOnly([
            'category',
            'jlptLevel',
            'settings',
            'daily',
            'activeSession',
            'updatedAt'
          ]);
        allow delete: if isOwner(userId) && isValidId(userId) && isValidAnkiDeckId(deckId);
      }

      match /ankiCards/{cardDocId} {
        allow get: if (isOwner(userId) || isAdmin()) && isValidId(userId) && isValidId(cardDocId);
        allow list: if (isOwner(userId) && isValidId(userId) && resource.data.userId == request.auth.uid) ||
          (isVerifiedBootstrapAdmin() && isValidId(userId));
        allow create: if isOwner(userId) &&
          isValidId(userId) &&
          isValidId(cardDocId) &&
          isValidAnkiCardProgress(incoming(), userId);
        allow update: if isOwner(userId) &&
          isValidId(userId) &&
          isValidId(cardDocId) &&
          isValidAnkiCardProgress(incoming(), userId) &&
          incoming().userId == existing().userId &&
          incoming().cardId == existing().cardId &&
          incoming().deckId == existing().deckId &&
          incoming().diff(existing()).affectedKeys().hasOnly([
            'category',
            'jlptLevel',
            'state',
            'previousStateBeforeSuspend',
            'easeFactor',
            'intervalDays',
            'repetitions',
            'lapses',
            'learningStepIndex',
            'dueDate',
            'dueAt',
            'lastReviewedAt',
            'lastRating',
            'isMastered',
            'reviewHistory',
            'updatedAt'
          ]);
        allow delete: if isOwner(userId) && isValidId(userId) && isValidId(cardDocId);
      }

      match /ankiCustomCards/{cardDocId} {
        allow get: if (isOwner(userId) || isAdmin()) && isValidId(userId) && isValidId(cardDocId);
        allow list: if (isOwner(userId) && isValidId(userId) && resource.data.userId == request.auth.uid) ||
          (isVerifiedBootstrapAdmin() && isValidId(userId));
        allow create: if isOwner(userId) &&
          isValidId(userId) &&
          isValidId(cardDocId) &&
          isValidAnkiCustomCard(incoming(), userId);
        allow update: if isOwner(userId) &&
          isValidId(userId) &&
          isValidId(cardDocId) &&
          isValidAnkiCustomCard(incoming(), userId) &&
          incoming().userId == existing().userId &&
          incoming().cardId == existing().cardId &&
          incoming().deckId == existing().deckId &&
          incoming().diff(existing()).affectedKeys().hasOnly([
            'action',
            'word',
            'readingTerm',
            'furigana',
            'meaning',
            'partOfSpeech',
            'formula',
            'note',
            'exampleJp',
            'exampleId',
            'updatedAt'
          ]);
        allow delete: if isOwner(userId) && isValidId(userId) && isValidId(cardDocId);
      }

      match /foundationsProgress/{docId} {
        allow get: if (isOwner(userId) || isAdmin()) && isValidId(userId) && docId == 'main';
        allow list: if false;
        allow create: if isOwner(userId) &&
          isValidId(userId) &&
          docId == 'main' &&
          isValidFoundationsProgress(incoming(), userId);
        allow update: if isOwner(userId) &&
          isValidId(userId) &&
          docId == 'main' &&
          isValidFoundationsProgress(incoming(), userId) &&
          incoming().userId == existing().userId &&
          incoming().diff(existing()).affectedKeys().hasOnly([
            'version',
            'kana',
            'fondasi',
            'updatedAt'
          ]);
        allow delete: if isOwner(userId) && isValidId(userId) && docId == 'main';
      }
    }

    match /usernames/{username} {
      allow get: if isSignedIn() &&
        isValidUsername(username) &&
        (resource == null || existing().uid == request.auth.uid || isAdmin());
      allow list: if false;
      allow create: if isValidUsername(username) &&
        isSignedIn() &&
        isValidUsernameLookup(incoming()) &&
        incoming().createdAt == request.time;
      allow update: if false;
      allow delete: if isValidUsername(username) &&
        isSignedIn() &&
        existing().uid == request.auth.uid;
    }

    match /betaFeedback/{feedbackId} {
      allow get: if isSignedIn() &&
        isValidId(feedbackId) &&
        (existing().userId == request.auth.uid || isAdmin());
      allow list: if isSignedIn() &&
        (resource.data.userId == request.auth.uid || isVerifiedBootstrapAdmin());
      allow create: if isSignedIn() &&
        isValidId(feedbackId) &&
        isValidBetaFeedback(incoming()) &&
        incoming().userId == request.auth.uid &&
        incoming().status == 'open' &&
        incoming().adminNote == '' &&
        incoming().createdAt == request.time &&
        incoming().updatedAt == request.time;
      allow update: if isSignedIn() &&
        isValidId(feedbackId) &&
        isValidBetaFeedback(incoming()) &&
        incoming().userId == existing().userId &&
        incoming().username == existing().username &&
        incoming().category == existing().category &&
        incoming().screen == existing().screen &&
        incoming().title == existing().title &&
        incoming().description == existing().description &&
        incoming().jlptLevel == existing().jlptLevel &&
        incoming().appVersion == existing().appVersion &&
        incoming().createdAt == existing().createdAt &&
        incoming().updatedAt == request.time &&
        isAdmin() &&
        incoming().diff(existing()).affectedKeys().hasOnly([
          'status',
          'adminNote',
          'updatedAt'
        ]);
      allow delete: if isSignedIn() &&
        isValidId(feedbackId) &&
        (existing().userId == request.auth.uid || isAdmin());
    }

    match /admins/{adminId} {
      allow get: if isOwner(adminId) && isValidId(adminId);
      allow list, create, update, delete: if false;
    }

    match /test/connection {
      allow get: if true;
      allow list, write: if false;
    }
  }
}
```

---

## 7. Penanganan Error

### 7.1. Saat Input Kosong atau Tidak Valid
- **Form akun (daftar/login/profil)** (`src/utils/accountValidation.ts`, `src/components/LoginScreen.tsx`): memeriksa email kosong/format tidak valid, panjang password, aturan karakter username, dan menampilkan pesan error berbahasa Indonesia sebelum mengirim ke Firebase.
- **Alat bantu Angka, Jam, Tanggal, Tahun Era & Counter** (`src/components/numberHelper/*.tsx`, `src/utils/japaneseNumbers.ts`): memvalidasi input kosong, bilangan negatif, pembagi 0 pada pecahan, tahun di luar rentang (sebelum 1868 pada mode Era), dan batas 0–99 pada Counter; menampilkan pesan error singkat berbahasa Indonesia tanpa crash.
- **Form Feedback** (`src/components/BetaFeedbackModal.tsx`, `firestore.rules`, `server.ts`): memvalidasi isi pesan wajib diisi serta batas panjang karakter di sisi klien, server (HTTP `400`), dan aturan Firestore.
- **API Server** (`server.ts`): menolak payload tidak valid atau tidak terautentikasi dengan status HTTP `400`, `401`, atau `403`.
- **Error tak terduga di tampilan React** (`src/components/AppErrorBoundary.tsx`): menangkap error render agar halaman tidak kosong total, dan menyediakan tombol muat ulang.

### 7.2. Saat Koneksi Internet Putus (Offline)
- **Deteksi & indikator**: `src/hooks/useOnlineStatus.ts` memantau event `online`/`offline` browser dan menampilkan spanduk peringatan melalui `src/components/OfflineStatusBanner.tsx`.
- **Data akun & hafalan**: Firestore menggunakan cache persisten multi-tab IndexedDB (`src/services/firebaseClient.ts`), ditambah cache profil di `localStorage` (`accountAuth.ts`) dan cache deck Anki di IndexedDB (`ankiCache.ts`).
- **Aset & materi statis**: Service worker PWA (`vite-plugin-pwa` di `vite.config.ts`) menyimpan aset utama sehingga Kana, Kanji, Kosakata, Bunpou, Fondasi, dan Alat Bantu Angka tetap dapat dipakai.
- **Bacaan & kuis bacaan**: Jika `/api/reading-batch` gagal dijangkau, aplikasi otomatis beralih ke data bawaan lokal (`public/data/reading-batch-seed.json`, `public/data/reading-quiz-seed.json`). Klik kamus kata beralih ke glosarium lokal (`src/utils/readingLocalGlossary.ts`), dan kuis bacaan beralih ke generator cadangan lokal (`src/utils/readingQuizFallback.ts`).

### 7.3. Saat Kuota API Habis atau Rate Limit (HTTP 429)
- **Kontrol kuota & rate limit di server** (`server.ts`):
  - Rate limiter berbasis IP mencegah banjir permintaan ke endpoint `/api/*`.
  - `AiDailyQuotaManager` membatasi pemanggilan Gemini harian secara global (`GEMINI_DAILY_GLOBAL_CAP`) dan per pengguna (`EXPLAIN`, `QUIZ`, `LOOKUP`). Jika batas tercapai, server mengembalikan HTTP `429` dengan pesan ramah.
- **Fallback model Gemini** (`server.ts`): Jika model utama (`gemini-4-hydrogen`) gagal atau terkena batas kuota dari Google, server otomatis mengaktifkan masa cooldown dan beralih ke model cadangan (`gemini-3.5-flash-lite`).
- **Penanganan di sisi klien**:
  - `src/utils/aiQuotaGuard.ts` dan `src/services/tryOutExplanation.ts` membaca respons `429` lalu menampilkan pesan bahwa kuota harian telah habis serta tetap menampilkan penjelasan yang sudah tersimpan di cache `localStorage`.
  - Untuk kuis bacaan dan kamus bacaan, klien tetap dapat memakai fallback lokal (`readingQuizFallback.ts` dan `readingLocalGlossary.ts`).
  - Untuk suara (TTS), karena Gemini TTS nonaktif secara default (`ENABLE_GEMINI_TTS=false`), aplikasi tetap bersuara menggunakan Web Speech API browser (`japaneseSpeech.ts`) tanpa menghabiskan kuota API.

---

## 8. Bug, Keterbatasan, dan Fitur yang Belum Selesai

Daftar berikut seluruhnya ditemukan langsung dari pemeriksaan kode sumber proyek:

1. **Jadwal pembaruan bacaan masih per 3 hari, belum harian**: `READING_CYCLE_DAYS = 3` di `src/utils/readingBatchPlanner.ts` dan file cache `utamago-reading-3day-batch-v3.json` di `server.ts` masih memakai siklus 3 hari.
2. **Fitur Bahasa Kerja & Wawancara masih terpasang di beberapa halaman**: Komponen `src/components/WorkInterviewView.tsx` masih dihubungkan dan dapat diakses dari `src/App.tsx`, `src/components/HomeScreen.tsx`, `src/components/ProfileScreen.tsx`, dan `src/components/BeginnerHelpModal.tsx`.
3. **Penghapusan akun permanen belum menghapus subkoleksi kartu kustom Anki**: Fungsi `deleteCurrentAccountPermanently` di `src/services/accountAuth.ts` menghapus dokumen profil, username, `ankiDecks`, `ankiCards`, dan `foundationsProgress`, tetapi belum menghapus dokumen di subkoleksi `users/{uid}/ankiCustomCards`.
4. **Penamaan fungsi login kurang sesuai perilakunya**: Di `src/services/accountAuth.ts`, fungsi `loginWithUsernameOrEmail` menolak input username dan hanya menerima email (disengaja demi privasi, tetapi nama fungsi dapat membingungkan developer lain).
5. **Nomor versi dan nama paket tidak konsisten antar file**: `package.json` mencatat `"name": "react-example"` dan `"version": "1.2.0"`, `server.ts` dan `src/services/betaFeedback.ts` memakai `1.3.0`, sedangkan `src/utils/appLegal.ts` menampilkan `v1.4.0`.
6. **Penyimpanan di server bersifat sementara (ephemeral)**: Sesi login admin, penghitung kuota AI harian, rate-limiter (di RAM), serta inbox feedback file, kredensial admin server, cache bacaan, dan cache audio (di `os.tmpdir()` pada `server.ts`) akan hilang setiap kali server/container restart atau di-redeploy.
7. **Konfigurasi `vercel.json` hanya cocok untuk SPA statis**: `vercel.json` me-rewrite semua path `/(.*)` ke `/index.html`. Jika dideploy ke Vercel hanya sebagai static site tanpa serverless/backend Express terpisah, seluruh endpoint `/api/*` di `server.ts` tidak akan berjalan.
8. **Proyek native mobile Capacitor belum dibuat**: `capacitor.config.ts` dan dependensi `@capacitor/*` sudah ada di `package.json`, tetapi folder native `android/` dan `ios/` belum ada di proyek.
9. **Try Out JLPT belum tersedia untuk level N5 dan N4**: Paket soal Try Out terverifikasi dan modul penilaian saat ini hanya tersedia untuk **N3, N2, dan N1** (`tryOutN3VerifiedPackets.json`, `tryOutN2VerifiedPackets.json`, `tryOutN1VerifiedPackets.json`, `jlptN3Scoring.ts`, `jlptN2Scoring.ts`, `jlptN1Scoring.ts`).
10. **Query Firestore memakai batas `limit(...)` tetap tanpa paginasi**: Pembacaan daftar kartu Anki (`ankiPersistence.ts`), daftar pengguna admin (`adminUsersApi.ts`), dan feedback (`betaFeedback.ts`) menggunakan batas jumlah tetap sehingga data berisiko terpotong jika jumlah dokumen melampaui batas.
11. **Konfigurasi hak admin di `firestore.rules` kurang simetris dan meng-hardcode email**: Email bootstrap admin ditulis langsung di baris 97 `firestore.rules` (disamarkan sebagai `[DIHAPUS]` di dokumen ini). Selain itu, hak `allow list` pada koleksi `/users`, subkoleksi Anki untuk admin, dan `/betaFeedback` hanya diberikan kepada bootstrap admin, bukan kepada admin yang ditambahkan melalui koleksi `/admins/{uid}`.
12. **Sistem feedback dan admin terpecah dua**: Sebagian alur feedback/admin menggunakan Firestore (`betaFeedback.ts`, `adminUsersApi.ts`), sementara jalur lain menggunakan endpoint file JSON lokal di Express (`feedbackInboxApi.ts`, `server.ts`), sehingga data bisa tidak sinkron di satu tempat.
13. **Proxy audio Choukai bergantung pada layanan eksternal**: Selain file lokal `public/audio/choukai/`, `server.ts` menyediakan proxy `/api/audio/drive/*` dan `/api/audio/catbox/*` yang rentan gagal jika tautan atau kebijakan layanan pihak ketiga berubah.
14. **Kualitas suara Jepang bergantung pada perangkat pengguna**: Karena `ENABLE_GEMINI_TTS=false` secara default, pelafalan mengandalkan Web Speech API (`src/utils/japaneseSpeech.ts`). Pada browser/perangkat yang tidak memiliki paket suara `ja-JP`, suara bisa terdengar kurang natural atau tidak keluar.
15. **Terjemahan antarmuka ID → EN memodifikasi DOM di klien**: `src/i18n/domAutoTranslator.ts` memindai node teks DOM dan memanggil `/api/translate-batch` (default Google Translate GTX), yang berpotensi menimbulkan kedipan teks saat berganti halaman atau terjemahan konteks yang kurang konsisten dibandingkan sistem i18n berbasis kamus penuh.
