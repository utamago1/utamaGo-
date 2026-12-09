import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  ChevronDown,
  ClipboardCheck,
  Coins,
  Keyboard,
  Layers,
  Newspaper,
  Search,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { APP_VERSION } from '../utils/appLegal';
import { vibrateTap } from '../utils/haptics';

interface BeginnerHelpModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToKana: () => void;
  onJumpToAnki: () => void;
  onJumpToLearn: () => void;
  onJumpToDokkai?: () => void;
  onJumpToTryOut: () => void;
  onOpenDictionary?: () => void;
  onOpenWorkInterview?: () => void;
  onOpenNumberHelper?: () => void;
  onOpenSettings: () => void;
}

type HelpTab = 'routine' | 'features' | 'tips';
type StudyTrack = 'beginner' | 'jlpt' | 'work';

interface RoutineStep {
  num: string;
  duration: string;
  title: string;
  detail: string;
  cta: string;
  onAction: () => void;
}

interface FeatureGuideItem {
  id: string;
  icon: typeof Layers;
  title: string;
  subtitle: string;
  points: string[];
  ctaLabel: string;
  onAction: () => void;
}

export function BeginnerHelpModal({
  open,
  onClose,
  onJumpToKana,
  onJumpToAnki,
  onJumpToLearn,
  onJumpToDokkai,
  onJumpToTryOut,
  onOpenDictionary,
  onOpenWorkInterview,
  onOpenNumberHelper,
  onOpenSettings,
}: BeginnerHelpModalProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<HelpTab>('routine');
  const [selectedTrack, setSelectedTrack] = useState<StudyTrack>('beginner');
  const [openFeatureId, setOpenFeatureId] = useState<string>('anki');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const jumpAndClose = (action?: () => void) => {
    vibrateTap();
    onClose();
    action?.();
  };

  const trackRoutines: Record<
    StudyTrack,
    { label: string; summary: string; steps: RoutineStep[] }
  > = {
    beginner: {
      label: t('Pemula Nol (N5)', 'Zero Beginner (N5)'),
      summary: t(
        'Fokus 15–20 menit/hari agar cepat bisa baca Hiragana, Katakana, dan kalimat dasar tanpa kewalahan.',
        'Focus 15–20 min/day to read Hiragana, Katakana, and everyday sentences without overwhelm.',
      ),
      steps: [
        {
          num: '01',
          duration: t('5–10 mnt', '5–10 min'),
          title: t('Kuasai Hiragana & Katakana dulu', 'Master Hiragana & Katakana first'),
          detail: t(
            'Dengarkan bunyi tiap huruf, aktifkan Latin (Romaji) sementara, lalu latih urutan goresan (kakijun) agar langsung hafal bentuknya.',
            'Listen to each character, keep Romaji on at first, and trace stroke order (kakijun) to lock in the shapes.',
          ),
          cta: t('Buka Huruf Kana', 'Open Kana'),
          onAction: () => jumpAndClose(onJumpToKana),
        },
        {
          num: '02',
          duration: t('5 mnt', '5 min'),
          title: t('Belajar 1 bab Kanji & Kosakata + Kuis', 'Study 1 Kanji & Vocab chapter + Quiz'),
          detail: t(
            'Di menu Belajar, pilih N5 lalu ikuti alur Bab 1: Kanji, Kosakata, Bunpou, lalu kerjakan Kuis Cepat 5 soal. Kirim kata yang sulit ke antrean Hafalan.',
            'In Learn, select N5 and follow Chapter 1: Kanji, Vocab, Grammar, then take the 5-question Mini Quiz. Send tricky words to Flashcards.',
          ),
          cta: t('Buka Materi N5', 'Open N5 Study'),
          onAction: () => jumpAndClose(onJumpToLearn),
        },
        {
          num: '03',
          duration: t('5 mnt', '5 min'),
          title: t('Ulangi 5–10 kartu Hafalan & 1 Bacaan N5', 'Review 5–10 Flashcards & 1 N5 Reading'),
          detail: t(
            'Buka tab Bacaan untuk teks berita pendek N5 ber-furigana penuh. Kerjakan 3 soal tepat di bawah bacaan sambil bebas gulir ke atas.',
            'Open Reading for short N5 passages with full furigana. Answer the 3 questions right below the passage so you can scroll up anytime.',
          ),
          cta: t('Buka Bacaan N5', 'Open N5 Reading'),
          onAction: () => jumpAndClose(onJumpToDokkai ?? onJumpToLearn),
        },
      ],
    },
    jlpt: {
      label: t('Kejar JLPT (N4–N1)', 'JLPT Prep (N4–N1)'),
      summary: t(
        'Rutinitas terstruktur untuk menjaga retensi kosakata, mempercepat bacaan, dan membiasakan diri dengan soal ujian.',
        'Structured routine to retain vocabulary, speed up reading comprehension, and build real exam stamina.',
      ),
      steps: [
        {
          num: '01',
          duration: t('5–10 mnt', '5–10 min'),
          title: t('Habiskan kartu Hafalan yang jatuh tempo', 'Clear due Flashcards first'),
          detail: t(
            'Ketuk kartu untuk cek arti, lalu pilih Ulang / Sulit / Baik / Mudah sejujurnya. Kamu juga bisa tambah kartu sendiri dari kosakata baru yang kamu temui.',
            'Tap cards to reveal meanings, then rate Again / Hard / Good / Easy honestly. You can also add custom cards from new words you meet.',
          ),
          cta: t('Mulai Hafalan', 'Open Flashcards'),
          onAction: () => jumpAndClose(onJumpToAnki),
        },
        {
          num: '02',
          duration: t('10 mnt', '10 min'),
          title: t('Latih 2 Bacaan dari paket 3 hari', 'Practice 2 Readings from the 3-day batch'),
          detail: t(
            'Setiap 3 hari tersedia 6 bacaan baru per level beserta Analisis Level JLPT (bunpou kunci & kosakata sulit). Matikan Furigana saat sudah percaya diri.',
            'Every 3 days you get 6 graded passages per level with JLPT Level Analysis (key grammar & outlier vocab). Turn Furigana off to test yourself.',
          ),
          cta: t('Buka Bacaan', 'Open Reading'),
          onAction: () => jumpAndClose(onJumpToDokkai ?? onJumpToLearn),
        },
        {
          num: '03',
          duration: t('20–40 mnt', '20–40 min'),
          title: t('Kerjakan 1 bagian Try Out & pelajari Pembahasan', 'Take 1 Mock Exam part & study Explanations'),
          detail: t(
            'Coba Moji-Bunpou, Dokkai, atau Choukai tiap akhir pekan. Untuk soal Choukai bergambar, ketuk gambarnya untuk memperbesar (zoom HD), lalu buka Pembahasan di soal yang salah.',
            'Take Vocab-Grammar, Reading, or Listening each weekend. Tap Choukai illustrations for HD zoom, and inspect Sensei explanations on missed items.',
          ),
          cta: t('Buka Try Out', 'Open Mock Exam'),
          onAction: () => jumpAndClose(onJumpToTryOut),
        },
      ],
    },
    work: {
      label: t('Kerja di Jepang', 'Work in Japan'),
      summary: t(
        'Fokus pada percakapan wawancara (mensetsu), ungkapan tempat kerja, angka/harga Yen, dan hafalan kosakata kerja.',
        'Focus on interview phrases (mensetsu), workplace Japanese, Yen/time numbers, and custom job vocabulary.',
      ),
      steps: [
        {
          num: '01',
          duration: t('10 mnt', '10 min'),
          title: t('Latih perkenalan & tanya-jawab wawancara', 'Practice self-intro & interview Q&A'),
          detail: t(
            'Pelajari pola jikoshoukai, jawaban pertanyaan umum mensetsu, sopan santun tempat kerja (hou-ren-sou), dan format dasar CV/rirekisho.',
            'Study self-introduction templates, common interview Q&A, workplace etiquette (ho-ren-so), and resume/CV basics.',
          ),
          cta: t('Buka Bahasa Kerja', 'Open Work Japanese'),
          onAction: () => jumpAndClose(onOpenWorkInterview ?? onJumpToLearn),
        },
        {
          num: '02',
          duration: t('5 mnt', '5 min'),
          title: t('Biasakan dengar angka, jam & harga Yen', 'Train numbers, times & Yen prices'),
          detail: t(
            'Ketik nominal harga ¥, jam kerja, atau tanggal untuk langsung mendengar cara baca Jepangnya dengan benar.',
            'Enter Yen prices, shift times, or dates to immediately hear the natural Japanese pronunciation.',
          ),
          cta: t('Buka Konverter Yen', 'Open Number Helper'),
          onAction: () => jumpAndClose(onOpenNumberHelper ?? onJumpToLearn),
        },
        {
          num: '03',
          duration: t('5 mnt', '5 min'),
          title: t('Simpan istilah kerja ke kartu Hafalan sendiri', 'Save workplace terms as custom Flashcards'),
          detail: t(
            'Cari arti istilah kerja lewat Kamus (Ctrl+K), lalu gunakan tombol Tambah Kartu di menu Hafalan agar kamu mengulangnya tiap hari.',
            'Look up workplace terms in the Dictionary (Ctrl+K), then use Add Card in Flashcards so you review them daily.',
          ),
          cta: t('Buka Kamus', 'Open Dictionary'),
          onAction: () => jumpAndClose(onOpenDictionary ?? onJumpToAnki),
        },
      ],
    },
  };

  const featureGuides: FeatureGuideItem[] = [
    {
      id: 'anki',
      icon: Layers,
      title: t('Hafalan (Anki) & Kelola Kartu Sendiri', 'Flashcards (Anki) & Custom Cards'),
      subtitle: t('Sistem pengulangan terjadwal + tambah, edit, dan hapus kartu', 'Spaced repetition + add, edit, and delete cards'),
      points: [
        t(
          'Arti 4 tombol saat latihan: Ulang (belum ingat, muncul lagi sebentar lagi), Sulit (ingat tapi lama), Baik (ingat normal), Mudah (hafal di luar kepala).',
          '4 rating buttons: Again (forgot, repeats soon), Hard (slow recall), Good (normal recall), Easy (effortless recall).',
        ),
        t(
          'Ingin membuat catatan kosakata sendiri? Buka tab Daftar Kartu di dalam dek, lalu pakai tombol Tambah Kartu, Edit, atau Hapus. Kartu bawaan yang terhapus bisa dipulihkan kapan saja.',
          'Want your own vocab deck? Open the Card List tab inside a deck to Add, Edit, or Delete cards. Deleted built-in cards can be restored anytime.',
        ),
        t(
          'Gunakan tombol Tunda (Suspend) jika ada kartu yang sudah terlalu mudah dan tidak ingin muncul sementara.',
          'Use Suspend to pause cards you already know well without deleting them.',
        ),
      ],
      ctaLabel: t('Buka Menu Hafalan', 'Open Flashcards'),
      onAction: () => jumpAndClose(onJumpToAnki),
    },
    {
      id: 'reading',
      icon: Newspaper,
      title: t('Bacaan Berita 3 Hari & Soal Pemahaman', '3-Day News Reading & Comprehension Quiz'),
      subtitle: t('6 bacaan terkurasi tiap level N5–N1, soal tepat di bawah teks', '6 curated passages per level N5–N1, quiz directly below'),
      points: [
        t(
          'Setiap 3 hari aplikasi otomatis mengunduh berita Jepang terbaru, menyortir ke N5–N1 berdasarkan bunpou, kosakata, kanji, dan struktur kalimat, lalu menyederhanakan bacaan N5/N4 agar pas untuk pemula.',
          'Every 3 days the app refreshes Japanese news, classifies articles into N5–N1 by grammar, vocab, kanji, and structure, and adapts N5/N4 passages for learners.',
        ),
        t(
          'Ketuk Cara Baca untuk menyalakan/mematikan Furigana, Dengarkan Suara untuk latihan mendengar, dan buka Analisis Level untuk melihat bunpou kunci serta kosakata sulit (outlier).',
          'Toggle Furigana, press Listen for audio practice, and open Level Analysis to inspect key grammar patterns and difficult outlier vocabulary.',
        ),
        t(
          'Soal pemahaman selalu tampil tepat di bawah teks bacaan supaya kamu bisa langsung gulir ke atas saat lupa detail isi berita.',
          'Comprehension questions sit directly below the passage so you can scroll up anytime to double-check details.',
        ),
      ],
      ctaLabel: t('Buka Bacaan Sekarang', 'Open Reading Now'),
      onAction: () => jumpAndClose(onJumpToDokkai ?? onJumpToLearn),
    },
    {
      id: 'tryout',
      icon: ClipboardCheck,
      title: t('Try Out JLPT, Zoom Gambar Choukai & Pembahasan', 'JLPT Mock Exam, HD Choukai Zoom & Sensei Review'),
      subtitle: t('Simulasi waktu asli, audio listening, pembahasan soal salah, dan sertifikat', 'Timed exam, listening audio, wrong-answer review, and certificate'),
      points: [
        t(
          'Setiap paket dibagi menjadi Moji-Bunpou, Dokkai, dan Choukai. Kamu bisa mengerjakan satu bagian dulu tanpa harus menyelesaikan semuanya sekaligus.',
          'Each exam packet splits into Vocab-Grammar, Reading, and Listening so you can finish one section at a time.',
        ),
        t(
          'Pada soal Choukai yang memiliki ilustrasi pilihan 1–4, ketuk gambarnya untuk membuka tampilan layar penuh (Zoom HD) agar detail gambar terlihat jelas.',
          'On Listening questions with 1–4 illustrations, tap any image to open HD full-screen zoom.',
        ),
        t(
          'Setelah selesai, buka daftar Jawaban Salah lalu klik Minta Pembahasan untuk penjelasan detail mengapa jawabanmu keliru dan kenapa kunci resminya benar.',
          'After submitting, open Wrong Answers and request an explanation to see exactly why your choice missed and why the official key is right.',
        ),
      ],
      ctaLabel: t('Buka Try Out JLPT', 'Open Mock Exam'),
      onAction: () => jumpAndClose(onJumpToTryOut),
    },
    {
      id: 'learn',
      icon: BookOpen,
      title: t('Materi Belajar, Suara Pelan & Kamus Cepat', 'Study Materials, Slow Audio & Quick Dictionary'),
      subtitle: t('Kana, Kanji kakijun, Kosakata, Bunpou, Fondasi, dan Kamus N5–N1', 'Kana, Kanji strokes, Vocab, Grammar, Foundations, and N5–N1 Dictionary'),
      points: [
        t(
          'Nyalakan tombol Latin (Romaji) jika masih tahap awal, atau matikan untuk membiasakan mata membaca huruf Jepang asli.',
          'Turn Romaji on while starting out, or turn it off to train natural Japanese reading.',
        ),
        t(
          'Ketuk tombol 0.75x / 1x di dekat tombol audio untuk memperlambat pelafalan Jepang saat menyimak kalimat panjang.',
          'Use the 0.75x / 1x toggle near audio controls to slow down Japanese pronunciation on longer sentences.',
        ),
        t(
          'Butuh cek arti kata mendadak? Ketuk ikon kaca pembesar di bilah atas atau tekan Ctrl+K di laptop untuk membuka Kamus dari halaman mana saja.',
          'Need to look up a word fast? Tap the search icon in the header or press Ctrl+K on desktop from any screen.',
        ),
      ],
      ctaLabel: t('Buka Kamus Cepat', 'Open Quick Dictionary'),
      onAction: () => jumpAndClose(onOpenDictionary ?? onJumpToLearn),
    },
  ];

  const shortcuts = [
    { keys: 'Ctrl + K', desc: t('Buka / tutup Kamus Cepat dari halaman mana saja', 'Open / close Quick Dictionary from anywhere') },
    { keys: 'Spasi', desc: t('Balik kartu Hafalan (Anki) untuk melihat jawaban', 'Flip Flashcard (Anki) to reveal answer') },
    { keys: '1  2  3  4', desc: t('Nilai kartu Hafalan: Ulang, Sulit, Baik, Mudah', 'Rate Flashcard: Again, Hard, Good, Easy') },
    { keys: 'Esc', desc: t('Tutup jendela popup, kamus, atau kuis aktif', 'Close active modal, dictionary, or quiz') },
  ];

  const activeRoutine = trackRoutines[selectedTrack];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="beginner-help-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface text-on-surface shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="beginner-help-modal-title"
              className="font-display text-lg font-extrabold tracking-tight text-on-surface sm:text-xl"
            >
              {t('Panduan Cara Pakai', 'How to Use UtamaGo!')}
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-variant sm:text-sm">
              {t(
                `Alur belajar, cara pakai fitur penting, dan solusi cepat · ${APP_VERSION}`,
                `Study routines, feature walkthroughs, and quick fixes · ${APP_VERSION}`,
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label={t('Tutup panduan', 'Close guide')}
            className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Clear Section Tabs */}
        <div className="shrink-0 border-b border-outline-variant bg-surface-container-low/60 px-5 py-2.5 sm:px-6">
          <div
            role="tablist"
            aria-label={t('Bagian panduan', 'Guide sections')}
            className="grid grid-cols-3 gap-1 rounded-xl bg-surface-container p-1"
          >
            {(
              [
                { id: 'routine', label: t('Alur Belajar', 'Study Flow') },
                { id: 'features', label: t('Cara Pakai Fitur', 'Features') },
                { id: 'tips', label: t('Kendala & Pintasan', 'Fixes & Keys') },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    vibrateTap();
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-[13px] ${
                    selected
                      ? 'bg-surface-container-low text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* TAB 1: GOAL-BASED STUDY ROUTINE */}
          {activeTab === 'routine' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-on-surface-variant">
                  {t('Pilih tujuan belajarmu sekarang:', 'Pick your current goal:')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'beginner', icon: BookOpen, label: trackRoutines.beginner.label },
                      { id: 'jlpt', icon: ClipboardCheck, label: trackRoutines.jlpt.label },
                      { id: 'work', icon: Briefcase, label: trackRoutines.work.label },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = selectedTrack === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          vibrateTap();
                          setSelectedTrack(item.id);
                        }}
                        className={`m3-tactile flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center text-xs font-bold transition-colors ${
                          active
                            ? 'border-primary bg-primary-container/50 text-primary'
                            : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-outline hover:text-on-surface'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="leading-tight">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {activeRoutine.summary}
                </p>
              </div>

              <ol className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                {activeRoutine.steps.map((step) => (
                  <li
                    key={step.num}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 shrink-0 font-mono text-xs font-bold tabular-nums text-primary">
                        {step.num}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-on-surface">
                          {step.title}{' '}
                          <span className="font-mono text-xs font-medium text-on-surface-variant">
                            · {step.duration}
                          </span>
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                          {step.detail}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={step.onAction}
                      className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface transition-colors hover:border-primary hover:text-primary"
                    >
                      <span>{step.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* TAB 2: PRACTICAL FEATURE WALKTHROUGHS */}
          {activeTab === 'features' && (
            <div className="space-y-3">
              {featureGuides.map((feature) => {
                const Icon = feature.icon;
                const expanded = openFeatureId === feature.id;
                return (
                  <div
                    key={feature.id}
                    className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => {
                        vibrateTap();
                        setOpenFeatureId(expanded ? '' : feature.id);
                      }}
                      className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-on-surface">
                            {feature.title}
                          </p>
                          <p className="truncate text-xs text-on-surface-variant">
                            {feature.subtitle}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-on-surface-variant transition-transform duration-200 ${
                          expanded ? 'rotate-180 text-primary' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {expanded && (
                      <div className="space-y-3 border-t border-outline-variant px-4 py-4">
                        <ul className="space-y-2 text-xs leading-relaxed text-on-surface-variant">
                          {feature.points.map((pt, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span
                                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                                aria-hidden="true"
                              />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={feature.onAction}
                          className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-primary hover:border-primary"
                        >
                          <span>{feature.ctaLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: TROUBLESHOOTING & KEYBOARD SHORTCUTS */}
          {activeTab === 'tips' && (
            <div className="space-y-5">
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-on-surface">
                  {t('Solusi Kendala Umum', 'Quick Troubleshooting')}
                </h3>
                <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low text-xs leading-relaxed">
                  <div className="flex items-start gap-3 p-4">
                    <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-on-surface">
                        {t('Suara Jepang tidak terdengar atau terlalu cepat?', 'Japanese audio silent or too fast?')}
                      </p>
                      <p className="text-on-surface-variant">
                        {t(
                          'Pastikan volume media HP/laptop aktif (bukan mode senyap). Ketuk tombol kecepatan 0.75x / 1x di halaman Materi atau Bacaan untuk memperlambat ucapan.',
                          'Check your device media volume and mute switch. Tap the 0.75x / 1x speed button in Study or Reading to slow down playback.',
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-4">
                    <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <p className="font-semibold text-on-surface">
                          {t('Huruf terlalu kecil, ganti bahasa, atau sinkronisasi akun?', 'Text too small, switch language, or sync progress?')}
                        </p>
                        <p className="mt-0.5 text-on-surface-variant">
                          {t(
                            'Buka Pengaturan untuk mengubah ukuran teks (Normal / Besar / Ekstra), mengganti mode Terang/Gelap, atau masuk dengan akun Google agar progres dan kartu Anki tersimpan lintas perangkat.',
                            'Open Settings to resize text (Normal / Large / Extra), toggle Light/Dark mode, or sign in with Google to sync progress and custom flashcards across devices.',
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => jumpAndClose(onOpenSettings)}
                        className="m3-tactile inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-primary hover:border-primary"
                      >
                        <span>{t('Buka Pengaturan', 'Open Settings')}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-4">
                    <Search className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-on-surface">
                        {t('Tampilan browser terasa masih versi lama?', 'Browser looks stuck on an older version?')}
                      </p>
                      <p className="text-on-surface-variant">
                        {t(
                          'Aplikasi otomatis mengambil pembaruan saat dibuka ulang. Jika masih tertahan di versi lama, tutup tab lalu buka kembali atau tekan Ctrl+Shift+R di komputer.',
                          'The app automatically fetches updates on reload. If it still looks cached, close and reopen the tab or press Ctrl+Shift+R on desktop.',
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-4">
                    <Coins className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-on-surface">
                        {t('Di mana menu Bahasa Kerja & Konverter Yen?', 'Where are Work Japanese & Yen Converter?')}
                      </p>
                      <p className="text-on-surface-variant">
                        {t(
                          'Keduanya tersedia langsung di Beranda pada bagian Alat Bantu Praktis bersama Latihan Menulis dan daftar Materi Tersimpan.',
                          'Both live directly on Home under Practical Study Tools alongside Writing Studio and Saved Items.',
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-on-surface">
                  <Keyboard className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{t('Pintasan Keyboard (Laptop / PC)', 'Keyboard Shortcuts (Desktop)')}</span>
                </h3>
                <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                  {shortcuts.map((sc) => (
                    <div
                      key={sc.keys}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <span className="text-on-surface-variant">{sc.desc}</span>
                      <kbd className="shrink-0 rounded-lg border border-outline-variant bg-surface px-2 py-1 font-mono text-[11px] font-bold text-on-surface">
                        {sc.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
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
            {t('Tutup Panduan', 'Close Guide')}
          </button>
        </div>
      </div>
    </div>
  );
}
