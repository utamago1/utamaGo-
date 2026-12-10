import type { JlptLevel } from '../data/utamagoContent';
import {
  findKanjiEntriesInWord,
  getKanjiShortMeaning,
  type KanjiEntry,
} from './kanjiData';

export interface LocalReadingGloss {
  reading: string;
  meaningId: string;
  meaningEn: string;
  partOfSpeechId: string;
  partOfSpeechEn: string;
  jlptLevel?: JlptLevel;
}

export interface ResolvedLocalVocab {
  reading: string;
  meaning: string;
  partOfSpeech: string;
  jlptLevel?: JlptLevel;
  isExact: boolean;
}

/**
 * Curated instant glossary for Japanese prefectures, major cities, countries,
 * cultural landmarks, and high-frequency news/reading compounds absent from
 * standard JLPT N5-N1 kosakata lists.
 */
const PLACE_NAMES: Record<string, { reading: string; id: string; en: string }> = {
  // Countries & World Cities
  日本: { reading: 'にほん', id: 'Jepang', en: 'Japan' },
  中国: { reading: 'ちゅうごく', id: 'Tiongkok / Cina', en: 'China' },
  韓国: { reading: 'かんこく', id: 'Korea Selatan', en: 'South Korea' },
  米国: { reading: 'べいこく', id: 'Amerika Serikat', en: 'United States' },
  英国: { reading: 'えいこく', id: 'Inggris / Britania Raya', en: 'United Kingdom' },
  台湾: { reading: 'たいわん', id: 'Taiwan', en: 'Taiwan' },
  北京: { reading: 'ぺきん', id: 'Beijing (ibu kota Tiongkok)', en: 'Beijing (capital of China)' },
  上海: { reading: 'しゃんはい', id: 'Shanghai', en: 'Shanghai' },
  香港: { reading: 'ほんこん', id: 'Hong Kong', en: 'Hong Kong' },
  欧州: { reading: 'おうしゅう', id: 'Eropa', en: 'Europe' },
  中東: { reading: 'ちゅうとう', id: 'Timur Tengah', en: 'Middle East' },
  豪州: { reading: 'ごうしゅう', id: 'Australia', en: 'Australia' },
  米国防: { reading: 'べいこくぼう', id: 'Pertahanan AS', en: 'US Defense' },

  // 47 Japanese Prefectures (base names)
  北海道: { reading: 'ほっかいどう', id: 'Hokkaido (prefektur paling utara Jepang)', en: 'Hokkaido (northernmost prefecture of Japan)' },
  青森: { reading: 'あおもり', id: 'Aomori (prefektur/kota di Jepang)', en: 'Aomori (prefecture/city in Japan)' },
  岩手: { reading: 'いわて', id: 'Iwate (prefektur di Jepang)', en: 'Iwate (prefecture in Japan)' },
  宮城: { reading: 'みやぎ', id: 'Miyagi (prefektur di Jepang)', en: 'Miyagi (prefecture in Japan)' },
  秋田: { reading: 'あきた', id: 'Akita (prefektur/kota di Jepang)', en: 'Akita (prefecture/city in Japan)' },
  山形: { reading: 'やまがた', id: 'Yamagata (prefektur/kota di Jepang)', en: 'Yamagata (prefecture/city in Japan)' },
  福島: { reading: 'ふくしま', id: 'Fukushima (prefektur/kota di Jepang)', en: 'Fukushima (prefecture/city in Japan)' },
  茨城: { reading: 'いばらき', id: 'Ibaraki (prefektur di Jepang)', en: 'Ibaraki (prefecture in Japan)' },
  栃木: { reading: 'とちぎ', id: 'Tochigi (prefektur di Jepang)', en: 'Tochigi (prefecture in Japan)' },
  群馬: { reading: 'ぐんま', id: 'Gunma (prefektur di Jepang)', en: 'Gunma (prefecture in Japan)' },
  埼玉: { reading: 'さいたま', id: 'Saitama (prefektur/kota dekat Tokyo)', en: 'Saitama (prefecture/city near Tokyo)' },
  千葉: { reading: 'ちば', id: 'Chiba (prefektur/kota dekat Tokyo)', en: 'Chiba (prefecture/city near Tokyo)' },
  東京: { reading: 'とうきょう', id: 'Tokyo (ibu kota Jepang)', en: 'Tokyo (capital of Japan)' },
  東京都: { reading: 'とうきょうと', id: 'Metropolis Tokyo', en: 'Tokyo Metropolis' },
  神奈川: { reading: 'かながわ', id: 'Kanagawa (prefektur di Jepang)', en: 'Kanagawa (prefecture in Japan)' },
  新潟: { reading: 'にいがた', id: 'Niigata (prefektur/kota terkenal dengan beras & sake)', en: 'Niigata (prefecture/city known for rice & sake)' },
  富山: { reading: 'とやま', id: 'Toyama (prefektur/kota di Jepang)', en: 'Toyama (prefecture/city in Japan)' },
  石川: { reading: 'いしかわ', id: 'Ishikawa (prefektur di Jepang)', en: 'Ishikawa (prefecture in Japan)' },
  福井: { reading: 'ふくい', id: 'Fukui (prefektur/kota di Jepang)', en: 'Fukui (prefecture/city in Japan)' },
  山梨: { reading: 'やまなし', id: 'Yamanashi (prefektur di Jepang)', en: 'Yamanashi (prefecture in Japan)' },
  長野: { reading: 'ながの', id: 'Nagano (prefektur/kota di Jepang)', en: 'Nagano (prefecture/city in Japan)' },
  岐阜: { reading: 'ぎふ', id: 'Gifu (prefektur/kota di Jepang)', en: 'Gifu (prefecture/city in Japan)' },
  静岡: { reading: 'しずおか', id: 'Shizuoka (prefektur/kota di Jepang)', en: 'Shizuoka (prefecture/city in Japan)' },
  愛知: { reading: 'あいち', id: 'Aichi (prefektur di Jepang)', en: 'Aichi (prefecture in Japan)' },
  三重: { reading: 'みえ', id: 'Mie (prefektur di Jepang)', en: 'Mie (prefecture in Japan)' },
  滋賀: { reading: 'しが', id: 'Shiga (prefektur di Jepang)', en: 'Shiga (prefecture in Japan)' },
  京都: { reading: 'きょうと', id: 'Kyoto (kota bersejarah di Jepang)', en: 'Kyoto (historic city in Japan)' },
  大阪: { reading: 'おおさか', id: 'Osaka (kota besar di wilayah Kansai)', en: 'Osaka (major city in Kansai)' },
  兵庫: { reading: 'ひょうご', id: 'Hyogo (prefektur di Jepang)', en: 'Hyogo (prefecture in Japan)' },
  奈良: { reading: 'なら', id: 'Nara (kota & prefektur bersejarah di Jepang)', en: 'Nara (historic city & prefecture in Japan)' },
  和歌山: { reading: 'わかやま', id: 'Wakayama (prefektur/kota di Jepang)', en: 'Wakayama (prefecture/city in Japan)' },
  鳥取: { reading: 'とっとり', id: 'Tottori (prefektur/kota di Jepang)', en: 'Tottori (prefecture/city in Japan)' },
  島根: { reading: 'しまね', id: 'Shimane (prefektur di Jepang)', en: 'Shimane (prefecture in Japan)' },
  岡山: { reading: 'おかやま', id: 'Okayama (prefektur/kota di Jepang)', en: 'Okayama (prefecture/city in Japan)' },
  広島: { reading: 'ひろしま', id: 'Hiroshima (prefektur/kota di Jepang)', en: 'Hiroshima (prefecture/city in Japan)' },
  山口: { reading: 'やまぐち', id: 'Yamaguchi (prefektur/kota di Jepang)', en: 'Yamaguchi (prefecture/city in Japan)' },
  徳島: { reading: 'とくしま', id: 'Tokushima (prefektur/kota di Jepang)', en: 'Tokushima (prefecture/city in Japan)' },
  香川: { reading: 'かがわ', id: 'Kagawa (prefektur di Jepang)', en: 'Kagawa (prefecture in Japan)' },
  愛媛: { reading: 'えひめ', id: 'Ehime (prefektur di Jepang)', en: 'Ehime (prefecture in Japan)' },
  高知: { reading: 'こうち', id: 'Kochi (prefektur/kota di Jepang)', en: 'Kochi (prefecture/city in Japan)' },
  福岡: { reading: 'ふくおか', id: 'Fukuoka (prefektur/kota di Kyushu)', en: 'Fukuoka (prefecture/city in Kyushu)' },
  佐賀: { reading: 'さが', id: 'Saga (prefektur/kota di Kyushu)', en: 'Saga (prefecture/city in Kyushu)' },
  長崎: { reading: 'ながさき', id: 'Nagasaki (prefektur/kota di Kyushu)', en: 'Nagasaki (prefecture/city in Kyushu)' },
  熊本: { reading: 'くまもと', id: 'Kumamoto (prefektur/kota di Kyushu)', en: 'Kumamoto (prefecture/city in Kyushu)' },
  大分: { reading: 'おおいた', id: 'Oita (prefektur/kota di Kyushu)', en: 'Oita (prefecture/city in Kyushu)' },
  宮崎: { reading: 'みやざき', id: 'Miyazaki (prefektur/kota di Kyushu)', en: 'Miyazaki (prefecture/city in Kyushu)' },
  鹿児島: { reading: 'かごしま', id: 'Kagoshima (prefektur/kota di Kyushu)', en: 'Kagoshima (prefecture/city in Kyushu)' },
  沖縄: { reading: 'おきなわ', id: 'Okinawa (prefektur kepulauan di selatan Jepang)', en: 'Okinawa (southern island prefecture of Japan)' },

  // Major Cities, Districts, Regions & Landmarks
  札幌: { reading: 'さっぽろ', id: 'Sapporo (ibu kota Hokkaido)', en: 'Sapporo (capital of Hokkaido)' },
  仙台: { reading: 'せんだい', id: 'Sendai (kota besar di Tohoku)', en: 'Sendai (major city in Tohoku)' },
  横浜: { reading: 'よこはま', id: 'Yokohama (kota pelabuhan dekat Tokyo)', en: 'Yokohama (port city near Tokyo)' },
  名古屋: { reading: 'なごや', id: 'Nagoya (kota besar di Aichi)', en: 'Nagoya (major city in Aichi)' },
  神戸: { reading: 'こうべ', id: 'Kobe (kota pelabuhan di Hyogo)', en: 'Kobe (port city in Hyogo)' },
  梅田: { reading: 'うめだ', id: 'Umeda (kawasan pusat bisnis di Osaka)', en: 'Umeda (major commercial district in Osaka)' },
  渋谷: { reading: 'しぶや', id: 'Shibuya (distrik terkenal di Tokyo)', en: 'Shibuya (famous district in Tokyo)' },
  新宿: { reading: 'しんじゅく', id: 'Shinjuku (distrik pusat di Tokyo)', en: 'Shinjuku (central district in Tokyo)' },
  銀座: { reading: 'ぎんざ', id: 'Ginza (kawasan perbelanjaan di Tokyo)', en: 'Ginza (shopping district in Tokyo)' },
  浅草: { reading: 'あさくさ', id: 'Asakusa (kawasan bersejarah di Tokyo)', en: 'Asakusa (historic district in Tokyo)' },
  浦和: { reading: 'うらわ', id: 'Urawa (kawasan di Kota Saitama)', en: 'Urawa (district in Saitama City)' },
  大宮: { reading: 'おおみや', id: 'Omiya (kawasan pusat di Kota Saitama)', en: 'Omiya (central district in Saitama City)' },
  男鹿: { reading: 'おが', id: 'Oga (kota/semenanjung di Prefektur Akita)', en: 'Oga (city/peninsula in Akita Prefecture)' },
  関東: { reading: 'かんとう', id: 'Wilayah Kanto (sekitar Tokyo)', en: 'Kanto region (greater Tokyo area)' },
  関西: { reading: 'かんさい', id: 'Wilayah Kansai (Osaka, Kyoto, Nara, dll.)', en: 'Kansai region (Osaka, Kyoto, Nara, etc.)' },
  東北: { reading: 'とうほく', id: 'Wilayah Tohoku (timur laut Honshu)', en: 'Tohoku region (northeastern Honshu)' },
  九州: { reading: 'きゅうしゅう', id: 'Pulau / Wilayah Kyushu', en: 'Kyushu island / region' },
  四国: { reading: 'しこく', id: 'Pulau / Wilayah Shikoku', en: 'Shikoku island / region' },
  本州: { reading: 'ほんしゅう', id: 'Pulau Honshu (pulau utama Jepang)', en: 'Honshu (main island of Japan)' },
  東大寺: { reading: 'とうだいじ', id: 'Kuil Todai-ji (kuil Buddha bersejarah di Nara)', en: 'Todai-ji Temple (historic Buddhist temple in Nara)' },
  法華堂: { reading: 'ほっけどう', id: 'Aula Hokke-do (bangunan tertua di Kuil Todai-ji)', en: 'Hokke-do Hall (oldest building in Todai-ji Temple)' },
  富士山: { reading: 'ふじさん', id: 'Gunung Fuji', en: 'Mount Fuji' },
  大和: { reading: 'やまと', id: 'Yamato / Daiwa (nama historis wilayah Nara atau perusahaan)', en: 'Yamato / Daiwa (historic name for Nara region or company)' },
};

const CURATED_READING_GLOSSARY: Record<string, LocalReadingGloss> = {
  日本人: { reading: 'にほんじん', meaningId: 'Orang Jepang', meaningEn: 'Japanese person', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N5' },
  中学生: { reading: 'ちゅうがくせい', meaningId: 'Siswa SMP', meaningEn: 'Junior high school student', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N5' },
  高校生: { reading: 'こうこうせい', meaningId: 'Siswa SMA', meaningEn: 'High school student', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N5' },
  小学生: { reading: 'しょうがくせい', meaningId: 'Siswa SD', meaningEn: 'Elementary school student', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N5' },
  大学生: { reading: 'だいがくせい', meaningId: 'Mahasiswa', meaningEn: 'University student', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N5' },
  寿司: { reading: 'すし', meaningId: 'Sushi (makanan khas Jepang)', meaningEn: 'Sushi', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N5' },
  和食: { reading: 'わしょく', meaningId: 'Masakan tradisional Jepang', meaningEn: 'Traditional Japanese cuisine', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N4' },
  日本酒: { reading: 'にほんしゅ', meaningId: 'Sake Jepang (minuman fermentasi beras)', meaningEn: 'Japanese sake (rice wine)', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N4' },
  産休: { reading: 'さんきゅう', meaningId: 'Cuti melahirkan', meaningEn: 'Maternity leave', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N3' },
  育休: { reading: 'いくきゅう', meaningId: 'Cuti mengasuh anak', meaningEn: 'Childcare leave', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N3' },
  全額: { reading: 'ぜんがく', meaningId: 'Jumlah penuh / seluruh biaya', meaningEn: 'Full amount / total sum', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N2' },
  陽葵: { reading: 'ひまり', meaningId: 'Himari (nama populer anak perempuan Jepang)', meaningEn: 'Himari (popular Japanese girl name)', partOfSpeechId: 'Nama orang', partOfSpeechEn: 'Given name' },
  金剛力士像: { reading: 'こんごうりきしぞう', meaningId: 'Patung Kongo Rikishi (penjaga gerbang kuil Buddha)', meaningEn: 'Kongo Rikishi guardian deity statue', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun' },
  力士: { reading: 'りきし', meaningId: 'Pegulat sumo / penjaga perkasa', meaningEn: 'Sumo wrestler / strong guardian', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N2' },
  拠点: { reading: 'きょてん', meaningId: 'Basis / pusat kegiatan / markas', meaningEn: 'Base / hub / stronghold', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N2' },
  対戦: { reading: 'たいせん', meaningId: 'Pertandingan / berhadapan melawan', meaningEn: 'Match / competition against', partOfSpeechId: 'Kata benda / Kata kerja', partOfSpeechEn: 'Noun / Verb', jlptLevel: 'N2' },
  財団: { reading: 'ざいだん', meaningId: 'Yayasan / lembaga dana', meaningEn: 'Foundation / endowment', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N1' },
  起工式: { reading: 'きこうしき', meaningId: 'Upacara peletakan batu pertama (awal konstruksi)', meaningEn: 'Groundbreaking ceremony', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N1' },
  円筒形: { reading: 'えんとうがた', meaningId: 'Berbentuk silinder / tabung', meaningEn: 'Cylindrical shape', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N1' },
  地上: { reading: 'ちじょう', meaningId: 'Di atas permukaan tanah', meaningEn: 'Above ground / on the ground', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N3' },
  飲食: { reading: 'いんしょく', meaningId: 'Makan dan minum', meaningEn: 'Food and drink / dining', partOfSpeechId: 'Kata benda / Kata kerja', partOfSpeechEn: 'Noun / Verb', jlptLevel: 'N2' },
  電光: { reading: 'でんこう', meaningId: 'Cahaya listrik / lampu LED', meaningEn: 'Electric light / illuminated', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N2' },
  掲示板: { reading: 'けいじばん', meaningId: 'Papan pengumuman / papan informasi', meaningEn: 'Bulletin board / notice board', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N2' },
  入館: { reading: 'にゅうかん', meaningId: 'Masuk ke gedung / museum / fasilitas', meaningEn: 'Entering a museum / hall / building', partOfSpeechId: 'Kata benda / Kata kerja', partOfSpeechEn: 'Noun / Verb', jlptLevel: 'N2' },
  英単語: { reading: 'えいたんご', meaningId: 'Kosakata bahasa Inggris', meaningEn: 'English vocabulary word', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N3' },
  力強: { reading: 'ちからづよ', meaningId: 'Kuat / bertenaga / penuh semangat (akar kata 力強い)', meaningEn: 'Powerful / reassuring / strong (stem of 力強い)', partOfSpeechId: 'Kata sifat', partOfSpeechEn: 'Adjective', jlptLevel: 'N2' },
  見守: { reading: 'みまも', meaningId: 'Mengawasi dengan hangat / menjaga (akar kata 見守る)', meaningEn: 'To watch over / look after (stem of 見守る)', partOfSpeechId: 'Kata kerja', partOfSpeechEn: 'Verb', jlptLevel: 'N2' },
  田口: { reading: 'たぐち', meaningId: 'Taguchi (nama keluarga Jepang)', meaningEn: 'Taguchi (Japanese surname)', partOfSpeechId: 'Nama orang', partOfSpeechEn: 'Surname' },
  天皇: { reading: 'てんのう', meaningId: 'Kaisar Jepang', meaningEn: 'Emperor of Japan', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N2' },
  か月: { reading: 'かげつ', meaningId: 'Bulan (satuan durasi/lama waktu)', meaningEn: 'Months (duration counter)', partOfSpeechId: 'Kata bantu bilangan', partOfSpeechEn: 'Counter', jlptLevel: 'N5' },
  ヶ月: { reading: 'かげつ', meaningId: 'Bulan (satuan durasi/lama waktu)', meaningEn: 'Months (duration counter)', partOfSpeechId: 'Kata bantu bilangan', partOfSpeechEn: 'Counter', jlptLevel: 'N5' },
  回戦: { reading: 'かいせん', meaningId: 'Babak / ronde pertandingan ke-...', meaningEn: 'Round / match number', partOfSpeechId: 'Kata bantu bilangan', partOfSpeechEn: 'Counter', jlptLevel: 'N2' },
  式典: { reading: 'しきてん', meaningId: 'Upacara resmi / seremoni', meaningEn: 'Official ceremony', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N1' },
  鮭: { reading: 'さけ', meaningId: 'Ikan salmon', meaningEn: 'Salmon', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N3' },
  像: { reading: 'ぞう', meaningId: 'Patung / arca / gambar figur', meaningEn: 'Statue / image / figure', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N3' },
  姿: { reading: 'すがた', meaningId: 'Sosok / wujud / penampilan', meaningEn: 'Figure / form / appearance', partOfSpeechId: 'Kata benda', partOfSpeechEn: 'Noun', jlptLevel: 'N3' },
};

const DAY_READINGS: Record<number, string> = {
  1: 'ついたち',
  2: 'ふつか',
  3: 'みっか',
  4: 'よっか',
  5: 'いつか',
  6: 'むいか',
  7: 'なのか',
  8: 'ようか',
  9: 'ここのか',
  10: 'とおか',
  14: 'じゅうよっか',
  20: 'はつか',
  24: 'にじゅうよっか',
};

const MONTH_NAMES_ID = [
  '',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_NAMES_EN = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function resolvePatternedTerm(
  word: string,
  readingHint: string,
  lang: 'id' | 'en',
): ResolvedLocalVocab | null {
  const isEn = lang === 'en';

  // Geographic suffix composition: 京都府, 新潟県, 男鹿市, 渋谷区, etc.
  const geoMatch = word.match(/^(.+)(県|府|市|区|町|村|都)$/);
  if (geoMatch) {
    const [, base, suffix] = geoMatch;
    const place = PLACE_NAMES[base];
    if (place) {
      const suffixReadingMap: Record<string, string> = {
        県: 'けん',
        府: 'ふ',
        市: 'し',
        区: 'く',
        町: 'まち',
        村: 'むら',
        都: 'と',
      };
      const suffixLabelId: Record<string, string> = {
        県: 'Prefektur',
        府: 'Prefektur',
        市: 'Kota',
        区: 'Distrik',
        町: 'Kota kecil',
        村: 'Desa',
        都: 'Metropolis',
      };
      const suffixLabelEn: Record<string, string> = {
        県: 'Prefecture',
        府: 'Prefecture',
        市: 'City',
        区: 'Ward',
        町: 'Town',
        村: 'Village',
        都: 'Metropolis',
      };
      const cleanName = (isEn ? place.en : place.id).split('(')[0].trim();
      return {
        reading: readingHint || `${place.reading}${suffixReadingMap[suffix] ?? ''}`,
        meaning: isEn
          ? `${cleanName} ${suffixLabelEn[suffix]}`
          : `${suffixLabelId[suffix]} ${cleanName} (Jepang)`,
        partOfSpeech: isEn ? 'Place name' : 'Nama tempat',
        isExact: true,
      };
    }
  }

  // Date: 1日〜31日
  const dayMatch = word.match(/^(\d{1,2})日$/);
  if (dayMatch) {
    const n = Number(dayMatch[1]);
    if (n >= 1 && n <= 31) {
      return {
        reading: readingHint || DAY_READINGS[n] || `${n}にち`,
        meaning: isEn
          ? `Day ${n} of the month / ${n} days`
          : `Tanggal ${n} / ${n} hari`,
        partOfSpeech: isEn ? 'Date / Counter' : 'Tanggal / Satuan hari',
        jlptLevel: 'N5',
        isExact: true,
      };
    }
  }

  // Month: 1月〜12月
  const monthMatch = word.match(/^(\d{1,2})月$/);
  if (monthMatch) {
    const n = Number(monthMatch[1]);
    if (n >= 1 && n <= 12) {
      return {
        reading: readingHint || `${n}がつ`,
        meaning: isEn
          ? `${MONTH_NAMES_EN[n]} (month ${n})`
          : `Bulan ${MONTH_NAMES_ID[n]}`,
        partOfSpeech: isEn ? 'Month' : 'Nama bulan',
        jlptLevel: 'N5',
        isExact: true,
      };
    }
  }

  // Year / Duration: 2026年, 50年
  const yearMatch = word.match(/^(\d{1,4})年$/);
  if (yearMatch) {
    const n = Number(yearMatch[1]);
    return {
      reading: readingHint || `${n}ねん`,
      meaning:
        n >= 1900
          ? isEn
            ? `Year ${n}`
            : `Tahun ${n}`
          : isEn
            ? `${n} year(s)`
            : `${n} tahun`,
      partOfSpeech: isEn ? 'Year / Counter' : 'Tahun / Satuan waktu',
      jlptLevel: 'N5',
      isExact: true,
    };
  }

  // Duration in months: 3か月, 6ヶ月
  const monthsDurMatch = word.match(/^(\d{1,3})[かヶ]月$/);
  if (monthsDurMatch) {
    const n = Number(monthsDurMatch[1]);
    return {
      reading: readingHint || `${n}かげつ`,
      meaning: isEn ? `${n} month(s)` : `${n} bulan`,
      partOfSpeech: isEn ? 'Duration counter' : 'Satuan durasi',
      jlptLevel: 'N5',
      isExact: true,
    };
  }

  return null;
}

/**
 * Looks up an exact local meaning from:
 * 1. Curated reading glossary & Japanese place/landmark dictionary
 * 2. Deterministic geographic/date/counter patterns (e.g. 京都府, 7日, 12月)
 * 3. Kanji database examples (`contoh` — 9,000+ compounds) and single-kanji entries (3,700+ kanji)
 */
export function lookupLocalReadingWord(
  rawWord: string,
  options: {
    readingHint?: string;
    kanjiEntries?: readonly KanjiEntry[];
    lang: 'id' | 'en';
  },
): ResolvedLocalVocab | null {
  const word = rawWord.trim();
  if (!word) return null;
  const readingHint = (options.readingHint ?? '').trim();
  const isEn = options.lang === 'en';

  // 1. Direct place name lookup
  const place = PLACE_NAMES[word];
  if (place) {
    return {
      reading: readingHint || place.reading,
      meaning: isEn ? place.en : place.id,
      partOfSpeech: isEn ? 'Place name' : 'Nama tempat',
      isExact: true,
    };
  }

  // 2. Direct curated reading glossary lookup
  const gloss = CURATED_READING_GLOSSARY[word];
  if (gloss) {
    return {
      reading: readingHint || gloss.reading,
      meaning: isEn ? gloss.meaningEn : gloss.meaningId,
      partOfSpeech: isEn ? gloss.partOfSpeechEn : gloss.partOfSpeechId,
      jlptLevel: gloss.jlptLevel,
      isExact: true,
    };
  }

  // 3. Patterned place suffixes & dates/counters
  const patterned = resolvePatternedTerm(word, readingHint, options.lang);
  if (patterned) return patterned;

  // 4. Built-in 3,730-kanji + 9,058-contoh database
  const kanjiEntries = options.kanjiEntries;
  if (kanjiEntries && kanjiEntries.length > 0) {
    // Single-kanji exact lookup
    if (Array.from(word).length === 1) {
      const kEntry = kanjiEntries.find((k) => k.kanji === word);
      if (kEntry) {
        const meaning = isEn
          ? kEntry.artiEn?.trim() || kEntry.arti.trim()
          : kEntry.arti.trim() || kEntry.artiEn?.trim() || '';
        if (meaning) {
          const defaultReading =
            kEntry.kunyomi[0] || kEntry.onyomi[0] || readingHint;
          return {
            reading: readingHint || defaultReading,
            meaning,
            partOfSpeech: isEn ? 'Kanji' : 'Kanji',
            jlptLevel: kEntry.level === 'N0' ? undefined : kEntry.level,
            isExact: true,
          };
        }
      }
    }

    // Exact match inside any Kanji entry's `contoh` vocabulary examples
    for (const kEntry of kanjiEntries) {
      if (!kEntry.contoh) continue;
      for (const ex of kEntry.contoh) {
        if (ex.kata === word) {
          const meaning = isEn
            ? ex.artiEn?.trim() || ex.arti.trim()
            : ex.arti.trim() || ex.artiEn?.trim() || '';
          if (meaning) {
            return {
              reading: readingHint || ex.baca,
              meaning,
              partOfSpeech: isEn ? 'Vocabulary' : 'Kosakata',
              jlptLevel: ex.kosakataLevel,
              isExact: true,
            };
          }
        }
      }
    }
  }

  return null;
}

/**
 * Guaranteed educational fallback for any unseen multi-kanji compound when online
 * lookup is unavailable: breaks down each constituent Kanji from our 3,730-kanji
 * database so the learner always sees the literal kanji meanings instead of an error.
 */
export function buildKanjiBreakdownFallback(
  rawWord: string,
  options: {
    readingHint?: string;
    kanjiByChar: ReadonlyMap<string, KanjiEntry>;
    lang: 'id' | 'en';
  },
): ResolvedLocalVocab | null {
  const word = rawWord.trim();
  if (!word || options.kanjiByChar.size === 0) return null;
  const isEn = options.lang === 'en';
  const parts = findKanjiEntriesInWord(word, options.kanjiByChar);
  const meaningful: string[] = [];

  for (const part of parts) {
    if (!part.entry) continue;
    const shortMeaning = isEn
      ? (part.entry.artiEn?.split(/[,;]/)[0]?.trim() ||
          getKanjiShortMeaning(part.entry))
      : getKanjiShortMeaning(part.entry);
    if (shortMeaning && shortMeaning !== '—') {
      meaningful.push(`${part.char} (${shortMeaning})`);
    }
  }

  if (meaningful.length === 0) return null;

  return {
    reading: (options.readingHint ?? '').trim(),
    meaning: isEn
      ? `Kanji breakdown: ${meaningful.join(' + ')}`
      : `Arti tiap kanji: ${meaningful.join(' + ')}`,
    partOfSpeech: isEn ? 'Kanji compound' : 'Gabungan kanji',
    isExact: false,
  };
}
