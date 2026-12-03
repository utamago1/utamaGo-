/**
 * Bidirectional Romaji <-> Hiragana <-> Katakana search normalization
 * so learners who only know how a word sounds (e.g. "tesuto", "taberu", "teiru", "raamen")
 * automatically match Hiragana (てすと), Katakana (テスト / ラーメン), and Kanji readings (食べる / 水).
 */

const ROMAJI_DIGRAPHS: Readonly<Record<string, string>> = {
  // 4-letter combos
  ltsu: 'っ',
  xtsu: 'っ',
  // 3-letter combos
  kya: 'きゃ',
  kyu: 'きゅ',
  kyo: 'きょ',
  sha: 'しゃ',
  shu: 'しゅ',
  sho: 'しょ',
  sya: 'しゃ',
  syu: 'しゅ',
  syo: 'しょ',
  shi: 'し',
  she: 'しぇ',
  cha: 'ちゃ',
  chu: 'ちゅ',
  cho: 'ちょ',
  tya: 'ちゃ',
  tyu: 'ちゅ',
  tyo: 'ちょ',
  cya: 'ちゃ',
  cyu: 'ちゅ',
  cyo: 'ちょ',
  chi: 'ち',
  che: 'ちぇ',
  tsu: 'つ',
  tsa: 'つぁ',
  tsi: 'つぃ',
  tse: 'つぇ',
  tso: 'つぉ',
  nya: 'にゃ',
  nyu: 'にゅ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyu: 'ひゅ',
  hyo: 'ひょ',
  mya: 'みゃ',
  myu: 'みゅ',
  myo: 'みょ',
  rya: 'りゃ',
  ryu: 'りゅ',
  ryo: 'りょ',
  gya: 'ぎゃ',
  gyu: 'ぎゅ',
  gyo: 'ぎょ',
  jya: 'じゃ',
  jyu: 'じゅ',
  jyo: 'じょ',
  zya: 'じゃ',
  zyu: 'じゅ',
  zyo: 'じょ',
  bya: 'びゃ',
  byu: 'びゅ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyu: 'ぴゅ',
  pyo: 'ぴょ',
  dya: 'ぢゃ',
  dyu: 'ぢゅ',
  dyo: 'ぢょ',
  thi: 'てぃ',
  dhi: 'でぃ',
  twu: 'とぅ',
  dwu: 'どぅ',
  kwa: 'くぁ',
  gwa: 'ぐぁ',
  ltu: 'っ',
  xtu: 'っ',
  lya: 'ゃ',
  lyu: 'ゅ',
  lyo: 'ょ',
  xya: 'ゃ',
  xyu: 'ゅ',
  xyo: 'ょ',
  // 2-letter combos
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  sa: 'さ',
  si: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  ta: 'た',
  ti: 'ち',
  tu: 'つ',
  te: 'て',
  to: 'と',
  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',
  ha: 'は',
  hi: 'ひ',
  hu: 'ふ',
  fu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  fa: 'ふぁ',
  fi: 'ふぃ',
  fe: 'ふぇ',
  fo: 'ふぉ',
  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',
  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',
  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',
  wa: 'わ',
  wi: 'うぃ',
  we: 'うぇ',
  wo: 'を',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',
  za: 'ざ',
  zi: 'じ',
  ji: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',
  ja: 'じゃ',
  ju: 'じゅ',
  jo: 'じょ',
  je: 'じぇ',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',
  va: 'ゔぁ',
  vi: 'ゔぃ',
  vu: 'ゔ',
  ve: 'ゔぇ',
  vo: 'ゔぉ',
  la: 'ぁ',
  li: 'ぃ',
  lu: 'ぅ',
  le: 'ぇ',
  lo: 'ぉ',
  xa: 'ぁ',
  xi: 'ぃ',
  xu: 'ぅ',
  xe: 'ぇ',
  xo: 'ぉ',
  // 1-letter vowels
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
};

const VOWELS = new Set(['a', 'i', 'u', 'e', 'o']);
const SOKUON_CONSONANTS = new Set([
  'b',
  'c',
  'd',
  'f',
  'g',
  'h',
  'j',
  'k',
  'm',
  'p',
  'r',
  's',
  't',
  'v',
  'w',
  'z',
]);

const KANA_CHAR_RE = /[\u3041-\u3096\u30A1-\u30F6ー]/;
const ASCII_ROMAJI_INPUT_RE = /^[a-zA-Z\s'\-~〜]+$/;

export function katakanaToHiraganaText(input: string): string {
  let out = '';
  for (const ch of input) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp >= 0x30a1 && cp <= 0x30f6) {
      out += String.fromCodePoint(cp - 0x60);
    } else {
      out += ch;
    }
  }
  return out;
}

export function hiraganaToKatakanaText(input: string): string {
  let out = '';
  for (const ch of input) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp >= 0x3041 && cp <= 0x3096) {
      out += String.fromCodePoint(cp + 0x60);
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Converts doubled vowel endings in Katakana (e.g. ラアメン -> ラーメン, コオヒイ -> コーヒー, スウパア -> スーパー)
 * into chōonpu (`ー`) so Romaji long-vowel typing matches real Katakana loanwords.
 */
export function collapseKatakanaLongVowels(katakana: string): string {
  const A_ROW = new Set('アカサタナハマヤラワガザダバパァャ');
  const I_ROW = new Set('イキシチニヒミリギジヂビピィ');
  const U_ROW = new Set('ウクスツヌフムユルグズヅブプヴゥュ');
  const E_ROW = new Set('エケセテネヘメレゲゼデベペェ');
  const O_ROW = new Set('オコソトノホモヨロゴゾドボポォョ');

  const chars = Array.from(katakana);
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const prev = i > 0 ? chars[i - 1] : '';
    if (
      (ch === 'ア' && A_ROW.has(prev)) ||
      (ch === 'イ' && I_ROW.has(prev)) ||
      (ch === 'ウ' && (U_ROW.has(prev) || O_ROW.has(prev))) ||
      (ch === 'エ' && E_ROW.has(prev)) ||
      (ch === 'オ' && O_ROW.has(prev))
    ) {
      out += 'ー';
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Converts a pure Romaji string into Hiragana.
 * Returns `null` if any Latin character cannot be cleanly converted (e.g. English/Indonesian words like "test" or "sekolah"),
 * preventing false-positive kana matches while still allowing normal text search on meanings.
 */
export function romajiToHiragana(rawInput: string): string | null {
  const cleaned = rawInput
    .trim()
    .toLowerCase()
    .replace(/[\s~〜]+/g, '');

  if (!cleaned || !/^[a-z'-]+$/.test(cleaned)) {
    return null;
  }

  let out = '';
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    const next = cleaned[i + 1] ?? '';

    if (ch === '-') {
      out += 'ー';
      i += 1;
      continue;
    }

    if (ch === "'") {
      i += 1;
      continue;
    }

    // Nasal n: "n'" or "nn"
    if (ch === 'n' && next === "'") {
      out += 'ん';
      i += 2;
      continue;
    }
    if (ch === 'n' && next === 'n') {
      const after = cleaned[i + 2] ?? '';
      // e.g. "kanna" -> "かんな" (consume 1st n as ん, keep 2nd n for "na"); "nn" at end -> "ん"
      if (after && (VOWELS.has(after) || after === 'y')) {
        out += 'ん';
        i += 1;
      } else {
        out += 'ん';
        i += 2;
      }
      continue;
    }

    // Traditional Hepburn "m" before b/p (e.g. shimbun -> しんぶん, tempura -> てんぷら)
    if (ch === 'm' && (next === 'b' || next === 'p')) {
      out += 'ん';
      i += 1;
      continue;
    }

    // "tch" -> っ + ch (e.g. matcha -> まっちゃ)
    if (cleaned.startsWith('tch', i)) {
      out += 'っ';
      i += 1;
      continue;
    }

    // Double consonant sokuon (kk, ss, tt, pp, etc.)
    if (ch === next && SOKUON_CONSONANTS.has(ch)) {
      out += 'っ';
      i += 1;
      continue;
    }

    // Try 4, 3, 2, 1-char kana mappings
    let matched = false;
    for (const len of [4, 3, 2, 1] as const) {
      if (i + len > cleaned.length) continue;
      const slice = cleaned.slice(i, i + len);
      const kana = ROMAJI_DIGRAPHS[slice];
      if (kana) {
        out += kana;
        i += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    // Standalone nasal "n" before consonant or end of word
    if (ch === 'n' && (!next || (!VOWELS.has(next) && next !== 'y'))) {
      out += 'ん';
      i += 1;
      continue;
    }

    // Unconvertible Latin character -> not valid pure Japanese romaji
    return null;
  }

  return out.length > 0 ? out : null;
}

export interface JapaneseSearchVariants {
  raw: string;
  lower: string;
  compactLower: string;
  hiragana: string;
  katakana: string;
  katakanaLong: string;
  isRomajiQuery: boolean;
}

/**
 * Builds all normalized search variants for a user query:
 * - Romaji "tesuto" -> { lower: "tesuto", hiragana: "てすと", katakana: "テスト", isRomajiQuery: true }
 * - Romaji "raamen" -> { hiragana: "らあめん", katakana: "ラアメン", katakanaLong: "ラーメン", isRomajiQuery: true }
 * - Katakana "テスト" -> { hiragana: "てすと", katakana: "テスト", isRomajiQuery: false }
 * - Hiragana "てすと" -> { hiragana: "てすと", katakana: "テスト", isRomajiQuery: false }
 */
export function buildJapaneseSearchVariants(
  rawQuery: string,
): JapaneseSearchVariants {
  const raw = rawQuery.trim();
  const lower = raw.toLowerCase();
  const compactLower = lower.replace(/[\s\-~〜'・.]/g, '');

  if (!raw) {
    return {
      raw: '',
      lower: '',
      compactLower: '',
      hiragana: '',
      katakana: '',
      katakanaLong: '',
      isRomajiQuery: false,
    };
  }

  if (ASCII_ROMAJI_INPUT_RE.test(raw)) {
    const convertedHira = romajiToHiragana(raw);
    if (convertedHira) {
      const kata = hiraganaToKatakanaText(convertedHira);
      const kataLong = collapseKatakanaLongVowels(kata);
      return {
        raw,
        lower,
        compactLower,
        hiragana: convertedHira,
        katakana: kata,
        katakanaLong: kataLong !== kata ? kataLong : '',
        isRomajiQuery: true,
      };
    }
  }

  if (KANA_CHAR_RE.test(raw)) {
    const hira = katakanaToHiraganaText(raw).replace(/[\s・.]/g, '');
    const kata = hiraganaToKatakanaText(hira);
    const kataLong = collapseKatakanaLongVowels(kata);
    return {
      raw,
      lower,
      compactLower,
      hiragana: hira,
      katakana: kata,
      katakanaLong: kataLong !== kata ? kataLong : '',
      isRomajiQuery: false,
    };
  }

  return {
    raw,
    lower,
    compactLower,
    hiragana: '',
    katakana: '',
    katakanaLong: '',
    isRomajiQuery: false,
  };
}

/**
 * Checks whether a target Japanese/romaji/Indonesian text matches any of the precomputed search variants.
 */
export function matchesJapaneseVariant(
  target: string | null | undefined,
  variants: JapaneseSearchVariants,
): boolean {
  if (!target || !variants.lower) return false;
  const targetLower = target.toLowerCase();
  if (targetLower.includes(variants.lower)) return true;

  if (variants.compactLower.length >= 2) {
    const targetCompact = targetLower.replace(/[\s\-~〜'・.]/g, '');
    if (targetCompact.includes(variants.compactLower)) return true;
  }

  if (variants.hiragana) {
    const targetHira = katakanaToHiraganaText(target).replace(/[\s・.]/g, '');
    if (targetHira.includes(variants.hiragana)) return true;
  }

  if (variants.katakana && target.includes(variants.katakana)) return true;
  if (variants.katakanaLong && target.includes(variants.katakanaLong)) return true;

  return false;
}

/**
 * Checks exact equality against the query or its Hiragana/Katakana forms
 * (ignoring tildes, middle dots, and spaces for crisp ranking).
 */
export function isExactJapaneseVariantMatch(
  target: string | null | undefined,
  variants: JapaneseSearchVariants,
): boolean {
  if (!target || !variants.lower) return false;
  const cleanTarget = target.trim().toLowerCase();
  if (cleanTarget === variants.lower) return true;

  const compactTarget = cleanTarget.replace(/[\s\-~〜'・.]/g, '');
  if (variants.compactLower && compactTarget === variants.compactLower) {
    return true;
  }

  if (variants.hiragana) {
    const targetHira = katakanaToHiraganaText(target).replace(/[\s~〜・.]/g, '');
    if (targetHira === variants.hiragana) return true;
  }

  if (variants.katakana) {
    const targetClean = target.replace(/[\s~〜・.]/g, '');
    if (targetClean === variants.katakana) return true;
    if (variants.katakanaLong && targetClean === variants.katakanaLong) {
      return true;
    }
  }

  return false;
}

/**
 * Checks prefix match against the query or its Hiragana/Katakana forms.
 */
export function isPrefixJapaneseVariantMatch(
  target: string | null | undefined,
  variants: JapaneseSearchVariants,
): boolean {
  if (!target || !variants.lower) return false;
  const cleanTarget = target.trim().toLowerCase();
  if (cleanTarget.startsWith(variants.lower)) return true;

  if (variants.hiragana) {
    const targetHira = katakanaToHiraganaText(target).replace(/[\s~〜・.]/g, '');
    if (targetHira.startsWith(variants.hiragana)) return true;
  }

  if (variants.katakana) {
    const targetClean = target.replace(/[\s~〜・.]/g, '');
    if (targetClean.startsWith(variants.katakana)) return true;
    if (variants.katakanaLong && targetClean.startsWith(variants.katakanaLong)) {
      return true;
    }
  }

  return false;
}
