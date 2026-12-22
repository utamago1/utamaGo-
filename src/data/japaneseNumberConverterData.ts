import {
  convertNumberToJapanese,
  formatIndonesianGrouping,
  type JapaneseReadingResult,
} from '../utils/japaneseNumbers';

export interface ReadingAlternate {
  label: string;
  japanese: string;
  kana: string;
  romaji: string;
  speechText: string;
  note?: string;
}

export interface ExtendedReadingResult extends JapaneseReadingResult {
  badgeText?: string;
  subLabel?: string;
  extraNote?: string;
  alternate?: ReadingAlternate;
  error?: string;
}

export function formatIndonesianInteger(value: number): string {
  return formatIndonesianGrouping(value);
}

export function formatIndonesianDecimal(intPart: number, fracDigits: string): string {
  const intFormatted = formatIndonesianGrouping(intPart);
  return fracDigits.length > 0 ? `${intFormatted},${fracDigits}` : intFormatted;
}

export const YEN_PRESETS: readonly number[] = [
  5,
  10,
  50,
  100,
  350,
  500,
  680,
  1000,
  3500,
  10000,
  50000,
  180000,
  1000000,
];

export const NUMBER_PRESETS: readonly number[] = [
  0,
  10,
  100,
  300,
  600,
  800,
  3000,
  8000,
  10000,
  100000,
  1000000,
];

export const PERCENT_PRESETS: readonly string[] = ['10', '30', '50', '80', '100'];

export const PERCENT_SPECIAL_PRESETS: readonly string[] = [
  '1',
  '3,5',
  '6',
  '8',
  '35',
];

export interface FractionPreset {
  num: number;
  den: number;
  label: string;
}

export const FRACTION_PRESETS: readonly FractionPreset[] = [
  { num: 1, den: 2, label: '1/2' },
  { num: 1, den: 3, label: '1/3' },
  { num: 3, den: 4, label: '3/4' },
  { num: 2, den: 3, label: '2/3' },
];

export const FRACTION_EXTRA_PRESETS: readonly FractionPreset[] = [
  { num: 1, den: 4, label: '1/4' },
  { num: 1, den: 10, label: '1/10' },
];

const DECIMAL_DIGIT_KANA: Record<string, { kana: string; romaji: string }> = {
  '0': { kana: 'れい', romaji: 'rei' },
  '1': { kana: 'いち', romaji: 'ichi' },
  '2': { kana: 'に', romaji: 'ni' },
  '3': { kana: 'さん', romaji: 'san' },
  '4': { kana: 'よん', romaji: 'yon' },
  '5': { kana: 'ご', romaji: 'go' },
  '6': { kana: 'ろく', romaji: 'roku' },
  '7': { kana: 'なな', romaji: 'nana' },
  '8': { kana: 'はち', romaji: 'hachi' },
  '9': { kana: 'きゅう', romaji: 'kyuu' },
};

const WARI_DIGITS: Record<number, { kana: string; romaji: string }> = {
  1: { kana: 'いち', romaji: 'ichi' },
  2: { kana: 'に', romaji: 'ni' },
  3: { kana: 'さん', romaji: 'san' },
  4: { kana: 'よん', romaji: 'yon' },
  5: { kana: 'ご', romaji: 'go' },
  6: { kana: 'ろく', romaji: 'roku' },
  7: { kana: 'なな', romaji: 'nana' },
  8: { kana: 'はち', romaji: 'hachi' },
  9: { kana: 'きゅう', romaji: 'kyuu' },
  10: { kana: 'じゅう', romaji: 'juu' },
};

function buildWariAlternate(intPart: number, hasFraction: boolean): ReadingAlternate | undefined {
  if (hasFraction || intPart < 1 || intPart > 100) return undefined;

  const wari = Math.floor(intPart / 10);
  const bu = intPart % 10;

  if (bu === 0 && wari >= 1 && wari <= 10) {
    const w = WARI_DIGITS[wari];
    const discountNote =
      wari < 10
        ? `Contoh diskon: ${wari}割引 (${w.kana}わりびき) = diskon ${intPart}%. (Mis. 3割引 = diskon 30%).`
        : '10割 (じゅうわり) = 100% penuh. Contoh diskon: 3割引 = diskon 30%.';
    return {
      label: 'Gaya diskon / perbandingan (割)',
      japanese: `${wari}割`,
      kana: `${w.kana}わり`,
      romaji: `${w.romaji}wari`,
      speechText: `${w.kana}わり`,
      note: discountNote,
    };
  }

  if (wari >= 1 && wari <= 9 && bu >= 1 && bu <= 9) {
    const w = WARI_DIGITS[wari];
    const b = WARI_DIGITS[bu];
    return {
      label: 'Gaya diskon / perbandingan (割・分)',
      japanese: `${wari}割${bu}分`,
      kana: `${w.kana}わり${b.kana}ぶ`,
      romaji: `${w.romaji}wari ${b.romaji}bu`,
      speechText: `${w.kana}わり${b.kana}ぶ`,
      note: `1割 = 10%, 1分 = 1%. Contoh diskon di toko Jepang: 3割引 = diskon 30%.`,
    };
  }

  return undefined;
}

function applyPercentPhonology(
  baseKana: string,
  baseRomaji: string,
  lastUnitType: 'digit' | 'integer',
  lastValue: number,
): {
  kana: string;
  romaji: string;
  isIrregular: boolean;
  irregularReason?: string;
} {
  // For decimal trailing digit (0-9) or integer value
  if (lastUnitType === 'digit') {
    if (lastValue === 1 && baseKana.endsWith('いち')) {
      return {
        kana: `${baseKana.slice(0, -2)}いっパーセント`,
        romaji: `${baseRomaji.replace(/ichi$/, 'ip')}paasento`,
        isIrregular: true,
        irregularReason: 'Digit 1 sebelum パーセント (bunyi p) berubah menjadi いっ (sokuon).',
      };
    }
    if (lastValue === 6 && baseKana.endsWith('ろく')) {
      return {
        kana: `${baseKana.slice(0, -2)}ろっパーセント`,
        romaji: `${baseRomaji.replace(/roku$/, 'rop')}paasento`,
        isIrregular: true,
        irregularReason: 'Digit 6 sebelum パーセント berubah menjadi ろっ (sokuon).',
      };
    }
    if (lastValue === 8 && baseKana.endsWith('はち')) {
      return {
        kana: `${baseKana.slice(0, -2)}はっパーセント`,
        romaji: `${baseRomaji.replace(/hachi$/, 'hap')}paasento`,
        isIrregular: true,
        irregularReason: 'Digit 8 sebelum パーセント berubah menjadi はっ (sokuon).',
      };
    }
    return {
      kana: `${baseKana}パーセント`,
      romaji: `${baseRomaji} paasento`,
      isIrregular: false,
    };
  }

  // Integer value (0..999_999)
  if (lastValue === 0) {
    return {
      kana: 'れいパーセント',
      romaji: 'rei paasento',
      isIrregular: false,
    };
  }

  const ones = lastValue % 10;
  const tens = Math.floor((lastValue % 100) / 10);

  if (ones === 1 && baseKana.endsWith('いち')) {
    return {
      kana: `${baseKana.slice(0, -2)}いっパーセント`,
      romaji: `${baseRomaji.replace(/ichi$/, 'ip')}paasento`,
      isIrregular: true,
      irregularReason: 'Angka berakhiran 1 bertemu bunyi "p" pada パーセント berubah menjadi いっ (ip-).',
    };
  }
  if (ones === 6 && baseKana.endsWith('ろく')) {
    return {
      kana: `${baseKana.slice(0, -2)}ろっパーセント`,
      romaji: `${baseRomaji.replace(/roku$/, 'rop')}paasento`,
      isIrregular: true,
      irregularReason: 'Angka berakhiran 6 bertemu bunyi "p" pada パーセント berubah menjadi ろっ (rop-).',
    };
  }
  if (ones === 8 && baseKana.endsWith('はち')) {
    return {
      kana: `${baseKana.slice(0, -2)}はっパーセント`,
      romaji: `${baseRomaji.replace(/hachi$/, 'hap')}paasento`,
      isIrregular: true,
      irregularReason: 'Angka berakhiran 8 bertemu bunyi "p" pada パーセント berubah menjadi はっ (hap-).',
    };
  }
  if (ones === 0 && tens > 0 && baseKana.endsWith('じゅう')) {
    return {
      kana: `${baseKana.slice(0, -3)}じゅっパーセント`,
      romaji: `${baseRomaji.replace(/juu$/, 'jup')}paasento`,
      isIrregular: true,
      irregularReason:
        'Puluhan (10, 20, 30, ...) sebelum パーセント berubah menjadi じゅっ (jup-), juga boleh dibaca じっ (jip-).',
    };
  }

  return {
    kana: `${baseKana}パーセント`,
    romaji: `${baseRomaji} paasento`,
    isIrregular: false,
  };
}

export function convertPercentToJapanese(rawInput: string): ExtendedReadingResult {
  const cleaned = rawInput.trim().replace(/\s+/g, '');
  if (!cleaned) {
    return {
      japanese: '—％',
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Masukkan angka persen terlebih dahulu, misalnya 30 atau 3,5.',
    };
  }

  const normalized = cleaned.replace(',', '.');
  if (!/^\d+(\.\d*)?$/.test(normalized)) {
    return {
      japanese: '—％',
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Format persen tidak valid. Gunakan angka dan koma (mis. 3,5).',
    };
  }

  const [intStrRaw, fracStrRaw = ''] = normalized.split('.');
  const intPart = Number.parseInt(intStrRaw, 10);
  if (!Number.isFinite(intPart) || intPart > 999_999) {
    return {
      japanese: '—％',
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Masukkan angka persen antara 0 sampai 999.999.',
    };
  }

  const fracDigits = fracStrRaw.slice(0, 4);
  const formattedDisplay = formatIndonesianDecimal(intPart, fracDigits);
  const intReading =
    intPart === 0
      ? { kana: 'れい', romaji: 'rei', isIrregular: false, irregularReason: undefined }
      : convertNumberToJapanese(intPart);

  let fullBaseKana = intReading.kana;
  let fullBaseRomaji = intReading.romaji;
  const reasons: string[] = [];

  if (intReading.isIrregular && intReading.irregularReason) {
    reasons.push(intReading.irregularReason.replace(/\.$/, ''));
  }

  if (fracDigits.length > 0) {
    const fracKanaParts: string[] = [];
    const fracRomajiParts: string[] = [];
    for (const ch of fracDigits) {
      const d = DECIMAL_DIGIT_KANA[ch];
      if (d) {
        fracKanaParts.push(d.kana);
        fracRomajiParts.push(d.romaji);
      }
    }
    fullBaseKana = `${intReading.kana}てん${fracKanaParts.join('')}`;
    fullBaseRomaji = `${intReading.romaji} ten ${fracRomajiParts.join(' ')}`;

    const lastDigit = Number.parseInt(fracDigits[fracDigits.length - 1], 10);
    const applied = applyPercentPhonology(
      fullBaseKana,
      fullBaseRomaji,
      'digit',
      lastDigit,
    );
    if (applied.isIrregular && applied.irregularReason) {
      reasons.push(applied.irregularReason.replace(/\.$/, ''));
    }

    return {
      japanese: `${formattedDisplay}％`,
      kana: applied.kana,
      romaji: applied.romaji,
      speechText: applied.kana,
      isIrregular: reasons.length > 0,
      irregularReason: reasons.length > 0 ? `${reasons.join('; ')}.` : undefined,
      tipId:
        'Tanda koma desimal dibaca てん (ten), angka setelah koma dibaca satu per satu, dan 0 dibaca れい (rei).',
    };
  }

  const applied = applyPercentPhonology(
    fullBaseKana,
    fullBaseRomaji,
    'integer',
    intPart,
  );
  if (applied.isIrregular && applied.irregularReason) {
    reasons.push(applied.irregularReason.replace(/\.$/, ''));
  }

  const wariAlternate = buildWariAlternate(intPart, false);
  let extraTip =
    'Bacaan khusus persen: 1% いっ, 6% ろっ, 8% はっ, 10% じゅっ (atau じっ), 100% ひゃくパーセント.';
  if (intPart === 4) {
    extraTip = 'Angka 4 pada persen dibaca よんパーセント (yon paasento), bukan し.';
  } else if (intPart === 100) {
    extraTip = '100% dibaca ひゃくパーセント (hyaku paasento) tanpa bunyi dobel っ.';
  } else if (intPart === 3) {
    extraTip = '3% dibaca さんパーセント (san paasento) tanpa perubahan bunyi.';
  }

  return {
    japanese: `${formattedDisplay}％`,
    kana: applied.kana,
    romaji: applied.romaji,
    speechText: applied.kana,
    isIrregular: reasons.length > 0,
    irregularReason: reasons.length > 0 ? `${reasons.join('; ')}.` : undefined,
    alternate: wariAlternate,
    tipId: extraTip,
  };
}

export function convertFractionToJapanese(
  numeratorRaw: string,
  denominatorRaw: string,
): ExtendedReadingResult {
  const numClean = numeratorRaw.replace(/[^\d]/g, '');
  const denClean = denominatorRaw.replace(/[^\d]/g, '');

  if (!numClean || !denClean) {
    return {
      japanese: '—',
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Isi pembilang dan penyebut untuk melihat cara baca pecahan.',
    };
  }

  const num = Number.parseInt(numClean, 10);
  const den = Number.parseInt(denClean, 10);

  if (den === 0) {
    return {
      japanese: '—',
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Penyebut tidak boleh 0.',
    };
  }

  if (num > 999_999 || den > 999_999) {
    return {
      japanese: '—',
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Gunakan angka maksimal 999.999 agar mudah dibaca.',
    };
  }

  const denReading = convertNumberToJapanese(den);
  const numReading =
    num === 0
      ? { kana: 'れい', romaji: 'rei', isIrregular: false, irregularReason: undefined }
      : convertNumberToJapanese(num);

  const kana = `${denReading.kana}ぶんの${numReading.kana}`;
  const romaji = `${denReading.romaji}bun no ${numReading.romaji}`;

  const isHalf = num === 1 && den === 2;
  const alternate: ReadingAlternate | undefined = isHalf
    ? {
        label: 'Bentuk khusus sehari-hari',
        japanese: '半分',
        kana: 'はんぶん',
        romaji: 'hanbun',
        speechText: 'はんぶん',
        note: 'Dalam percakapan sehari-hari, 1/2 jauh lebih sering disebut 半分 (hanbun) = setengah.',
      }
    : undefined;

  let tipId = `Urutan baca Jepang terbalik dari Indonesia: penyebut (${formatIndonesianInteger(den)}) dulu → ぶんの (bun no) → pembilang (${formatIndonesianInteger(num)}).`;
  if (num === 1 && den === 3) {
    tipId = '1/3 dibaca さんぶんのいち (sanbun no ichi) — penyebut 3 disebut lebih dulu.';
  } else if (num === 1 && den === 4) {
    tipId = '1/4 dibaca よんぶんのいち (yonbun no ichi) — angka 4 selalu dibaca よん, bukan し.';
  } else if (num === 1 && den === 10) {
    tipId = '1/10 dibaca じゅうぶんのいち (juubun no ichi) — artinya sepersepuluh (10%).';
  }

  const reasons: string[] = [];
  if (isHalf) {
    reasons.push('1/2 punya bentuk khusus sehari-hari: 半分 (はんぶん / hanbun)');
  }
  if (denReading.isIrregular && denReading.irregularReason) {
    reasons.push(denReading.irregularReason.replace(/\.$/, ''));
  }
  if (numReading.isIrregular && numReading.irregularReason) {
    reasons.push(numReading.irregularReason.replace(/\.$/, ''));
  }

  return {
    japanese: `${formatIndonesianInteger(den)}分の${formatIndonesianInteger(num)}`,
    kana,
    romaji,
    speechText: kana,
    subLabel: `Pecahan ${formatIndonesianInteger(num)}/${formatIndonesianInteger(den)}`,
    isIrregular: reasons.length > 0,
    irregularReason: reasons.length > 0 ? `${reasons.join('; ')}.` : undefined,
    alternate,
    tipId,
  };
}

// ============================================================================
// JAPANESE ERAS (年号 / 和暦)
// ============================================================================

export type JapaneseEraId = 'reiwa' | 'heisei' | 'showa' | 'taisho' | 'meiji';

export interface JapaneseEraInfo {
  id: JapaneseEraId;
  kanji: string;
  kana: string;
  romaji: string;
  displayName: string;
  code: 'R' | 'H' | 'S' | 'T' | 'M';
  startYear: number;
  startMonth: number;
  startDay: number;
  endYear: number | null;
  endMonth: number | null;
  endDay: number | null;
  startDateLabel: string;
  endDateLabel: string;
  maxYear: number | null;
}

export const JAPANESE_ERAS: readonly JapaneseEraInfo[] = [
  {
    id: 'reiwa',
    kanji: '令和',
    kana: 'れいわ',
    romaji: 'reiwa',
    displayName: 'Reiwa',
    code: 'R',
    startYear: 2019,
    startMonth: 5,
    startDay: 1,
    endYear: null,
    endMonth: null,
    endDay: null,
    startDateLabel: '1 Mei 2019',
    endDateLabel: 'sekarang',
    maxYear: null,
  },
  {
    id: 'heisei',
    kanji: '平成',
    kana: 'へいせい',
    romaji: 'heisei',
    displayName: 'Heisei',
    code: 'H',
    startYear: 1989,
    startMonth: 1,
    startDay: 8,
    endYear: 2019,
    endMonth: 4,
    endDay: 30,
    startDateLabel: '8 Jan 1989',
    endDateLabel: '30 Apr 2019',
    maxYear: 31,
  },
  {
    id: 'showa',
    kanji: '昭和',
    kana: 'しょうわ',
    romaji: 'showa',
    displayName: 'Shōwa',
    code: 'S',
    startYear: 1926,
    startMonth: 12,
    startDay: 25,
    endYear: 1989,
    endMonth: 1,
    endDay: 7,
    startDateLabel: '25 Des 1926',
    endDateLabel: '7 Jan 1989',
    maxYear: 64,
  },
  {
    id: 'taisho',
    kanji: '大正',
    kana: 'たいしょう',
    romaji: 'taisho',
    displayName: 'Taishō',
    code: 'T',
    startYear: 1912,
    startMonth: 7,
    startDay: 30,
    endYear: 1926,
    endMonth: 12,
    endDay: 24,
    startDateLabel: '30 Jul 1912',
    endDateLabel: '24 Des 1926',
    maxYear: 15,
  },
  {
    id: 'meiji',
    kanji: '明治',
    kana: 'めいじ',
    romaji: 'meiji',
    displayName: 'Meiji',
    code: 'M',
    startYear: 1868,
    startMonth: 10,
    startDay: 23,
    endYear: 1912,
    endMonth: 7,
    endDay: 29,
    startDateLabel: '23 Okt 1868',
    endDateLabel: '29 Jul 1912',
    maxYear: 45,
  },
];

export const ERA_TRANSITION_YEARS = [2019, 1989, 1926, 1912, 1868] as const;

export function getEraYearPresets(): { year: number; label: string }[] {
  const currentYear = new Date().getFullYear();
  return [
    { year: currentYear, label: `Tahun ini (${currentYear})` },
    { year: 2019, label: '2019' },
    { year: 1989, label: '1989' },
    { year: 2000, label: '2000' },
    { year: 1945, label: '1945' },
  ];
}

function readYearCounter(yearNumber: number): {
  kanji: string;
  kana: string;
  romaji: string;
  isIrregular: boolean;
  irregularReason?: string;
} {
  if (yearNumber === 1) {
    return {
      kanji: '元年',
      kana: 'がんねん',
      romaji: 'gannen',
      isIrregular: true,
      irregularReason:
        'Tahun ke-1 setiap era dibaca 元年 (がんねん / gannen), bukan いちねん.',
    };
  }

  const ones = yearNumber % 10;
  const tens = Math.floor(yearNumber / 10);

  if (ones === 4) {
    const prefix =
      tens === 0
        ? { kana: '', romaji: '' }
        : convertNumberToJapanese(tens * 10);
    return {
      kanji: `${yearNumber}年`,
      kana: `${prefix.kana}よねん`,
      romaji: `${prefix.romaji ? `${prefix.romaji.replace(/\s+/g, '')}` : ''}yonen`,
      isIrregular: true,
      irregularReason:
        'Angka tahun berakhiran 4 dibaca よねん (yonen), bukan よんねん atau しねん.',
    };
  }

  if (ones === 9) {
    const prefix =
      tens === 0
        ? { kana: '', romaji: '' }
        : convertNumberToJapanese(tens * 10);
    return {
      kanji: `${yearNumber}年`,
      kana: `${prefix.kana}くねん`,
      romaji: `${prefix.romaji ? `${prefix.romaji.replace(/\s+/g, '')}` : ''}kunen`,
      isIrregular: true,
      irregularReason:
        'Angka tahun berakhiran 9 lazim dibaca くねん (kunen), bukan きゅうねん.',
    };
  }

  if (yearNumber === 7) {
    return {
      kanji: '7年',
      kana: 'しちねん / ななねん',
      romaji: 'shichinen / nananen',
      isIrregular: true,
      irregularReason:
        '7年 bisa dibaca しちねん (shichinen) atau ななねん (nananen).',
    };
  }

  const base = convertNumberToJapanese(yearNumber);
  return {
    kanji: `${yearNumber}年`,
    kana: `${base.kana}ねん`,
    romaji: `${base.romaji.replace(/\s+/g, '')}nen`,
    isIrregular: false,
  };
}

export interface EraConversionItem extends ExtendedReadingResult {
  eraId: JapaneseEraId;
  eraName: string;
  eraYear: number;
  gregorianYear: number;
  abbreviation: string;
  periodNote?: string;
  isMatchedByDate?: boolean;
}

export interface GregorianToEraResponse {
  items: EraConversionItem[];
  isTransitionYear: boolean;
  transitionNotice?: string;
  preMeijiNote?: string;
  error?: string;
}

function compareMonthDay(m1: number, d1: number, m2: number, d2: number): number {
  if (m1 !== m2) return m1 - m2;
  return d1 - d2;
}

function doesDateFallInEra(
  era: JapaneseEraInfo,
  year: number,
  month: number,
  day: number,
): boolean {
  if (year < era.startYear) return false;
  if (year === era.startYear && compareMonthDay(month, day, era.startMonth, era.startDay) < 0) {
    return false;
  }
  if (era.endYear !== null && era.endMonth !== null && era.endDay !== null) {
    if (year > era.endYear) return false;
    if (year === era.endYear && compareMonthDay(month, day, era.endMonth, era.endDay) > 0) {
      return false;
    }
  }
  return true;
}

function buildEraItem(
  era: JapaneseEraInfo,
  eraYear: number,
  gregorianYear: number,
  periodNote?: string,
  isMatchedByDate?: boolean,
): EraConversionItem {
  const yearPart = readYearCounter(eraYear);
  const speechKana =
    eraYear === 7 ? `${era.kana}しちねん` : `${era.kana}${yearPart.kana}`;
  const abbreviation = `${era.code}${eraYear}`;

  return {
    eraId: era.id,
    eraName: era.displayName,
    eraYear,
    gregorianYear,
    abbreviation,
    periodNote,
    isMatchedByDate,
    japanese: `${era.kanji}${yearPart.kanji}`,
    kana: `${era.kana}${yearPart.kana}`,
    romaji: `${era.romaji} ${yearPart.romaji}`,
    speechText: speechKana,
    subLabel: `Singkatan: ${abbreviation} · Tahun Masehi ${gregorianYear}`,
    isIrregular: yearPart.isIrregular,
    irregularReason: yearPart.irregularReason,
    tipId:
      eraYear === 1
        ? `Rumus: ${gregorianYear} − (${era.startYear} − 1) = 1 → dibaca 元年 (gannen).`
        : `Rumus: ${gregorianYear} − (${era.startYear} − 1) = ${eraYear} (${abbreviation}).`,
  };
}

export function convertGregorianToEra(
  yearRaw: string,
  optionalMonth?: number | null,
  optionalDay?: number | null,
): GregorianToEraResponse {
  const cleaned = yearRaw.replace(/[^\d]/g, '');
  if (!cleaned) {
    return {
      items: [],
      isTransitionYear: false,
      error: 'Masukkan tahun Masehi (mulai 1868), misalnya 2026.',
    };
  }

  const year = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(year) || year < 1868) {
    return {
      items: [],
      isTransitionYear: false,
      error:
        'Konversi hanya mendukung tahun mulai 1868 (awal Era Meiji). Tahun sebelum 1868 belum didukung.',
    };
  }

  if (year > 2199) {
    return {
      items: [],
      isTransitionYear: false,
      error: 'Masukkan tahun Masehi antara 1868 hingga 2199.',
    };
  }

  const hasExactDate =
    typeof optionalMonth === 'number' &&
    optionalMonth >= 1 &&
    optionalMonth <= 12 &&
    typeof optionalDay === 'number' &&
    optionalDay >= 1 &&
    optionalDay <= 31;

  // Match all eras that overlap this Gregorian year (chronological: older era first, newer era second)
  const overlapping = [...JAPANESE_ERAS]
    .reverse()
    .filter((era) => {
      const endY = era.endYear ?? 9999;
      return year >= era.startYear && year <= endY;
    });

  const isTransitionYear = (ERA_TRANSITION_YEARS as readonly number[]).includes(year);

  const items: EraConversionItem[] = overlapping.map((era) => {
    const eraYear = year - (era.startYear - 1);
    let periodNote: string | undefined;
    if (isTransitionYear) {
      if (era.startYear === year) {
        periodNote = `mulai ${era.startDateLabel}`;
      } else if (era.endYear === year) {
        periodNote = `sampai ${era.endDateLabel}`;
      }
    }
    const isMatchedByDate = hasExactDate
      ? doesDateFallInEra(era, year, optionalMonth!, optionalDay!)
      : undefined;
    return buildEraItem(era, eraYear, year, periodNote, isMatchedByDate);
  });

  let transitionNotice: string | undefined;
  let preMeijiNote: string | undefined;

  if (year === 1868) {
    transitionNotice =
      '1868 adalah tahun peralihan ke Era Meiji (mulai 23 Oktober 1868). Tanggal sebelum 23 Oktober 1868 masih masuk era Keiō (sebelum Meiji).';
    if (
      hasExactDate &&
      compareMonthDay(optionalMonth!, optionalDay!, 10, 23) < 0
    ) {
      preMeijiNote = `Tanggal ${optionalDay}/${optionalMonth}/1868 berada sebelum 23 Oktober 1868 (era Keiō, sebelum Era Meiji).`;
    }
  } else if (isTransitionYear) {
    transitionNotice = `${year} adalah tahun peralihan era di Jepang, sehingga ada 2 hasil sesuai batas tanggal. Kamu bisa pilih bulan & tanggal opsional di bawah untuk menandai era yang tepat.`;
  }

  return {
    items,
    isTransitionYear,
    transitionNotice,
    preMeijiNote,
  };
}

export function convertEraToGregorian(
  eraId: JapaneseEraId,
  eraYearRaw: string,
): { item?: EraConversionItem; error?: string } {
  const era = JAPANESE_ERAS.find((e) => e.id === eraId);
  if (!era) {
    return { error: 'Era tidak ditemukan.' };
  }

  const cleaned = eraYearRaw.replace(/[^\d]/g, '');
  if (!cleaned) {
    return { error: 'Masukkan angka tahun era (mulai dari 1 untuk 元年).' };
  }

  const eraYear = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(eraYear) || eraYear < 1) {
    return { error: 'Tahun era minimal 1 (元年 / gannen).' };
  }

  if (era.maxYear !== null && eraYear > era.maxYear) {
    return {
      error: `Era ${era.displayName} (${era.kanji}) hanya berlangsung sampai tahun ke-${era.maxYear} (${era.endDateLabel}).`,
    };
  }

  if (eraYear > 150) {
    return { error: 'Masukkan tahun era maksimal 150.' };
  }

  const gregorianYear = era.startYear + eraYear - 1;
  let periodNote: string | undefined;
  if (eraYear === 1) {
    periodNote = `mulai ${era.startDateLabel}`;
  } else if (era.maxYear !== null && eraYear === era.maxYear) {
    periodNote = `sampai ${era.endDateLabel}`;
  }

  return {
    item: buildEraItem(era, eraYear, gregorianYear, periodNote),
  };
}

// ============================================================================
// COUNTERS (助数詞) — EXPLICIT DATA-DRIVEN EXCEPTION TABLES
// ============================================================================

export type CounterId =
  | 'tsu'
  | 'ko'
  | 'hon'
  | 'mai'
  | 'hiki'
  | 'dai'
  | 'satsu'
  | 'hai'
  | 'kai'
  | 'nin'
  | 'sai';

export interface CounterEntry {
  kanji?: string;
  kana: string;
  romaji: string;
  isIrregular?: boolean;
  reason?: string;
}

export interface JapaneseCounterDef {
  id: CounterId;
  kanji: string;
  kanaLabel: string;
  romajiLabel: string;
  titleId: string;
  usageId: string;
  examplesId: string;
  maxRecommended?: number;
  questionForm: {
    japanese: string;
    kana: string;
    romaji: string;
    meaningId: string;
  };
  /** Explicit 1–10 readings */
  readings1To10: Record<number, CounterEntry>;
  /** Explicit ones-digit (1–9) + 0 (tens) readings for numbers 11–99 */
  onesAboveTen?: Record<number, CounterEntry>;
  /** Exact overrides above 10 (e.g. 20歳 = はたち) */
  specialExact?: Record<number, CounterEntry>;
}

export const JAPANESE_COUNTERS: readonly JapaneseCounterDef[] = [
  {
    id: 'tsu',
    kanji: 'つ',
    kanaLabel: 'つ',
    romajiLabel: 'tsu',
    titleId: 'Umum (1–10)',
    usageId: 'Benda umum, buah, pesanan makanan, atau hal abstrak (khusus jumlah 1–10).',
    examplesId: 'apel, kue, kursi, pesanan makanan, pertanyaan',
    maxRecommended: 10,
    questionForm: {
      japanese: 'いくつ',
      kana: 'いくつ',
      romaji: 'ikutsu',
      meaningId: 'Berapa buah? / Berapa banyak?',
    },
    readings1To10: {
      1: { kanji: '一つ', kana: 'ひとつ', romaji: 'hitotsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang (kun-yomi), bukan いち.' },
      2: { kanji: '二つ', kana: 'ふたつ', romaji: 'futatsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang (kun-yomi).' },
      3: { kanji: '三つ', kana: 'みっつ', romaji: 'mittsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang + bunyi dobel っ.' },
      4: { kanji: '四つ', kana: 'よっつ', romaji: 'yottsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang + bunyi dobel っ.' },
      5: { kanji: '五つ', kana: 'いつつ', romaji: 'itsutsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang (kun-yomi).' },
      6: { kanji: '六つ', kana: 'むっつ', romaji: 'muttsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang + bunyi dobel っ.' },
      7: { kanji: '七つ', kana: 'ななつ', romaji: 'nanatsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang (kun-yomi).' },
      8: { kanji: '八つ', kana: 'やっつ', romaji: 'yattsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang + bunyi dobel っ.' },
      9: { kanji: '九つ', kana: 'ここのつ', romaji: 'kokonotsu', isIrregular: true, reason: 'Memakai sistem angka asli Jepang (kun-yomi).' },
      10: { kanji: '十', kana: 'とお', romaji: 'too', isIrregular: true, reason: '10 tidak memakai つ di belakang, langsung dibaca とお (too).' },
    },
  },
  {
    id: 'ko',
    kanji: '個',
    kanaLabel: 'こ',
    romajiLabel: 'ko',
    titleId: 'Benda kecil / bulat',
    usageId: 'Benda kecil, bulat, kotak kecil, atau benda satuan yang padat.',
    examplesId: 'apel, telur, permen, kotak kecil, bola',
    questionForm: {
      japanese: '何個',
      kana: 'なんこ',
      romaji: 'nanko',
      meaningId: 'Berapa buah / biji?',
    },
    readings1To10: {
      1: { kana: 'いっこ', romaji: 'ikko', isIrregular: true, reason: '1 + こ berubah menjadi bunyi dobel っ (いっこ).' },
      2: { kana: 'にこ', romaji: 'niko' },
      3: { kana: 'さんこ', romaji: 'sanko' },
      4: { kana: 'よんこ', romaji: 'yonko' },
      5: { kana: 'ごこ', romaji: 'goko' },
      6: { kana: 'ろっこ', romaji: 'rokko', isIrregular: true, reason: '6 + こ berubah menjadi bunyi dobel っ (ろっこ).' },
      7: { kana: 'ななこ', romaji: 'nanako' },
      8: { kana: 'はっこ', romaji: 'hakko', isIrregular: true, reason: '8 + こ berubah menjadi bunyi dobel っ (はっこ).' },
      9: { kana: 'きゅうこ', romaji: 'kyuuko' },
      10: { kana: 'じゅっこ', romaji: 'jukko', isIrregular: true, reason: '10 + こ berubah menjadi じゅっこ (juga boleh じっこ).' },
    },
  },
  {
    id: 'hon',
    kanji: '本',
    kanaLabel: 'ほん',
    romajiLabel: 'hon',
    titleId: 'Benda panjang / silinder',
    usageId: 'Benda panjang, bulat memanjang, seperti botol, pulpen, payung, pohon, atau film.',
    examplesId: 'pulpen, botol minum, payung, pisang, pohon',
    questionForm: {
      japanese: '何本',
      kana: 'なんぼん',
      romaji: 'nanbon',
      meaningId: 'Berapa batang / botol?',
    },
    readings1To10: {
      1: { kana: 'いっぽん', romaji: 'ippon', isIrregular: true, reason: '1 + ほん berubah h → p + っ (いっぽん).' },
      2: { kana: 'にほん', romaji: 'nihon' },
      3: { kana: 'さんぼん', romaji: 'sanbon', isIrregular: true, reason: '3 + ほん mengalami rendaku h → b (さんぼん).' },
      4: { kana: 'よんほん', romaji: 'yonhon' },
      5: { kana: 'ごほん', romaji: 'gohon' },
      6: { kana: 'ろっぽん', romaji: 'roppon', isIrregular: true, reason: '6 + ほん berubah h → p + っ (ろっぽん).' },
      7: { kana: 'ななほん', romaji: 'nanahon' },
      8: { kana: 'はっぽん', romaji: 'happon', isIrregular: true, reason: '8 + ほん berubah h → p + っ (はっぽん).' },
      9: { kana: 'きゅうほん', romaji: 'kyuuhon' },
      10: { kana: 'じゅっぽん', romaji: 'juppon', isIrregular: true, reason: '10 + ほん berubah h → p + っ (じゅっぽん).' },
    },
  },
  {
    id: 'mai',
    kanji: '枚',
    kanaLabel: 'まい',
    romajiLabel: 'mai',
    titleId: 'Benda tipis / lembaran',
    usageId: 'Benda tipis dan pipih seperti kertas, baju, tiket, piring, foto, atau kartu.',
    examplesId: 'kertas, kaus, tiket, piring, kartu, foto',
    questionForm: {
      japanese: '何枚',
      kana: 'なんまい',
      romaji: 'nanmai',
      meaningId: 'Berapa lembar / helai?',
    },
    readings1To10: {
      1: { kana: 'いちまい', romaji: 'ichimai' },
      2: { kana: 'にまい', romaji: 'nimai' },
      3: { kana: 'さんまい', romaji: 'sanmai' },
      4: { kana: 'よんまい', romaji: 'yonmai' },
      5: { kana: 'ごまい', romaji: 'gomai' },
      6: { kana: 'ろくまい', romaji: 'rokumai' },
      7: { kana: 'ななまい', romaji: 'nanamai' },
      8: { kana: 'はちまい', romaji: 'hachimai' },
      9: { kana: 'きゅうまい', romaji: 'kyuumai' },
      10: { kana: 'じゅうまい', romaji: 'juumai' },
    },
  },
  {
    id: 'hiki',
    kanji: '匹',
    kanaLabel: 'ひき',
    romajiLabel: 'hiki',
    titleId: 'Hewan kecil / sedang',
    usageId: 'Hewan berukuran kecil hingga sedang (kucing, anjing, ikan, serangga).',
    examplesId: 'kucing, anjing, ikan, kelinci, serangga',
    questionForm: {
      japanese: '何匹',
      kana: 'なんびき',
      romaji: 'nanbiki',
      meaningId: 'Berapa ekor?',
    },
    readings1To10: {
      1: { kana: 'いっぴき', romaji: 'ippiki', isIrregular: true, reason: '1 + ひき berubah h → p + っ (いっぴき).' },
      2: { kana: 'にひき', romaji: 'nihiki' },
      3: { kana: 'さんびき', romaji: 'sanbiki', isIrregular: true, reason: '3 + ひき mengalami rendaku h → b (さんびき).' },
      4: { kana: 'よんひき', romaji: 'yonhiki' },
      5: { kana: 'ごひき', romaji: 'gohiki' },
      6: { kana: 'ろっぴき', romaji: 'roppiki', isIrregular: true, reason: '6 + ひき berubah h → p + っ (ろっぴき).' },
      7: { kana: 'ななひき', romaji: 'nanahiki' },
      8: { kana: 'はっぴき', romaji: 'happiki', isIrregular: true, reason: '8 + ひき berubah h → p + っ (はっぴき).' },
      9: { kana: 'きゅうひき', romaji: 'kyuuhiki' },
      10: { kana: 'じゅっぴき', romaji: 'juppiki', isIrregular: true, reason: '10 + ひき berubah h → p + っ (じゅっぴき).' },
    },
  },
  {
    id: 'dai',
    kanji: '台',
    kanaLabel: 'だい',
    romajiLabel: 'dai',
    titleId: 'Mesin & kendaraan',
    usageId: 'Kendaraan, perangkat elektronik, mesin, atau perabotan berkerangka.',
    examplesId: 'mobil, sepeda, motor, laptop, TV, HP',
    questionForm: {
      japanese: '何台',
      kana: 'なんだい',
      romaji: 'nandai',
      meaningId: 'Berapa unit?',
    },
    readings1To10: {
      1: { kana: 'いちだい', romaji: 'ichidai' },
      2: { kana: 'にだい', romaji: 'nidai' },
      3: { kana: 'さんだい', romaji: 'sandai' },
      4: { kana: 'よんだい', romaji: 'yondai' },
      5: { kana: 'ごだい', romaji: 'godai' },
      6: { kana: 'ろくだい', romaji: 'rokudai' },
      7: { kana: 'ななだい', romaji: 'nanadai' },
      8: { kana: 'はちだい', romaji: 'hachidai' },
      9: { kana: 'きゅうだい', romaji: 'kyuudai' },
      10: { kana: 'じゅうだい', romaji: 'juudai' },
    },
  },
  {
    id: 'satsu',
    kanji: '冊',
    kanaLabel: 'さつ',
    romajiLabel: 'satsu',
    titleId: 'Buku & majalah',
    usageId: 'Benda berjilid seperti buku, novel, komik, kamus, buku catatan, atau majalah.',
    examplesId: 'buku pelajaran, komik, kamus, majalah, catatan',
    questionForm: {
      japanese: '何冊',
      kana: 'なんさつ',
      romaji: 'nansatsu',
      meaningId: 'Berapa jilid / buah buku?',
    },
    readings1To10: {
      1: { kana: 'いっさつ', romaji: 'issatsu', isIrregular: true, reason: '1 + さつ berubah menjadi bunyi dobel っ (いっさつ).' },
      2: { kana: 'にさつ', romaji: 'nisatsu' },
      3: { kana: 'さんさつ', romaji: 'sansatsu' },
      4: { kana: 'よんさつ', romaji: 'yonsatsu' },
      5: { kana: 'ごさつ', romaji: 'gosatsu' },
      6: { kana: 'ろくさつ', romaji: 'rokusatsu' },
      7: { kana: 'ななさつ', romaji: 'nanasatsu' },
      8: { kana: 'はっさつ', romaji: 'hassatsu', isIrregular: true, reason: '8 + さつ berubah menjadi bunyi dobel っ (はっさつ).' },
      9: { kana: 'きゅうさつ', romaji: 'kyuusatsu' },
      10: { kana: 'じゅっさつ', romaji: 'jussatsu', isIrregular: true, reason: '10 + さつ berubah menjadi じゅっさつ (sokuon).' },
    },
  },
  {
    id: 'hai',
    kanji: '杯',
    kanaLabel: 'はい',
    romajiLabel: 'hai',
    titleId: 'Gelas / mangkuk',
    usageId: 'Minuman di gelas/cangkir atau makanan di mangkuk seperti kopi, teh, ramen, nasi.',
    examplesId: 'kopi, teh, air putih, ramen, semangkuk nasi',
    questionForm: {
      japanese: '何杯',
      kana: 'なんばい',
      romaji: 'nanbai',
      meaningId: 'Berapa gelas / mangkuk?',
    },
    readings1To10: {
      1: { kana: 'いっぱい', romaji: 'ippai', isIrregular: true, reason: '1 + はい berubah h → p + っ (いっぱい).' },
      2: { kana: 'にはい', romaji: 'nihai' },
      3: { kana: 'さんばい', romaji: 'sanbai', isIrregular: true, reason: '3 + はい mengalami rendaku h → b (さんばい).' },
      4: { kana: 'よんはい', romaji: 'yonhai' },
      5: { kana: 'ごはい', romaji: 'gohai' },
      6: { kana: 'ろっぱい', romaji: 'roppai', isIrregular: true, reason: '6 + はい berubah h → p + っ (ろっぱい).' },
      7: { kana: 'ななはい', romaji: 'nanahai' },
      8: { kana: 'はっぱい', romaji: 'happai', isIrregular: true, reason: '8 + はい berubah h → p + っ (はっぱい).' },
      9: { kana: 'きゅうはい', romaji: 'kyuuhai' },
      10: { kana: 'じゅっぱい', romaji: 'juppai', isIrregular: true, reason: '10 + はい berubah h → p + っ (じゅっぱい).' },
    },
  },
  {
    id: 'kai',
    kanji: '階',
    kanaLabel: 'かい',
    romajiLabel: 'kai',
    titleId: 'Lantai gedung',
    usageId: 'Menyebut tingkat lantai pada gedung, mal, apartemen, atau rumah.',
    examplesId: 'lantai 1, lantai 3, lantai 10 di gedung/apartemen',
    questionForm: {
      japanese: '何階',
      kana: 'なんがい',
      romaji: 'nangai',
      meaningId: 'Lantai berapa?',
    },
    readings1To10: {
      1: { kana: 'いっかい', romaji: 'ikkai', isIrregular: true, reason: '1 + かい berubah menjadi bunyi dobel っ (いっかい).' },
      2: { kana: 'にかい', romaji: 'nikai' },
      3: { kana: 'さんがい', romaji: 'sangai', isIrregular: true, reason: '3 + かい mengalami rendaku k → g (さんがい).' },
      4: { kana: 'よんかい', romaji: 'yonkai' },
      5: { kana: 'ごかい', romaji: 'gokai' },
      6: { kana: 'ろっかい', romaji: 'rokkai', isIrregular: true, reason: '6 + かい berubah menjadi bunyi dobel っ (ろっかい).' },
      7: { kana: 'ななかい', romaji: 'nanakai' },
      8: { kana: 'はっかい', romaji: 'hakkai', isIrregular: true, reason: '8 + かい berubah menjadi bunyi dobel っ (はっかい).' },
      9: { kana: 'きゅうかい', romaji: 'kyuukai' },
      10: { kana: 'じゅっかい', romaji: 'jukkai', isIrregular: true, reason: '10 + かい berubah menjadi じゅっかい (sokuon).' },
    },
  },
  {
    id: 'nin',
    kanji: '人',
    kanaLabel: 'にん',
    romajiLabel: 'nin',
    titleId: 'Orang',
    usageId: 'Menghitung jumlah orang (keluarga, teman, penumpang, tamu restoran).',
    examplesId: '1 orang, 2 orang, teman, anggota keluarga, siswa',
    questionForm: {
      japanese: '何人',
      kana: 'なんにん',
      romaji: 'nannin',
      meaningId: 'Berapa orang?',
    },
    readings1To10: {
      1: { kana: 'ひとり', romaji: 'hitori', isIrregular: true, reason: '1 orang dibaca khusus ひとり (hitori), bukan いちにん.' },
      2: { kana: 'ふたり', romaji: 'futari', isIrregular: true, reason: '2 orang dibaca khusus ふたり (futari), bukan ににん.' },
      3: { kana: 'さんにん', romaji: 'sannin' },
      4: { kana: 'よにん', romaji: 'yonin', isIrregular: true, reason: '4 orang dibaca よにん (yonin), huruf ん pada よん hilang.' },
      5: { kana: 'ごにん', romaji: 'gonin' },
      6: { kana: 'ろくにん', romaji: 'rokunin' },
      7: { kana: 'ななにん / しちにん', romaji: 'nananin / shichinin', isIrregular: true, reason: '7 orang bisa dibaca ななにん atau しちにん.' },
      8: { kana: 'はちにん', romaji: 'hachinin' },
      9: { kana: 'きゅうにん', romaji: 'kyuunin' },
      10: { kana: 'じゅうにん', romaji: 'juunin' },
    },
    onesAboveTen: {
      1: { kana: 'いちにん', romaji: 'ichinin' },
      2: { kana: 'ににん', romaji: 'ninin' },
      3: { kana: 'さんにん', romaji: 'sannin' },
      4: { kana: 'よにん', romaji: 'yonin', isIrregular: true, reason: 'Angka orang berakhiran 4 dibaca よにん (bukan よんにん).' },
      5: { kana: 'ごにん', romaji: 'gonin' },
      6: { kana: 'ろくにん', romaji: 'rokunin' },
      7: { kana: 'ななにん', romaji: 'nananin' },
      8: { kana: 'はちにん', romaji: 'hachinin' },
      9: { kana: 'きゅうにん', romaji: 'kyuunin' },
      0: { kana: 'じゅうにん', romaji: 'juunin' },
    },
  },
  {
    id: 'sai',
    kanji: '歳',
    kanaLabel: 'さい',
    romajiLabel: 'sai',
    titleId: 'Usia / umur',
    usageId: 'Menyebut umur seseorang. Perhatikan 20 tahun punya bacaan sangat khusus (はたち).',
    examplesId: 'umur anak, umur sendiri, ulang tahun ke-20',
    questionForm: {
      japanese: '何歳',
      kana: 'なんさい',
      romaji: 'nansai',
      meaningId: 'Umur berapa? (sopan: おいくつ)',
    },
    readings1To10: {
      1: { kana: 'いっさい', romaji: 'issai', isIrregular: true, reason: '1 + さい berubah menjadi bunyi dobel っ (いっさい).' },
      2: { kana: 'にさい', romaji: 'nisai' },
      3: { kana: 'さんさい', romaji: 'sansai' },
      4: { kana: 'よんさい', romaji: 'yonsai' },
      5: { kana: 'ごさい', romaji: 'gosai' },
      6: { kana: 'ろくさい', romaji: 'rokusai' },
      7: { kana: 'ななさい', romaji: 'nanasai' },
      8: { kana: 'はっさい', romaji: 'hassai', isIrregular: true, reason: '8 + さい berubah menjadi bunyi dobel っ (はっさい).' },
      9: { kana: 'きゅうさい', romaji: 'kyuusai' },
      10: { kana: 'じゅっさい', romaji: 'jussai', isIrregular: true, reason: '10 + さい berubah menjadi じゅっさい (juga boleh じっさい).' },
    },
    specialExact: {
      20: {
        kanji: '20歳（二十歳）',
        kana: 'はたち',
        romaji: 'hatachi',
        isIrregular: true,
        reason: 'Usia 20 tahun dibaca khusus はたち (hatachi), bukan にじゅっさい.',
      },
    },
  },
];

export function getCounterById(counterId: CounterId): JapaneseCounterDef {
  return (
    JAPANESE_COUNTERS.find((c) => c.id === counterId) ?? JAPANESE_COUNTERS[0]
  );
}

export interface CounterReferenceRow {
  count: number;
  japanese: string;
  kana: string;
  romaji: string;
  speechText: string;
  isIrregular: boolean;
  reason?: string;
}

export function getCounterReferenceRows(
  counterId: CounterId,
): CounterReferenceRow[] {
  const def = getCounterById(counterId);
  const rows: CounterReferenceRow[] = [];

  for (let n = 1; n <= 10; n++) {
    const entry = def.readings1To10[n];
    const primarySpeech = entry.kana.split('/')[0].trim();
    rows.push({
      count: n,
      japanese: entry.kanji ?? `${n}${def.kanji}`,
      kana: entry.kana,
      romaji: entry.romaji,
      speechText: primarySpeech,
      isIrregular: Boolean(entry.isIrregular),
      reason: entry.reason,
    });
  }

  return rows;
}

const TENS_PREFIX: Record<number, { kana: string; romaji: string }> = {
  1: { kana: 'じゅう', romaji: 'juu' },
  2: { kana: 'にじゅう', romaji: 'nijuu' },
  3: { kana: 'さんじゅう', romaji: 'sanjuu' },
  4: { kana: 'よんじゅう', romaji: 'yonjuu' },
  5: { kana: 'ごじゅう', romaji: 'gojuu' },
  6: { kana: 'ろくじゅう', romaji: 'rokujuu' },
  7: { kana: 'ななじゅう', romaji: 'nanajuu' },
  8: { kana: 'はちじゅう', romaji: 'hachijuu' },
  9: { kana: 'きゅうじゅう', romaji: 'kyuujuu' },
};

const TENS_DIGIT_ONLY: Record<number, { kana: string; romaji: string }> = {
  2: { kana: 'に', romaji: 'ni' },
  3: { kana: 'さん', romaji: 'san' },
  4: { kana: 'よん', romaji: 'yon' },
  5: { kana: 'ご', romaji: 'go' },
  6: { kana: 'ろく', romaji: 'roku' },
  7: { kana: 'なな', romaji: 'nana' },
  8: { kana: 'はち', romaji: 'hachi' },
  9: { kana: 'きゅう', romaji: 'kyuu' },
};

export function convertCounterToJapanese(
  counterId: CounterId,
  countRaw: string,
): ExtendedReadingResult {
  const def = getCounterById(counterId);
  const cleaned = countRaw.replace(/[^\d]/g, '');

  if (!cleaned) {
    return {
      japanese: `—${def.kanji}`,
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Masukkan jumlah antara 0 sampai 99.',
    };
  }

  const count = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(count) || count < 0 || count > 99) {
    return {
      japanese: `—${def.kanji}`,
      kana: '—',
      romaji: '—',
      speechText: '',
      error: 'Masukkan jumlah antara 0 sampai 99.',
    };
  }

  if (count === 0) {
    if (counterId === 'tsu') {
      return {
        japanese: 'ゼロ個（0）',
        kana: 'ぜろこ / なし',
        romaji: 'zero ko / nashi',
        speechText: 'ぜろこ',
        tipId: 'Counter つ hanya dipakai untuk 1–10. Untuk jumlah 0, gunakan ゼロ (zero) atau なし (tidak ada).',
      };
    }
    return {
      japanese: `0${def.kanji}`,
      kana: `ぜろ${def.kanaLabel}`,
      romaji: `zero ${def.romajiLabel}`,
      speechText: `ぜろ${def.kanaLabel}`,
      tipId: `Jumlah 0 cukup dibaca ぜろ + ${def.kanaLabel} (atau れい${def.kanaLabel}).`,
    };
  }

  // Exact override (e.g. 20歳 = はたち)
  const exact = def.specialExact?.[count];
  if (exact) {
    return {
      japanese: exact.kanji ?? `${count}${def.kanji}`,
      kana: exact.kana,
      romaji: exact.romaji,
      speechText: exact.kana.split('/')[0].trim(),
      isIrregular: Boolean(exact.isIrregular),
      irregularReason: exact.reason,
      alternate:
        counterId === 'sai' && count === 20
          ? {
              label: 'Bentuk reguler (juga bisa dipahami)',
              japanese: '20歳',
              kana: 'にじゅっさい',
              romaji: 'nijussai',
              speechText: 'にじゅっさい',
              note: 'Dalam percakapan alami di Jepang, 20 tahun hampir selalu disebut はたち (hatachi).',
            }
          : undefined,
    };
  }

  // 1..10 directly from explicit table
  if (count >= 1 && count <= 10) {
    const entry = def.readings1To10[count];
    return {
      japanese: entry.kanji ?? `${count}${def.kanji}`,
      kana: entry.kana,
      romaji: entry.romaji,
      speechText: entry.kana.split('/')[0].trim(),
      isIrregular: Boolean(entry.isIrregular),
      irregularReason: entry.reason,
      tipId:
        counterId === 'tsu'
          ? 'Counter つ sangat praktis untuk pemula saat belum hafal counter khusus benda (1–10).'
          : undefined,
    };
  }

  // Special handling for つ above 10: Japanese does not use つ for 11+
  if (counterId === 'tsu') {
    const fallbackNum = convertNumberToJapanese(count);
    const koResult = convertCounterToJapanese('ko', String(count));
    return {
      japanese: `${count}（つ hanya untuk 1–10）`,
      kana: fallbackNum.kana,
      romaji: fallbackNum.romaji,
      speechText: fallbackNum.speechText,
      isIrregular: true,
      irregularReason:
        'Counter つ hanya berlaku untuk jumlah 1 sampai 10. Untuk 11 ke atas, sebutkan angka biasa atau pakai counter 個 (こ).',
      alternate: {
        label: 'Alternatif umum memakai 個 (こ)',
        japanese: koResult.japanese,
        kana: koResult.kana,
        romaji: koResult.romaji,
        speechText: koResult.speechText,
      },
    };
  }

  // 11..99: combine tens + ones from explicit tables
  const tens = Math.floor(count / 10);
  const ones = count % 10;

  if (ones === 0) {
    // 20, 30, ..., 90
    const tenUnit = def.onesAboveTen?.[0] ?? def.readings1To10[10];
    const lead = TENS_DIGIT_ONLY[tens];
    return {
      japanese: `${count}${def.kanji}`,
      kana: `${lead.kana}${tenUnit.kana}`,
      romaji: `${lead.romaji}${tenUnit.romaji}`,
      speechText: `${lead.kana}${tenUnit.kana.split('/')[0].trim()}`,
      isIrregular: Boolean(tenUnit.isIrregular),
      irregularReason: tenUnit.reason,
    };
  }

  const tensPrefix = TENS_PREFIX[tens];
  const onesUnit = def.onesAboveTen?.[ones] ?? def.readings1To10[ones];
  const primaryOnesKana = onesUnit.kana.split('/')[0].trim();

  return {
    japanese: `${count}${def.kanji}`,
    kana: `${tensPrefix.kana}${onesUnit.kana}`,
    romaji: `${tensPrefix.romaji}${onesUnit.romaji}`,
    speechText: `${tensPrefix.kana}${primaryOnesKana}`,
    isIrregular: Boolean(onesUnit.isIrregular),
    irregularReason: onesUnit.reason,
  };
}
