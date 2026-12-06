export interface ConjugationForms {
  dictionary: string;
  polite: string;
  teForm: string;
  naiForm: string;
  taForm: string;
  potential: string;
  volitional: string;
  passive: string;
  causative: string;
}

export interface ConjugationEntry {
  id: string;
  word: string;
  reading: string;
  meaningId: string;
  group: 'godan' | 'ichidan' | 'irregular' | 'i-adj' | 'na-adj';
  groupLabel: string;
  ruleNoteId: string;
  forms: ConjugationForms;
  formReadings?: Partial<ConjugationForms>;
}

export interface FoundationQuizItem {
  id: string;
  prompt: string;
  subPrompt?: string;
  speechText?: string;
  options: string[];
  correctIndex: number;
  explanationId: string;
}

export const CONJUGATION_ENTRIES: ConjugationEntry[] = [
  {
    id: 'v-kau',
    word: '買う',
    reading: 'かう',
    meaningId: 'membeli',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · う/つ/る)',
    ruleNoteId:
      'Akhiran う・つ・る → て形 menjadi って, ない形 pakai わ (khusus う bukan あ).',
    forms: {
      dictionary: '買う',
      polite: '買います',
      teForm: '買って',
      naiForm: '買わない',
      taForm: '買った',
      potential: '買える',
      volitional: '買おう',
      passive: '買われる',
      causative: '買わせる',
    },
    formReadings: {
      dictionary: 'かう',
      polite: 'かいます',
      teForm: 'かって',
      naiForm: 'かわない',
      taForm: 'かった',
      potential: 'かえる',
      volitional: 'かおう',
      passive: 'かわれる',
      causative: 'かわせる',
    },
  },
  {
    id: 'v-nomu',
    word: '飲む',
    reading: 'のむ',
    meaningId: 'minum',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · む/ぶ/ぬ)',
    ruleNoteId:
      'Akhiran む・ぶ・ぬ → て形 menjadi んで, た形 menjadi んだ.',
    forms: {
      dictionary: '飲む',
      polite: '飲みます',
      teForm: '飲んで',
      naiForm: '飲まない',
      taForm: '飲んだ',
      potential: '飲める',
      volitional: '飲もう',
      passive: '飲まれる',
      causative: '飲ませる',
    },
    formReadings: {
      dictionary: 'のむ',
      polite: 'のみます',
      teForm: 'のんで',
      naiForm: 'のまない',
      taForm: 'のんだ',
      potential: 'のめる',
      volitional: 'のもう',
      passive: 'のまれる',
      causative: 'のませる',
    },
  },
  {
    id: 'v-kaku',
    word: '書く',
    reading: 'かく',
    meaningId: 'menulis',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · く)',
    ruleNoteId:
      'Akhiran く → て形 menjadi いて (kecuali 行く → 行って!).',
    forms: {
      dictionary: '書く',
      polite: '書きます',
      teForm: '書いて',
      naiForm: '書かない',
      taForm: '書いた',
      potential: '書ける',
      volitional: '書こう',
      passive: '書かれる',
      causative: '書かせる',
    },
    formReadings: {
      dictionary: 'かく',
      polite: 'かきます',
      teForm: 'かいて',
      naiForm: 'かかない',
      taForm: 'かいた',
      potential: 'かける',
      volitional: 'かこう',
      passive: 'かかれる',
      causative: 'かかせる',
    },
  },
  {
    id: 'v-oyogu',
    word: '泳ぐ',
    reading: 'およぐ',
    meaningId: 'berenang',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · ぐ)',
    ruleNoteId:
      'Akhiran ぐ → て形 menjadi いで, た形 menjadi いだ (berdengung).',
    forms: {
      dictionary: '泳ぐ',
      polite: '泳ぎます',
      teForm: '泳いで',
      naiForm: '泳がない',
      taForm: '泳いだ',
      potential: '泳げる',
      volitional: '泳ごう',
      passive: '泳がれる',
      causative: '泳がせる',
    },
    formReadings: {
      dictionary: 'およぐ',
      polite: 'およぎます',
      teForm: 'およいで',
      naiForm: 'およがない',
      taForm: 'およいだ',
      potential: 'およげる',
      volitional: 'およごう',
      passive: 'およがれる',
      causative: 'およがせる',
    },
  },
  {
    id: 'v-hanasu',
    word: '話す',
    reading: 'はなす',
    meaningId: 'berbicara',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · す)',
    ruleNoteId: 'Akhiran す → て形 menjadi して, た形 menjadi した.',
    forms: {
      dictionary: '話す',
      polite: '話します',
      teForm: '話して',
      naiForm: '話さない',
      taForm: '話した',
      potential: '話せる',
      volitional: '話そう',
      passive: '話される',
      causative: '話させる',
    },
    formReadings: {
      dictionary: 'はなす',
      polite: 'はなします',
      teForm: 'はなして',
      naiForm: 'はなさない',
      taForm: 'はなした',
      potential: 'はなせる',
      volitional: 'はなそう',
      passive: 'はなされる',
      causative: 'はなさせる',
    },
  },
  {
    id: 'v-iku',
    word: '行く',
    reading: 'いく',
    meaningId: 'pergi (pengecualian)',
    group: 'godan',
    groupLabel: 'Grup 1 (Pengecualian 行く)',
    ruleNoteId:
      'Wajib hafal: walau berakhiran く, 行く menjadi 行って / 行った (bukan いいて).',
    forms: {
      dictionary: '行く',
      polite: '行きます',
      teForm: '行って',
      naiForm: '行かない',
      taForm: '行った',
      potential: '行ける',
      volitional: '行こう',
      passive: '行かれる',
      causative: '行かせる',
    },
    formReadings: {
      dictionary: 'いく',
      polite: 'いきます',
      teForm: 'いって',
      naiForm: 'いかない',
      taForm: 'いった',
      potential: 'いける',
      volitional: 'いこう',
      passive: 'いかれる',
      causative: 'いかせる',
    },
  },
  {
    id: 'v-taberu',
    word: '食べる',
    reading: 'たべる',
    meaningId: 'makan',
    group: 'ichidan',
    groupLabel: 'Grup 2 (Ichidan · 〜いる/〜える)',
    ruleNoteId:
      'Paling mudah! Cukup buang る lalu tempel ます・て・ない・た・られる・よう・させる.',
    forms: {
      dictionary: '食べる',
      polite: '食べます',
      teForm: '食べて',
      naiForm: '食べない',
      taForm: '食べた',
      potential: '食べられる',
      volitional: '食べよう',
      passive: '食べられる',
      causative: '食べさせる',
    },
    formReadings: {
      dictionary: 'たべる',
      polite: 'たべます',
      teForm: 'たべて',
      naiForm: 'たべない',
      taForm: 'たべた',
      potential: 'たべられる',
      volitional: 'たべよう',
      passive: 'たべられる',
      causative: 'たべさせる',
    },
  },
  {
    id: 'v-suru',
    word: 'する',
    reading: 'する',
    meaningId: 'melakukan',
    group: 'irregular',
    groupLabel: 'Grup 3 (Tak Beraturan)',
    ruleNoteId:
      'Berlaku juga untuk semua kata kerja majemuk seperti 勉強する・仕事する・予約する.',
    forms: {
      dictionary: 'する',
      polite: 'します',
      teForm: 'して',
      naiForm: 'しない',
      taForm: 'した',
      potential: 'できる',
      volitional: 'しよう',
      passive: 'される',
      causative: 'させる',
    },
  },
  {
    id: 'v-kuru',
    word: '来る',
    reading: 'くる',
    meaningId: 'datang',
    group: 'irregular',
    groupLabel: 'Grup 3 (Tak Beraturan)',
    ruleNoteId:
      'Perhatikan perubahan bacaan Kanji 来: く(る) → き(ます/て) → こ(ない/られる/よう).',
    forms: {
      dictionary: '来る',
      polite: '来ます',
      teForm: '来て',
      naiForm: '来ない',
      taForm: '来た',
      potential: '来られる',
      volitional: '来よう',
      passive: '来られる',
      causative: '来させる',
    },
    formReadings: {
      dictionary: 'くる',
      polite: 'きます',
      teForm: 'きて',
      naiForm: 'こない',
      taForm: 'きた',
      potential: 'こられる',
      volitional: 'こよう',
      passive: 'こられる',
      causative: 'こさせる',
    },
  },
  {
    id: 'adj-takai',
    word: '高い',
    reading: 'たかい',
    meaningId: 'tinggi / mahal',
    group: 'i-adj',
    groupLabel: 'Kata Sifat-い',
    ruleNoteId:
      'Buang い → くて (sambung), くない (negatif), かった (lampau), くなかった (lampau negatif).',
    forms: {
      dictionary: '高い',
      polite: '高いです',
      teForm: '高くて',
      naiForm: '高くない',
      taForm: '高かった',
      potential: '高くなかった',
      volitional: '高く',
      passive: '高くなる',
      causative: '高ければ',
    },
    formReadings: {
      dictionary: 'たかい',
      polite: 'たかいです',
      teForm: 'たかくて',
      naiForm: 'たかくない',
      taForm: 'たかかった',
      potential: 'たかくなかった',
      volitional: 'たかく',
      passive: 'たかくなる',
      causative: 'たかければ',
    },
  },
  {
    id: 'adj-ii',
    word: 'いい',
    reading: 'いい / よい',
    meaningId: 'bagus / baik (pengecualian)',
    group: 'i-adj',
    groupLabel: 'Kata Sifat-い (Pengecualian)',
    ruleNoteId:
      'Saat berubah bentuk, selalu kembali ke akar よ: よくて・よくない・よかった.',
    forms: {
      dictionary: 'いい / 良い',
      polite: 'いいです',
      teForm: 'よくて',
      naiForm: 'よくない',
      taForm: 'よかった',
      potential: 'よくなかった',
      volitional: 'よく',
      passive: 'よくなる',
      causative: 'よければ',
    },
    formReadings: {
      dictionary: 'いい・よい',
      polite: 'いいです',
      teForm: 'よくて',
      naiForm: 'よくない',
      taForm: 'よかった',
      potential: 'よくなかった',
      volitional: 'よく',
      passive: 'よくなる',
      causative: 'よければ',
    },
  },
  {
    id: 'adj-shizuka',
    word: '静か',
    reading: 'しずか',
    meaningId: 'tenang / sepi',
    group: 'na-adj',
    groupLabel: 'Kata Sifat-な',
    ruleNoteId:
      'Pakai な di depan kata benda (静かな部屋). Negatif: じゃない / ではありません.',
    forms: {
      dictionary: '静かだ',
      polite: '静かです',
      teForm: '静かで',
      naiForm: '静かじゃない',
      taForm: '静かだった',
      potential: '静かじゃなかった',
      volitional: '静かに',
      passive: '静かになる',
      causative: '静かなら',
    },
    formReadings: {
      dictionary: 'しずかだ',
      polite: 'しずかです',
      teForm: 'しずかで',
      naiForm: 'しずかじゃない',
      taForm: 'しずかだった',
      potential: 'しずかじゃなかった',
      volitional: 'しずかに',
      passive: 'しずかになる',
      causative: 'しずかなら',
    },
  },
];

export const CONJUGATION_QUIZ: FoundationQuizItem[] = [
  {
    id: 'cq-1',
    prompt: 'Bentuk て (Te-form) dari 行く (いく · pergi) adalah...',
    speechText: '行く',
    options: ['行いて', '行って', '行んで', '行して'],
    correctIndex: 1,
    explanationId:
      '行く adalah pengecualian wajib Grup 1: bentuk て-nya 行って (itte), bukan 行いて.',
  },
  {
    id: 'cq-2',
    prompt: 'Bentuk ない (negatif biasa) dari 買う (かう · membeli) adalah...',
    speechText: '買う',
    options: ['買あない', '買いない', '買わない', '買ない'],
    correctIndex: 2,
    explanationId:
      'Kata kerja Grup 1 berakhiran う berubah menjadi わ sebelum ない → 買わない (kawanai).',
  },
  {
    id: 'cq-3',
    prompt: 'Bentuk 可能 (bisa / potensial) dari する (melakukan) adalah...',
    speechText: 'する',
    options: ['すれる', 'しられる', 'できる', 'される'],
    correctIndex: 2,
    explanationId:
      'する adalah Grup 3 tak beraturan; bentuk bisanya adalah できる (dekiru).',
  },
  {
    id: 'cq-4',
    prompt: 'Bentuk て (Te-form) dari 泳ぐ (およぐ · berenang) adalah...',
    speechText: '泳ぐ',
    options: ['泳いて', '泳いで', '泳んで', '泳って'],
    correctIndex: 1,
    explanationId:
      'Akhiran ぐ berubah menjadi いで (berdengung) → 泳いで (oyoide).',
  },
  {
    id: 'cq-5',
    prompt: 'Bentuk lampau dari kata sifat いい (bagus) adalah...',
    speechText: 'いい',
    options: ['いかった', 'よかった', 'いでした', 'よくかった'],
    correctIndex: 1,
    explanationId:
      'Konjugasi いい selalu memakai akar よい → よかった (yokatta).',
  },
  {
    id: 'cq-6',
    prompt: 'Cara baca 来ない (tidak datang) yang benar adalah...',
    speechText: '来ない',
    options: ['きない', 'くない', 'こない', 'かえない'],
    correctIndex: 2,
    explanationId:
      'Kanji 来 dibaca こ pada bentuk ない (来ない = konai) dan よう (来よう = koyou).',
  },
  {
    id: 'cq-7',
    prompt: 'Bentuk 受身 (pasif) dari 食べる (たべる · makan) adalah...',
    speechText: '食べる',
    options: ['食べれる', '食べられる', '食べさせる', '食べされる'],
    correctIndex: 1,
    explanationId:
      'Grup 2 (Ichidan) cukup buang る + られる → 食べられる (dimakan / bisa makan).',
  },
  {
    id: 'cq-8',
    prompt: 'Bentuk て (Te-form) dari 飲む (のむ · minum) adalah...',
    speechText: '飲む',
    options: ['飲って', '飲いて', '飲んで', '飲して'],
    correctIndex: 2,
    explanationId:
      'Akhiran む・ぶ・ぬ pada Grup 1 berubah menjadi んで → 飲んで (nonde).',
  },
];

export interface ParticleComparisonGroup {
  id: string;
  pairLabel: string;
  levelTag: string;
  titleId: string;
  titleEn: string;
  items: Array<{
    particle: string;
    roleId: string;
    exampleJa: string;
    exampleReading: string;
    exampleId: string;
  }>;
  memoryTrickId: string;
}

export const PARTICLE_COMPARISON_GROUPS: ParticleComparisonGroup[] = [
  {
    id: 'wa-vs-ga',
    pairLabel: 'は vs が',
    levelTag: 'N5–N4',
    titleId: 'Topik Kalimat (は) vs Subjek / Fokus Baru (が)',
    titleEn: 'Topic Marker (は) vs Subject / New Focus (が)',
    items: [
      {
        particle: 'は (wa)',
        roleId: 'Menandai topik utama yang sedang dibicarakan atau kontras.',
        exampleJa: 'わたしは学生です。',
        exampleReading: 'Watashi wa gakusei desu.',
        exampleId: 'Saya (topik) adalah pelajar.',
      },
      {
        particle: 'が (ga)',
        roleId:
          'Menandai subjek baru, jawaban dari kata tanya (だれ・なに), serta objek suka/bisa/ada (好き・わかる・ある).',
        exampleJa: '日本語が少しわかります。',
        exampleReading: 'Nihongo ga sukoshi wakarimasu.',
        exampleId: 'Saya sedikit mengerti bahasa Jepang.',
      },
    ],
    memoryTrickId:
      'Trik cepat: Kalau ada 好き・嫌い・上手・わかる・できる・ある・いる, hampir selalu pakai が!',
  },
  {
    id: 'ni-vs-de',
    pairLabel: 'に vs で',
    levelTag: 'N5–N4',
    titleId: 'Titik Keberadaan / Tujuan (に) vs Lokasi Aksi / Alat (で)',
    titleEn: 'Existence / Target (に) vs Action Location / Means (で)',
    items: [
      {
        particle: 'に (ni)',
        roleId:
          'Lokasi keberadaan (いる・ある・住む), waktu spesifik (7時に), atau titik tujuan.',
        exampleJa: '机の上に本があります。',
        exampleReading: 'Tsukue no ue ni hon ga arimasu.',
        exampleId: 'Di atas meja ada buku.',
      },
      {
        particle: 'で (de)',
        roleId:
          'Tempat berlangsungnya aktivitas (belajar, makan, kerja) atau alat/transportasi.',
        exampleJa: '図書館で日本語を勉強します。',
        exampleReading: 'Toshokan de nihongo o benkyou shimasu.',
        exampleId: 'Saya belajar bahasa Jepang di perpustakaan.',
      },
    ],
    memoryTrickId:
      'Trik cepat: Kalau hanya "ada / tinggal" → に. Kalau ada "aksi / kegiatan" di tempat itu → で!',
  },
  {
    id: 'o-vs-e',
    pairLabel: 'を · へ',
    levelTag: 'N5',
    titleId: 'Objek Langsung & Lintasan (を) vs Arah Gerak (へ)',
    titleEn: 'Direct Object / Path (を) vs Direction (へ)',
    items: [
      {
        particle: 'を (o)',
        roleId:
          'Objek tindakan langsung (makan nasi) atau tempat yang dilewati/ditinggalkan (公園を歩く・家を出る).',
        exampleJa: '毎朝、公園を散歩します。',
        exampleReading: 'Maiasa, kouen o sanpo shimasu.',
        exampleId: 'Setiap pagi saya jalan-jalan menyusuri taman.',
      },
      {
        particle: 'へ (e)',
        roleId: 'Menekankan arah menuju suatu tempat (pergi/datang/pulang).',
        exampleJa: '来年、日本へ行きたいです。',
        exampleReading: 'Rainen, Nihon e ikitai desu.',
        exampleId: 'Tahun depan saya ingin pergi ke Jepang.',
      },
    ],
    memoryTrickId:
      'Catatan N4–N3: Untuk kata kerja lewat/keluar (歩く・渡る・出る・卒業する), pakai を bukan で!',
  },
  {
    id: 'kara-made',
    pairLabel: 'から · まで · までに',
    levelTag: 'N5–N4',
    titleId: 'Dari (から) · Sampai Terus-Menerus (まで) vs Tenggat (までに)',
    titleEn: 'From (から) · Until Continuously (まで) vs Deadline (までに)',
    items: [
      {
        particle: 'まで',
        roleId: 'Menunjukkan durasi berkelanjutan sampai batas waktu tertentu.',
        exampleJa: '5時まで会社で働きます。',
        exampleReading: 'Goji made kaisha de hatarakimasu.',
        exampleId: 'Saya bekerja di kantor sampai jam 5.',
      },
      {
        particle: 'までに',
        roleId: 'Batas akhir (deadline) selesainya satu tindakan sekali jadi.',
        exampleJa: '金曜日までにレポートを出してください。',
        exampleReading: 'Kinyoubi made ni repooto o dashite kudasai.',
        exampleId: 'Tolong kumpulkan laporan paling lambat hari Jumat.',
      },
    ],
    memoryTrickId:
      'Sering keluar di JLPT N4–N3! "Deadline / paling lambat" selalu までに (ada に-nya).',
  },
  {
    id: 'dake-shika',
    pairLabel: 'だけ vs しか〜ない',
    levelTag: 'N4–N3',
    titleId: 'Hanya Netral (だけ) vs Cuma Sedikit / Negatif (しか〜ない)',
    titleEn: 'Only Neutral (だけ) vs Nothing But (しか〜ない)',
    items: [
      {
        particle: 'だけ',
        roleId: 'Menyatakan "hanya" secara netral; bisa diikuti kalimat positif atau negatif.',
        exampleJa: '漢字を十個だけ覚えました。',
        exampleReading: 'Kanji o jukko dake oboemashita.',
        exampleId: 'Saya menghafal 10 kanji saja.',
      },
      {
        particle: 'しか〜ない',
        roleId:
          'Wajib berpasangan dengan bentuk negatif! Bernuansa "cuma sedikit / kurang dari harapan".',
        exampleJa: '財布に千円しかありません。',
        exampleReading: 'Saifu ni sen-en shika arimasen.',
        exampleId: 'Di dompet cuma ada 1.000 yen.',
      },
    ],
    memoryTrickId:
      'Lihat ujung kalimatnya: kalau ujungnya positif, pasti だけ. Kalau negatif + nuansa sedikit, pakai しか!',
  },
  {
    id: 'node-noni',
    pairLabel: 'ので vs のに',
    levelTag: 'N4–N3',
    titleId: 'Karena Objektif (ので) vs Padahal / Berlawanan (のに)',
    titleEn: 'Objective Reason (ので) vs Despite / Contrast (のに)',
    items: [
      {
        particle: 'ので',
        roleId: 'Menjelaskan sebab-akibat logis dan terdengar lebih sopan dibanding から.',
        exampleJa: '雨が降っているので、傘を持っていきます。',
        exampleReading: 'Ame ga futte iru node, kasa o motte ikimasu.',
        exampleId: 'Karena sedang hujan, saya membawa payung.',
      },
      {
        particle: 'のに',
        roleId: 'Menyatakan hasil yang tak terduga / kecewa ("padahal sudah...").',
        exampleJa: '毎日勉強したのに、合格できませんでした。',
        exampleReading: 'Mainichi benkyou shita noni, goukaku dekimasen deshita.',
        exampleId: 'Padahal belajar setiap hari, tidak lulus.',
      },
    ],
    memoryTrickId:
      'Sebab-akibat wajar → ので. Kebalikan / kecewa ("padahal") → のに.',
  },
];

export const PARTICLE_QUIZ: FoundationQuizItem[] = [
  {
    id: 'pq-1',
    prompt: '図書館（　）本を読みます。',
    subPrompt: 'Saya membaca buku di perpustakaan.',
    speechText: '図書館で本を読みます。',
    options: ['に', 'で', 'を', 'へ'],
    correctIndex: 1,
    explanationId:
      'Membaca (読む) adalah aktivitas yang dilakukan di suatu tempat → pakai で.',
  },
  {
    id: 'pq-2',
    prompt: '教室（　）先生がいます。',
    subPrompt: 'Di kelas ada guru.',
    speechText: '教室に先生がいます。',
    options: ['で', 'を', 'に', 'へ'],
    correctIndex: 2,
    explanationId:
      'Keberadaan orang/benda (いる・ある) selalu menggunakan partikel に.',
  },
  {
    id: 'pq-3',
    prompt: '明日（　）この書類を出してください。',
    subPrompt: 'Tolong kumpulkan dokumen ini paling lambat besok.',
    speechText: '明日までにこの書類を出してください。',
    options: ['まで', 'までに', 'から', 'で'],
    correctIndex: 1,
    explanationId:
      'Untuk batas akhir (deadline) pengumpulan, gunakan までに.',
  },
  {
    id: 'pq-4',
    prompt: '時間が五分（　）ありません。',
    subPrompt: 'Waktunya cuma tersisa 5 menit.',
    speechText: '時間が五分しかありません。',
    options: ['だけ', 'しか', 'ほど', 'ばかり'],
    correctIndex: 1,
    explanationId:
      'しか wajib berpasangan dengan bentuk negatif (ありません) untuk arti "hanya/cuma".',
  },
  {
    id: 'pq-5',
    prompt: 'わたしは日本の料理（　）好きです。',
    subPrompt: 'Saya suka masakan Jepang.',
    speechText: 'わたしは日本の料理が好きです。',
    options: ['を', 'に', 'が', 'で'],
    correctIndex: 2,
    explanationId:
      'Kata sifat perasaan & kemampuan (好き・嫌い・上手・わかる) mengambil partikel が.',
  },
  {
    id: 'pq-6',
    prompt: '薬を飲んだ（　）、まだ熱が下がりません。',
    subPrompt: 'Padahal sudah minum obat, demamnya belum juga turun.',
    speechText: '薬を飲んだのに、まだ熱が下がりません。',
    options: ['ので', 'から', 'のに', 'ため'],
    correctIndex: 2,
    explanationId:
      'Hasil berlawanan dari harapan ("padahal sudah...") memakai のに.',
  },
  {
    id: 'pq-7',
    prompt: '毎朝、家の前の道（　）走ります。',
    subPrompt: 'Setiap pagi saya berlari menyusuri jalan di depan rumah.',
    speechText: '毎朝、家の前の道を走ります。',
    options: ['を', 'に', 'へ', 'と'],
    correctIndex: 0,
    explanationId:
      'Lintasan gerak seperti berjalan (歩く), berlari (走る), menyeberang (渡る) memakai を.',
  },
];

export interface CounterGroup {
  id: string;
  shortTab: string;
  title: string;
  usageId: string;
  questionWord: string;
  allSpecialNote?: string;
  kind?: 'numbered' | 'reference';
  entries: Array<{
    num: string;
    kanji: string;
    reading: string;
    speechText?: string;
    irregular?: boolean;
  }>;
}

export const COUNTER_GROUPS: CounterGroup[] = [
  {
    id: 'counter-tsu',
    shortTab: '〜つ Benda',
    title: '〜つ (Benda Umum 1–10)',
    usageId: 'Dipakai untuk benda umum, buah, pertanyaan, dan barang tanpa counter khusus.',
    questionWord: 'いくつ (berapa buah?)',
    allSpecialNote: 'Semua hitungan 1–10 di grup ini memakai bacaan asli Jepang (kunyomi).',
    entries: [
      { num: '1', kanji: '一つ', reading: 'ひとつ', irregular: true },
      { num: '2', kanji: '二つ', reading: 'ふたつ', irregular: true },
      { num: '3', kanji: '三つ', reading: 'みっつ', irregular: true },
      { num: '4', kanji: '四つ', reading: 'よっつ', irregular: true },
      { num: '5', kanji: '五つ', reading: 'いつつ', irregular: true },
      { num: '6', kanji: '六つ', reading: 'むっつ', irregular: true },
      { num: '7', kanji: '七つ', reading: 'ななつ', irregular: true },
      { num: '8', kanji: '八つ', reading: 'やっつ', irregular: true },
      { num: '9', kanji: '九つ', reading: 'ここのつ', irregular: true },
      { num: '10', kanji: '十', reading: 'とお', irregular: true },
    ],
  },
  {
    id: 'counter-nin',
    shortTab: '〜人 Orang',
    title: '〜人 (Jumlah Orang)',
    usageId: 'Wajib hafal: 1 orang (ひとり), 2 orang (ふたり), dan 4 orang (よにん) berbeda dari pola biasa.',
    questionWord: '何人 (なんにん · berapa orang?)',
    entries: [
      { num: '1', kanji: '一人', reading: 'ひとり', irregular: true },
      { num: '2', kanji: '二人', reading: 'ふたり', irregular: true },
      { num: '3', kanji: '三人', reading: 'さんにん' },
      { num: '4', kanji: '四人', reading: 'よにん', irregular: true },
      { num: '5', kanji: '五人', reading: 'ごにん' },
      { num: '6', kanji: '六人', reading: 'ろくにん' },
      { num: '7', kanji: '七人', reading: 'ななにん / しちにん' },
      { num: '8', kanji: '八人', reading: 'はちにん' },
      { num: '9', kanji: '九人', reading: 'きゅうにん' },
      { num: '10', kanji: '十人', reading: 'じゅうにん' },
    ],
  },
  {
    id: 'counter-hon',
    shortTab: '〜本 Panjang',
    title: '〜本 (Benda Panjang & Silinder)',
    usageId: 'Pulpen, payung, botol, pohon, pisang, dan jadwal kereta/film.',
    questionWord: '何本 (なんぼん · berapa batang?)',
    entries: [
      { num: '1', kanji: '一本', reading: 'いっぽん', irregular: true },
      { num: '2', kanji: '二本', reading: 'にほん' },
      { num: '3', kanji: '三本', reading: 'さんぼん', irregular: true },
      { num: '4', kanji: '四本', reading: 'よんほん' },
      { num: '5', kanji: '五本', reading: 'ごほん' },
      { num: '6', kanji: '六本', reading: 'ろっぽん', irregular: true },
      { num: '7', kanji: '七本', reading: 'ななほん' },
      { num: '8', kanji: '八本', reading: 'はっぽん', irregular: true },
      { num: '9', kanji: '九本', reading: 'きゅうほん' },
      { num: '10', kanji: '十本', reading: 'じゅっぽん', irregular: true },
    ],
  },
  {
    id: 'counter-dates',
    shortTab: '〜日 Tanggal',
    title: '〜日 (Tanggal Khusus 1–10, 14, 20, 24)',
    usageId: 'Sangat sering muncul di Choukai JLPT N5–N3. Tanggal lain cukup angka + にち.',
    questionWord: '何日 (なんにち · tanggal berapa?)',
    allSpecialNote: 'Daftar ini khusus tanggal yang bacaannya berubah; selain ini pakai pola biasa (misal 11 = じゅういちにち).',
    entries: [
      { num: 'Tgl 1', kanji: '一日', reading: 'ついたち', irregular: true },
      { num: 'Tgl 2', kanji: '二日', reading: 'ふつか', irregular: true },
      { num: 'Tgl 3', kanji: '三日', reading: 'みっか', irregular: true },
      { num: 'Tgl 4', kanji: '四日', reading: 'よっか', irregular: true },
      { num: 'Tgl 5', kanji: '五日', reading: 'いつか', irregular: true },
      { num: 'Tgl 6', kanji: '六日', reading: 'むいか', irregular: true },
      { num: 'Tgl 7', kanji: '七日', reading: 'なのか', irregular: true },
      { num: 'Tgl 8', kanji: '八日', reading: 'ようか', irregular: true },
      { num: 'Tgl 9', kanji: '九日', reading: 'ここのか', irregular: true },
      { num: 'Tgl 10', kanji: '十日', reading: 'とおか', irregular: true },
      { num: 'Tgl 14', kanji: '十四日', reading: 'じゅうよっか', irregular: true },
      { num: 'Tgl 20', kanji: '二十日', reading: 'はつか', irregular: true },
      { num: 'Tgl 24', kanji: '二十四日', reading: 'にじゅうよっか', irregular: true },
    ],
  },
  {
    id: 'counter-time',
    shortTab: '〜時・〜分 Jam',
    title: '〜時 · 〜分 (Jam & Menit Khusus)',
    usageId: 'Perhatikan jam 4 (よじ), 7 (しちじ), 9 (くじ) dan perubahan bunyi ふん / ぷん.',
    questionWord: '何時何分 (なんじなんぷん?)',
    allSpecialNote: 'Menit biasa pakai ふん (2=にふん, 5=ごふん, 7=ななふん, 9=きゅうふん). Di bawah ini yang berubah bunyi.',
    entries: [
      { num: '4:00', kanji: '四時', reading: 'よじ', irregular: true },
      { num: '7:00', kanji: '七時', reading: 'しちじ', irregular: true },
      { num: '9:00', kanji: '九時', reading: 'くじ', irregular: true },
      { num: '1 mnt', kanji: '一分', reading: 'いっぷん', irregular: true },
      { num: '3 mnt', kanji: '三分', reading: 'さんぷん', irregular: true },
      { num: '4 mnt', kanji: '四分', reading: 'よんぷん', irregular: true },
      { num: '6 mnt', kanji: '六分', reading: 'ろっぷん', irregular: true },
      { num: '8 mnt', kanji: '八分', reading: 'はっぷん', irregular: true },
      { num: '10 mnt', kanji: '十分', reading: 'じゅっぷん', irregular: true },
      { num: '30 mnt', kanji: '半', reading: 'はん (setengah)', speechText: 'はん' },
    ],
  },
  {
    id: 'counter-others',
    shortTab: 'Lainnya',
    title: 'Counter Penting Lainnya (枚 · 匹 · 台 · 冊 · 階 · 回)',
    usageId: 'Wajib kenal untuk Moji-Goi dan percakapan sehari-hari di Jepang.',
    questionWord: '何枚 / 何匹 / 何台 / 何冊 / 何階 / 何回',
    kind: 'reference',
    entries: [
      {
        num: 'Tipis & Datar',
        kanji: '〜枚 (まい)',
        reading: 'Kertas, baju, tiket, piring · contoh: 一枚 (いちまい)',
        speechText: 'いちまい',
      },
      {
        num: 'Hewan Kecil',
        kanji: '〜匹 (ひき)',
        reading: 'Kucing, ikan, serangga · khusus: 1=いっぴき, 3=さんびき, 6=ろっぴき',
        speechText: 'いっぴき、さんびき',
        irregular: true,
      },
      {
        num: 'Mesin & Kendaraan',
        kanji: '〜台 (だい)',
        reading: 'Mobil, sepeda, HP, laptop · contoh: 一台 (いちだい)',
        speechText: 'いちだい',
      },
      {
        num: 'Buku & Majalah',
        kanji: '〜冊 (さつ)',
        reading: 'Buku, kamus, komik · khusus: 1=いっさつ, 8=はっさつ, 10=じゅっさつ',
        speechText: 'いっさつ、はっさつ',
        irregular: true,
      },
      {
        num: 'Lantai Gedung',
        kanji: '〜階 (かい)',
        reading: 'Tingkat bangunan · khusus: 1=いっかい, 3=さんがい, 6=ろっかい',
        speechText: 'いっかい、さんがい',
        irregular: true,
      },
      {
        num: 'Frekuensi',
        kanji: '〜回 (かい)',
        reading: 'Berapa kali · khusus: 1=いっかい, 6=ろっかい, 10=じゅっかい',
        speechText: 'いっかい、にかい',
      },
    ],
  },
];

export const COUNTER_QUIZ: FoundationQuizItem[] = [
  {
    id: 'cnt-1',
    prompt: 'Cara baca 二十日 (tanggal 20) yang benar adalah...',
    speechText: '二十日',
    options: ['にじゅうにち', 'はつか', 'ふつか', 'とおか'],
    correctIndex: 1,
    explanationId:
      'Tanggal 20 memiliki bacaan khusus はつか (hatsuka). Jangan tertukar dengan ふつか (tgl 2).',
  },
  {
    id: 'cnt-2',
    prompt: 'Cara baca 三本 (3 buah payung/botol) yang benar adalah...',
    speechText: '三本',
    options: ['さんほん', 'さんぽん', 'さんぼん', 'みっぽん'],
    correctIndex: 2,
    explanationId:
      'Angka 3 pada counter 〜本 berubah menjadi ぼん → さんぼん (sanbon).',
  },
  {
    id: 'cnt-3',
    prompt: 'Untuk menghitung 2 lembar tiket (切符), counter yang tepat adalah...',
    speechText: '切符を二枚ください。',
    options: ['二本', '二台', '二枚', '二冊'],
    correctIndex: 2,
    explanationId:
      'Benda tipis dan datar (kertas, tiket, baju, kartu) memakai 〜枚 (まい).',
  },
  {
    id: 'cnt-4',
    prompt: 'Cara baca 四人 (4 orang) yang benar adalah...',
    speechText: '四人',
    options: ['よんにん', 'しにん', 'よにん', 'よったり'],
    correctIndex: 2,
    explanationId:
      '4 orang dibaca よにん (yonin), tanpa bunyi "n" di tengah.',
  },
  {
    id: 'cnt-5',
    prompt: 'Cara baca 八日 (tanggal 8) yang benar adalah...',
    speechText: '八日',
    options: ['よっか', 'ようか', 'はちにち', 'やっか'],
    correctIndex: 1,
    explanationId:
      'Tanggal 4 adalah よっか (pendek), sedangkan tanggal 8 adalah ようか (panjang)!',
  },
  {
    id: 'cnt-6',
    prompt: 'Cara baca 三階 (lantai 3) yang standar adalah...',
    speechText: '三階',
    options: ['さんかい', 'さんがい', 'みっかい', 'さんっかい'],
    correctIndex: 1,
    explanationId:
      'Lantai 3 standar dibaca さんがい (sangai), dan "lantai berapa?" dibaca なんがい.',
  },
];

export interface KeigoRow {
  id: string;
  meaningId: string;
  plain: string;
  teineigo: string;
  sonkeigo: string;
  kenjougo: string;
  exampleJa: string;
  exampleId: string;
}

export const KEIGO_TABLE: KeigoRow[] = [
  {
    id: 'k-iku',
    meaningId: 'pergi / datang / ada',
    plain: '行く・来る・いる',
    teineigo: '行きます・来ます・います',
    sonkeigo: 'いらっしゃる',
    kenjougo: '参る (まいる) / おる',
    exampleJa: '社長は今、会議室にいらっしゃいます。',
    exampleId: 'Pak Direktur sekarang berada di ruang rapat.',
  },
  {
    id: 'k-iu',
    meaningId: 'berkata / mengatakan',
    plain: '言う (いう)',
    teineigo: '言います',
    sonkeigo: 'おっしゃる',
    kenjougo: '申す (もうす) / 申し上げる',
    exampleJa: 'わたしはリアと申します。',
    exampleId: 'Nama saya Ria (sopan merendah).',
  },
  {
    id: 'k-taberu',
    meaningId: 'makan / minum',
    plain: '食べる・飲む',
    teineigo: '食べます・飲みます',
    sonkeigo: '召し上がる (めしあがる)',
    kenjougo: 'いただく',
    exampleJa: 'どうぞ、お茶を召し上がってください。',
    exampleId: 'Silakan menikmati tehnya.',
  },
  {
    id: 'k-miru',
    meaningId: 'melihat',
    plain: '見る (みる)',
    teineigo: '見ます',
    sonkeigo: 'ご覧になる (ごらんになる)',
    kenjougo: '拝見する (はいけんする)',
    exampleJa: 'いただいたメールを拝見しました。',
    exampleId: 'Saya sudah membaca email yang Anda kirimkan.',
  },
  {
    id: 'k-suru',
    meaningId: 'melakukan',
    plain: 'する',
    teineigo: 'します',
    sonkeigo: 'なさる',
    kenjougo: 'いたす',
    exampleJa: 'すぐ確認いたします。',
    exampleId: 'Saya akan segera memeriksanya.',
  },
  {
    id: 'k-shiru',
    meaningId: 'mengetahui',
    plain: '知っている',
    teineigo: '知っています',
    sonkeigo: 'ご存じだ (ごぞんじだ)',
    kenjougo: '存じておる / 存じ上げる',
    exampleJa: '田中様をご存じですか。',
    exampleId: 'Apakah Anda mengenal Bapak/Ibu Tanaka?',
  },
  {
    id: 'k-kiku',
    meaningId: 'bertanya / mendengar / berkunjung',
    plain: '聞く・訪ねる',
    teineigo: '聞きます・訪ねます',
    sonkeigo: 'お聞きになる',
    kenjougo: '伺う (うかがう)',
    exampleJa: '明日、御社に伺います。',
    exampleId: 'Besok saya akan berkunjung ke perusahaan Anda.',
  },
  {
    id: 'k-au',
    meaningId: 'bertemu',
    plain: '会う (あう)',
    teineigo: '会います',
    sonkeigo: 'お会いになる',
    kenjougo: 'お目にかかる (おめにかかる)',
    exampleJa: 'お目にかかれて光栄です。',
    exampleId: 'Suatu kehormatan dapat bertemu dengan Anda.',
  },
  {
    id: 'k-kureru',
    meaningId: 'memberi (kepada saya) / menerima',
    plain: 'くれる / もらう',
    teineigo: 'くれます / もらいます',
    sonkeigo: 'くださる',
    kenjougo: 'いただく',
    exampleJa: 'お時間をいただき、ありがとうございます。',
    exampleId: 'Terima kasih telah meluangkan waktu untuk saya.',
  },
];

export const KEIGO_QUIZ: FoundationQuizItem[] = [
  {
    id: 'kq-1',
    prompt: 'Saat memperkenalkan nama sendiri di wawancara kerja: 「田中と（　）。」',
    speechText: '田中と申します。',
    options: ['おっしゃいます', '申します', 'いらっしゃいます', 'なさいます'],
    correctIndex: 1,
    explanationId:
      'Untuk diri sendiri gunakan Kenjougo (merendah): 申します (moushimasu). おっしゃる hanya untuk lawan bicara.',
  },
  {
    id: 'kq-2',
    prompt: 'Menanyakan apakah atasan sudah melihat dokumen: 「資料を（　）か。」',
    speechText: '資料をご覧になりましたか。',
    options: ['拝見しました', 'ご覧になりました', '伺いました', 'いたしました'],
    correctIndex: 1,
    explanationId:
      'Tindakan atasan memakai Sonkeigo: ご覧になる (goran ni naru). 拝見する dipakai untuk diri sendiri.',
  },
  {
    id: 'kq-3',
    prompt: 'Mengatakan "Saya akan berkunjung ke kantor klien besok": 「明日、御社へ（　）。」',
    speechText: '明日、御社へ伺います。',
    options: ['いらっしゃいます', '伺います', '召し上がります', 'おっしゃいます'],
    correctIndex: 1,
    explanationId:
      '伺う (ukagau) adalah Kenjougo untuk berkunjung atau bertanya kepada pihak yang dihormati.',
  },
  {
    id: 'kq-4',
    prompt: 'Mempersilakan tamu makan/minum: 「どうぞ、（　）ください。」',
    speechText: 'どうぞ、召し上がってください。',
    options: ['いただいて', '召し上がって', '参って', '存じて'],
    correctIndex: 1,
    explanationId:
      'Tindakan makan/minum tamu memakai Sonkeigo 召し上がる (meshiagaru). いただく dipakai saat kita yang makan.',
  },
  {
    id: 'kq-5',
    prompt: 'Menjawab atasan "Baik, segera saya kerjakan": 「かしこまりました。すぐ（　）。」',
    speechText: 'かしこまりました。すぐいたします。',
    options: ['なさいます', 'いたします', 'くださいます', 'いらっしゃいます'],
    correctIndex: 1,
    explanationId:
      'いたす (itasu) adalah Kenjougo dari する untuk tindakan diri sendiri.',
  },
];
