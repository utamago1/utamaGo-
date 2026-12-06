import type { JlptLevel } from './utamagoContent';
import type {
  FoundationQuizItem,
  ParticleComparisonGroup,
} from './jlptFoundationsData';

export interface TransitivePairEntry {
  id: string;
  meaningId: string;
  intransitive: {
    word: string;
    reading: string;
    exampleJa: string;
    exampleReading: string;
    exampleId: string;
  };
  transitive: {
    word: string;
    reading: string;
    exampleJa: string;
    exampleReading: string;
    exampleId: string;
  };
  tipId: string;
}

export interface PatternCardEntry {
  id: string;
  pattern: string;
  reading: string;
  meaningId: string;
  tag: string;
  usageId: string;
  examples: Array<{
    ja: string;
    reading: string;
    id: string;
  }>;
  cautionId?: string;
}

export interface KeigoPitfallEntry {
  id: string;
  titleId: string;
  wrongJa: string;
  correctJa: string;
  reading: string;
  explanationId: string;
}

// ============================================================
// N4 EXTRA CONTENT (Giving & Receiving + Level-scoped quizzes)
// ============================================================

export const N4_EXTRA_PARTICLE_GROUPS: ParticleComparisonGroup[] = [
  {
    id: 'ageru-kureru-morau',
    pairLabel: 'あげる · くれる · もらう',
    levelTag: 'N4',
    titleId: 'Arah Pemberian: Memberi (あげる) · Diberi (くれる) · Menerima (もらう)',
    titleEn: 'Giving (あげる) · Given to Me (くれる) · Receiving (もらう)',
    items: [
      {
        particle: '〜てあげる / 〜てくれる',
        roleId:
          'あげる = saya/pihak luar memberi ke orang lain. くれる = orang lain memberi ke SAYA (atau keluarga saya).',
        exampleJa: '友達が駅まで送ってくれました。',
        exampleReading: 'Tomodachi ga eki made okutte kuremashita.',
        exampleId: 'Teman mengantarkan saya sampai stasiun.',
      },
      {
        particle: '〜てもらう (に / から)',
        roleId:
          'Subjek adalah penerima (saya menerima bantuan dari orang lain). Pemberi ditandai dengan に atau から.',
        exampleJa: '先輩にレポートを直してもらいました。',
        exampleReading: 'Senpai ni repooto o naoshite moraimashita.',
        exampleId: 'Laporan saya dibantu diperbaiki oleh senior.',
      },
    ],
    memoryTrickId:
      'Trik cepat: Kalau subjeknya "orang lain" dan penerimanya "saya" → くれる. Kalau subjeknya "saya" → もらう!',
  },
];

export const N5_PARTICLE_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n5-pq-1',
    prompt: '図書館（　）本を読みます。',
    subPrompt: 'Saya membaca buku di perpustakaan.',
    speechText: '図書館で本を読みます。',
    options: ['に', 'で', 'を', 'へ'],
    correctIndex: 1,
    explanationId:
      'Membaca (読む) adalah aktivitas di suatu tempat → pakai で.',
  },
  {
    id: 'n5-pq-2',
    prompt: '教室（　）先生がいます。',
    subPrompt: 'Di kelas ada guru.',
    speechText: '教室に先生がいます。',
    options: ['で', 'を', 'に', 'へ'],
    correctIndex: 2,
    explanationId:
      'Keberadaan orang/benda (いる・ある) selalu memakai partikel に.',
  },
  {
    id: 'n5-pq-3',
    prompt: 'わたしは日本の料理（　）好きです。',
    subPrompt: 'Saya suka masakan Jepang.',
    speechText: 'わたしは日本の料理が好きです。',
    options: ['を', 'に', 'が', 'で'],
    correctIndex: 2,
    explanationId:
      'Kata sifat perasaan dan kemampuan (好き・嫌い・上手・わかる) mengambil partikel が.',
  },
  {
    id: 'n5-pq-4',
    prompt: '毎朝、家の前の道（　）走ります。',
    subPrompt: 'Setiap pagi saya berlari menyusuri jalan di depan rumah.',
    speechText: '毎朝、家の前の道を走ります。',
    options: ['を', 'に', 'へ', 'と'],
    correctIndex: 0,
    explanationId:
      'Lintasan gerak seperti berjalan (歩く) dan berlari (走る) memakai を.',
  },
  {
    id: 'n5-pq-5',
    prompt: '来年、日本（　）行きたいです。',
    subPrompt: 'Tahun depan saya ingin pergi ke Jepang.',
    speechText: '来年、日本へ行きたいです。',
    options: ['で', 'を', 'へ', 'が'],
    correctIndex: 2,
    explanationId:
      'Arah tujuan perpindahan (行く・来る・帰る) memakai へ atau に.',
  },
];

export const N4_PARTICLE_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n4-pq-1',
    prompt: '明日（　）この書類を出してください。',
    subPrompt: 'Tolong kumpulkan dokumen ini paling lambat besok.',
    speechText: '明日までにこの書類を出してください。',
    options: ['まで', 'までに', 'から', 'で'],
    correctIndex: 1,
    explanationId:
      'Batas akhir (deadline) selesainya satu tindakan selalu memakai までに.',
  },
  {
    id: 'n4-pq-2',
    prompt: '時間が五分（　）ありません。',
    subPrompt: 'Waktunya cuma tersisa 5 menit.',
    speechText: '時間が五分しかありません。',
    options: ['だけ', 'しか', 'ほど', 'ばかり'],
    correctIndex: 1,
    explanationId:
      'しか wajib berpasangan dengan bentuk negatif (ありません) dengan nuansa "cuma sedikit".',
  },
  {
    id: 'n4-pq-3',
    prompt: '薬を飲んだ（　）、まだ熱が下がりません。',
    subPrompt: 'Padahal sudah minum obat, demamnya belum juga turun.',
    speechText: '薬を飲んだのに、まだ熱が下がりません。',
    options: ['ので', 'から', 'のに', 'ため'],
    correctIndex: 2,
    explanationId:
      'Hasil yang berlawanan dari harapan ("padahal sudah...") memakai のに.',
  },
  {
    id: 'n4-pq-4',
    prompt: '雨が降っている（　）、傘を持っていきましょう。',
    subPrompt: 'Karena sedang hujan, mari bawa payung.',
    speechText: '雨が降っているので、傘を持っていきましょう。',
    options: ['のに', 'ので', 'しか', 'まで'],
    correctIndex: 1,
    explanationId:
      'Sebab-akibat yang logis dan terdengar sopan memakai ので.',
  },
  {
    id: 'n4-pq-5',
    prompt: '友達が誕生日プレゼントを買って（　）。',
    subPrompt: 'Teman membelikan hadiah ulang tahun untuk saya.',
    speechText: '友達が誕生日プレゼントを買ってくれました。',
    options: ['あげました', 'くれました', 'もらいました', 'やりました'],
    correctIndex: 1,
    explanationId:
      'Subjeknya teman (友達が) dan penerimanya saya → wajib memakai くれました.',
  },
];

// ============================================================
// JLPT N3 FOUNDATIONS
// ============================================================

export const N3_TRANSITIVE_PAIRS: TransitivePairEntry[] = [
  {
    id: 'n3-tp-aku',
    meaningId: 'Terbuka vs Membuka',
    intransitive: {
      word: '開く',
      reading: 'あく',
      exampleJa: '自動ドアが開きました。',
      exampleReading: 'Jidou doa ga akimashita.',
      exampleId: 'Pintu otomatis terbuka.',
    },
    transitive: {
      word: '開ける',
      reading: 'あける',
      exampleJa: '暑いので窓を開けました。',
      exampleReading: 'Atsui node mado o akemashita.',
      exampleId: 'Karena panas, saya membuka jendela.',
    },
    tipId: 'Intransitif pakai が (terjadi sendiri), transitif pakai を (ada pelaku yang melakukan).',
  },
  {
    id: 'n3-tp-shimaru',
    meaningId: 'Tertutup vs Menutup',
    intransitive: {
      word: '閉まる',
      reading: 'しまる',
      exampleJa: '電車のドアが閉まります。',
      exampleReading: 'Densha no doa ga shimarimasu.',
      exampleId: 'Pintu kereta akan menutup.',
    },
    transitive: {
      word: '閉める',
      reading: 'しめる',
      exampleJa: '出かける前に鍵を閉めてください。',
      exampleReading: 'Dekakeru mae ni kagi o shimete kudasai.',
      exampleId: 'Tolong kunci pintu sebelum keluar.',
    },
    tipId: 'Pola klasik N3: akhiran 〜ある cenderung intransitif (閉まる・決まる・止まる), 〜える transitif (閉める・決める・止める).',
  },
  {
    id: 'n3-tp-kimaru',
    meaningId: 'Diputuskan / Pasti vs Memutuskan',
    intransitive: {
      word: '決まる',
      reading: 'きまる',
      exampleJa: '来月の出張の日程が決まりました。',
      exampleReading: 'Raigetsu no shucchou no nittei ga kimarimashita.',
      exampleId: 'Jadwal perjalanan dinas bulan depan sudah diputuskan.',
    },
    transitive: {
      word: '決める',
      reading: 'きめる',
      exampleJa: 'みんなで会議の時間を決めました。',
      exampleReading: 'Minna de kaigi no jikan o kimemashita.',
      exampleId: 'Kami semua memutuskan waktu rapat.',
    },
    tipId: '〜ある (決まる) = hasil sudah tetap; 〜える (決める) = aksi memutuskan sesuatu.',
  },
  {
    id: 'n3-tp-kieru',
    meaningId: 'Padam / Hilang vs Mematikan / Menghapus',
    intransitive: {
      word: '消える',
      reading: 'きえる',
      exampleJa: '停電で急に電気が消えました。',
      exampleReading: 'Teiden de kyuu ni denki ga kiemashita.',
      exampleId: 'Karena mati lampu, listrik tiba-tiba padam.',
    },
    transitive: {
      word: '消す',
      reading: 'けす',
      exampleJa: '部屋を出るとき、電気を消してください。',
      exampleReading: 'Heya o deru toki, denki o keshite kudasai.',
      exampleId: 'Saat keluar kamar, tolong matikan lampu.',
    },
    tipId: 'Akhiran 〜す (消す・落とす・直す・壊す) hampir selalu TRANSITIF (pakai を)!',
  },
  {
    id: 'n3-tp-ochiru',
    meaningId: 'Jatuh vs Menjatuhkan',
    intransitive: {
      word: '落ちる',
      reading: 'おちる',
      exampleJa: '机の上からペンが落ちました。',
      exampleReading: 'Tsukue no ue kara pen ga ochimashita.',
      exampleId: 'Pulpen jatuh dari atas meja.',
    },
    transitive: {
      word: '落とす',
      reading: 'おとす',
      exampleJa: '駅で財布を落としてしまいました。',
      exampleReading: 'Eki de saifu o otoshite shimaimashita.',
      exampleId: 'Saya tidak sengaja menjatuhkan dompet di stasiun.',
    },
    tipId: 'Hati-hati di soal Choukai/Dokkai: 財布を落とす (menjatuhkan/kehilangan dompet) selalu transitif.',
  },
  {
    id: 'n3-tp-wareru',
    meaningId: 'Pecah vs Memecahkan',
    intransitive: {
      word: '割れる',
      reading: 'われる',
      exampleJa: '地震でお皿が何枚も割れました。',
      exampleReading: 'Jishin de osara ga nanmai mo waremashita.',
      exampleId: 'Karena gempa, beberapa piring pecah.',
    },
    transitive: {
      word: '割る',
      reading: 'わる',
      exampleJa: 'うっかりコップを割ってしまいました。',
      exampleReading: 'Ukkari koppu o watte shimaimashita.',
      exampleId: 'Saya tidak sengaja memecahkan gelas.',
    },
    tipId: 'Pola balik: 割れる (pecah sendiri) vs 割る (memecahkan), sama seperti 折れる/折る dan 切れる/切る.',
  },
  {
    id: 'n3-tp-narabu',
    meaningId: 'Berbaris / Terjajar vs Menyusun / Menjajarkan',
    intransitive: {
      word: '並ぶ',
      reading: 'ならぶ',
      exampleJa: '店の前に長い列が並んでいます。',
      exampleReading: 'Mise no mae ni nagai retsu ga narande imasu.',
      exampleId: 'Antrean panjang berbaris di depan toko.',
    },
    transitive: {
      word: '並べる',
      reading: 'ならべる',
      exampleJa: '机の上に料理を並べました。',
      exampleReading: 'Tsukue no ue ni ryouri o narabemashita.',
      exampleId: 'Saya menata masakan di atas meja.',
    },
    tipId: 'Kalau menyatakan kondisi hasil yang sudah tertata: 料理が並んでいる (intransitif) vs 料理を並べてある (transitif).',
  },
  {
    id: 'n3-tp-kawaru',
    meaningId: 'Berubah vs Mengubah',
    intransitive: {
      word: '変わる',
      reading: 'かわる',
      exampleJa: '春になって景色が変わりました。',
      exampleReading: 'Haru ni natte keshiki ga kawarimashita.',
      exampleId: 'Memasuki musim semi, pemandangannya berubah.',
    },
    transitive: {
      word: '変える',
      reading: 'かえる',
      exampleJa: '急用ができて予定を変えました。',
      exampleReading: 'Kyuuyou ga dekite yotei o kaemashita.',
      exampleId: 'Karena ada urusan mendadak, saya mengubah jadwal.',
    },
    tipId: 'Ingat pasangan 〜ある / 〜える: 変わる (berubah sendiri) ↔ 変える (sengaja mengubah).',
  },
];

export const N3_VERB_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n3-vq-1',
    prompt: '強い風で窓が急に（　）。',
    subPrompt: 'Karena angin kencang, jendela tiba-tiba terbuka.',
    speechText: '強い風で窓が急に開きました。',
    options: ['開けました', '開きました', '開けてあります', '開けられました'],
    correctIndex: 1,
    explanationId:
      'Ada partikel が (窓が) dan kejadian berlangsung karena angin (tanpa pelaku sengaja) → intransitif 開きました.',
  },
  {
    id: 'n3-vq-2',
    prompt: '部屋を出るとき、エアコンを（　）ください。',
    subPrompt: 'Saat keluar kamar, tolong matikan AC.',
    speechText: '部屋を出るとき、エアコンを消してください。',
    options: ['消えて', '消して', '消されて', '消させて'],
    correctIndex: 1,
    explanationId:
      'Objek ditandai を (エアコンを) dengan tindakan mematikan → transitif 消す → 消してください.',
  },
  {
    id: 'n3-vq-3',
    prompt: 'やっと来週の面接の日程が（　）。',
    subPrompt: 'Akhirnya jadwal wawancara minggu depan sudah ditetapkan.',
    speechText: 'やっと来週の面接の日程が決まりました。',
    options: ['決めました', '決まりました', '決めています', '決めさせます'],
    correctIndex: 1,
    explanationId:
      'Subjek 日程が menggunakan intransitif 決まる → 決まりました (sudah diputuskan/pasti).',
  },
  {
    id: 'n3-vq-4',
    prompt: '帰る途中でスマホを（　）しまいました。',
    subPrompt: 'Di tengah perjalanan pulang saya tidak sengaja menjatuhkan HP.',
    speechText: '帰る途中でスマホを落としてしまいました。',
    options: ['落ちて', '落として', '落ちられて', '落とされて'],
    correctIndex: 1,
    explanationId:
      'Ada objek スマホを → pakai transitif 落とす → 落としてしまいました.',
  },
  {
    id: 'n3-vq-5',
    prompt: '子どものころ、母によく野菜を（　）。',
    subPrompt: 'Waktu kecil saya sering dipaksa makan sayur oleh ibu.',
    speechText: '子どものころ、母によく野菜を食べさせられました。',
    options: ['食べました', '食べさせました', '食べさせられました', '食べられました'],
    correctIndex: 2,
    explanationId:
      'Bentuk Kausatif-Pasif (使役受身 · dipaksa/disuruh melakukan) untuk Grup 2 食べる adalah 食べさせられる.',
  },
  {
    id: 'n3-vq-6',
    prompt: '電車の中で隣の人に足を（　）。',
    subPrompt: 'Di dalam kereta kaki saya terinjak oleh orang di sebelah.',
    speechText: '電車の中で隣の人に足を踏まれました。',
    options: ['踏みました', '踏まれました', '踏ませました', '踏めました'],
    correctIndex: 1,
    explanationId:
      'Pasif ketidaknyamanan (迷惑の受身): 踏む (menginjak) → 踏まれました (terinjak/dirugikan).',
  },
];

export const N3_PARTICLE_GROUPS: ParticleComparisonGroup[] = [
  {
    id: 'n3-nitsuite-nitaishite',
    pairLabel: 'について vs に対して',
    levelTag: 'N3',
    titleId: 'Topik Pembahasan (について) vs Sasaran Sikap / Kontras (に対して)',
    titleEn: 'About Topic (について) vs Toward Target / Contrast (に対して)',
    items: [
      {
        particle: '〜について',
        roleId: 'Menunjukkan topik yang dibicarakan, diteliti, atau dipikirkan ("mengenai / tentang").',
        exampleJa: '日本の文化について調べています。',
        exampleReading: 'Nihon no bunka ni tsuite shirabete imasu.',
        exampleId: 'Saya sedang meneliti tentang budaya Jepang.',
      },
      {
        particle: '〜に対して',
        roleId: 'Menunjukkan target sikap/tindakan ("terhadap") atau perbandingan kontras ("sedangkan").',
        exampleJa: 'お客様に対して丁寧な言葉を使います。',
        exampleReading: 'Okyakusama ni taishite teinei na kotoba o tsukaimasu.',
        exampleId: 'Menggunakan bahasa sopan terhadap pelanggan.',
      },
    ],
    memoryTrickId:
      'Trik N3: Bicara/tulis/teliti tentang topik → について. Sikap terhadap orang/masalah atau kontras A vs B → に対して.',
  },
  {
    id: 'n3-niyotte-nitotte',
    pairLabel: 'によって vs にとって',
    levelTag: 'N3',
    titleId: 'Tergantung / Sebab / Cara (によって) vs Bagi Sudut Pandang (にとって)',
    titleEn: 'Depending on / By (によって) vs For / To Someone (にとって)',
    items: [
      {
        particle: '〜によって',
        roleId: 'Berarti "tergantung pada...", "oleh (pencipta)", atau "karena/melalui cara...".',
        exampleJa: '国によって習慣が違います。',
        exampleReading: 'Kuni ni yotte shuukan ga chigaimasu.',
        exampleId: 'Kebiasaan berbeda tergantung negaranya.',
      },
      {
        particle: '〜にとって',
        roleId: 'Menyatakan penilaian dari sudut pandang seseorang/pihak ("bagi saya / bagi pelajar").',
        exampleJa: '私にとって家族が一番大切です。',
        exampleReading: 'Watashi ni totte kazoku ga ichiban taisetsu desu.',
        exampleId: 'Bagi saya, keluarga adalah yang paling berharga.',
      },
    ],
    memoryTrickId:
      'Setelah にとって hampir selalu diikuti kata penilaian (大切・必要・難しい・うれしい). Kalau "berbeda tergantung..." selalu によって!',
  },
  {
    id: 'n3-okagede-seide',
    pairLabel: 'おかげで vs せいで',
    levelTag: 'N3',
    titleId: 'Berkat Hal Baik (おかげで) vs Gara-Gara Hal Buruk (せいで)',
    titleEn: 'Thanks to (おかげで) vs Because of / Fault of (せいで)',
    items: [
      {
        particle: '〜おかげで',
        roleId: 'Sebab yang membawa hasil POSITIF (rasa syukur/terima kasih).',
        exampleJa: '先生のおかげでN3に合格できました。',
        exampleReading: 'Sensei no okage de N3 ni goukaku dekimashita.',
        exampleId: 'Berkat guru, saya bisa lulus N3.',
      },
      {
        particle: '〜せいで',
        roleId: 'Sebab yang membawa hasil NEGATIF (menyalahkan situasi/kesalahan).',
        exampleJa: '寝坊したせいで電車に乗り遅れました。',
        exampleReading: 'Nebou shita sei de densha ni noriokuremashita.',
        exampleId: 'Gara-gara kesiangan, saya ketinggalan kereta.',
      },
    ],
    memoryTrickId:
      'Cek ujung kalimatnya: hasil senang/berhasil → おかげで. Hasil rugi/gagal/kesal → せいで.',
  },
  {
    id: 'n3-bakari-hodo',
    pairLabel: 'ばかり vs ほど',
    levelTag: 'N3',
    titleId: 'Melulu / Baru Saja (ばかり) vs Sebanding / Sampai Tingkat (ほど)',
    titleEn: 'Nothing But / Just (ばかり) vs To the Extent of (ほど)',
    items: [
      {
        particle: '〜ばかり',
        roleId: 'Menunjukkan melakukan satu hal terus-menerus (sering bernuansa menegur) atau baru saja terjadi (〜たばかり).',
        exampleJa: '弟はゲームばかりしています。',
        exampleReading: 'Otouto wa geemu bakari shite imasu.',
        exampleId: 'Adik laki-laki main game melulu.',
      },
      {
        particle: '〜ほど',
        roleId: 'Menyatakan tingkat/kadar ("sampai-sampai...") atau perbandingan ("tidak se-...").',
        exampleJa: '涙が出るほど笑いました。',
        exampleReading: 'Namida ga deru hodo waraimashita.',
        exampleId: 'Saya tertawa sampai keluar air mata.',
      },
    ],
    memoryTrickId:
      'Pola penting N3: AはBほど〜ない = "A tidak se-... B" (mis. 今日は昨日ほど寒くない).',
  },
  {
    id: 'n3-noni-kuseni',
    pairLabel: 'のに vs くせに',
    levelTag: 'N3',
    titleId: 'Padahal Netral (のに) vs Padahal Mengkritik (くせに)',
    titleEn: 'Even Though (のに) vs Critical Despite (くせに)',
    items: [
      {
        particle: '〜のに',
        roleId: 'Kontras umum ("padahal..."); bisa untuk diri sendiri, orang lain, maupun benda/cuaca.',
        exampleJa: '春になったのに、まだ寒いですね。',
        exampleReading: 'Haru ni natta noni, mada samui desu ne.',
        exampleId: 'Padahal sudah musim semi, masih dingin ya.',
      },
      {
        particle: '〜くせに',
        roleId: 'Kontras bernuansa KESAL / MENYINDIR orang lain (bukan untuk cuaca/benda mati).',
        exampleJa: '知らないくせに、何でも知っているふりをする。',
        exampleReading: 'Shiranai kuse ni, nandemo shitte iru furi o suru.',
        exampleId: 'Padahal tidak tahu, pura-pura tahu segalanya.',
      },
    ],
    memoryTrickId:
      'Jangan pakai くせに untuk atasan atau cuaca! くせに khusus untuk mengkritik perilaku manusia.',
  },
];

export const N3_PARTICLE_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n3-pq-1',
    prompt: '留学生（　）、敬語はとても難しいと感じる人が多い。',
    subPrompt: 'Bagi pelajar asing, banyak yang merasa Keigo sangat sulit.',
    speechText: '留学生にとって、敬語はとても難しいと感じる人が多い。',
    options: ['によって', 'にとって', 'について', 'に対して'],
    correctIndex: 1,
    explanationId:
      'Diikuti kata penilaian 難しい dari sudut pandang 留学生 → pakai にとって.',
  },
  {
    id: 'n3-pq-2',
    prompt: '人（　）考え方が違うのは当然だ。',
    subPrompt: 'Wajar jika cara berpikir berbeda tergantung orangnya.',
    speechText: '人によって考え方が違うのは当然だ。',
    options: ['にとって', 'によって', 'について', 'おかげで'],
    correctIndex: 1,
    explanationId:
      'Menyatakan variasi/perbedaan tergantung subjek → pakai によって.',
  },
  {
    id: 'n3-pq-3',
    prompt: '台風が来た（　）、楽しみにしていた旅行が中止になった。',
    subPrompt: 'Gara-gara topan datang, perjalanan yang ditunggu-tunggu dibatalkan.',
    speechText: '台風が来たせいで、楽しみにしていた旅行が中止になった。',
    options: ['おかげで', 'せいで', 'ほど', 'ばかり'],
    correctIndex: 1,
    explanationId:
      'Hasilnya buruk (旅行が中止になった) → wajib memakai せいで.',
  },
  {
    id: 'n3-pq-4',
    prompt: '部長の質問（　）、はっきり答えることができた。',
    subPrompt: 'Terhadap pertanyaan kepala divisi, saya bisa menjawab dengan jelas.',
    speechText: '部長の質問に対して、はっきり答えることができた。',
    options: ['に対して', 'にとって', 'せいで', 'くせに'],
    correctIndex: 0,
    explanationId:
      'Menjawab tertuju pada satu sasaran (質問) → pakai に対して.',
  },
  {
    id: 'n3-pq-5',
    prompt: '昨日は歩けない（　）疲れてしまった。',
    subPrompt: 'Kemarin saya lelah sampai-sampai tidak bisa berjalan.',
    speechText: '昨日は歩けないほど疲れてしまった。',
    options: ['ばかり', 'ほど', 'くせに', 'について'],
    correctIndex: 1,
    explanationId:
      'Menyatakan kadar/tingkat kelelahan ("sampai tidak bisa berjalan") → ほど.',
  },
  {
    id: 'n3-pq-6',
    prompt: '彼は自分では何もしない（　）、文句ばかり言う。',
    subPrompt: 'Padahal dia sendiri tidak melakukan apa-apa, kerjanya mengeluh melulu.',
    speechText: '彼は自分では何もしないくせに、文句ばかり言う。',
    options: ['おかげで', 'によって', 'くせに', 'について'],
    correctIndex: 2,
    explanationId:
      'Kalimat bernuansa kesal/menyindir perilaku seseorang → くせに.',
  },
];

export const N3_KEIGO_PITFALLS: KeigoPitfallEntry[] = [
  {
    id: 'n3-kp-1',
    titleId: 'Jebakan Keigo Ganda pada いらっしゃる / おっしゃる',
    wrongJa: '× 社長がおっしゃられました',
    correctJa: '○ 社長がおっしゃいました',
    reading: 'Shachou ga osshaimashita.',
    explanationId:
      'おっしゃる sudah merupakan Sonkeigo. Menambah 〜られる lagi menjadi 二重敬語 (Keigo ganda) yang keliru di ujian.',
  },
  {
    id: 'n3-kp-2',
    titleId: 'Jebakan ご覧になる + られる',
    wrongJa: '× 資料をご覧になられましたか',
    correctJa: '○ 資料をご覧になりましたか',
    reading: 'Shiryou o goran ni narimashita ka.',
    explanationId:
      'ご覧になる sudah bentuk hormat penuh, cukup ubah なる → なりました.',
  },
  {
    id: 'n3-kp-3',
    titleId: 'Pola Meminta Bantuan dengan Sopan (お/ご〜いただく)',
    wrongJa: '× メールを読んでください (terlalu datar untuk klien)',
    correctJa: '○ メールをご確認いただけますか',
    reading: 'Meeru o gokakunin itadakemasu ka.',
    explanationId:
      'Untuk klien atau atasan, ganti 〜てください dengan お/ご〜いただけますか ("maukah Anda berkenan...").',
  },
  {
    id: 'n3-kp-4',
    titleId: 'Izin Sopan di Kantor (〜させていただく)',
    wrongJa: '× 今日は早く帰ります (kurang halus saat izin)',
    correctJa: '○ 本日は早退させていただきます',
    reading: 'Honjitsu wa soutai sasete itadakimasu.',
    explanationId:
      '〜させていただく dipakai saat melakukan tindakan atas izin/pengertian atasan atau rekan kerja.',
  },
  {
    id: 'n3-kp-5',
    titleId: 'Jangan Pakai お/ご pada Kata Kerja Diri Sendiri secara Keliru',
    wrongJa: '× 明日、私がお伺いになられます',
    correctJa: '○ 明日、私が伺います / お伺いいたします',
    reading: 'Ashita, watashi ga ukagaimasu.',
    explanationId:
      'お〜になる adalah Sonkeigo (untuk lawan bicara), sedangkan 伺う adalah Kenjougo (untuk diri sendiri). Jangan dicampur!',
  },
];

export const N3_KEIGO_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n3-kq-1',
    prompt: 'Bentuk Keigo yang BENAR (bukan Keigo ganda) saat atasan berkata adalah...',
    speechText: '部長がおっしゃいました。',
    options: [
      '部長がおっしゃられました',
      '部長がおっしゃいました',
      '部長が申されました',
      '部長が申し上げました',
    ],
    correctIndex: 1,
    explanationId:
      'おっしゃる sudah Sonkeigo penuh; bentuk sopannya langsung おっしゃいました.',
  },
  {
    id: 'n3-kq-2',
    prompt: 'Meminta klien mengecek jadwal dengan sangat sopan: 「日程を（　）でしょうか。」',
    speechText: '日程をご確認いただけますでしょうか。',
    options: [
      '確認してくれます',
      'ご確認いただけます',
      'ご確認します',
      '確認いたします',
    ],
    correctIndex: 1,
    explanationId:
      'ご + kata benda Suru + いただけますでしょうか adalah pola standar meminta kesediaan pihak yang dihormati.',
  },
  {
    id: 'n3-kq-3',
    prompt: 'Mengabari klien bahwa kita sedang menunggu kedatangannya: 「ロビーでお待ち（　）。」',
    speechText: 'ロビーでお待ちしております。',
    options: ['なさっています', 'しております', 'いらっしゃいます', 'くださっています'],
    correctIndex: 1,
    explanationId:
      'お〜しております adalah Kenjougo dari 〜ています untuk tindakan diri sendiri/staf kita.',
  },
  {
    id: 'n3-kq-4',
    prompt: 'Memulai presentasi di depan tamu perusahaan: 「それでは、説明を（　）。」',
    speechText: 'それでは、説明を始めさせていただきます。',
    options: [
      '始めさせていただきます',
      '始められます',
      'お始めになります',
      '始めてくださいます',
    ],
    correctIndex: 0,
    explanationId:
      '〜させていただきます menyatakan "izinkan saya memulai..." dengan hormat kepada audiens.',
  },
  {
    id: 'n3-kq-5',
    prompt: 'Mengucapkan terima kasih yang sangat sopan di email kerja: 「心よりお礼（　）。」',
    speechText: '心よりお礼申し上げます。',
    options: ['おっしゃいます', '申し上げます', 'いらっしゃいます', '召し上がります'],
    correctIndex: 1,
    explanationId:
      'お礼申し上げます (orei moushiagemasu) adalah ungkapan Kenjougo tingkat tinggi untuk menyampaikan terima kasih.',
  },
];

// ============================================================
// JLPT N2 FOUNDATIONS
// ============================================================

export const N2_COMPOUND_VERBS: PatternCardEntry[] = [
  {
    id: 'n2-cv-dasu',
    pattern: 'Vます + 出す',
    reading: '〜だす',
    meaningId: 'Tiba-tiba mulai / Mengeluarkan',
    tag: '複合動詞',
    usageId: 'Menyatakan aksi yang muncul mendadak (hujan tiba-tiba turun, tiba-tiba tertawa) atau mengeluarkan sesuatu.',
    examples: [
      {
        ja: '急に雨が降り出した。',
        reading: 'Kyuu ni ame ga furidashita.',
        id: 'Tiba-tiba hujan mulai turun.',
      },
      {
        ja: '昔のアルバムを取り出した。',
        reading: 'Mukashi no arubamu o toridashita.',
        id: 'Mengeluarkan album foto lama.',
      },
    ],
  },
  {
    id: 'n2-cv-kiru',
    pattern: 'Vます + 切る',
    reading: '〜きる',
    meaningId: 'Sampai habis / tuntas sepenuhnya',
    tag: '複合動詞',
    usageId: 'Menunjukkan penyelesaian total sampai akhir, atau bentuk negatif 〜きれない ("tidak sanggup menghabiskan").',
    examples: [
      {
        ja: 'マラソンを最後まで走り切った。',
        reading: 'Marason o saigo made hashirikitta.',
        id: 'Berhasil berlari maraton tuntas sampai garis akhir.',
      },
      {
        ja: '量が多すぎて食べきれない。',
        reading: 'Ryou ga oosugite tabekirenai.',
        id: 'Porsinya terlalu banyak sampai tidak sanggup dihabiskan.',
      },
    ],
  },
  {
    id: 'n2-cv-nuku',
    pattern: 'Vます + 抜く',
    reading: '〜ぬく',
    meaningId: 'Bertahan / berjuang sampai tuntas',
    tag: '複合動詞',
    usageId: 'Mirip 〜切る, tetapi menekankan usaha keras atau kesulitan berat yang berhasil dilalui hingga akhir.',
    examples: [
      {
        ja: '悩み抜いた末に転職を決めた。',
        reading: 'Nayaminuita sue ni tenshoku o kimeta.',
        id: 'Setelah memikirkan keras-keras, saya memutuskan pindah kerja.',
      },
    ],
  },
  {
    id: 'n2-cv-kakeru',
    pattern: 'Vます + かける',
    reading: '〜かける',
    meaningId: 'Baru mulai setengah jalan / Hampir terjadi',
    tag: '複合動詞',
    usageId: 'Sesuatu baru dikerjakan sebagian (読みかけの本 = buku yang baru dibaca separuh) atau nyaris terjadi.',
    examples: [
      {
        ja: '言いかけた言葉を飲み込んだ。',
        reading: 'Iikaketa kotoba o nomikonda.',
        id: 'Menelan kembali kata-kata yang hampir terucap.',
      },
    ],
  },
  {
    id: 'n2-cv-naosu',
    pattern: 'Vます + 直す',
    reading: '〜なおす',
    meaningId: 'Mengulang kembali agar lebih baik',
    tag: '複合動詞',
    usageId: 'Melakukan ulang dari awal untuk memperbaiki kesalahan atau hasil yang kurang memuaskan.',
    examples: [
      {
        ja: '契約書をもう一度読み直した。',
        reading: 'Keiyakusho o mou ichido yominaoshita.',
        id: 'Membaca ulang surat kontrak sekali lagi dengan teliti.',
      },
    ],
  },
  {
    id: 'n2-cv-au',
    pattern: 'Vます + 合う',
    reading: '〜あう',
    meaningId: 'Saling melakukan bersama',
    tag: '複合動詞',
    usageId: 'Aksi timbal balik antara dua pihak atau lebih (話し合う, 助け合う, 認め合う).',
    examples: [
      {
        ja: 'チームで解決策を話し合った。',
        reading: 'Chiimu de kaiketsusaku o hanashiatta.',
        id: 'Berdiskusi bersama tim untuk mencari solusi.',
      },
    ],
  },
  {
    id: 'n2-cv-komu',
    pattern: 'Vます + 込む',
    reading: '〜こむ',
    meaningId: 'Masuk ke dalam / Semakin mendalam',
    tag: '複合動詞',
    usageId: 'Gerakan masuk (飛び込む) atau kondisi yang berlangsung lama/mendalam (話し込む, 考え込む).',
    examples: [
      {
        ja: '彼女は深刻な顔で考え込んでいる。',
        reading: 'Kanojo wa shinkoku na kao de kangaekonde iru.',
        id: 'Dia sedang tenggelam dalam pikiran dengan wajah serius.',
      },
    ],
  },
  {
    id: 'n2-cv-ageru',
    pattern: 'Vます + 上げる',
    reading: '〜あげる',
    meaningId: 'Menyelesaikan karya hingga rampung / Ke atas',
    tag: '複合動詞',
    usageId: 'Menunjukkan proyek atau masakan selesai dibuat dengan baik (書き上げる, 作り上げる, 仕上げる).',
    examples: [
      {
        ja: '徹夜で企画書を書き上げた。',
        reading: 'Tetsuya de kikakusho o kakiageta.',
        id: 'Menyelesaikan penulisan proposal dengan begadang.',
      },
    ],
  },
];

export const N2_COMPOUND_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n2-cvq-1',
    prompt: '料理が多すぎて、一人ではとても食べ（　）。',
    subPrompt: 'Masakannya terlalu banyak, sendirian sama sekali tidak sanggup menghabiskan.',
    speechText: '料理が多すぎて、一人ではとても食べきれない。',
    options: ['きれない', 'だせない', 'なおせない', 'あえない'],
    correctIndex: 0,
    explanationId:
      '〜きれない (bentuk negatif potensial dari 〜切る) berarti tidak sanggup menyelesaikan sampai habis.',
  },
  {
    id: 'n2-cvq-2',
    prompt: '誤字が見つかったので、資料を最初から作り（　）。',
    subPrompt: 'Karena ditemukan salah ketik, saya membuat ulang materinya dari awal.',
    speechText: '誤字が見つかったので、資料を最初から作り直した。',
    options: ['出した', '直した', 'かけた', '込んだ'],
    correctIndex: 1,
    explanationId:
      '〜直す dipakai saat mengulang kembali suatu tindakan agar lebih benar/rapi.',
  },
  {
    id: 'n2-cvq-3',
    prompt: '空が暗くなったと思ったら、急に大雨が降り（　）。',
    subPrompt: 'Baru saja merasa langit gelap, tiba-tiba hujan deras mulai turun.',
    speechText: '空が暗くなったと思ったら、急に大雨が降り出した。',
    options: ['切った', '抜いた', '出した', '上げた'],
    correctIndex: 2,
    explanationId:
      '〜出す menunjukkan awal kejadian yang mendadak (降り出す = tiba-tiba mulai turun hujan).',
  },
  {
    id: 'n2-cvq-4',
    prompt: '机の上に読み（　）の小説が置いてある。',
    subPrompt: 'Di atas meja tergeletak novel yang baru dibaca setengah jalan.',
    speechText: '机の上に読みかけの小説が置いてある。',
    options: ['かけ', 'きり', 'ぬき', 'あい'],
    correctIndex: 0,
    explanationId:
      'Vます + かけの + Kata Benda berarti sesuatu yang baru dikerjakan separuh/belum selesai.',
  },
  {
    id: 'n2-cvq-5',
    prompt: 'どんなに苦しくても、最後までやり（　）たい。',
    subPrompt: 'Betapapun beratnya, saya ingin menuntaskannya sampai akhir.',
    speechText: 'どんなに苦しくても、最後までやり抜きたい。',
    options: ['かけ', '抜き', '合い', '直し'],
    correctIndex: 1,
    explanationId:
      '〜抜く menekankan bertahan melewati kesulitan hingga tuntas (やり抜く).',
  },
  {
    id: 'n2-cvq-6',
    prompt: '困ったときは、お互いに助け（　）ことが大切だ。',
    subPrompt: 'Saat kesulitan, penting untuk saling membantu satu sama lain.',
    speechText: '困ったときは、お互いに助け合うことが大切だ。',
    options: ['合う', '込む', '出す', '切る'],
    correctIndex: 0,
    explanationId:
      'Ada kata お互いに (saling) → berpasangan alami dengan 〜合う (助け合う).',
  },
];

export const N2_CONNECTOR_GROUPS: ParticleComparisonGroup[] = [
  {
    id: 'n2-tsurete-tomonatte',
    pairLabel: 'につれて · にしたがって · に伴って',
    levelTag: 'N2',
    titleId: 'Seiring Perubahan Satu Arah (につれて) vs Skala Besar Formal (に伴って)',
    titleEn: 'As X Changes (につれて) vs Accompanying Formal Change (に伴って)',
    items: [
      {
        particle: '〜につれて / 〜にしたがって',
        roleId: 'Saat A berubah secara bertahap (waktu, usia, ketinggian), B ikut berubah searah.',
        exampleJa: '年を取るにつれて、体力が落ちてきた。',
        exampleReading: 'Toshi o toru ni tsurete, tairyoku ga ochite kita.',
        exampleId: 'Seiring bertambahnya usia, stamina ikut menurun.',
      },
      {
        particle: '〜に伴って (にともなって)',
        roleId: 'Lebih formal/tertulis; perubahan sosial, ekonomi, atau kebijakan yang diikuti dampak lain.',
        exampleJa: '人口の減少に伴って、空き家が増えている。',
        exampleReading: 'Jinkou no genshou ni tomonatte, akiya ga fuete iru.',
        exampleId: 'Seiring penurunan populasi, rumah kosong semakin bertambah.',
      },
    ],
    memoryTrickId:
      'Trik N2: Semuanya bermakna "seiring...", tetapi につれて khusus perubahan alami satu arah; に伴って dipakai di berita/ekonomi.',
  },
  {
    id: 'n2-megutte-tsujite',
    pairLabel: 'をめぐって vs を通じて vs をもとに',
    levelTag: 'N2',
    titleId: 'Diperebutkan (をめぐって) · Melalui (を通じて) · Berdasarkan (をもとに)',
    titleEn: 'Concerning Dispute (をめぐって) · Through (を通じて) · Based on (をもとに)',
    items: [
      {
        particle: '〜をめぐって',
        roleId: 'Menunjukkan satu isu sentral yang memicu perdebatan, konflik, atau berbagai pendapat.',
        exampleJa: '新しい法案をめぐって議論が続いている。',
        exampleReading: 'Atarashii houan o megutte giron ga tsuzuite iru.',
        exampleId: 'Perdebatan terus berlangsung seputar rancangan undang-undang baru.',
      },
      {
        particle: '〜を通じて / 〜をもとに',
        roleId: 'を通じて = melalui perantara / sepanjang periode. をもとに = dijadikan bahan dasar karya/rencana.',
        exampleJa: 'アンケート結果をもとに計画を見直した。',
        exampleReading: 'Ankeeto kekka o moto ni keikaku o minaoshita.',
        exampleId: 'Meninjau ulang rencana berdasarkan hasil survei.',
      },
    ],
    memoryTrickId:
      'Kalau ada kata 議論・対立・争い (debat/konflik) → pasti をめぐって!',
  },
  {
    id: 'n2-wake-trio',
    pairLabel: 'わけがない vs わけではない vs わけにはいかない',
    levelTag: 'N2',
    titleId: 'Trio わけ Paling Menjebak di JLPT N2',
    titleEn: 'The Most Confused わけ Patterns in JLPT N2',
    items: [
      {
        particle: '〜わけがない / 〜わけではない',
        roleId: 'わけがない = mustahil ("tidak mungkin!"). わけではない = penyangkalan parsial ("bukan berarti...").',
        exampleJa: '甘いものが嫌いなわけではないが、今は控えている。',
        exampleReading: 'Amai mono ga kirai na wake dewa nai ga, ima wa hikaete iru.',
        exampleId: 'Bukan berarti saya benci makanan manis, cuma sedang mengurangi.',
      },
      {
        particle: '〜わけにはいかない',
        roleId: 'Tidak bisa dilakukan karena tanggung jawab sosial, moral, atau situasi ("tidak mungkin tega/boleh...").',
        exampleJa: '大事な会議があるので、休むわけにはいかない。',
        exampleReading: 'Daiji na kaigi ga aru node, yasumu wake ni wa ikanai.',
        exampleId: 'Karena ada rapat penting, saya tidak mungkin absen.',
      },
    ],
    memoryTrickId:
      'Bedakan cepat: わけがない (mustahil logika) · わけではない (bukan berarti 100%) · わけにはいかない (terikat tanggung jawab).',
  },
  {
    id: 'n2-nimokakawarazu-monono',
    pairLabel: 'にもかかわらず vs ものの',
    levelTag: 'N2',
    titleId: 'Meskipun Keras / Formal (にもかかわらず) vs Walau Begitu (ものの)',
    titleEn: 'Despite Formal (にもかかわらず) vs Although Soft (ものの)',
    items: [
      {
        particle: '〜にもかかわらず',
        roleId: 'Versi formal dari のに ("meskipun demikian..."), sering muncul di berita & pengumuman.',
        exampleJa: '悪天候にもかかわらず、大勢の人が集まった。',
        exampleReading: 'Akutenkou ni mo kakawarazu, oozei no hito ga atsumatta.',
        exampleId: 'Meskipun cuaca buruk, banyak sekali orang berkumpul.',
      },
      {
        particle: '〜ものの',
        roleId: 'Mengakui kenyataan di depan, lalu memberi fakta kurang memuaskan di belakang ("memang sudah..., tapi...").',
        exampleJa: '資格は取ったものの、まだ活かす機会がない。',
        exampleReading: 'Shikaku wa totta monono, mada ikasu kikai ga nai.',
        exampleId: 'Memang sudah ambil sertifikat, tapi belum ada kesempatan memakainya.',
      },
    ],
    memoryTrickId:
      'にもかかわらず bisa langsung menempel pada kata benda (雨にもかかわらず); ものの menempel pada bentuk biasa kalimat.',
  },
];

export const N2_CONNECTOR_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n2-cq-1',
    prompt: '駅前の再開発（　）、周辺には高層ビルが建ち並んだ。',
    subPrompt: 'Seiring pembangunan ulang depan stasiun, gedung pencakar langit berjajar di sekitarnya.',
    speechText: '駅前の再開発に伴って、周辺には高層ビルが建ち並んだ。',
    options: ['に伴って', 'をめぐって', 'にもかかわらず', 'わけではない'],
    correctIndex: 0,
    explanationId:
      'Perubahan berskala besar (再開発) yang diikuti dampak di sekitarnya → に伴って.',
  },
  {
    id: 'n2-cq-2',
    prompt: '予算の使い方（　）、委員会で激しい議論が交わされた。',
    subPrompt: 'Seputar penggunaan anggaran, terjadi perdebatan sengit di komite.',
    speechText: '予算の使い方をめぐって、委員会で激しい議論が交わされた。',
    options: ['を通じて', 'をもとに', 'をめぐって', 'につれて'],
    correctIndex: 2,
    explanationId:
      'Ada kata 激しい議論 (perdebatan sengit) tentang satu pokok isu → をめぐって.',
  },
  {
    id: 'n2-cq-3',
    prompt: '明日はプレゼンの担当なので、風邪でも休む（　）。',
    subPrompt: 'Karena besok saya penanggung jawab presentasi, walau flu saya tidak bisa absen.',
    speechText: '明日はプレゼンの担当なので、風邪でも休むわけにはいかない。',
    options: ['わけがない', 'わけではない', 'わけにはいかない', 'わけだ'],
    correctIndex: 2,
    explanationId:
      'Terikat tanggung jawab kerja (プレゼンの担当) sehingga tidak bisa absen → わけにはいかない.',
  },
  {
    id: 'n2-cq-4',
    prompt: '実話（　）作られたこの映画は、多くの人に感動を与えた。',
    subPrompt: 'Film yang dibuat berdasarkan kisah nyata ini menyentuh banyak orang.',
    speechText: '実話をもとに作られたこの映画は、多くの人に感動を与えた。',
    options: ['をもとに', 'をめぐって', 'にもかかわらず', 'ものの'],
    correctIndex: 0,
    explanationId:
      'Dijadikan bahan dasar pembuatan film/buku → をもとに.',
  },
  {
    id: 'n2-cq-5',
    prompt: '運動が嫌いな（　）が、忙しくてジムに通えない。',
    subPrompt: 'Bukan berarti saya benci olahraga, tetapi sibuk sehingga tak sempat ke gym.',
    speechText: '運動が嫌いなわけではないが、忙しくてジムに通えない。',
    options: ['わけがない', 'わけではない', 'わけにはいかない', 'ばかりだ'],
    correctIndex: 1,
    explanationId:
      'Penyangkalan parsial ("bukan berarti...") → わけではない.',
  },
  {
    id: 'n2-cq-6',
    prompt: '高いパソコンを買った（　）、メールくらいしか使っていない。',
    subPrompt: 'Memang sudah beli komputer mahal, tapi cuma dipakai untuk email saja.',
    speechText: '高いパソコンを買ったものの、メールくらいしか使っていない。',
    options: ['に伴って', 'をもとに', 'ものの', 'を通じて'],
    correctIndex: 2,
    explanationId:
      'Mengakui fakta awal lalu membandingkan dengan kenyataan kurang optimal → ものの.',
  },
];

export const N2_WRITTEN_PATTERNS: PatternCardEntry[] = [
  {
    id: 'n2-wp-zuni',
    pattern: '〜ず / 〜ずに',
    reading: '〜ず・〜ずに',
    meaningId: 'Tanpa melakukan... (bentuk tulis dari 〜ないで)',
    tag: 'Bahasa Tulis',
    usageId: 'Dibentuk dari akar ない形 + ず (khusus する → せず). Sangat umum di artikel, pengumuman, dan esai.',
    examples: [
      {
        ja: '朝食を食べずに家を出た。',
        reading: 'Choushoku o tabezu ni ie o deta.',
        id: 'Keluar rumah tanpa sarapan.',
      },
      {
        ja: '諦めず、最後まで挑戦したい。',
        reading: 'Akiramezu, saigo made chousen shitai.',
        id: 'Ingin terus menantang sampai akhir tanpa menyerah.',
      },
    ],
  },
  {
    id: 'n2-wp-kaneru',
    pattern: 'Vます + かねる',
    reading: '〜かねる',
    meaningId: 'Berat hati / tidak dapat memenuhi (penolakan sopan)',
    tag: 'Bisnis N2',
    usageId: 'Dipakai untuk menolak permintaan secara halus di lingkungan kerja, layanan pelanggan, dan email.',
    examples: [
      {
        ja: 'そのご要望にはお応えしかねます。',
        reading: 'Sono goyoubou ni wa okotae shikanemasu.',
        id: 'Mohon maaf, kami tidak dapat memenuhi permintaan tersebut.',
      },
    ],
  },
  {
    id: 'n2-wp-zaru',
    pattern: 'Vない + ざるを得ない',
    reading: '〜ざるをえない',
    meaningId: 'Terpaksa harus... (tidak ada pilihan lain)',
    tag: 'Formal',
    usageId: 'Khusus する → せざるを得ない. Dipakai ketika situasi memaksa mengambil keputusan yang berat.',
    examples: [
      {
        ja: '赤字が続いたため、閉店せざるを得なくなった。',
        reading: 'Akaji ga tsuzuita tame, heiten sezaru o enakunatta.',
        id: 'Karena terus merugi, terpaksa harus menutup toko.',
      },
    ],
  },
  {
    id: 'n2-wp-gachi',
    pattern: 'N / Vます + がち',
    reading: '〜がち',
    meaningId: 'Cenderung / mudah terkena (nuansa negatif)',
    tag: 'Nuansa N2',
    usageId: 'Menunjukkan kecenderungan yang kurang diharapkan (忘れがち, 病気がち, 遅れがち).',
    examples: [
      {
        ja: '一人暮らしは野菜が不足しがちだ。',
        reading: 'Hitorigurashi wa yasai ga fusoku shigachi da.',
        id: 'Tinggal sendiri cenderung mudah kekurangan sayur.',
      },
    ],
  },
  {
    id: 'n2-wp-ppoi',
    pattern: 'N / Vます + っぽい',
    reading: '〜っぽい',
    meaningId: 'Terlihat seperti / mudah bersifat... (lisan–semi formal)',
    tag: 'Nuansa N2',
    usageId: 'Menunjukkan kesan mirip (子どもっぽい, 大人っぽい) atau sifat mudah (怒りっぽい, 忘れっぽい).',
    examples: [
      {
        ja: '彼は最近忘れっぽくなったと言っている。',
        reading: 'Kare wa saikin wasureppoku natta to itte iru.',
        id: 'Dia bilang akhir-akhir ini jadi mudah lupa.',
      },
    ],
  },
  {
    id: 'n2-wp-zonjimasu',
    pattern: '〜存じます / 〜ております',
    reading: 'ぞんじます・ております',
    meaningId: 'Menurut pendapat saya (sopan) / Sedang berlangsung (bisnis)',
    tag: 'Email & Rapat',
    usageId: '存じます = Kenjougo dari 思う/知る. 〜ております = bentuk sopan bisnis dari 〜ています.',
    examples: [
      {
        ja: '皆様のご活躍をお祈りしております。',
        reading: 'Minasama no gokatsuyaku o oinori shite orimasu.',
        id: 'Kami mendoakan kesuksesan Anda sekalian.',
      },
    ],
  },
];

export const N2_WRITTEN_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n2-wq-1',
    prompt: 'Bentuk tulis 〜ずに yang benar dari する (melakukan) adalah...',
    speechText: '何もせずに帰った。',
    options: ['しずに', 'せずに', 'すらずに', 'さずに'],
    correctIndex: 1,
    explanationId:
      'する adalah pengecualian wajib: bentuk ず-nya adalah せず / せずに.',
  },
  {
    id: 'n2-wq-2',
    prompt: 'Menolak permintaan diskon klien dengan halus: 「これ以上の値下げは（　）。」',
    speechText: 'これ以上の値下げはお受けしかねます。',
    options: ['お受けしかねます', 'お受けしがちです', 'お受けっぽいです', 'お受けせざるです'],
    correctIndex: 0,
    explanationId:
      '〜かねます dipakai untuk menolak secara halus dan profesional di dunia kerja Jepang.',
  },
  {
    id: 'n2-wq-3',
    prompt: '大雪で電車が止まったため、会議を延期（　）。',
    subPrompt: 'Karena kereta berhenti akibat salju lebat, rapat terpaksa ditunda.',
    speechText: '大雪で電車が止まったため、会議を延期せざるを得ない。',
    options: ['せざるを得ない', 'しがちだ', 'しかねる', 'っぽい'],
    correctIndex: 0,
    explanationId:
      'Tidak ada pilihan lain karena situasi memaksa → せざるを得ない (terpaksa harus).',
  },
  {
    id: 'n2-wq-4',
    prompt: '冬は空気が乾燥して風邪をひき（　）なので気をつけよう。',
    subPrompt: 'Musim dingin udara kering sehingga cenderung mudah masuk angin, mari hati-hati.',
    speechText: '冬は空気が乾燥して風邪をひきがちなので気をつけよう。',
    options: ['かねる', 'がち', 'ざる', 'おります'],
    correctIndex: 1,
    explanationId:
      'Vます + がち menunjukkan kecenderungan mudah terjadi hal kurang baik.',
  },
  {
    id: 'n2-wq-5',
    prompt: 'Kalimat pembuka sopan untuk menyatakan "Menurut pendapat saya...": 「大変光栄に（　）。」',
    speechText: '大変光栄に存じます。',
    options: ['存じます', 'かねます', 'がちです', 'っぽいです'],
    correctIndex: 0,
    explanationId:
      '光栄に存じます (kouei ni zonjimasu) adalah bentuk Kenjougo formal dari 光栄に思います.',
  },
];

// ============================================================
// JLPT N1 FOUNDATIONS
// ============================================================

export const N1_CLASSICAL_PATTERNS: PatternCardEntry[] = [
  {
    id: 'n1-cl-bekarazu',
    pattern: 'V辞書 + べからず / べからざる',
    reading: '〜べからず',
    meaningId: 'Dilarang keras... / Tidak boleh...',
    tag: 'Klasik · Larangan',
    usageId: 'Sering ditemukan pada papan aturan, pepatah, dan esai formal. べからざる menempel pada kata benda.',
    examples: [
      {
        ja: '芝生に入るべからず。',
        reading: 'Shibafu ni hairu bekarazu.',
        id: 'Dilarang menginjak rumput.',
      },
    ],
  },
  {
    id: 'n1-cl-mai',
    pattern: 'V辞書 + まい',
    reading: '〜まい',
    meaningId: 'Tidak akan pernah lagi (tekad) / Mungkin tidak akan',
    tag: 'Klasik · Tekad',
    usageId: 'Negatif dari 意向形 (〜よう). Menunjukkan tekad kuat untuk tidak mengulangi atau dugaan negatif.',
    examples: [
      {
        ja: '二度と同じ過ちは繰り返すまい。',
        reading: 'Nido to onaji ayamachi wa kurikaesumai.',
        id: 'Saya bertekad tidak akan mengulangi kesalahan yang sama lagi.',
      },
    ],
  },
  {
    id: 'n1-cl-nbakari',
    pattern: 'Vない + んばかりに',
    reading: '〜んばかりに',
    meaningId: 'Seolah-olah hampir... (ekspresi dramatis)',
    tag: 'Sastra N1',
    usageId: 'Khusus する → せんばかりに. Menggambarkan keadaan ekstrem seakan-akan sesuatu segera terjadi.',
    examples: [
      {
        ja: '彼女は今にも泣き出さんばかりの表情だった。',
        reading: 'Kanojo wa ima ni mo nakidasan bakari no hyoujou datta.',
        id: 'Wajahnya tampak seolah-olah hampir menangis saat itu juga.',
      },
    ],
  },
  {
    id: 'n1-cl-gotoshi',
    pattern: 'Nの / V辞書 + ごとし · ごとく · ごとき',
    reading: '〜ごとし',
    meaningId: 'Seperti / Bagaikan (bentuk klasik dari ようだ)',
    tag: 'Sastra N1',
    usageId: 'ごとし (akhir kalimat), ごとく (keterangan), ごとき (di depan kata benda).',
    examples: [
      {
        ja: '光陰矢のごとし。',
        reading: 'Kouin ya no gotoshi.',
        id: 'Waktu melesat bagaikan anak panah.',
      },
    ],
  },
  {
    id: 'n1-cl-taritomo',
    pattern: '1 + Counter + たりとも〜ない',
    reading: '〜たりとも〜ない',
    meaningId: 'Bahkan satu pun tidak... (penekanan mutlak)',
    tag: 'Formal N1',
    usageId: 'Dipakai dengan satuan terkecil (一秒たりとも, 一円たりとも, 一歩たりとも) + kalimat negatif.',
    examples: [
      {
        ja: '試験前は一分たりとも無駄にできない。',
        reading: 'Shiken mae wa ippun taritomo muda ni dekinai.',
        id: 'Menjelang ujian, bahkan satu menit pun tidak boleh disia-siakan.',
      },
    ],
  },
  {
    id: 'n1-cl-zaru',
    pattern: 'Vない + ざる + Kata Benda',
    reading: '〜ざる',
    meaningId: 'Yang tidak... (bentuk modifikasi kata benda dari ず)',
    tag: 'Klasik · Tulis',
    usageId: 'Sering muncul dalam ungkapan tetap seperti 招かれざる客 (tamu tak diundang) atau 動かざる証拠.',
    examples: [
      {
        ja: 'それは動かすことのできない、動かざる証拠だ。',
        reading: 'Sore wa ugokasu koto no dekinai, ugokazaru shouko da.',
        id: 'Itu adalah bukti tak terbantahkan yang tidak bisa diganggu gugat.',
      },
    ],
  },
  {
    id: 'n1-cl-zutomo',
    pattern: 'Vない + ずとも',
    reading: '〜ずとも',
    meaningId: 'Meskipun tanpa... / Tidak perlu pun tetap...',
    tag: 'Formal N1',
    usageId: 'Bentuk ringkas formal dari 〜なくても (khusus する → せずとも).',
    examples: [
      {
        ja: 'わざわざ足を運ばずとも、オンラインで手続きできる。',
        reading: 'Wazawaza ashi o hakobazu tomo, onrain de tetsuzuki dekiru.',
        id: 'Tanpa perlu repot-repot datang langsung, prosedurnya bisa dilakukan online.',
      },
    ],
  },
  {
    id: 'n1-cl-teyamanai',
    pattern: 'Vて + やまない',
    reading: '〜てやまない',
    meaningId: 'Sangat... tiada henti (harapan/kekaguman tulus)',
    tag: 'Resmi N1',
    usageId: 'Dipakai dengan kata perasaan mendalam (願う, 祈る, 尊敬する, 期待する) pada pidato & surat resmi.',
    examples: [
      {
        ja: '貴社のさらなるご発展を願ってやみません。',
        reading: 'Kisha no saranaru gohatten o negatte yamimasen.',
        id: 'Kami senantiasa mendoakan perkembangan perusahaan Anda lebih lanjut.',
      },
    ],
  },
];

export const N1_CLASSICAL_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n1-clq-1',
    prompt: 'あんな失敗は、二度と繰り返す（　）と心に誓った。',
    subPrompt: 'Saya bersumpah dalam hati tidak akan pernah mengulangi kegagalan seperti itu lagi.',
    speechText: 'あんな失敗は、二度と繰り返すまいと心に誓った。',
    options: ['まい', 'ごとし', 'たりとも', 'ずとも'],
    correctIndex: 0,
    explanationId:
      '〜まい menyatakan tekad kuat ("tidak akan pernah lagi...").',
  },
  {
    id: 'n1-clq-2',
    prompt: 'ゴールした瞬間、選手たちは飛び上がら（　）喜んだ。',
    subPrompt: 'Saat mencapai garis finis, para atlet bersorak seolah hampir melompat.',
    speechText: 'ゴールした瞬間、選手たちは飛び上がらんばかりに喜んだ。',
    options: ['んばかりに', 'べからず', 'たりとも', 'てやまない'],
    correctIndex: 0,
    explanationId:
      'Vない + んばかりに berarti "seolah-olah hampir..." untuk menggambarkan luapan emosi/kondisi ekstrem.',
  },
  {
    id: 'n1-clq-3',
    prompt: '緊急事態なので、一秒（　）遅れることは許されない。',
    subPrompt: 'Karena kondisi darurat, terlambat bahkan satu detik pun tidak diizinkan.',
    speechText: '緊急事態なので、一秒たりとも遅れることは許されない。',
    options: ['ごとき', 'たりとも', 'まい', 'べからず'],
    correctIndex: 1,
    explanationId:
      'Satuan terkecil (一秒) + たりとも + negatif = "bahkan satu detik pun tidak".',
  },
  {
    id: 'n1-clq-4',
    prompt: 'ご健康とご多幸を心よりお祈りし（　）。',
    subPrompt: 'Kami mendoakan kesehatan dan kebahagiaan Anda tiada hentinya dari lubuk hati.',
    speechText: 'ご健康とご多幸を心よりお祈りしてやみません。',
    options: ['てやみません', 'べからず', 'ごとし', 'ずとも'],
    correctIndex: 0,
    explanationId:
      '〜てやみません dipakai pada akhir pidato/surat resmi dengan kata 願う atau 祈る.',
  },
  {
    id: 'n1-clq-5',
    prompt: 'わざわざ説明を聞か（　）、彼の表情を見れば結果はわかる。',
    subPrompt: 'Tanpa perlu repot mendengar penjelasan pun, melihat ekspresinya sudah tahu hasilnya.',
    speechText: 'わざわざ説明を聞かずとも、彼の表情を見れば結果はわかる。',
    options: ['ずとも', 'まい', 'べからず', 'ごとき'],
    correctIndex: 0,
    explanationId:
      '〜ずとも adalah bentuk formal dari 〜なくても ("tanpa perlu... pun").',
  },
  {
    id: 'n1-clq-6',
    prompt: '彼は計画通り、予想の（　）大成功を収めた。',
    subPrompt: 'Sesuai rencana, ia meraih kesuksesan besar sebagaimana yang diperkirakan.',
    speechText: '彼は計画通り、予想のごとく大成功を収めた。',
    options: ['ごとく', 'たりとも', 'まい', 'んばかり'],
    correctIndex: 0,
    explanationId:
      '予想のごとく ("seperti yang diperkirakan") memakai bentuk adverbial ごとく.',
  },
];

export const N1_CONTRAST_GROUPS: ParticleComparisonGroup[] = [
  {
    id: 'n1-yosoni-monotomosezu',
    pairLabel: 'をよそに vs をものともせず',
    levelTag: 'N1',
    titleId: 'Mengabaikan Reaksi Sekitar (をよそに) vs Pantang Menyerah Hadapi Rintangan (をものともせず)',
    titleEn: 'Ignoring Others (をよそに) vs Defying Hardship (をものともせず)',
    items: [
      {
        particle: '〜をよそに',
        roleId: 'Tidak memedulikan kekhawatiran, kritik, atau harapan orang lain di sekitarnya.',
        exampleJa: '親の心配をよそに、彼は一人で海外へ旅立った。',
        exampleReading: 'Oya no shinpai o yoso ni, kare wa hitori de kaigai e tabidatta.',
        exampleId: 'Mengabaikan kekhawatiran orang tuanya, ia berangkat ke luar negeri sendirian.',
      },
      {
        particle: '〜をものともせず',
        roleId: 'Tetap maju berani tanpa gentar menghadapi bahaya, cedera, atau kesulitan besar (nuansa kagum).',
        exampleJa: '彼女は厳しい寒さをものともせず、練習を続けた。',
        exampleReading: 'Kanojo wa kibishii samusa o mono to mo sezu, renshuu o tsuzuketa.',
        exampleId: 'Tak gentar menghadapi dingin ekstrem, ia terus berlatih.',
      },
    ],
    memoryTrickId:
      'Kalau objeknya reaksi orang lain (心配・反対・噂) → をよそに. Kalau rintangan berat yang ditaklukkan (怪我・嵐・困難) → をものともせず.',
  },
  {
    id: 'n1-todomarazu-oroka',
    pairLabel: 'にとどまらず vs はおろか',
    levelTag: 'N1',
    titleId: 'Tidak Berhenti di A Saja (にとどまらず) vs Jangankan A, B Pun Tidak (はおろか)',
    titleEn: 'Not Limited to (にとどまらず) vs Let Alone (はおろか)',
    items: [
      {
        particle: '〜にとどまらず',
        roleId: 'Meluas melampaui batas awal A ke cakupan B yang jauh lebih besar (nuansa ekspansi).',
        exampleJa: 'そのアニメは日本にとどまらず、世界中で人気がある。',
        exampleReading: 'Sono anime wa Nihon ni todomarazu, sekaijuu de ninki ga aru.',
        exampleId: 'Anime itu tidak hanya di Jepang, tetapi populer di seluruh dunia.',
      },
      {
        particle: '〜はおろか',
        roleId: 'Menekankan tingkat yang sangat rendah ("jangankan A yang tinggi, B yang dasar saja tidak!").',
        exampleJa: '忙しくて旅行はおろか、週末に休む暇もない。',
        exampleReading: 'Isogashikute ryokou wa oroka, shuumatsu ni yasumu hima mo nai.',
        exampleId: 'Saking sibuknya, jangankan liburan, waktu istirahat akhir pekan pun tidak ada.',
      },
    ],
    memoryTrickId:
      'にとどまらず = skala makin BESAR (positif/luas). はおろか = skala makin KECIL/PARAH (hampir selalu berakhir negatif).',
  },
  {
    id: 'n1-sokushite-terashite',
    pairLabel: 'に即して vs に照らして',
    levelTag: 'N1',
    titleId: 'Menyesuaikan Kenyataan (に即して) vs Menguji Berdasar Patokan (に照らして)',
    titleEn: 'In Line with Reality (に即して) vs In Light of Standard (に照らして)',
    items: [
      {
        particle: '〜に即して (にそくして)',
        roleId: 'Mengikuti atau menyesuaikan diri secara tepat dengan kenyataan lapangan/aturan yang berlaku.',
        exampleJa: '現場の状況に即して対応を決める必要がある。',
        exampleReading: 'Genba no joukyou ni sokushite taiou o kimeru hitsuyou ga aru.',
        exampleId: 'Perlu menentukan penanganan yang sesuai dengan kondisi lapangan.',
      },
      {
        particle: '〜に照らして (にてらして)',
        roleId: 'Membandingkan dan menilai sesuatu berdasarkan standar, hukum, atau pengalaman masa lalu.',
        exampleJa: '過去の判例に照らして慎重に判断された。',
        exampleReading: 'Kako no hanrei ni terashite shinchou ni handan sareta.',
        exampleId: 'Diputuskan secara hati-hati dengan meninjau yurisprudensi masa lalu.',
      },
    ],
    memoryTrickId:
      '照らす = menyinari/memeriksa → に照らして selalu diikuti kata menilai/memeriksa (判断・検討・評価).',
  },
  {
    id: 'n1-ikanniyotte-shidaide',
    pairLabel: 'いかんによって vs 次第で',
    levelTag: 'N1',
    titleId: 'Bergantung Faktor Kritis Formal (いかんによって) vs Tergantung Kondisi (次第で)',
    titleEn: 'Depending on Critical Factor (いかんによって) vs Depending on (次第で)',
    items: [
      {
        particle: '〜いかんによって / いかんでは',
        roleId: 'Sangat formal; hasil akhir bergantung pada bagaimana kondisi/jawaban dari satu hal krusial.',
        exampleJa: '検査の結果いかんによっては、手術が必要になる。',
        exampleReading: 'Kensa no kekka ikan ni yotte wa, shujutsu ga hitsuyou ni naru.',
        exampleId: 'Tergantung pada hasil pemeriksaan, operasi bisa jadi diperlukan.',
      },
      {
        particle: '〜次第で (しだいで)',
        roleId: 'Hasil ditentukan oleh satu faktor penentu (usaha, cuaca, cara pandang).',
        exampleJa: '今後の努力次第で、結果は大きく変わる。',
        exampleReading: 'Kongo no doryoku shidai de, kekka wa ookiku kawaru.',
        exampleId: 'Tergantung usaha ke depan, hasilnya akan berubah besar.',
      },
    ],
    memoryTrickId:
      'Keduanya memakai kata benda langsung (tanpa の pun boleh untuk 次第で; いかん bisa dengan/tanpa の).',
  },
];

export const N1_CONTRAST_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n1-cq-1',
    prompt: '周囲の反対（　）、二人は結婚に踏み切った。',
    subPrompt: 'Mengabaikan tentangan orang-orang sekitar, mereka berdua memutuskan menikah.',
    speechText: '周囲の反対をよそに、二人は結婚に踏み切った。',
    options: ['をよそに', 'に照らして', 'はおろか', 'にとどまらず'],
    correctIndex: 0,
    explanationId:
      'Tidak memedulikan penolakan/reaksi pihak sekitar → をよそに.',
  },
  {
    id: 'n1-cq-2',
    prompt: '大けが（　）、彼は翌シーズンに見事な復活を果たした。',
    subPrompt: 'Tak gentar oleh cedera berat, ia bangkit gemilang di musim berikutnya.',
    speechText: '大けがをものともせず、彼は翌シーズンに見事な復活を果たした。',
    options: ['をよそに', 'をものともせず', 'はおろか', 'に即して'],
    correctIndex: 1,
    explanationId:
      'Menaklukkan rintangan berat (大けが) dengan tekad kuat → をものともせず.',
  },
  {
    id: 'n1-cq-3',
    prompt: '風邪がひどくて、食事（　）水さえ喉を通らない。',
    subPrompt: 'Flunya parah sampai jangankan makan, air pun tak bisa masuk tenggorokan.',
    speechText: '風邪がひどくて、食事はおろか水さえ喉を通らない。',
    options: ['にとどまらず', 'はおろか', 'に照らして', 'いかんでは'],
    correctIndex: 1,
    explanationId:
      'Pola "jangankan A, bahkan B pun tidak (〜さえ〜ない)" → はおろか.',
  },
  {
    id: 'n1-cq-4',
    prompt: '法律の基準（　）、今回の契約に問題がないか精査する。',
    subPrompt: 'Meneliti apakah kontrak kali ini bermasalah berdasarkan standar hukum.',
    speechText: '法律の基準に照らして、今回の契約に問題がないか精査する。',
    options: ['をよそに', 'に照らして', 'はおろか', 'をものともせず'],
    correctIndex: 1,
    explanationId:
      'Memeriksa/menilai (精査する) dengan berpedoman pada standar (基準) → に照らして.',
  },
  {
    id: 'n1-cq-5',
    prompt: 'この技術は医療分野（　）、農業や教育にも応用されている。',
    subPrompt: 'Teknologi ini tidak terbatas pada bidang medis saja, tetapi juga diterapkan di pertanian dan pendidikan.',
    speechText: 'この技術は医療分野にとどまらず、農業や教育にも応用されている。',
    options: ['にとどまらず', 'はおろか', 'をよそに', 'いかんによって'],
    correctIndex: 0,
    explanationId:
      'Meluas melampaui satu bidang ke bidang-bidang lain → にとどまらず.',
  },
  {
    id: 'n1-cq-6',
    prompt: '交渉の進展（　）、計画全体を見直すことになるかもしれない。',
    subPrompt: 'Tergantung bagaimana perkembangan negosiasi, seluruh rencana mungkin harus ditinjau ulang.',
    speechText: '交渉の進展いかんによっては、計画全体を見直すことになるかもしれない。',
    options: ['いかんによっては', 'はおろか', 'をよそに', 'にとどまらず'],
    correctIndex: 0,
    explanationId:
      'Hasil bergantung pada faktor perkembangan krusial secara formal → いかんによっては.',
  },
];

export const N1_FORMAL_KEIGO: PatternCardEntry[] = [
  {
    id: 'n1-fk-tamawaru',
    pattern: '賜る',
    reading: 'たまわる',
    meaningId: 'Menerima dengan penuh kehormatan (Kenjougo tertinggi dari もらう)',
    tag: 'Keigo N1',
    usageId: 'Dipakai saat menerima penghargaan, dukungan, saran, atau kepercayaan dari pihak yang sangat dihormati.',
    examples: [
      {
        ja: '格別のご高配を賜り、厚く御礼申し上げます。',
        reading: 'Kakubetsu no gokouhai o tamawari, atsuku orei moushiagemasu.',
        id: 'Kami menghaturkan terima kasih mendalam atas perhatian istimewa yang Anda berikan.',
      },
    ],
  },
  {
    id: 'n1-fk-gosashuu',
    pattern: 'ご査収のほど',
    reading: 'ごさしゅうのほど',
    meaningId: 'Mohon diperiksa & diterima (lampiran / dokumen bisnis)',
    tag: 'Surat Resmi',
    usageId: 'Ungkapan standar saat melampirkan file, faktur, atau dokumen resmi melalui email kerja.',
    examples: [
      {
        ja: '見積書を添付いたしましたので、ご査収のほどよろしくお願いいたします。',
        reading: 'Mitsumorisho o tenpu itashimashita node, gosashuu no hodo yoroshiku onegai itashimasu.',
        id: 'Saya lampirkan surat penawaran harga, mohon diperiksa dan diterima.',
      },
    ],
  },
  {
    id: 'n1-fk-gokouran',
    pattern: 'ご高覧 / ご清聴',
    reading: 'ごこうらん・ごせいちょう',
    meaningId: 'Kesediaan Anda melihat / mendengarkan (Sonkeigo tinggi)',
    tag: 'Pidato & Surat',
    usageId: 'ご高覧 (melihat karya/pameran/dokumen), ご清聴 (mendengarkan presentasi/pidato sampai selesai).',
    examples: [
      {
        ja: '本日はご清聴いただき、誠にありがとうございました。',
        reading: 'Honjitsu wa goseichou itadaki, makoto ni arigatou gozaimashita.',
        id: 'Terima kasih banyak atas perhatian Anda mendengarkan presentasi hari ini.',
      },
    ],
  },
  {
    id: 'n1-fk-kyoushuku',
    pattern: '恐縮ですが / 恐れ入りますが',
    reading: 'きょうしゅくですが・おそれいりますが',
    meaningId: 'Mohon maaf merepotkan, namun... (pembuka permintaan halus)',
    tag: 'Etika Bisnis',
    usageId: 'Dipakai sebelum meminta revisi, konfirmasi cepat, atau menyampaikan penolakan halus kepada klien.',
    examples: [
      {
        ja: '大変恐縮ですが、今一度ご確認いただけますでしょうか。',
        reading: 'Taihen kyoushuku desu ga, ima ichido gokakunin itadakemasu deshou ka.',
        id: 'Mohon maaf sekali merepotkan, berkenankah Anda memeriksa sekali lagi?',
      },
    ],
  },
  {
    id: 'n1-fk-ohikitate',
    pattern: 'お引き立て',
    reading: 'おひきたて',
    meaningId: 'Dukungan & kepercayaan berkelanjutan dari pelanggan/mitra',
    tag: 'Keigo N1',
    usageId: 'Sering digunakan dalam salam tahun baru, pembukaan cabang, atau penutup surat resmi perusahaan.',
    examples: [
      {
        ja: '今後とも変わらぬお引き立てを賜りますようお願い申し上げます。',
        reading: 'Kongo tomo kawaranu ohikitate o tamawarimasu you onegai moushiagemasu.',
        id: 'Kami mohon dukungan dan kepercayaan Anda yang tiada berubah ke depannya.',
      },
    ],
  },
  {
    id: 'n1-fk-sashitsukae',
    pattern: '差し支えなければ',
    reading: 'さしつかえなければ',
    meaningId: 'Jika tidak keberatan / tidak mengganggu',
    tag: 'Etika Bisnis',
    usageId: 'Bentuk halus sebelum menanyakan informasi pribadi, alasan pembatalan, atau ketersediaan jadwal.',
    examples: [
      {
        ja: '差し支えなければ、ご都合のよい日時をお知らせください。',
        reading: 'Sashitsukae nakereba, gotsugou no yoi nichiji o oshirase kudasai.',
        id: 'Jika tidak keberatan, mohon informasikan tanggal dan waktu yang nyaman bagi Anda.',
      },
    ],
  },
];

export const N1_FORMAL_KEIGO_QUIZ: FoundationQuizItem[] = [
  {
    id: 'n1-fkq-1',
    prompt: 'Saat melampirkan file kontrak di email kerja: 「契約書を添付いたしましたので、（　）お願いいたします。」',
    speechText: '契約書を添付いたしましたので、ご査収のほどお願いいたします。',
    options: ['ご査収のほど', 'ご清聴のほど', 'お引き立てのほど', 'ご高覧のほど'],
    correctIndex: 0,
    explanationId:
      'ご査収 (gosashuu) berarti menerima sekaligus memeriksa isi lampiran/dokumen.',
  },
  {
    id: 'n1-fkq-2',
    prompt: 'Menutup pidato atau presentasi resmi: 「本日は（　）いただき、誠にありがとうございました。」',
    speechText: '本日はご清聴いただき、誠にありがとうございました。',
    options: ['ご査収', 'ご清聴', 'お引き立て', 'ご高配'],
    correctIndex: 1,
    explanationId:
      'ご清聴 (goseichou) adalah ungkapan terima kasih khusus karena hadirin telah menyimak presentasi/pidato.',
  },
  {
    id: 'n1-fkq-3',
    prompt: 'Menanyakan alasan secara sangat halus tanpa memaksa: 「（　）、キャンセルの理由をお聞かせいただけますか。」',
    speechText: '差し支えなければ、キャンセルの理由をお聞かせいただけますか。',
    options: ['差し支えなければ', '賜れば', 'ご高覧なら', 'お引き立てなら'],
    correctIndex: 0,
    explanationId:
      '差し支えなければ berarti "jika tidak keberatan / tidak mengganggu".',
  },
  {
    id: 'n1-fkq-4',
    prompt: 'Bentuk Kenjougo tertinggi untuk "menerima (dukungan/penghargaan)": 「温かいご支援を（　）。」',
    speechText: '温かいご支援を賜りました。',
    options: ['賜りました', 'おっしゃいました', 'ご覧になりました', 'なさいました'],
    correctIndex: 0,
    explanationId:
      '賜る (tamawaru) adalah bentuk merendah tingkat tinggi dari もらう/いただく.',
  },
  {
    id: 'n1-fkq-5',
    prompt: 'Pembuka sopan saat harus meminta bantuan tambahan ke klien: 「大変（　）、本日中にご返信いただけますか。」',
    speechText: '大変恐縮ですが、本日中にご返信いただけますか。',
    options: ['恐縮ですが', 'ご清聴ですが', 'ご査収ですが', 'お引き立てですが'],
    correctIndex: 0,
    explanationId:
      '大変恐縮ですが dipakai untuk menyampaikan rasa sungkan sebelum mengajukan permintaan kepada klien/atasan.',
  },
];

export const FONDASI_LEVEL_DESCRIPTIONS: Record<
  JlptLevel,
  { id: string; en: string }
> = {
  N5: {
    id: 'Fondasi N5: perubahan kata kerja dasar, partikel inti (は・が・に・で), counter & waktu, serta bacaan singkat.',
    en: 'N5 Foundations: core verb conjugations, essential particles, counters & time, and mini reading/listening.',
  },
  N4: {
    id: 'Fondasi N4: bentuk potensial–kausatif, penghubung penting (までに・しか・のに), Keigo dasar, serta bacaan singkat.',
    en: 'N4 Foundations: potential–causative forms, key connectors, basic Keigo, and mini reading/listening.',
  },
  N3: {
    id: 'Fondasi N3: kata kerja transitif/intransitif (自動詞・他動詞), partikel majemuk N3, Keigo kerja, serta bacaan singkat.',
    en: 'N3 Foundations: transitive/intransitive verb pairs, compound particles, workplace Keigo, and mini practice.',
  },
  N2: {
    id: 'Fondasi N2: kata kerja majemuk (複合動詞), nuansa penghubung N2, bentuk tulis formal, serta bacaan singkat.',
    en: 'N2 Foundations: compound verbs, N2 connector nuances, formal written style, and mini practice.',
  },
  N1: {
    id: 'Fondasi N1: bentuk klasik-sastra, nuansa kontras presisi, Keigo resmi dokumen, serta bacaan singkat.',
    en: 'N1 Foundations: classical/literary forms, precision contrasts, executive Keigo, and mini practice.',
  },
};
