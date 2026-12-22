/**
 * Pure Japanese number, Yen currency, time (hours/minutes), and date (month/day)
 * reading converter with full irregular phonology (rendaku & sokuon) + Romaji.
 */

export interface JapaneseReadingResult {
  japanese: string;
  kana: string;
  romaji: string;
  speechText: string;
  tipId?: string;
  isIrregular?: boolean;
  irregularReason?: string;
}

const DIGITS_KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;
const DIGITS_KANA = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'] as const;
const DIGITS_ROMAJI = ['', 'ichi', 'ni', 'san', 'yon', 'go', 'roku', 'nana', 'hachi', 'kyuu'] as const;

const HUNDREDS_KANA = [
  '',
  'ひゃく',
  'にひゃく',
  'さんびゃく',
  'よんひゃく',
  'ごひゃく',
  'ろっぴゃく',
  'ななひゃく',
  'はっぴゃく',
  'きゅうひゃく',
] as const;

const HUNDREDS_ROMAJI = [
  '',
  'hyaku',
  'nihyaku',
  'sanbyaku',
  'yonhyaku',
  'gohyaku',
  'roppyaku',
  'nanahyaku',
  'happyaku',
  'kyuuhyaku',
] as const;

const THOUSANDS_KANA = [
  '',
  'せん',
  'にせん',
  'さんぜん',
  'よんせん',
  'ごせん',
  'ろくせん',
  'ななせん',
  'はっせん',
  'きゅうせん',
] as const;

const THOUSANDS_ROMAJI = [
  '',
  'sen',
  'nisen',
  'sanzen',
  'yonsen',
  'gosen',
  'rokusen',
  'nanasen',
  'hassen',
  'kyuusen',
] as const;

function convertUnderTenThousand(
  n: number,
  explicitIchiSen = false,
): { kanji: string; kana: string; romajiParts: string[] } {
  const thou = Math.floor(n / 1000);
  const hund = Math.floor((n % 1000) / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;

  let kanji = '';
  let kana = '';
  const romajiParts: string[] = [];

  if (thou > 0) {
    kanji += thou === 1 && !explicitIchiSen ? '千' : `${DIGITS_KANJI[thou]}千`;
    kana += thou === 1 && explicitIchiSen ? 'いっせん' : THOUSANDS_KANA[thou];
    romajiParts.push(
      thou === 1 && explicitIchiSen ? 'issen' : THOUSANDS_ROMAJI[thou],
    );
  }

  if (hund > 0) {
    kanji += hund === 1 ? '百' : `${DIGITS_KANJI[hund]}百`;
    kana += HUNDREDS_KANA[hund];
    romajiParts.push(HUNDREDS_ROMAJI[hund]);
  }

  if (tens > 0) {
    kanji += tens === 1 ? '十' : `${DIGITS_KANJI[tens]}十`;
    kana += tens === 1 ? 'じゅう' : `${DIGITS_KANA[tens]}じゅう`;
    romajiParts.push(tens === 1 ? 'juu' : `${DIGITS_ROMAJI[tens]}juu`);
  }

  if (ones > 0) {
    kanji += DIGITS_KANJI[ones];
    kana += DIGITS_KANA[ones];
    romajiParts.push(DIGITS_ROMAJI[ones]);
  }

  return { kanji, kana, romajiParts };
}

export function formatIndonesianGrouping(value: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return safe.toLocaleString('id-ID');
}

export function convertNumberToJapanese(
  rawValue: number,
  options?: { asYen?: boolean },
): JapaneseReadingResult {
  const asYen = Boolean(options?.asYen);
  const clamped = Math.max(
    0,
    Math.min(999_999_999, Math.floor(Number.isFinite(rawValue) ? rawValue : 0)),
  );

  if (clamped === 0) {
    return {
      japanese: asYen ? '0円' : 'ゼロ / 零',
      kana: asYen ? 'ぜろえん' : 'ぜろ',
      romaji: asYen ? 'zero en' : 'zero (rei)',
      speechText: asYen ? 'ぜろえん' : 'ぜろ',
      tipId: 'Angka 0 paling umum dibaca "zero" dalam percakapan sehari-hari.',
    };
  }

  const oku = Math.floor(clamped / 100_000_000);
  const man = Math.floor((clamped % 100_000_000) / 10_000);
  const rest = clamped % 10_000;

  let kanji = '';
  let kana = '';
  const romajiParts: string[] = [];

  if (oku > 0) {
    const part = convertUnderTenThousand(oku, false);
    kanji += `${part.kanji}億`;
    kana += `${part.kana}おく`;
    romajiParts.push(`${part.romajiParts.join(' ')} oku`);
  }

  if (man > 0) {
    const part = convertUnderTenThousand(man, oku > 0);
    kanji += `${part.kanji}万`;
    kana += `${part.kana}まん`;
    romajiParts.push(`${part.romajiParts.join(' ')} man`);
  }

  if (rest > 0) {
    const part = convertUnderTenThousand(rest, false);
    kanji += part.kanji;
    kana += part.kana;
    romajiParts.push(...part.romajiParts);
  }

  const irregularNotes: string[] = [];
  const checkUnderTenThousandIrregulars = (partValue: number, hasHigherUnit: boolean) => {
    const thou = Math.floor(partValue / 1000);
    const hund = Math.floor((partValue % 1000) / 100);
    if (thou === 1 && hasHigherUnit) {
      irregularNotes.push('1.000 di tengah angka dibaca いっせん (issen)');
    } else if (thou === 3) {
      irregularNotes.push('3.000 mengalami rendaku: さんぜん (sanzen)');
    } else if (thou === 8) {
      irregularNotes.push('8.000 mengalami sokuon: はっせん (hassen)');
    }
    if (hund === 3) {
      irregularNotes.push('300 mengalami rendaku: さんびゃく (sanbyaku)');
    } else if (hund === 6) {
      irregularNotes.push('600 berubah jadi p + っ: ろっぴゃく (roppyaku)');
    } else if (hund === 8) {
      irregularNotes.push('800 berubah jadi p + っ: はっぴゃく (happyaku)');
    }
  };

  if (oku > 0) checkUnderTenThousandIrregulars(oku, false);
  if (man > 0) checkUnderTenThousandIrregulars(man, oku > 0);
  if (rest > 0) checkUnderTenThousandIrregulars(rest, false);

  const uniqueIrregularNotes = Array.from(new Set(irregularNotes));
  const isIrregular = uniqueIrregularNotes.length > 0;
  const irregularReason = isIrregular ? `${uniqueIrregularNotes.join('; ')}.` : undefined;

  let tipId: string | undefined;
  if (oku > 0) {
    tipId = `1 oku (億) = 100 juta. ${formatIndonesianGrouping(clamped)} dibagi per 4 nol di belakang.`;
  } else if (man > 0) {
    tipId = `Ingat pola Jepang per 4 nol: 1 man (万) = 10.000, jadi ${formatIndonesianGrouping(clamped)} dibaca ${formatIndonesianGrouping(man)} man${rest > 0 ? ` + ${formatIndonesianGrouping(rest)}` : ''}.`;
  } else if (
    Math.floor((clamped % 1000) / 100) === 3 ||
    Math.floor((clamped % 1000) / 100) === 6 ||
    Math.floor((clamped % 1000) / 100) === 8
  ) {
    tipId = 'Perhatikan bunyi khusus ratusan: 300 (sanbyaku), 600 (roppyaku), 800 (happyaku).';
  } else if (
    Math.floor((clamped % 10000) / 1000) === 3 ||
    Math.floor((clamped % 10000) / 1000) === 8
  ) {
    tipId = 'Perhatikan bunyi khusus ribuan: 3.000 (sanzen), 8.000 (hassen).';
  }

  if (asYen) {
    const formattedYen = `¥${formatIndonesianGrouping(clamped)} (${kanji}円)`;
    return {
      japanese: formattedYen,
      kana: `${kana}えん`,
      romaji: `${romajiParts.join(' ')} en`,
      speechText: `${kana}えん`,
      isIrregular,
      irregularReason,
      tipId:
        tipId ??
        'Saat belanja atau menyebut gaji di Jepang, cukup tambahkan "en" (円) di akhir angka.',
    };
  }

  return {
    japanese: `${formatIndonesianGrouping(clamped)} (${kanji})`,
    kana,
    romaji: romajiParts.join(' '),
    speechText: kana,
    isIrregular,
    irregularReason,
    tipId,
  };
}

const HOUR_KANA: Record<number, { kana: string; romaji: string; irregular?: boolean }> = {
  0: { kana: 'れいじ', romaji: 'reiji' },
  1: { kana: 'いちじ', romaji: 'ichiji' },
  2: { kana: 'にじ', romaji: 'niji' },
  3: { kana: 'さんじ', romaji: 'sanji' },
  4: { kana: 'よじ', romaji: 'yoji', irregular: true },
  5: { kana: 'ごじ', romaji: 'goji' },
  6: { kana: 'ろくじ', romaji: 'rokuji' },
  7: { kana: 'しちじ', romaji: 'shichiji', irregular: true },
  8: { kana: 'はちじ', romaji: 'hachiji' },
  9: { kana: 'くじ', romaji: 'kuji', irregular: true },
  10: { kana: 'じゅうじ', romaji: 'juuji' },
  11: { kana: 'じゅういちじ', romaji: 'juuichiji' },
  12: { kana: 'じゅうにじ', romaji: 'juuniji' },
};

function convertMinuteToJapanese(minute: number): {
  kanji: string;
  kana: string;
  romaji: string;
  usesPun: boolean;
} {
  const m = Math.max(0, Math.min(59, Math.floor(minute)));
  if (m === 0) {
    return { kanji: '', kana: '', romaji: '', usesPun: false };
  }

  const tens = Math.floor(m / 10);
  const ones = m % 10;

  if (ones === 0) {
    const tensMap: Record<number, { kana: string; romaji: string }> = {
      1: { kana: 'じゅっぷん', romaji: 'juppun' },
      2: { kana: 'にじゅっぷん', romaji: 'nijuppun' },
      3: { kana: 'さんじゅっぷん', romaji: 'sanjuppun' },
      4: { kana: 'よんじゅっぷん', romaji: 'yonjuppun' },
      5: { kana: 'ごじゅっぷん', romaji: 'gojuppun' },
    };
    const hit = tensMap[tens] ?? { kana: 'じゅっぷん', romaji: 'juppun' };
    return {
      kanji: `${m}分`,
      kana: hit.kana,
      romaji: hit.romaji,
      usesPun: true,
    };
  }

  const prefixKana =
    tens === 0 ? '' : tens === 1 ? 'じゅう' : `${DIGITS_KANA[tens]}じゅう`;
  const prefixRomaji =
    tens === 0 ? '' : tens === 1 ? 'juu' : `${DIGITS_ROMAJI[tens]}juu`;

  const onesMap: Record<number, { kana: string; romaji: string; pun: boolean }> = {
    1: { kana: 'いっぷん', romaji: 'ippun', pun: true },
    2: { kana: 'にふん', romaji: 'nifun', pun: false },
    3: { kana: 'さんぷん', romaji: 'sanpun', pun: true },
    4: { kana: 'よんぷん', romaji: 'yonpun', pun: true },
    5: { kana: 'ごふん', romaji: 'gofun', pun: false },
    6: { kana: 'ろっぷん', romaji: 'roppun', pun: true },
    7: { kana: 'ななふん', romaji: 'nanafun', pun: false },
    8: { kana: 'はっぷん', romaji: 'happun', pun: true },
    9: { kana: 'きゅうふん', romaji: 'kyuufun', pun: false },
  };

  const unit = onesMap[ones];
  return {
    kanji: `${m}分`,
    kana: `${prefixKana}${unit.kana}`,
    romaji: `${prefixRomaji}${unit.romaji}`,
    usesPun: unit.pun,
  };
}

export function convertTimeToJapanese(
  hour24: number,
  minute: number,
): JapaneseReadingResult {
  const h = Math.max(0, Math.min(23, Math.floor(hour24)));
  const m = Math.max(0, Math.min(59, Math.floor(minute)));

  const isPm = h >= 12;
  const periodKanji = isPm ? '午後' : '午前';
  const periodKana = isPm ? 'ごご' : 'ごぜん';
  const periodRomaji = isPm ? 'gogo' : 'gozen';

  const h12 = h === 0 ? 0 : h > 12 ? h - 12 : h;
  const hourEntry = HOUR_KANA[h12] ?? HOUR_KANA[0];
  const minEntry = convertMinuteToJapanese(m);

  const japanese = `${periodKanji}${h12}時${minEntry.kanji}`;
  const kana = `${periodKana} ${hourEntry.kana}${minEntry.kana ? ` ${minEntry.kana}` : ''}`;
  const romaji = `${periodRomaji} ${hourEntry.romaji}${minEntry.romaji ? ` ${minEntry.romaji}` : ''}`;

  const tips: string[] = [];
  if (hourEntry.irregular) {
    tips.push(`Jam khusus: 4時 (yoji), 7時 (shichiji), 9時 (kuji).`);
  }
  if (m === 30) {
    tips.push(
      `Menit :30 juga sangat sering disingkat menjadi "han" (半) → ${periodRomaji} ${hourEntry.romaji} han.`,
    );
  } else if (minEntry.usesPun) {
    tips.push(
      `Menit berakhiran 1, 3, 4, 6, 8, dan 0 dibaca "-pun" (bukan "-fun").`,
    );
  }

  return {
    japanese,
    kana,
    romaji,
    speechText: `${periodKana}${hourEntry.kana}${minEntry.kana}`,
    tipId:
      tips.join(' ') ||
      'Gozen (午前) = pagi/sebelum jam 12 siang, Gogo (午後) = siang/malam mulai jam 12 siang.',
  };
}

const MONTHS_DATA: Record<number, { kana: string; romaji: string; irregular?: boolean }> = {
  1: { kana: 'いちがつ', romaji: 'ichigatsu' },
  2: { kana: 'にがつ', romaji: 'nigatsu' },
  3: { kana: 'さんがつ', romaji: 'sangatsu' },
  4: { kana: 'しがつ', romaji: 'shigatsu', irregular: true },
  5: { kana: 'ごがつ', romaji: 'gogatsu' },
  6: { kana: 'ろくがつ', romaji: 'rokugatsu' },
  7: { kana: 'しちがつ', romaji: 'shichigatsu', irregular: true },
  8: { kana: 'はちがつ', romaji: 'hachigatsu' },
  9: { kana: 'くがつ', romaji: 'kugatsu', irregular: true },
  10: { kana: 'じゅうがつ', romaji: 'juugatsu' },
  11: { kana: 'じゅういちがつ', romaji: 'juuichigatsu' },
  12: { kana: 'じゅうにがつ', romaji: 'juunigatsu' },
};

export const SPECIAL_JAPANESE_DAYS: ReadonlyArray<{
  day: number;
  kanji: string;
  kana: string;
  romaji: string;
}> = [
  { day: 1, kanji: '1日', kana: 'ついたち', romaji: 'tsuitachi' },
  { day: 2, kanji: '2日', kana: 'ふつか', romaji: 'futsuka' },
  { day: 3, kanji: '3日', kana: 'みっか', romaji: 'mikka' },
  { day: 4, kanji: '4日', kana: 'よっか', romaji: 'yokka' },
  { day: 5, kanji: '5日', kana: 'いつか', romaji: 'itsuka' },
  { day: 6, kanji: '6日', kana: 'むいか', romaji: 'muika' },
  { day: 7, kanji: '7日', kana: 'なのか', romaji: 'nanoka' },
  { day: 8, kanji: '8日', kana: 'ようか', romaji: 'youka' },
  { day: 9, kanji: '9日', kana: 'ここのか', romaji: 'kokonoka' },
  { day: 10, kanji: '10日', kana: 'とおか', romaji: 'tooka' },
  { day: 14, kanji: '14日', kana: 'じゅうよっか', romaji: 'juuyokka' },
  { day: 20, kanji: '20日', kana: 'はつか', romaji: 'hatsuka' },
  { day: 24, kanji: '24日', kana: 'にじゅうよっか', romaji: 'nijuuyokka' },
];

const SPECIAL_DAY_MAP = new Map(SPECIAL_JAPANESE_DAYS.map((d) => [d.day, d]));

export function convertDayToJapanese(day: number): {
  kanji: string;
  kana: string;
  romaji: string;
  isSpecial: boolean;
} {
  const d = Math.max(1, Math.min(31, Math.floor(day)));
  const special = SPECIAL_DAY_MAP.get(d);
  if (special) {
    return {
      kanji: special.kanji,
      kana: special.kana,
      romaji: special.romaji,
      isSpecial: true,
    };
  }
  const num = convertNumberToJapanese(d);
  // 17日 and 27日 commonly use shichi/nana; nana-nichi is clear & standard for learners.
  // 19日 and 29日 use ku-nichi (じゅうくにち / にじゅうくにち).
  if (d === 19) {
    return {
      kanji: '19日',
      kana: 'じゅうくにち',
      romaji: 'juukunichi',
      isSpecial: true,
    };
  }
  if (d === 29) {
    return {
      kanji: '29日',
      kana: 'にじゅうくにち',
      romaji: 'nijuukunichi',
      isSpecial: true,
    };
  }
  return {
    kanji: `${d}日`,
    kana: `${num.kana}にち`,
    romaji: `${num.romaji.replace(/\s+/g, '')}nichi`,
    isSpecial: false,
  };
}

export function convertDateToJapanese(
  month: number,
  day: number,
): JapaneseReadingResult {
  const m = Math.max(1, Math.min(12, Math.floor(month)));
  const d = Math.max(1, Math.min(31, Math.floor(day)));
  const monthEntry = MONTHS_DATA[m] ?? MONTHS_DATA[1];
  const dayEntry = convertDayToJapanese(d);

  const tips: string[] = [];
  if (monthEntry.irregular) {
    tips.push('Bulan khusus: April (shigatsu), Juli (shichigatsu), September (kugatsu).');
  }
  if (dayEntry.isSpecial) {
    tips.push(`Tanggal ${d} termasuk bacaan khusus (${dayEntry.romaji}) yang wajib dihafalkan.`);
  }

  const irregularReasons: string[] = [];
  if (monthEntry.irregular) {
    irregularReasons.push(
      `Bulan ${m} memakai bacaan khusus (${monthEntry.kana} / ${monthEntry.romaji})`,
    );
  }
  if (dayEntry.isSpecial) {
    irregularReasons.push(
      `Tanggal ${d} memakai bacaan khusus (${dayEntry.kana} / ${dayEntry.romaji})`,
    );
  }

  return {
    japanese: `${m}月${d}日`,
    kana: `${monthEntry.kana} ${dayEntry.kana}`,
    romaji: `${monthEntry.romaji} ${dayEntry.romaji}`,
    speechText: `${monthEntry.kana}${dayEntry.kana}`,
    isIrregular: irregularReasons.length > 0,
    irregularReason:
      irregularReasons.length > 0 ? `${irregularReasons.join('; ')}.` : undefined,
    tipId:
      tips.join(' ') ||
      'Selain tanggal 1–10, 14, 19, 20, 24, dan 29, cukup tambahkan "-nichi" di akhir angka.',
  };
}
