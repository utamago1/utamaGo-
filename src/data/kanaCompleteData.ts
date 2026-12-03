export type KanaScript = 'hiragana' | 'katakana';
export type KanaCategory = 'seion' | 'dakuten' | 'youon';

export interface KanaCharEntry {
  hiragana: string;
  katakana: string;
  romaji: string;
  category: KanaCategory;
  rowLabel: string;
  tipId: string;
  exampleJa: string;
  exampleReading: string;
  exampleId: string;
}

export interface KanaRowSpec {
  id: string;
  label: string;
  columns: 5 | 3;
  cells: Array<KanaCharEntry | null>;
}

export interface KanaSpecialRuleExample {
  wordA: string;
  readingA: string;
  meaningA: string;
  wordB: string;
  readingB: string;
  meaningB: string;
}

export interface KanaSpecialRule {
  id: string;
  titleId: string;
  titleEn: string;
  symbol: string;
  summaryId: string;
  summaryEn: string;
  examples: KanaSpecialRuleExample[];
}

function k(
  hiragana: string,
  katakana: string,
  romaji: string,
  category: KanaCategory,
  rowLabel: string,
  tipId: string,
  exampleJa: string,
  exampleReading: string,
  exampleId: string,
): KanaCharEntry {
  return {
    hiragana,
    katakana,
    romaji,
    category,
    rowLabel,
    tipId,
    exampleJa,
    exampleReading,
    exampleId,
  };
}

export const KANA_SEION_ROWS: KanaRowSpec[] = [
  {
    id: 'a',
    label: 'A',
    columns: 5,
    cells: [
      k('あ', 'ア', 'a', 'seion', 'A', 'Vokal "a" pendek dan jelas seperti "apa".', 'あさ', 'asa', 'pagi'),
      k('い', 'イ', 'i', 'seion', 'A', 'Vokal "i" seperti "ibu".', 'いぬ', 'inu', 'anjing'),
      k('う', 'ウ', 'u', 'seion', 'A', 'Vokal "u" dengan bibir rileks, tidak terlalu membulat.', 'うみ', 'umi', 'laut'),
      k('え', 'エ', 'e', 'seion', 'A', 'Vokal "e" taling seperti "enak".', 'えき', 'eki', 'stasiun'),
      k('お', 'オ', 'o', 'seion', 'A', 'Vokal "o" seperti "orang".', 'おちゃ', 'ocha', 'teh'),
    ],
  },
  {
    id: 'k',
    label: 'K',
    columns: 5,
    cells: [
      k('か', 'カ', 'ka', 'seion', 'K', 'Konsonan k + a.', 'かさ', 'kasa', 'payung'),
      k('き', 'キ', 'ki', 'seion', 'K', 'Konsonan k + i.', 'きって', 'kitte', 'perangko'),
      k('く', 'ク', 'ku', 'seion', 'K', 'Konsonan k + u.', 'くつ', 'kutsu', 'sepatu'),
      k('け', 'ケ', 'ke', 'seion', 'K', 'Konsonan k + e.', 'けさ', 'kesa', 'tadi pagi'),
      k('こ', 'コ', 'ko', 'seion', 'K', 'Konsonan k + o.', 'こえ', 'koe', 'suara'),
    ],
  },
  {
    id: 's',
    label: 'S',
    columns: 5,
    cells: [
      k('さ', 'サ', 'sa', 'seion', 'S', 'Konsonan s + a.', 'さかな', 'sakana', 'ikan'),
      k('し', 'シ', 'shi', 'seion', 'S', 'Dibaca "shi" lembut, bukan "si".', 'しろ', 'shiro', 'putih'),
      k('す', 'ス', 'su', 'seion', 'S', 'Konsonan s + u; di akhir kata "u" sering sangat ringan.', 'すし', 'sushi', 'sushi'),
      k('せ', 'セ', 'se', 'seion', 'S', 'Konsonan s + e.', 'せかい', 'sekai', 'dunia'),
      k('そ', 'ソ', 'so', 'seion', 'S', 'Konsonan s + o.', 'そら', 'sora', 'langit'),
    ],
  },
  {
    id: 't',
    label: 'T',
    columns: 5,
    cells: [
      k('た', 'タ', 'ta', 'seion', 'T', 'Konsonan t + a.', 'たまご', 'tamago', 'telur'),
      k('ち', 'チ', 'chi', 'seion', 'T', 'Dibaca "chi" seperti "cinta".', 'ちず', 'chizu', 'peta'),
      k('つ', 'ツ', 'tsu', 'seion', 'T', 'Dibaca "tsu" dengan desis t+s cepat.', 'つき', 'tsuki', 'bulan'),
      k('て', 'テ', 'te', 'seion', 'T', 'Konsonan t + e.', 'てがみ', 'tegami', 'surat'),
      k('と', 'ト', 'to', 'seion', 'T', 'Konsonan t + o.', 'とけい', 'tokei', 'jam'),
    ],
  },
  {
    id: 'n',
    label: 'N',
    columns: 5,
    cells: [
      k('な', 'ナ', 'na', 'seion', 'N', 'Konsonan n + a.', 'なつ', 'natsu', 'musim panas'),
      k('に', 'ニ', 'ni', 'seion', 'N', 'Konsonan n + i.', 'にく', 'niku', 'daging'),
      k('ぬ', 'ヌ', 'nu', 'seion', 'N', 'Konsonan n + u.', 'ぬの', 'nuno', 'kain'),
      k('ね', 'ネ', 'ne', 'seion', 'N', 'Konsonan n + e.', 'ねこ', 'neko', 'kucing'),
      k('の', 'ノ', 'no', 'seion', 'N', 'Konsonan n + o; juga partikel kepemilikan.', 'のみもの', 'nomimono', 'minuman'),
    ],
  },
  {
    id: 'h',
    label: 'H',
    columns: 5,
    cells: [
      k('は', 'ハ', 'ha', 'seion', 'H', 'Dibaca "ha", namun sebagai partikel topik dibaca "wa".', 'はな', 'hana', 'bunga'),
      k('ひ', 'ヒ', 'hi', 'seion', 'H', 'Konsonan h + i.', 'ひと', 'hito', 'orang'),
      k('ふ', 'フ', 'fu', 'seion', 'H', 'Hembusan lembut di antara "hu" dan "fu" tanpa menggigit bibir.', 'ふゆ', 'fuyu', 'musim dingin'),
      k('へ', 'ヘ', 'he', 'seion', 'H', 'Dibaca "he", namun sebagai partikel arah dibaca "e".', 'へや', 'heya', 'kamar'),
      k('ほ', 'ホ', 'ho', 'seion', 'H', 'Konsonan h + o.', 'ほし', 'hoshi', 'bintang'),
    ],
  },
  {
    id: 'm',
    label: 'M',
    columns: 5,
    cells: [
      k('ま', 'マ', 'ma', 'seion', 'M', 'Konsonan m + a.', 'まど', 'mado', 'jendela'),
      k('み', 'ミ', 'mi', 'seion', 'M', 'Konsonan m + i.', 'みず', 'mizu', 'air'),
      k('む', 'ム', 'mu', 'seion', 'M', 'Konsonan m + u.', 'むし', 'mushi', 'serangga'),
      k('め', 'メ', 'me', 'seion', 'M', 'Konsonan m + e.', 'めがね', 'megane', 'kacamata'),
      k('も', 'モ', 'mo', 'seion', 'M', 'Konsonan m + o.', 'もり', 'mori', 'hutan'),
    ],
  },
  {
    id: 'y',
    label: 'Y',
    columns: 5,
    cells: [
      k('や', 'ヤ', 'ya', 'seion', 'Y', 'Konsonan y + a.', 'やま', 'yama', 'gunung'),
      null,
      k('ゆ', 'ユ', 'yu', 'seion', 'Y', 'Konsonan y + u.', 'ゆき', 'yuki', 'salju'),
      null,
      k('よ', 'ヨ', 'yo', 'seion', 'Y', 'Konsonan y + o.', 'よる', 'yoru', 'malam'),
    ],
  },
  {
    id: 'r',
    label: 'R',
    columns: 5,
    cells: [
      k('ら', 'ラ', 'ra', 'seion', 'R', 'Ketukan lidah tunggal di antara "r" dan "l".', 'らいしゅう', 'raishuu', 'minggu depan'),
      k('り', 'リ', 'ri', 'seion', 'R', 'Ketukan lidah tunggal + i.', 'りんご', 'ringo', 'apel'),
      k('る', 'ル', 'ru', 'seion', 'R', 'Ketukan lidah tunggal + u.', 'るす', 'rusu', 'tidak di rumah'),
      k('れ', 'レ', 're', 'seion', 'R', 'Ketukan lidah tunggal + e.', 'れきし', 'rekishi', 'sejarah'),
      k('ろ', 'ロ', 'ro', 'seion', 'R', 'Ketukan lidah tunggal + o.', 'ろく', 'roku', 'enam'),
    ],
  },
  {
    id: 'w',
    label: 'W·N',
    columns: 5,
    cells: [
      k('わ', 'ワ', 'wa', 'seion', 'W', 'Konsonan w + a.', 'わたし', 'watashi', 'saya'),
      null,
      null,
      null,
      k('を', 'ヲ', 'wo', 'seion', 'W', 'Khusus partikel objek, diucapkan "o".', 'ほんをよむ', 'hon o yomu', 'membaca buku'),
    ],
  },
  {
    id: 'n-final',
    label: 'N',
    columns: 5,
    cells: [
      k('ん', 'ン', 'n', 'seion', 'N', 'Satu-satunya konsonan berdiri sendiri (1 ketukan penuh).', 'にほん', 'nihon', 'Jepang'),
      null,
      null,
      null,
      null,
    ],
  },
];

export const KANA_DAKUTEN_ROWS: KanaRowSpec[] = [
  {
    id: 'g',
    label: 'G (゛)',
    columns: 5,
    cells: [
      k('が', 'ガ', 'ga', 'dakuten', 'G', 'か + dakuten (゛) → ga.', 'がっこう', 'gakkou', 'sekolah'),
      k('ぎ', 'ギ', 'gi', 'dakuten', 'G', 'き + dakuten (゛) → gi.', 'ぎんこう', 'ginkou', 'bank'),
      k('ぐ', 'グ', 'gu', 'dakuten', 'G', 'く + dakuten (゛) → gu.', 'ぐあい', 'guai', 'kondisi'),
      k('げ', 'ゲ', 'ge', 'dakuten', 'G', 'け + dakuten (゛) → ge.', 'げんき', 'genki', 'sehat / semangat'),
      k('ご', 'ゴ', 'go', 'dakuten', 'G', 'こ + dakuten (゛) → go.', 'ごはん', 'gohan', 'nasi / makan'),
    ],
  },
  {
    id: 'z',
    label: 'Z (゛)',
    columns: 5,
    cells: [
      k('ざ', 'ザ', 'za', 'dakuten', 'Z', 'さ + dakuten (゛) → za.', 'ざっし', 'zasshi', 'majalah'),
      k('じ', 'ジ', 'ji', 'dakuten', 'Z', 'し + dakuten (゛) → ji (paling sering dipakai).', 'じかん', 'jikan', 'waktu'),
      k('ず', 'ズ', 'zu', 'dakuten', 'Z', 'す + dakuten (゛) → zu.', 'ずっと', 'zutto', 'terus-menerus'),
      k('ぜ', 'ゼ', 'ze', 'dakuten', 'Z', 'せ + dakuten (゛) → ze.', 'ぜんぶ', 'zenbu', 'semuanya'),
      k('ぞ', 'ゾ', 'zo', 'dakuten', 'Z', 'そ + dakuten (゛) → zo.', 'ぞう', 'zou', 'gajah'),
    ],
  },
  {
    id: 'd',
    label: 'D (゛)',
    columns: 5,
    cells: [
      k('だ', 'ダ', 'da', 'dakuten', 'D', 'た + dakuten (゛) → da.', 'だいがく', 'daigaku', 'universitas'),
      k('ぢ', 'ヂ', 'ji', 'dakuten', 'D', 'ち + dakuten (゛) → dibaca "ji" (jarang dipakai, contoh: はなぢ).', 'はなぢ', 'hanaji', 'mimisan'),
      k('づ', 'ヅ', 'zu', 'dakuten', 'D', 'つ + dakuten (゛) → dibaca "zu" (contoh: つづく).', 'つづく', 'tsuzuku', 'berlanjut'),
      k('で', 'デ', 'de', 'dakuten', 'D', 'て + dakuten (゛) → de.', 'でんしゃ', 'densha', 'kereta'),
      k('ど', 'ド', 'do', 'dakuten', 'D', 'と + dakuten (゛) → do.', 'どこ', 'doko', 'di mana'),
    ],
  },
  {
    id: 'b',
    label: 'B (゛)',
    columns: 5,
    cells: [
      k('ば', 'バ', 'ba', 'dakuten', 'B', 'は + dakuten (゛) → ba.', 'ばしょ', 'basho', 'tempat'),
      k('び', 'ビ', 'bi', 'dakuten', 'B', 'ひ + dakuten (゛) → bi.', 'びょういん', 'byouin', 'rumah sakit'),
      k('ぶ', 'ブ', 'bu', 'dakuten', 'B', 'ふ + dakuten (゛) → bu.', 'ぶんか', 'bunka', 'budaya'),
      k('べ', 'ベ', 'be', 'dakuten', 'B', 'へ + dakuten (゛) → be.', 'べんきょう', 'benkyou', 'belajar'),
      k('ぼ', 'ボ', 'bo', 'dakuten', 'B', 'ほ + dakuten (゛) → bo.', 'ぼうし', 'boushi', 'topi'),
    ],
  },
  {
    id: 'p',
    label: 'P (゜)',
    columns: 5,
    cells: [
      k('ぱ', 'パ', 'pa', 'dakuten', 'P', 'は + handakuten (゜) → pa.', 'パン', 'pan', 'roti'),
      k('ぴ', 'ピ', 'pi', 'dakuten', 'P', 'ひ + handakuten (゜) → pi.', 'えんぴつ', 'enpitsu', 'pensil'),
      k('ぷ', 'プ', 'pu', 'dakuten', 'P', 'ふ + handakuten (゜) → pu.', 'きっぷ', 'kippu', 'tiket'),
      k('ぺ', 'ペ', 'pe', 'dakuten', 'P', 'へ + handakuten (゜) → pe.', 'ペン', 'pen', 'pulpen'),
      k('ぽ', 'ポ', 'po', 'dakuten', 'P', 'ほ + handakuten (゜) → po.', 'さんぽ', 'sanpo', 'jalan-jalan'),
    ],
  },
];

export const KANA_YOUON_ROWS: KanaRowSpec[] = [
  {
    id: 'ky',
    label: 'KY',
    columns: 3,
    cells: [
      k('きゃ', 'キャ', 'kya', 'youon', 'KY', 'き + ゃ kecil dibaca 1 ketukan "kya".', 'きゃく', 'kyaku', 'tamu'),
      k('きゅ', 'キュ', 'kyu', 'youon', 'KY', 'き + ゅ kecil dibaca 1 ketukan "kyu".', 'きゅう', 'kyuu', 'sembilan'),
      k('きょ', 'キョ', 'kyo', 'youon', 'KY', 'き + ょ kecil dibaca 1 ketukan "kyo".', 'きょう', 'kyou', 'hari ini'),
    ],
  },
  {
    id: 'sh',
    label: 'SH',
    columns: 3,
    cells: [
      k('しゃ', 'シャ', 'sha', 'youon', 'SH', 'し + ゃ kecil → sha.', 'しゃしん', 'shashin', 'foto'),
      k('しゅ', 'シュ', 'shu', 'youon', 'SH', 'し + ゅ kecil → shu.', 'しゅみ', 'shumi', 'hobi'),
      k('しょ', 'ショ', 'sho', 'youon', 'SH', 'し + ょ kecil → sho.', 'しょうらい', 'shourai', 'masa depan'),
    ],
  },
  {
    id: 'ch',
    label: 'CH',
    columns: 3,
    cells: [
      k('ちゃ', 'チャ', 'cha', 'youon', 'CH', 'ち + ゃ kecil → cha.', 'おちゃ', 'ocha', 'teh'),
      k('ちゅ', 'チュ', 'chu', 'youon', 'CH', 'ち + ゅ kecil → chu.', 'ちゅうい', 'chuui', 'perhatian'),
      k('ちょ', 'チョ', 'cho', 'youon', 'CH', 'ち + ょ kecil → cho.', 'ちょっと', 'chotto', 'sebentar / sedikit'),
    ],
  },
  {
    id: 'ny',
    label: 'NY',
    columns: 3,
    cells: [
      k('にゃ', 'ニャ', 'nya', 'youon', 'NY', 'に + ゃ kecil → nya.', 'こんにゃく', 'konnyaku', 'konyaku'),
      k('にゅ', 'ニュ', 'nyu', 'youon', 'NY', 'に + ゅ kecil → nyu.', 'ぎゅうにゅう', 'gyuunyuu', 'susu sapi'),
      k('にょ', 'ニョ', 'nyo', 'youon', 'NY', 'に + ょ kecil → nyo.', 'にょうぼう', 'nyoubou', 'istri (informal)'),
    ],
  },
  {
    id: 'hy',
    label: 'HY',
    columns: 3,
    cells: [
      k('ひゃ', 'ヒャ', 'hya', 'youon', 'HY', 'ひ + ゃ kecil → hya.', 'ひゃく', 'hyaku', 'seratus'),
      k('ひゅ', 'ヒュ', 'hyu', 'youon', 'HY', 'ひ + ゅ kecil → hyu.', 'ひゅうが', 'hyuuga', 'sinar matahari'),
      k('ひょ', 'ヒョ', 'hyo', 'youon', 'HY', 'ひ + ょ kecil → hyo.', 'ひょう', 'hyou', 'tabel / grafik'),
    ],
  },
  {
    id: 'my',
    label: 'MY',
    columns: 3,
    cells: [
      k('みゃ', 'ミャ', 'mya', 'youon', 'MY', 'み + ゃ kecil → mya.', 'みゃく', 'myaku', 'denyut nadi'),
      k('みゅ', 'ミュ', 'myu', 'youon', 'MY', 'み + ゅ kecil → myu.', 'ミュージック', 'myuujikku', 'musik'),
      k('みょ', 'ミョ', 'myo', 'youon', 'MY', 'み + ょ kecil → myo.', 'みょうじ', 'myouji', 'nama marga'),
    ],
  },
  {
    id: 'ry',
    label: 'RY',
    columns: 3,
    cells: [
      k('りゃ', 'リャ', 'rya', 'youon', 'RY', 'り + ゃ kecil → rya.', 'りゃく', 'ryaku', 'singkatan'),
      k('りゅ', 'リュ', 'ryu', 'youon', 'RY', 'り + ゅ kecil → ryu.', 'りゅうがく', 'ryuugaku', 'studi luar negeri'),
      k('りょ', 'リョ', 'ryo', 'youon', 'RY', 'り + ょ kecil → ryo.', 'りょこう', 'ryokou', 'wisata / perjalanan'),
    ],
  },
  {
    id: 'gy',
    label: 'GY',
    columns: 3,
    cells: [
      k('ぎゃ', 'ギャ', 'gya', 'youon', 'GY', 'ぎ + ゃ kecil → gya.', 'ぎゃく', 'gyaku', 'kebalikan'),
      k('ぎゅ', 'ギュ', 'gyu', 'youon', 'GY', 'ぎ + ゅ kecil → gyu.', 'ぎゅうにく', 'gyuuniku', 'daging sapi'),
      k('ぎょ', 'ギョ', 'gyo', 'youon', 'GY', 'ぎ + ょ kecil → gyo.', 'きんぎょ', 'kingyo', 'ikan mas koki'),
    ],
  },
  {
    id: 'j',
    label: 'J',
    columns: 3,
    cells: [
      k('じゃ', 'ジャ', 'ja', 'youon', 'J', 'じ + ゃ kecil → ja.', 'じゃあね', 'jaa ne', 'sampai jumpa'),
      k('じゅ', 'ジュ', 'ju', 'youon', 'J', 'じ + ゅ kecil → ju.', 'じゅぎょう', 'jugyou', 'pelajaran / kelas'),
      k('じょ', 'ジョ', 'jo', 'youon', 'J', 'じ + ょ kecil → jo.', 'じょうず', 'jouzu', 'pandai / mahir'),
    ],
  },
  {
    id: 'by',
    label: 'BY',
    columns: 3,
    cells: [
      k('びゃ', 'ビャ', 'bya', 'youon', 'BY', 'び + ゃ kecil → bya.', 'さんびゃく', 'sanbyaku', 'tiga ratus'),
      k('びゅ', 'ビュ', 'byu', 'youon', 'BY', 'び + ゅ kecil → byu.', 'インタビュー', 'intabyuu', 'wawancara'),
      k('びょ', 'ビョ', 'byo', 'youon', 'BY', 'び + ょ kecil → byo.', 'びょうき', 'byouki', 'sakit'),
    ],
  },
  {
    id: 'py',
    label: 'PY',
    columns: 3,
    cells: [
      k('ぴゃ', 'ピャ', 'pya', 'youon', 'PY', 'ぴ + ゃ kecil → pya.', 'ろっぴゃく', 'roppyaku', 'enam ratus'),
      k('ぴゅ', 'ピュ', 'pyu', 'youon', 'PY', 'ぴ + ゅ kecil → pyu.', 'コンピューター', 'konpyuutaa', 'komputer'),
      k('ぴょ', 'ピョ', 'pyo', 'youon', 'PY', 'ぴ + ょ kecil → pyo.', 'はっぴょう', 'happyou', 'presentasi'),
    ],
  },
];

export const ALL_KANA_ENTRIES: KanaCharEntry[] = [
  ...KANA_SEION_ROWS,
  ...KANA_DAKUTEN_ROWS,
  ...KANA_YOUON_ROWS,
].flatMap((row) => row.cells.filter((c): c is KanaCharEntry => c !== null));

export const KANA_SPECIAL_RULES: KanaSpecialRule[] = [
  {
    id: 'sokuon',
    titleId: 'Sokuon (っ / ッ) — Konsonan Ganda',
    titleEn: 'Sokuon (っ / ッ) — Double Consonant',
    symbol: 'っ · ッ',
    summaryId:
      'Huruf "tsu" kecil (っ/ッ) menggandakan konsonan huruf berikutnya dan memberi jeda 1 ketukan penuh. Jangan tertukar dengan つ besar!',
    summaryEn:
      'A small "tsu" (っ/ッ) doubles the following consonant with a brief 1-beat pause. Do not confuse it with full-size つ.',
    examples: [
      {
        wordA: 'きて',
        readingA: 'kite',
        meaningA: 'tolong datang',
        wordB: 'きって',
        readingB: 'kitte',
        meaningB: 'perangko',
      },
      {
        wordA: 'おと',
        readingA: 'oto',
        meaningA: 'suara / bunyi',
        wordB: 'おっと',
        readingB: 'otto',
        meaningB: 'suami',
      },
      {
        wordA: 'カップ',
        readingA: 'kappu',
        meaningA: 'cangkir',
        wordB: 'チケット',
        readingB: 'chiketto',
        meaningB: 'tiket',
      },
    ],
  },
  {
    id: 'chouon',
    titleId: 'Chouon (長音) — Vokal Panjang',
    titleEn: 'Chouon (長音) — Long Vowels',
    symbol: 'ああ · おう · ー',
    summaryId:
      'Di Hiragana, vokal panjang biasanya ditambah あ/い/う (khusus vokal e sering ditambah い, vokal o sering ditambah う). Di Katakana cukup pakai garis panjang (ー). Salah panjang-pendek mengubah arti!',
    summaryEn:
      'In Hiragana, long vowels add あ/い/う (most long "o" use う and long "e" use い). In Katakana, use a dash (ー). Vowel length changes word meaning.',
    examples: [
      {
        wordA: 'おばさん',
        readingA: 'obasan',
        meaningA: 'bibi / tante',
        wordB: 'おばあさん',
        readingB: 'obaasan',
        meaningB: 'nenek',
      },
      {
        wordA: 'ゆき',
        readingA: 'yuki',
        meaningA: 'salju',
        wordB: 'ゆうき',
        readingB: 'yuuki',
        meaningB: 'keberanian',
      },
      {
        wordA: 'ビル',
        readingA: 'biru',
        meaningA: 'gedung',
        wordB: 'ビール',
        readingB: 'biiru',
        meaningB: 'bir',
      },
    ],
  },
  {
    id: 'particles-kana',
    titleId: 'Pelafalan Khusus Partikel (は · へ · を)',
    titleEn: 'Special Particle Readings (は · へ · を)',
    symbol: 'は(wa) · へ(e) · を(o)',
    summaryId:
      'Tiga huruf Hiragana berubah cara bacanya saat dipakai sebagai partikel tata bahasa: は dibaca "wa", へ dibaca "e", dan を dibaca "o".',
    summaryEn:
      'Three Hiragana characters change pronunciation when used as grammar particles: は is read "wa", へ as "e", and を as "o".',
    examples: [
      {
        wordA: 'わたしは学生です',
        readingA: 'watashi wa gakusei desu',
        meaningA: 'Saya adalah pelajar (は = wa)',
        wordB: '日本へ行く',
        readingB: 'nihon e iku',
        meaningB: 'Pergi ke Jepang (へ = e)',
      },
      {
        wordA: 'みずをのむ',
        readingA: 'mizu o nomu',
        meaningA: 'Minum air (を = o)',
        wordB: 'こんにちは',
        readingB: 'konnichiwa',
        meaningB: 'Halo / selamat siang (は = wa)',
      },
    ],
  },
];
