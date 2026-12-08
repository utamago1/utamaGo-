import {
  CONJUGATION_ENTRIES,
  type ConjugationEntry,
  type ConjugationForms,
  type FoundationQuizItem,
} from '../data/jlptFoundationsData';
import {
  N1_CONTRAST_QUIZ,
  N2_CONNECTOR_QUIZ,
  N3_PARTICLE_QUIZ,
  N4_PARTICLE_QUIZ,
  N5_PARTICLE_QUIZ,
} from '../data/jlptLevelFoundationsData';
import type { JlptLevel } from '../data/utamagoContent';

export type DrillModeTab = 'partikel' | 'konjugasi';

export type ConjugationTargetFormKey = Exclude<
  keyof ConjugationForms,
  'dictionary'
>;

export interface ConjugationFormMeta {
  key: ConjugationTargetFormKey;
  labelJa: string;
  labelId: string;
  shortLabel: string;
  recommendedLevels: JlptLevel[];
}

export const CONJUGATION_FORM_META: readonly ConjugationFormMeta[] = [
  {
    key: 'polite',
    labelJa: 'ます形',
    labelId: 'Bentuk Sopan (ます)',
    shortLabel: 'ます',
    recommendedLevels: ['N5', 'N4'],
  },
  {
    key: 'teForm',
    labelJa: 'て形',
    labelId: 'Bentuk Sambung (て)',
    shortLabel: 'て',
    recommendedLevels: ['N5', 'N4', 'N3'],
  },
  {
    key: 'naiForm',
    labelJa: 'ない形',
    labelId: 'Bentuk Negatif (ない)',
    shortLabel: 'ない',
    recommendedLevels: ['N5', 'N4', 'N3'],
  },
  {
    key: 'taForm',
    labelJa: 'た形',
    labelId: 'Bentuk Lampau (た)',
    shortLabel: 'た',
    recommendedLevels: ['N5', 'N4', 'N3'],
  },
  {
    key: 'potential',
    labelJa: '可能形',
    labelId: 'Bentuk Bisa (可能)',
    shortLabel: '可能',
    recommendedLevels: ['N4', 'N3', 'N2', 'N1'],
  },
  {
    key: 'volitional',
    labelJa: '意向形',
    labelId: 'Bentuk Ajakan (意向)',
    shortLabel: '意向',
    recommendedLevels: ['N4', 'N3', 'N2', 'N1'],
  },
  {
    key: 'passive',
    labelJa: '受身形',
    labelId: 'Bentuk Pasif (受身)',
    shortLabel: '受身',
    recommendedLevels: ['N4', 'N3', 'N2', 'N1'],
  },
  {
    key: 'causative',
    labelJa: '使役形',
    labelId: 'Bentuk Kausatif (使役)',
    shortLabel: '使役',
    recommendedLevels: ['N4', 'N3', 'N2', 'N1'],
  },
] as const;

export const DEFAULT_FORMS_BY_LEVEL: Record<
  JlptLevel,
  ConjugationTargetFormKey[]
> = {
  N5: ['polite', 'teForm', 'naiForm', 'taForm'],
  N4: ['teForm', 'naiForm', 'potential', 'volitional', 'passive', 'causative'],
  N3: ['potential', 'volitional', 'passive', 'causative', 'teForm', 'naiForm'],
  N2: ['potential', 'volitional', 'passive', 'causative'],
  N1: ['potential', 'volitional', 'passive', 'causative', 'naiForm'],
};

export interface ParticleDrillItem extends FoundationQuizItem {
  level: JlptLevel;
  pairFocus: string;
}

const EXTRA_PARTICLE_DRILLS: Record<JlptLevel, ParticleDrillItem[]> = {
  N5: [
    {
      id: 'pd-n5-1',
      level: 'N5',
      pairFocus: 'は vs が',
      prompt: 'あそこに犬（　）います。',
      subPrompt: 'Di sana ada seekor anjing (memperkenalkan keberadaan baru).',
      speechText: 'あそこに犬がいます。',
      options: ['は', 'が', 'を', 'で'],
      correctIndex: 1,
      explanationId:
        'Untuk menyatakan keberadaan benda/makhluk dengan います・あります, subjek ditandai oleh が.',
    },
    {
      id: 'pd-n5-2',
      level: 'N5',
      pairFocus: 'に vs で',
      prompt: '毎日図書館（　）勉強します。',
      subPrompt: 'Setiap hari belajar di perpustakaan (lokasi aktivitas).',
      speechText: '毎日図書館で勉強します。',
      options: ['に', 'で', 'へ', 'を'],
      correctIndex: 1,
      explanationId:
        'で menandai tempat terjadinya aktivitas (勉強します). に dipakai untuk titik keberadaan atau tujuan.',
    },
    {
      id: 'pd-n5-3',
      level: 'N5',
      pairFocus: 'に vs で',
      prompt: '来月、友達と京都（　）行きます。',
      subPrompt: 'Bulan depan pergi ke Kyoto bersama teman (arah tujuan).',
      speechText: '来月、友達と京都に行きます。',
      options: ['で', 'を', 'に', 'が'],
      correctIndex: 2,
      explanationId:
        'に (atau へ) menandai tujuan perpindahan untuk kata kerja 行く・来る・帰る.',
    },
    {
      id: 'pd-n5-4',
      level: 'N5',
      pairFocus: 'で (alat) vs と (bersama)',
      prompt: '箸（　）ラーメンを食べます。',
      subPrompt: 'Makan ramen menggunakan sumpit (alat/cara).',
      speechText: '箸でラーメンを食べます。',
      options: ['と', 'に', 'で', 'を'],
      correctIndex: 2,
      explanationId:
        'Partikel で juga dipakai untuk menyatakan alat, sarana, atau bahasa yang digunakan.',
    },
    {
      id: 'pd-n5-5',
      level: 'N5',
      pairFocus: 'を vs に',
      prompt: '毎朝七時（　）起きます。',
      subPrompt: 'Bangun pada pukul 7 setiap pagi (waktu spesifik).',
      speechText: '毎朝七時に起きます。',
      options: ['を', 'で', 'に', 'へ'],
      correctIndex: 2,
      explanationId:
        'Waktu spesifik yang memakai angka (七時、月曜日) ditandai dengan partikel に.',
    },
    {
      id: 'pd-n5-6',
      level: 'N5',
      pairFocus: 'を vs が',
      prompt: 'わたしは日本の音楽（　）好きです。',
      subPrompt: 'Saya suka musik Jepang (objek perasaan/kemampuan).',
      speechText: 'わたしは日本の音楽が好きです。',
      options: ['を', 'が', 'で', 'に'],
      correctIndex: 1,
      explanationId:
        'Kata sifat perasaan seperti 好き・嫌い・上手・下手 memakai が, bukan を.',
    },
  ],
  N4: [
    {
      id: 'pd-n4-1',
      level: 'N4',
      pairFocus: 'まで vs までに',
      prompt: 'レポートは金曜日（　）出してください。',
      subPrompt: 'Tolong kumpulkan laporan paling lambat hari Jumat (tenggat).',
      speechText: 'レポートは金曜日までに出してください。',
      options: ['まで', 'までに', 'から', 'ごろ'],
      correctIndex: 1,
      explanationId:
        'までに berarti "paling lambat sebelum…" (batas waktu aksi selesai), sedangkan まで berarti "terus berlangsung sampai…".',
    },
    {
      id: 'pd-n4-2',
      level: 'N4',
      pairFocus: 'まで vs までに',
      prompt: 'この店は夜九時（　）開いています。',
      subPrompt: 'Toko ini buka terus sampai jam 9 malam (durasi berlanjut).',
      speechText: 'この店は夜九時まで開いています。',
      options: ['までに', 'まで', 'に', 'で'],
      correctIndex: 1,
      explanationId:
        'Karena keadaan buka berlangsung terus-menerus hingga jam 9, gunakan まで tanpa に.',
    },
    {
      id: 'pd-n4-3',
      level: 'N4',
      pairFocus: 'のに vs ので',
      prompt: 'たくさん練習した（　）、試合に負けてしまいました。',
      subPrompt: 'Padahal sudah banyak berlatih, tetap kalah bertanding.',
      speechText: 'たくさん練習したのに、試合に負けてしまいました。',
      options: ['ので', 'のに', 'から', 'ため'],
      correctIndex: 1,
      explanationId:
        'のに menyatakan pertentangan ("padahal…") yang disertai rasa kecewa atau terkejut.',
    },
    {
      id: 'pd-n4-4',
      level: 'N4',
      pairFocus: 'に (pelaku pasif)',
      prompt: '電車の中で隣の人に足（　）踏まれました。',
      subPrompt: 'Di dalam kereta, kaki saya terinjak oleh orang di sebelah.',
      speechText: '電車の中で隣の人に足を踏まれました。',
      options: ['を', 'が', 'に', 'で'],
      correctIndex: 0,
      explanationId:
        'Pada kalimat pasif kerugian (迷惑の受身), pelaku memakai に dan bagian tubuh/barang yang terkena dampak memakai を.',
    },
    {
      id: 'pd-n4-5',
      level: 'N4',
      pairFocus: 'しか vs だけ',
      prompt: '財布に五百円（　）ありません。',
      subPrompt: 'Di dompet hanya ada 500 yen (berpasangan dengan bentuk negatif).',
      speechText: '財布に五百円しかありません。',
      options: ['だけ', 'しか', 'ばかり', 'ほど'],
      correctIndex: 1,
      explanationId:
        'しか selalu berpasangan dengan predikat negatif (ありません) untuk menekankan jumlah yang terasa sedikit.',
    },
  ],
  N3: [
    {
      id: 'pd-n3-1',
      level: 'N3',
      pairFocus: 'にとって vs に対して',
      prompt: '留学生（　）、敬語の使い分けはとても難しい。',
      subPrompt: 'Bagi pelajar asing, membedakan penggunaan keigo sangat sulit.',
      speechText: '留学生にとって、敬語の使い分けはとても難しい。',
      options: ['に対して', 'にとって', 'について', 'によって'],
      correctIndex: 1,
      explanationId:
        'にとって menyatakan sudut pandang atau penilaian dari posisi pihak tersebut ("bagi…").',
    },
    {
      id: 'pd-n3-2',
      level: 'N3',
      pairFocus: 'にとって vs に対して',
      prompt: 'お客様（　）丁寧な言葉で対応する。',
      subPrompt: 'Melayani terhadap pelanggan dengan bahasa yang sopan.',
      speechText: 'お客様に対して丁寧な言葉で対応する。',
      options: ['にとって', 'に対して', 'によって', 'のおかげで'],
      correctIndex: 1,
      explanationId:
        'に対して menandai sasaran tindakan atau sikap ("terhadap…").',
    },
    {
      id: 'pd-n3-3',
      level: 'N3',
      pairFocus: 'によって vs について',
      prompt: '国や地域（　）、食文化は大きく異なる。',
      subPrompt: 'Tergantung negara dan daerahnya, budaya makan sangat berbeda.',
      speechText: '国や地域によって、食文化は大きく異なる。',
      options: ['について', 'によって', 'にとって', 'にわたって'],
      correctIndex: 1,
      explanationId:
        'によって menyatakan perbedaan yang bergantung pada kondisi ("tergantung pada…").',
    },
    {
      id: 'pd-n3-4',
      level: 'N3',
      pairFocus: 'おかげで vs せいで',
      prompt: '先生のアドバイス（　）、無事N3に合格できました。',
      subPrompt: 'Berkat nasihat guru, saya berhasil lulus N3.',
      speechText: '先生のアドバイスのおかげで、無事N3に合格できました。',
      options: ['のせいで', 'のおかげで', 'のかわりに', 'のわりに'],
      correctIndex: 1,
      explanationId:
        'おかげで dipakai untuk sebab yang membawa hasil positif ("berkat…"), sedangkan せいで untuk hasil negatif ("gara-gara…").',
    },
    {
      id: 'pd-n3-5',
      level: 'N3',
      pairFocus: 'うちに vs あいだに',
      prompt: '忘れない（　）、今のうちにメモしておこう。',
      subPrompt: 'Selagi belum lupa, mari catat sekarang juga.',
      speechText: '忘れないうちに、今のうちにメモしておこう。',
      options: ['あいだに', 'うちに', 'たびに', 'ところに'],
      correctIndex: 1,
      explanationId:
        '〜ないうちに berarti "sebelum terjadi perubahan keadaan (sebelum lupa)".',
    },
  ],
  N2: [
    {
      id: 'pd-n2-1',
      level: 'N2',
      pairFocus: 'ものの vs くせに',
      prompt: '参考書を買った（　）、まだ一ページも開いていない。',
      subPrompt: 'Meskipun sudah membeli buku referensi, belum membuka satu halaman pun.',
      speechText: '参考書を買ったものの、まだ一ページも開いていない。',
      options: ['ものの', 'くせに', 'うえで', 'ばかりに'],
      correctIndex: 0,
      explanationId:
        'ものの menyatakan pertentangan bernada agak formal/objektif ("walaupun sudah…, kenyataannya…"). くせに bernada menyindir orang lain.',
    },
    {
      id: 'pd-n2-2',
      level: 'N2',
      pairFocus: 'をはじめ vs を中心に',
      prompt: '東京（　）、全国で新しい交通ルールが導入された。',
      subPrompt: 'Dimulai dari Tokyo (sebagai contoh utama), aturan baru diterapkan secara nasional.',
      speechText: '東京をはじめ、全国で新しい交通ルールが導入された。',
      options: ['をはじめ', 'にかけて', 'にわたって', 'をめぐって'],
      correctIndex: 0,
      explanationId:
        'をはじめ menyorot satu contoh representatif paling menonjol ("dimulai dari… / seperti… dan lainnya").',
    },
    {
      id: 'pd-n2-3',
      level: 'N2',
      pairFocus: 'をめぐって vs に基づいて',
      prompt: '新しい労働時間のルール（　）、激しい議論が続いている。',
      subPrompt: 'Perdebatan sengit terus berlangsung seputar aturan jam kerja baru.',
      speechText: '新しい労働時間のルールをめぐって、激しい議論が続いている。',
      options: ['に基づいて', 'をめぐって', 'に応じて', 'に沿って'],
      correctIndex: 1,
      explanationId:
        'をめぐって dipakai saat beberapa pihak berdebat/berselisih mengenai satu topik pusat ("seputar…").',
    },
    {
      id: 'pd-n2-4',
      level: 'N2',
      pairFocus: 'に応じて vs に反して',
      prompt: '経験や能力（　）、担当する業務が決まります。',
      subPrompt: 'Tugas yang ditangani ditentukan sesuai pengalaman dan kemampuan.',
      speechText: '経験や能力に応じて、担当する業務が決まります。',
      options: ['に反して', 'に応じて', 'にかかわらず', 'に先立って'],
      correctIndex: 1,
      explanationId:
        'に応じて berarti menyesuaikan secara proporsional dengan kondisi ("sesuai dengan…").',
    },
  ],
  N1: [
    {
      id: 'pd-n1-1',
      level: 'N1',
      pairFocus: 'を問わず vs を余儀なくされる',
      prompt: 'この講座は年齢や国籍（　）、誰でも参加できる。',
      subPrompt: 'Kursus ini terbuka bagi siapa saja tanpa memandang usia maupun kebangsaan.',
      speechText: 'この講座は年齢や国籍を問わず、誰でも参加できる。',
      options: ['を問わず', 'を皮切りに', 'をおいて', 'をもって'],
      correctIndex: 0,
      explanationId:
        'を問わず menyatakan bahwa syarat/batas tertentu tidak menjadi penghalang ("tanpa memandang…").',
    },
    {
      id: 'pd-n1-2',
      level: 'N1',
      pairFocus: 'をもって vs に際して',
      prompt: '本日の営業は午後五時（　）終了いたします。',
      subPrompt: 'Jam operasional hari ini resmi berakhir pada pukul 5 sore.',
      speechText: '本日の営業は午後五時をもって終了いたします。',
      options: ['をもって', 'に反して', 'をよそに', 'に至っては'],
      correctIndex: 0,
      explanationId:
        'をもって dalam pengumuman formal menandai batas waktu resmi berakhirnya suatu layanan/acara.',
    },
    {
      id: 'pd-n1-3',
      level: 'N1',
      pairFocus: 'をよそに vs を踏まえて',
      prompt: '周囲の心配（　）、彼は一人で起業に踏み切った。',
      subPrompt: 'Tanpa memedulikan kekhawatiran sekitar, ia nekat memulai usaha sendiri.',
      speechText: '周囲の心配をよそに、彼は一人で起業に踏み切った。',
      options: ['を踏まえて', 'をよそに', 'に応じて', 'にかけては'],
      correctIndex: 1,
      explanationId:
        'をよそに berarti bertindak tanpa menghiraukan reaksi/kekhawatiran pihak sekitar.',
    },
    {
      id: 'pd-n1-4',
      level: 'N1',
      pairFocus: 'を踏まえて vs に先立って',
      prompt: '前回のアンケート結果（　）、改善案を作成した。',
      subPrompt: 'Berdasarkan hasil survei sebelumnya, kami menyusun rencana perbaikan.',
      speechText: '前回のアンケート結果を踏まえて、改善案を作成した。',
      options: ['を踏まえて', 'を皮切りに', 'を限りに', 'をよそに'],
      correctIndex: 0,
      explanationId:
        'を踏まえて berarti menjadikan fakta/hasil sebelumnya sebagai pijakan keputusan berikutnya.',
    },
  ],
};

function inferPairFocus(item: FoundationQuizItem, level: JlptLevel): string {
  const joined = item.options.slice(0, 2).join(' vs ');
  if (joined.trim().length > 0 && joined.length <= 24) {
    return joined;
  }
  return `Partikel & Penghubung ${level}`;
}

export function getParticleDrillPool(level: JlptLevel): ParticleDrillItem[] {
  const baseByLevel: Record<JlptLevel, FoundationQuizItem[]> = {
    N5: N5_PARTICLE_QUIZ,
    N4: N4_PARTICLE_QUIZ,
    N3: N3_PARTICLE_QUIZ,
    N2: N2_CONNECTOR_QUIZ,
    N1: N1_CONTRAST_QUIZ,
  };

  const baseMapped: ParticleDrillItem[] = baseByLevel[level].map((item) => ({
    ...item,
    level,
    pairFocus: inferPairFocus(item, level),
  }));

  return [...EXTRA_PARTICLE_DRILLS[level], ...baseMapped];
}

/**
 * Additional high-frequency JLPT trap verbs & adjectives merged with CONJUGATION_ENTRIES
 * so conjugation drills cover classic irregular/godan traps (行く, 帰る, いい, 泳ぐ, 話す, 起きる).
 */
const EXTRA_CONJUGATION_ENTRIES: ConjugationEntry[] = [
  {
    id: 'v-iku',
    word: '行く',
    reading: 'いく',
    meaningId: 'pergi',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · pengecualian 行く)',
    ruleNoteId:
      'Pengecualian penting! 行く → て形 menjadi 行って dan た形 menjadi 行った (bukan 行いて).',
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
    id: 'v-kaeru',
    word: '帰る',
    reading: 'かえる',
    meaningId: 'pulang',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · jebakan akhiran る)',
    ruleNoteId:
      'Walau berakhiran -eru, 帰る adalah Godan! て形 → 帰って, ない形 → 帰らない.',
    forms: {
      dictionary: '帰る',
      polite: '帰ります',
      teForm: '帰って',
      naiForm: '帰らない',
      taForm: '帰った',
      potential: '帰れる',
      volitional: '帰ろう',
      passive: '帰られる',
      causative: '帰らせる',
    },
    formReadings: {
      dictionary: 'かえる',
      polite: 'かえります',
      teForm: 'かえって',
      naiForm: 'かえらない',
      taForm: 'かえった',
      potential: 'かえれる',
      volitional: 'かえろう',
      passive: 'かえられる',
      causative: 'かえらせる',
    },
  },
  {
    id: 'v-hanasu',
    word: '話す',
    reading: 'はなす',
    meaningId: 'berbicara',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · す)',
    ruleNoteId: 'Akhiran す → て形 menjadi して, ない形 menjadi さない.',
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
    id: 'v-oyogu',
    word: '泳ぐ',
    reading: 'およぐ',
    meaningId: 'berenang',
    group: 'godan',
    groupLabel: 'Grup 1 (Godan · ぐ)',
    ruleNoteId:
      'Akhiran ぐ → て形 menjadi いで (bersuara/dakuten), た形 menjadi いだ.',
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
    id: 'v-okiru',
    word: '起きる',
    reading: 'おきる',
    meaningId: 'bangun tidur',
    group: 'ichidan',
    groupLabel: 'Grup 2 (Ichidan · いる)',
    ruleNoteId:
      'Grup 2 (Ichidan): buang る lalu tambahkan ます・て・ない・た・られる・よう.',
    forms: {
      dictionary: '起きる',
      polite: '起きます',
      teForm: '起きて',
      naiForm: '起きない',
      taForm: '起きた',
      potential: '起きられる',
      volitional: '起きよう',
      passive: '起きられる',
      causative: '起きさせる',
    },
    formReadings: {
      dictionary: 'おきる',
      polite: 'おきます',
      teForm: 'おきて',
      naiForm: 'おきない',
      taForm: 'おきた',
      potential: 'おきられる',
      volitional: 'おきよう',
      passive: 'おきられる',
      causative: 'おきさせる',
    },
  },
  {
    id: 'a-ii',
    word: 'いい（良い）',
    reading: 'いい',
    meaningId: 'bagus / baik',
    group: 'i-adj',
    groupLabel: 'Kata Sifat-い (Pengecualian)',
    ruleNoteId:
      'Kata sifat いい selalu berubah memakai akar よ-: よくない (negatif), よかった (lampau), よくて (sambung).',
    forms: {
      dictionary: 'いい',
      polite: 'いいです',
      teForm: 'よくて',
      naiForm: 'よくない',
      taForm: 'よかった',
      potential: '—',
      volitional: '—',
      passive: '—',
      causative: '—',
    },
    formReadings: {
      dictionary: 'いい',
      polite: 'いいです',
      teForm: 'よくて',
      naiForm: 'よくない',
      taForm: 'よかった',
    },
  },
];

export function getAllConjugationEntries(): ConjugationEntry[] {
  const seen = new Set<string>();
  const merged: ConjugationEntry[] = [];
  for (const entry of [...CONJUGATION_ENTRIES, ...EXTRA_CONJUGATION_ENTRIES]) {
    if (!seen.has(entry.id)) {
      seen.add(entry.id);
      merged.push(entry);
    }
  }
  return merged;
}

export interface ConjugationDrillItem {
  id: string;
  entryId: string;
  baseWord: string;
  baseReading: string;
  meaningId: string;
  group: ConjugationEntry['group'];
  groupLabel: string;
  targetForm: ConjugationTargetFormKey;
  targetFormLabelJa: string;
  targetFormLabelId: string;
  correctAnswer: string;
  correctReading: string;
  options: string[];
  correctIndex: number;
  ruleNoteId: string;
  speechText: string;
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed || 1) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildPlausibleConjugationDistractors(
  entry: ConjugationEntry,
  targetForm: ConjugationTargetFormKey,
  seed: number,
): string[] {
  const correct = entry.forms[targetForm];
  const pool = new Set<string>();

  // 1. Add classic learner mistake traps for specific well-known verbs/adjectives
  const stem = entry.word.replace(/[うくぐすつぬぶむる]$/, '').replace(/（.*）$/, '');
  if (entry.id === 'v-iku' && targetForm === 'teForm') pool.add('行いて');
  if (entry.id === 'v-iku' && targetForm === 'taForm') pool.add('行いた');
  if (entry.id === 'v-kaeru' && targetForm === 'teForm') pool.add('帰て');
  if (entry.id === 'v-kaeru' && targetForm === 'naiForm') pool.add('帰ない');
  if (entry.id === 'v-kau' && targetForm === 'naiForm') pool.add('買あない');
  if (entry.id === 'v-oyogu' && targetForm === 'teForm') pool.add('泳いて');
  if (entry.id === 'a-ii' && targetForm === 'naiForm') pool.add('いくない');
  if (entry.id === 'a-ii' && targetForm === 'taForm') pool.add('いかった');
  if (entry.id === 'a-ii' && targetForm === 'teForm') pool.add('いくて');

  // 2. Pull other valid non-dash forms of the exact same word
  const otherKeys: ConjugationTargetFormKey[] = [
    'polite',
    'teForm',
    'naiForm',
    'taForm',
    'potential',
    'volitional',
    'passive',
    'causative',
  ];
  for (const key of otherKeys) {
    const candidate = entry.forms[key];
    if (
      key !== targetForm &&
      candidate &&
      candidate !== '—' &&
      candidate !== '-' &&
      candidate !== correct
    ) {
      pool.add(candidate);
    }
  }

  // 3. Fallback synthetic distractors if entry is an adjective with fewer than 4 forms
  if (pool.size < 3 && stem) {
    for (const suffix of ['くない', 'かった', 'くて', 'じゃない', 'だった', 'です']) {
      const synth = `${stem}${suffix}`;
      if (synth !== correct) pool.add(synth);
    }
  }

  const ordered = deterministicShuffle(Array.from(pool), seed + 17);
  return ordered.slice(0, 3);
}

export function buildParticleDrillSession(params: {
  level: JlptLevel;
  count: number;
  seed?: number;
}): ParticleDrillItem[] {
  const { level, count, seed = Date.now() } = params;
  const pool = getParticleDrillPool(level);
  const shuffled = deterministicShuffle(pool, seed);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function buildConjugationDrillSession(params: {
  level: JlptLevel;
  selectedForms?: ConjugationTargetFormKey[];
  groupFilter?: 'all' | ConjugationEntry['group'];
  count: number;
  seed?: number;
}): ConjugationDrillItem[] {
  const {
    level,
    selectedForms,
    groupFilter = 'all',
    count,
    seed = Date.now(),
  } = params;

  const activeForms: ConjugationTargetFormKey[] =
    selectedForms && selectedForms.length > 0
      ? selectedForms
      : DEFAULT_FORMS_BY_LEVEL[level];

  const entries = getAllConjugationEntries().filter(
    (entry) => groupFilter === 'all' || entry.group === groupFilter,
  );

  const formMetaMap = new Map(CONJUGATION_FORM_META.map((m) => [m.key, m]));
  const candidates: Array<{
    entry: ConjugationEntry;
    form: ConjugationTargetFormKey;
  }> = [];

  for (const entry of entries) {
    for (const form of activeForms) {
      const ans = entry.forms[form];
      if (ans && ans !== '—' && ans !== '-') {
        candidates.push({ entry, form });
      }
    }
  }

  const shuffled = deterministicShuffle(candidates, seed);
  const picked = shuffled.slice(0, Math.min(count, shuffled.length));

  return picked.map(({ entry, form }, idx) => {
    const meta = formMetaMap.get(form)!;
    const correctAnswer = entry.forms[form];
    const correctReading = entry.formReadings?.[form] ?? correctAnswer;
    const distractors = buildPlausibleConjugationDistractors(
      entry,
      form,
      seed + idx * 31,
    );
    const allOptions = deterministicShuffle(
      [correctAnswer, ...distractors],
      seed + idx * 97 + 5,
    );
    const correctIndex = allOptions.indexOf(correctAnswer);

    return {
      id: `conj-${entry.id}-${form}-${idx}`,
      entryId: entry.id,
      baseWord: entry.word,
      baseReading: entry.reading,
      meaningId: entry.meaningId,
      group: entry.group,
      groupLabel: entry.groupLabel,
      targetForm: form,
      targetFormLabelJa: meta.labelJa,
      targetFormLabelId: meta.labelId,
      correctAnswer,
      correctReading,
      options: allOptions,
      correctIndex: correctIndex >= 0 ? correctIndex : 0,
      ruleNoteId: entry.ruleNoteId,
      speechText: correctAnswer,
    };
  });
}
