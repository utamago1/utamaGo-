import type { JlptLevel } from '../data/utamagoContent';
import type { ArticleVocabItem, NewsContentBlock, NewsRubySegment } from './japaneseNewsFeed';
import type { KosakataEntry } from './kosakataData';

const KANJI_CHAR_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF々]/u;
const KANA_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FFー]/u;

export type ReadingVocabSource =
  | 'key_vocab'
  | 'outlier'
  | 'dictionary'
  | 'kanji_token';

export interface ReadingVocabEntry {
  word: string;
  reading: string;
  meaning: string;
  partOfSpeech?: string;
  jlptLevel?: JlptLevel;
  source: ReadingVocabSource;
  isDifficult: boolean;
}

export interface ReadingVocabLookup {
  entries: Map<string, ReadingVocabEntry>;
  readings: Map<string, string>;
  maxEntryLength: number;
  maxReadingLength: number;
}

export type InteractiveRubyToken =
  | {
      kind: 'plain';
      segments: NewsRubySegment[];
    }
  | {
      kind: 'vocab';
      word: string;
      segments: NewsRubySegment[];
      entry: ReadingVocabEntry;
    };

export function containsKanji(text: string): boolean {
  return KANJI_CHAR_RE.test(text);
}

function jlptDifficultyRank(level: JlptLevel | undefined): number {
  switch (level) {
    case 'N5':
      return 1;
    case 'N4':
      return 2;
    case 'N3':
      return 3;
    case 'N2':
      return 4;
    case 'N1':
      return 5;
    default:
      return 3;
  }
}

function countKanjiChars(text: string): number {
  let count = 0;
  for (const ch of text) {
    if (KANJI_CHAR_RE.test(ch)) count += 1;
  }
  return count;
}

function cleanReading(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^[（(]+|[）)]+$/g, '')
    .replace(/\s+/g, '')
    .slice(0, 80);
}

/**
 * Splits a Japanese word + its full kana reading into clean okurigana-aligned ruby segments.
 * Example: ("食べる", "たべる") -> [{ text: "食", reading: "た" }, { text: "べる" }]
 */
export function buildAlignedRubySegments(
  word: string,
  reading: string,
): NewsRubySegment[] {
  const cleanWord = word;
  const cleanRead = cleanReading(reading);
  if (!cleanWord) return [];
  if (!cleanRead || !containsKanji(cleanWord) || cleanRead === cleanWord) {
    return [{ text: cleanWord }];
  }

  const wordChars = Array.from(cleanWord);
  const readChars = Array.from(cleanRead);

  // Strip shared leading kana prefix
  let prefixLen = 0;
  while (
    prefixLen < wordChars.length &&
    prefixLen < readChars.length &&
    !KANJI_CHAR_RE.test(wordChars[prefixLen]) &&
    wordChars[prefixLen] === readChars[prefixLen]
  ) {
    prefixLen += 1;
  }

  // Strip shared trailing kana suffix (okurigana)
  let suffixLen = 0;
  while (
    suffixLen < wordChars.length - prefixLen &&
    suffixLen < readChars.length - prefixLen &&
    !KANJI_CHAR_RE.test(wordChars[wordChars.length - 1 - suffixLen]) &&
    wordChars[wordChars.length - 1 - suffixLen] ===
      readChars[readChars.length - 1 - suffixLen]
  ) {
    suffixLen += 1;
  }

  const prefixText = wordChars.slice(0, prefixLen).join('');
  const coreText = wordChars
    .slice(prefixLen, wordChars.length - suffixLen)
    .join('');
  const suffixText = wordChars
    .slice(wordChars.length - suffixLen)
    .join('');
  const coreReading = readChars
    .slice(prefixLen, readChars.length - suffixLen)
    .join('');

  if (!coreText || !coreReading) {
    return [{ text: cleanWord, reading: cleanRead }];
  }

  const out: NewsRubySegment[] = [];
  if (prefixText) out.push({ text: prefixText });
  out.push({ text: coreText, reading: coreReading });
  if (suffixText) out.push({ text: suffixText });
  return out;
}

/**
 * Collects all kanji -> reading mappings already annotated in an article's title & blocks.
 */
export function collectArticleRubyReadings(
  titleSegments: readonly NewsRubySegment[],
  blocks: readonly NewsContentBlock[],
): Map<string, string> {
  const readings = new Map<string, string>();
  const addFromSegments = (segs: readonly NewsRubySegment[]) => {
    for (const seg of segs) {
      const text = seg.text.trim();
      const reading = cleanReading(seg.reading);
      if (text && reading && containsKanji(text) && !readings.has(text)) {
        readings.set(text, reading);
      }
    }
  };
  addFromSegments(titleSegments);
  for (const block of blocks) {
    addFromSegments(block.segments);
  }
  return readings;
}

export interface BuildReadingVocabLookupOptions {
  selectedLevel: JlptLevel;
  keyVocab?: readonly ArticleVocabItem[];
  outlierVocab?: readonly string[];
  dictionaryEntries?: readonly KosakataEntry[];
  articleReadings?: ReadonlyMap<string, string>;
}

/**
 * Builds an indexed vocabulary + furigana lookup combining article keyVocab,
 * outlierVocab, existing article ruby readings, and the local JLPT N5-N1 dictionary.
 */
export function buildReadingVocabLookup(
  options: BuildReadingVocabLookupOptions,
): ReadingVocabLookup {
  const {
    selectedLevel,
    keyVocab = [],
    outlierVocab = [],
    dictionaryEntries = [],
    articleReadings,
  } = options;

  const targetRank = jlptDifficultyRank(selectedLevel);
  const entries = new Map<string, ReadingVocabEntry>();
  const readings = new Map<string, string>();

  const registerReading = (word: string, reading: string, overwrite = false) => {
    const w = word.trim();
    const r = cleanReading(reading);
    if (!w || !r || !containsKanji(w)) return;
    if (Array.from(w).length > 14) return;
    if (overwrite || !readings.has(w)) {
      readings.set(w, r);
    }
  };

  // 1. Dictionary entries (N5 -> N1) as base layer
  const dictByWord = new Map<string, KosakataEntry>();
  for (const item of dictionaryEntries) {
    const rawWord = item.kata?.trim();
    if (!rawWord) continue;
    const rawReading = cleanReading(item.baca);
    const rawMeaning = item.arti?.trim() ?? '';

    // Support entries written with slashes or parentheses like "日本/にほん"
    const variants = rawWord
      .split(/[・/／,、]/)
      .map((part) => part.replace(/[（(][^）)]*[）)]/g, '').trim())
      .filter((part) => part.length > 0 && Array.from(part).length <= 12);

    for (const word of variants) {
      if (containsKanji(word)) {
        registerReading(word, rawReading);
      }

      const prevDict = dictByWord.get(word);
      if (
        !prevDict ||
        jlptDifficultyRank(item.level) < jlptDifficultyRank(prevDict.level)
      ) {
        dictByWord.set(word, item);
      }

      if (!containsKanji(word) || !rawMeaning) continue;

      const charLen = Array.from(word).length;
      const kanjiCount = countKanjiChars(word);
      const wordRank = jlptDifficultyRank(item.level);

      // Avoid making tiny single-character common particles/pronouns clickable unless
      // they are harder than/equal to the selected level
      if (charLen === 1 && wordRank < targetRank) continue;

      const isDifficult =
        wordRank > targetRank ||
        (wordRank === targetRank && (kanjiCount >= 2 || charLen >= 2));

      const existing = entries.get(word);
      if (
        !existing ||
        (existing.source === 'dictionary' &&
          jlptDifficultyRank(item.level) < jlptDifficultyRank(existing.jlptLevel))
      ) {
        entries.set(word, {
          word,
          reading: rawReading,
          meaning: rawMeaning,
          partOfSpeech: item.jenis?.trim() || undefined,
          jlptLevel: item.level,
          source: 'dictionary',
          isDifficult,
        });
      }
    }
  }

  // 2. Article's own ruby readings (high accuracy for context-specific kanji readings)
  if (articleReadings) {
    for (const [word, reading] of articleReadings.entries()) {
      registerReading(word, reading, true);
    }
  }

  // 3. Outlier difficult vocabulary flagged for this article
  for (const rawOutlier of outlierVocab) {
    const cleaned = rawOutlier
      .replace(/[（(][^）)]*[）)]/g, '')
      .trim();
    if (!cleaned || Array.from(cleaned).length > 14) continue;
    const dictHit = dictByWord.get(cleaned);
    const readingMatch = rawOutlier.match(/[（(]([^）)]+)[）)]/);
    const reading =
      cleanReading(readingMatch?.[1]) ||
      readings.get(cleaned) ||
      cleanReading(dictHit?.baca);

    if (reading) registerReading(cleaned, reading, true);

    entries.set(cleaned, {
      word: cleaned,
      reading,
      meaning: dictHit?.arti?.trim() || '',
      partOfSpeech: dictHit?.jenis?.trim() || undefined,
      jlptLevel: dictHit?.level,
      source: 'outlier',
      isDifficult: true,
    });
  }

  // 4. Article keyVocab from AI study pack (highest priority with exact contextual meaning)
  for (const kv of keyVocab) {
    const word = kv.ja?.trim();
    if (!word || Array.from(word).length > 16) continue;
    const dictHit = dictByWord.get(word);
    const reading =
      cleanReading(kv.reading) ||
      readings.get(word) ||
      cleanReading(dictHit?.baca);
    if (reading) registerReading(word, reading, true);

    entries.set(word, {
      word,
      reading,
      meaning: kv.meaning?.trim() || dictHit?.arti?.trim() || '',
      partOfSpeech: dictHit?.jenis?.trim() || undefined,
      jlptLevel: dictHit?.level,
      source: 'key_vocab',
      isDifficult: true,
    });
  }

  let maxEntryLength = 0;
  for (const key of entries.keys()) {
    const len = Array.from(key).length;
    if (len > maxEntryLength) maxEntryLength = len;
  }

  let maxReadingLength = 0;
  for (const key of readings.keys()) {
    const len = Array.from(key).length;
    if (len > maxReadingLength) maxReadingLength = len;
  }

  return {
    entries,
    readings,
    maxEntryLength: Math.min(maxEntryLength, 16),
    maxReadingLength: Math.min(maxReadingLength, 14),
  };
}

/**
 * Enriches plain (unannotated) Kanji segments with furigana readings using longest-match
 * against the lookup reading table. Existing ruby segments are preserved untouched.
 */
export function enrichSegmentsWithFurigana(
  segments: readonly NewsRubySegment[],
  lookup: ReadingVocabLookup,
): NewsRubySegment[] {
  if (lookup.readings.size === 0) return [...segments];

  const out: NewsRubySegment[] = [];

  for (const seg of segments) {
    if (seg.reading || !containsKanji(seg.text)) {
      out.push(seg);
      continue;
    }

    const chars = Array.from(seg.text);
    let plainBuffer = '';
    let idx = 0;

    const flushPlain = () => {
      if (plainBuffer) {
        out.push({ text: plainBuffer });
        plainBuffer = '';
      }
    };

    while (idx < chars.length) {
      if (!KANJI_CHAR_RE.test(chars[idx])) {
        plainBuffer += chars[idx];
        idx += 1;
        continue;
      }

      const maxLen = Math.min(lookup.maxReadingLength, chars.length - idx);
      let matchedWord: string | null = null;
      let matchedReading: string | null = null;

      for (let len = maxLen; len >= 1; len -= 1) {
        const candidate = chars.slice(idx, idx + len).join('');
        const found = lookup.readings.get(candidate);
        if (found) {
          matchedWord = candidate;
          matchedReading = found;
          break;
        }
      }

      if (matchedWord && matchedReading) {
        flushPlain();
        out.push(...buildAlignedRubySegments(matchedWord, matchedReading));
        idx += Array.from(matchedWord).length;
      } else {
        plainBuffer += chars[idx];
        idx += 1;
      }
    }

    flushPlain();
  }

  return out;
}

const INLINE_FURIGANA_REGEX =
  /<ruby>\s*([^<]+?)\s*<rt>\s*([^<]+?)\s*<\/rt>\s*<\/ruby>|([\u4E00-\u9FFF々ヶ〆〇]+)[（(]([ぁ-ゖァ-ヺー]+)[）)]/g;

/**
 * Parses inline furigana notation such as `学校（がっこう）`, `買(か)いました`, or
 * `<ruby>漢字<rt>かんじ</rt></ruby>` into structured ruby segments so UI components
 * render furigana cleanly above the Kanji (and strip readings when furigana is toggled off).
 * Non-furigana parentheses like `（FIFA）` or `（2026年）` are preserved verbatim.
 */
export function parseInlineFuriganaToSegments(text: string): NewsRubySegment[] {
  if (!text) return [];
  INLINE_FURIGANA_REGEX.lastIndex = 0;

  const out: NewsRubySegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_FURIGANA_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out.push({ text: text.slice(lastIndex, match.index) });
    }
    const baseText = (match[1] ?? match[3] ?? '').trim();
    const reading = (match[2] ?? match[4] ?? '').trim();
    if (baseText && reading) {
      out.push({ text: baseText, reading });
    } else if (baseText) {
      out.push({ text: baseText });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    out.push({ text: text.slice(lastIndex) });
  }

  return out.length > 0 ? out : [{ text }];
}

/**
 * Annotates a Japanese string (e.g., quiz question or option for N5/N4)
 * into ruby segments, first parsing explicit inline furigana (`漢字（かんじ）` or `<ruby>`)
 * and then enriching any remaining unannotated Kanji via the lookup reading map.
 */
export function annotatePlainJapaneseWithFurigana(
  text: string,
  lookup: ReadingVocabLookup,
): NewsRubySegment[] {
  if (!text) return [];
  const parsed = parseInlineFuriganaToSegments(text);
  const hasUnannotatedKanji = parsed.some(
    (seg) => !seg.reading && containsKanji(seg.text),
  );
  if (!hasUnannotatedKanji || lookup.readings.size === 0) {
    return parsed;
  }
  return enrichSegmentsWithFurigana(parsed, lookup);
}

/**
 * Checks if any segment in the list carries a furigana reading.
 */
export function segmentsHaveAnyFurigana(
  segments: readonly NewsRubySegment[],
): boolean {
  return segments.some((s) => Boolean(s.reading && s.reading.trim()));
}

/**
 * Tokenizes ruby segments into alternating plain and clickable vocabulary tokens
 * while preserving every <ruby><rt> annotation intact.
 */
export function tokenizeInteractiveRubySegments(
  rawSegments: readonly NewsRubySegment[],
  lookup: ReadingVocabLookup,
  options: {
    enrichFurigana?: boolean;
    allowUnknownKanjiCompounds?: boolean;
  } = {},
): InteractiveRubyToken[] {
  const { enrichFurigana = false, allowUnknownKanjiCompounds = true } = options;
  const segments = enrichFurigana
    ? enrichSegmentsWithFurigana(rawSegments, lookup)
    : [...rawSegments];

  if (segments.length === 0) return [];

  // Flatten into unit atoms where each ruby-annotated segment is atomic (never split mid-ruby)
  // and each plain segment is expanded to individual characters so multi-char matches work seamlessly.
  interface TextAtom {
    text: string;
    reading?: string;
    isAtomicRuby: boolean;
  }

  const atoms: TextAtom[] = [];
  for (const seg of segments) {
    if (!seg.text) continue;
    if (seg.reading) {
      atoms.push({
        text: seg.text,
        reading: seg.reading,
        isAtomicRuby: true,
      });
    } else {
      for (const ch of Array.from(seg.text)) {
        atoms.push({ text: ch, isAtomicRuby: false });
      }
    }
  }

  // Build atom-start offsets for fast substring lookup
  const atomTexts = atoms.map((a) => a.text);

  const tokens: InteractiveRubyToken[] = [];
  let plainSegs: NewsRubySegment[] = [];

  const pushPlainAtom = (atom: TextAtom) => {
    if (atom.reading) {
      plainSegs.push({ text: atom.text, reading: atom.reading });
      return;
    }
    const last = plainSegs[plainSegs.length - 1];
    if (last && !last.reading) {
      last.text += atom.text;
    } else {
      plainSegs.push({ text: atom.text });
    }
  };

  const flushPlain = () => {
    if (plainSegs.length > 0) {
      tokens.push({ kind: 'plain', segments: plainSegs });
      plainSegs = [];
    }
  };

  const buildSegmentsFromAtoms = (
    startIdx: number,
    endIdx: number,
  ): NewsRubySegment[] => {
    const out: NewsRubySegment[] = [];
    for (let k = startIdx; k < endIdx; k += 1) {
      const atom = atoms[k];
      if (atom.reading) {
        out.push({ text: atom.text, reading: atom.reading });
      } else {
        const last = out[out.length - 1];
        if (last && !last.reading) {
          last.text += atom.text;
        } else {
          out.push({ text: atom.text });
        }
      }
    }
    return out;
  };

  let i = 0;
  while (i < atoms.length) {
    // 1. Try longest match against lookup.entries starting at atom i
    let bestEnd = -1;
    let bestEntry: ReadingVocabEntry | null = null;

    if (lookup.entries.size > 0) {
      let acc = '';
      for (let j = i; j < atoms.length; j += 1) {
        acc += atomTexts[j];
        const accLen = Array.from(acc).length;
        if (accLen > lookup.maxEntryLength) break;
        const found = lookup.entries.get(acc);
        if (found) {
          bestEnd = j + 1;
          bestEntry = found;
        }
      }
    }

    if (bestEntry && bestEnd > i) {
      flushPlain();
      const matchedSegments = buildSegmentsFromAtoms(i, bestEnd);
      // Combine actual inline reading if entry reading is empty
      const inlineReading = matchedSegments
        .map((s) => s.reading || s.text)
        .join('');
      const entryWithReading: ReadingVocabEntry =
        !bestEntry.reading && inlineReading !== bestEntry.word
          ? { ...bestEntry, reading: inlineReading }
          : bestEntry;
      tokens.push({
        kind: 'vocab',
        word: bestEntry.word,
        segments: matchedSegments,
        entry: entryWithReading,
      });
      i = bestEnd;
      continue;
    }

    // 2. Fallback: allow clicking unknown Kanji compounds (e.g., news nouns/terms
    // not in the local JLPT dictionary) so users can look up ANY hard kanji word
    if (allowUnknownKanjiCompounds) {
      const current = atoms[i];
      if (
        current.isAtomicRuby &&
        containsKanji(current.text) &&
        Array.from(current.text).length >= 2
      ) {
        flushPlain();
        tokens.push({
          kind: 'vocab',
          word: current.text,
          segments: [{ text: current.text, reading: current.reading }],
          entry: {
            word: current.text,
            reading: current.reading || '',
            meaning: '',
            source: 'kanji_token',
            isDifficult: true,
          },
        });
        i += 1;
        continue;
      }

      if (!current.isAtomicRuby && KANJI_CHAR_RE.test(current.text)) {
        let j = i + 1;
        while (
          j < atoms.length &&
          !atoms[j].isAtomicRuby &&
          KANJI_CHAR_RE.test(atoms[j].text)
        ) {
          j += 1;
        }
        const kanjiRunLen = j - i;
        if (kanjiRunLen >= 2) {
          flushPlain();
          const compound = atomTexts.slice(i, j).join('');
          tokens.push({
            kind: 'vocab',
            word: compound,
            segments: [{ text: compound }],
            entry: {
              word: compound,
              reading: lookup.readings.get(compound) || '',
              meaning: '',
              source: 'kanji_token',
              isDifficult: true,
            },
          });
          i = j;
          continue;
        }
      }
    }

    pushPlainAtom(atoms[i]);
    i += 1;
  }

  flushPlain();
  return tokens;
}

/**
 * Extracts the surrounding Japanese sentence containing `word` from a paragraph
 * so adding the word to Anki automatically attaches a real context example.
 */
export function extractContextSentence(
  paragraphText: string,
  word: string,
  maxLength = 160,
): string {
  const cleanPara = paragraphText.replace(/\s+/g, ' ').trim();
  if (!cleanPara) return '';
  const target = word.trim();
  const sentences = cleanPara
    .split(/(?<=[。！？!?\n])/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (target) {
    const matched = sentences.find((s) => s.includes(target));
    if (matched) {
      return matched.slice(0, maxLength);
    }
  }
  return (sentences[0] || cleanPara).slice(0, maxLength);
}

/**
 * Normalizes katakana/hiragana check for reading validation.
 */
export function isPureKana(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  for (const ch of trimmed) {
    if (!KANA_CHAR_RE.test(ch)) return false;
  }
  return true;
}
