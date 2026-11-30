#!/usr/bin/env node
/**
 * Build pipeline: converts an Anki-exported Kanji .txt file into per-level lazy JSON files:
 *   public/data/kanji/kanji-n5.json ... kanji-n1.json, kanji-n0.json (non-JLPT)
 *
 * Rules:
 * - Auto-detects file encoding (UTF-8 / UTF-8 BOM / UTF-16LE / UTF-16BE) and field separator.
 * - Never fabricates missing columns (e.g. Indonesian `arti` is left "" when absent in .txt).
 * - Preserves verbatim English gloss from source .txt in `artiEn` for transparency.
 *
 * Usage:
 *   node scripts/build-kanji-data.mjs [inputTxtPath] [outputDir]
 */

import fs from 'node:fs';
import path from 'node:path';

const ASSETS_DIR = path.resolve(process.cwd(), 'public/assets/aistudio');
const DEFAULT_INPUTS = [
  'public/assets/aistudio/kanji_n5-n1_0246fcb5.txt',
  'public/assets/aistudio/1_fef64a2f.txt',
  'public/assets/aistudio/2_86eb2cbf.txt',
  'public/assets/aistudio/3_5920b986.txt',
  'public/assets/aistudio/4_2d2d97b6.txt',
  'public/assets/aistudio/5_1d37aaa6.txt',
  'public/assets/aistudio/6_cd07eb30.txt',
  'public/assets/aistudio/7_a0289264.txt',
];
const DEFAULT_OUT_DIR = path.resolve(process.cwd(), 'public/data/kanji');

const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1', 'N0'];

export function detectEncodingAndDecode(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { encoding: 'utf-8-bom', text: buffer.subarray(3).toString('utf8') };
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return { encoding: 'utf-16le', text: buffer.subarray(2).toString('utf16le') };
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = Buffer.allocUnsafe(buffer.length - 2);
    for (let i = 2; i < buffer.length - 1; i += 2) {
      swapped[i - 2] = buffer[i + 1];
      swapped[i - 1] = buffer[i];
    }
    return { encoding: 'utf-16be', text: swapped.toString('utf16le') };
  }
  return { encoding: 'utf-8', text: buffer.toString('utf8') };
}

export function detectSeparator(lines) {
  for (const line of lines.slice(0, 10)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('#separator:')) continue;
    const raw = trimmed.slice('#separator:'.length).trim().toLowerCase();
    if (raw === 'tab' || raw === '\\t') return { name: 'tab', char: '\t' };
    if (raw === 'comma' || raw === ',') return { name: 'comma', char: ',' };
    if (raw === 'semicolon' || raw === ';') return { name: 'semicolon', char: ';' };
    if (raw === 'pipe' || raw === '|') return { name: 'pipe', char: '|' };
  }

  const sample = lines.filter((l) => l.trim().length > 0 && !l.startsWith('#')).slice(0, 15);
  const candidates = [
    { name: 'tab', char: '\t' },
    { name: 'semicolon', char: ';' },
    { name: 'comma', char: ',' },
    { name: 'pipe', char: '|' },
  ];
  let best = candidates[0];
  let bestScore = -1;
  for (const cand of candidates) {
    const counts = sample.map((line) => line.split(cand.char).length - 1);
    const min = Math.min(...counts);
    const avg = counts.reduce((a, b) => a + b, 0) / Math.max(1, counts.length);
    const score = min > 0 ? avg * 2 + min : 0;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

export function splitDelimitedLine(line, sep) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"' && current.length === 0) {
      inQuotes = true;
    } else if (ch === sep) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

export function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

export function stripHtml(str) {
  return decodeHtmlEntities(String(str ?? '').replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

export function toUnicodeId(ch) {
  const cp = ch.codePointAt(0);
  if (cp === undefined) return '';
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function splitReadings(raw, stripMarkers = false) {
  const cleaned = stripHtml(raw);
  if (!cleaned || cleaned === '(none)' || cleaned === '-') return [];
  const seen = new Set();
  const out = [];
  for (const part of cleaned.split(/[、,，/]+/)) {
    let normalized = part.trim();
    if (stripMarkers) {
      normalized = normalized.replace(/^[!*]+|[!*]+$/g, '').trim();
    }
    if (!normalized || normalized === '(none)' || normalized === '-' || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

export function countKanjiVgStrokes(col24) {
  const raw = stripHtml(col24);
  if (!raw) return 0;
  const segments = raw
    .split('|')
    .map((s) => s.trim())
    .filter((s) => /^M\d/i.test(s));
  return segments.length;
}

export function parseJlptLevel(colLevel, colTags) {
  const num = stripHtml(colLevel);
  if (/^[0-5]$/.test(num)) return `N${num}`;
  if (/^N[0-5]$/i.test(num)) return num.toUpperCase();

  const tags = stripHtml(colTags);
  const tagMatch = tags.match(/\bJLPT[._-]?N?([0-5])\b/i);
  if (tagMatch) return `N${tagMatch[1]}`;
  return null;
}

/**
 * Parses annotated compound like "*一[いっ]緒[しょ]" or "*二[ふた]つ" or "*二十日[はつか]"
 * into { kata: "一緒", baca: "いっしょ" }.
 */
export function parseAnnotatedWord(rawWord) {
  const cleaned = decodeHtmlEntities(String(rawWord ?? '').replace(/<[^>]*>/g, ''))
    .replace(/^\*+/, '')
    .trim();
  if (!cleaned) return { kata: '', baca: '' };

  const kata = cleaned.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, '').trim();

  // Replace any non-kana/non-bracket chunk immediately followed by [reading] with the reading
  let baca = '';
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (ch === '[') {
      const close = cleaned.indexOf(']', i);
      if (close === -1) break;
      i = close + 1;
      continue;
    }

    // Look ahead to see if a chunk ends with [...]
    const nextBracket = cleaned.indexOf('[', i);
    if (nextBracket > i) {
      const before = cleaned.slice(i, nextBracket);
      const close = cleaned.indexOf(']', nextBracket);
      if (close !== -1) {
        const inside = cleaned.slice(nextBracket + 1, close).trim();
        // Keep leading kana before kanji if any
        const kanjiMatch = before.match(/^([\u3040-\u309f\u30a0-\u30ffー・\s]*)(.+)$/);
        if (kanjiMatch) {
          const leadingKana = kanjiMatch[1].replace(/\s+/g, '');
          const basePart = kanjiMatch[2].replace(/\s+/g, '');
          baca += leadingKana + (inside || basePart);
        } else {
          baca += inside || before.replace(/\s+/g, '');
        }
        i = close + 1;
        continue;
      }
    }

    if (!/\s/.test(ch)) {
      baca += ch;
    }
    i += 1;
  }

  return { kata, baca: baca.trim() };
}

export function parseExamples(col22, kanjiLevel) {
  if (!col22 || !col22.trim()) return [];
  const rawLines = col22
    .replace(/<br\s*\/?>/gi, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const parsedTarget = Number(kanjiLevel.replace('N', ''));
  const targetNum = Number.isFinite(parsedTarget) ? parsedTarget : 5;
  const parsed = [];
  const seenKata = new Set();

  for (let idx = 0; idx < rawLines.length; idx++) {
    const line = rawLines[idx];
    const isStarred = line.startsWith('*');
    const parts = line.split(/[｜|]/);
    if (parts.length < 2) continue;

    const { kata, baca } = parseAnnotatedWord(parts[0]);
    if (!kata || seenKata.has(kata)) continue;

    const artiEn = stripHtml(parts[1]);
    const exLevelNum = Number(stripHtml(parts[2] ?? ''));
    seenKata.add(kata);

    const levelScore =
      targetNum === 0
        ? exLevelNum >= 1 && exLevelNum <= 5
          ? 15
          : 0
        : (exLevelNum === targetNum ? 30 : 0) +
          (exLevelNum >= targetNum && exLevelNum <= 5 ? 20 : 0);

    parsed.push({
      kata,
      baca,
      arti: '',
      ...(artiEn ? { artiEn } : {}),
      _score: levelScore + (isStarred ? 10 : 0) - idx * 0.01,
    });
  }

  parsed.sort((a, b) => b._score - a._score);
  return parsed.slice(0, 3).map(({ _score, ...rest }) => rest);
}

const DEFAULT_KANJI_ID_DIR = path.resolve(process.cwd(), 'scripts/kanji-id');
const DEFAULT_KOSAKATA_DIR = path.resolve(process.cwd(), 'public/data/kosakata');
const KOSAKATA_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const CJK_CHAR_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u{20000}-\u{323AF}]/u;

function levelToNum(level) {
  const n = Number(String(level ?? '').replace(/^N/i, ''));
  return Number.isFinite(n) ? n : 0;
}

export function loadIndonesianDictionaries(idDir = DEFAULT_KANJI_ID_DIR) {
  const kanjiArtiMap = {};
  const contohArtiMap = {};
  if (!fs.existsSync(idDir)) {
    return { kanjiArtiMap, contohArtiMap };
  }
  const files = fs
    .readdirSync(idDir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  for (const file of files) {
    const parsed = JSON.parse(fs.readFileSync(path.join(idDir, file), 'utf8'));
    if (file.startsWith('contoh')) {
      Object.assign(contohArtiMap, parsed);
    } else {
      Object.assign(kanjiArtiMap, parsed);
    }
  }
  return { kanjiArtiMap, contohArtiMap };
}

export function loadKosakataIndex(kosakataDir = DEFAULT_KOSAKATA_DIR) {
  const vocabByKanji = new Map();
  const vocabByKata = new Map();
  if (!fs.existsSync(kosakataDir)) {
    return { vocabByKanji, vocabByKata, totalVocab: 0 };
  }
  let totalVocab = 0;
  for (const lv of KOSAKATA_LEVELS) {
    const filePath = path.join(kosakataDir, `kosakata-${lv.toLowerCase()}.json`);
    if (!fs.existsSync(filePath)) continue;
    const list = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || !item.kata || !item.baca || !item.arti) continue;
      totalVocab += 1;
      if (!vocabByKata.has(item.kata)) {
        vocabByKata.set(item.kata, item);
      }
      const seen = new Set();
      for (const ch of Array.from(item.kata)) {
        if (CJK_CHAR_RE.test(ch) && !seen.has(ch)) {
          seen.add(ch);
          if (!vocabByKanji.has(ch)) vocabByKanji.set(ch, []);
          vocabByKanji.get(ch).push(item);
        }
      }
    }
  }
  return { vocabByKanji, vocabByKata, totalVocab };
}

function selectIntegratedExamples(kanjiChar, kanjiLevel, txtExamples, options) {
  const { vocabByKanji, vocabByKata, kanjiArtiMap, contohArtiMap } = options;
  const kLevelNum = levelToNum(kanjiLevel);
  const txtKataSet = new Set(txtExamples.map((ex) => ex.kata));

  const out = [];
  const usedKata = new Set();

  // 1. Prioritize matching words from Materi Kosakata (N5..N1)
  const candidates = vocabByKanji?.get(kanjiChar) ?? [];
  if (candidates.length > 0) {
    const dedupByKata = new Map();
    for (const v of candidates) {
      const vLevelNum = levelToNum(v.level);
      const kataLen = Array.from(v.kata).length;

      let score = 0;
      if (kLevelNum >= 1) {
        if (vLevelNum === kLevelNum) score += 50;
        else if (vLevelNum > kLevelNum) score += 25;
        score -= Math.abs(vLevelNum - kLevelNum) * 6;
      } else {
        score += vLevelNum * 4;
      }
      if (txtKataSet.has(v.kata)) score += 35;
      if (kataLen <= 4) score += 12;
      else if (kataLen <= 6) score += 4;
      else score -= 6;

      const existing = dedupByKata.get(v.kata);
      if (!existing || score > existing._score) {
        dedupByKata.set(v.kata, { vocab: v, _score: score });
      }
    }

    const ranked = Array.from(dedupByKata.values()).sort((a, b) => {
      if (b._score !== a._score) return b._score - a._score;
      return Array.from(a.vocab.kata).length - Array.from(b.vocab.kata).length;
    });

    for (const { vocab } of ranked) {
      if (out.length >= 3) break;
      usedKata.add(vocab.kata);
      out.push({
        kata: vocab.kata,
        baca: vocab.baca,
        arti: vocab.arti,
        kosakataId: vocab.id,
        kosakataLevel: vocab.level,
      });
    }
  }

  // 2. Fill remaining slots (up to 3) from curated .txt examples with Indonesian translations
  for (const ex of txtExamples) {
    if (out.length >= 3) break;
    if (usedKata.has(ex.kata)) continue;
    usedKata.add(ex.kata);

    const exactVocab = vocabByKata?.get(ex.kata);
    if (exactVocab) {
      out.push({
        kata: exactVocab.kata,
        baca: exactVocab.baca,
        arti: exactVocab.arti,
        kosakataId: exactVocab.id,
        kosakataLevel: exactVocab.level,
      });
      continue;
    }

    let artiId = '';
    if (contohArtiMap && contohArtiMap[ex.kata]) {
      artiId = contohArtiMap[ex.kata];
    } else if (
      kanjiArtiMap &&
      Array.from(ex.kata).length === 1 &&
      kanjiArtiMap[ex.kata]
    ) {
      artiId = kanjiArtiMap[ex.kata];
    }

    out.push({
      kata: ex.kata,
      baca: ex.baca,
      arti: artiId,
      ...(ex.artiEn ? { artiEn: ex.artiEn } : {}),
    });
  }

  return out;
}

export function buildKanjiDatasetsFromTexts(sources, options = {}) {
  const {
    kanjiArtiMap = null,
    contohArtiMap = null,
    vocabByKanji = null,
    vocabByKata = null,
  } = options;
  const buckets = { N5: [], N4: [], N3: [], N2: [], N1: [], N0: [] };
  const skippedRows = [];
  const seenKanji = new Set();
  const duplicateKanji = [];
  const stats = {
    goresanFromKanjiVg: 0,
    onyomiFromCol25: 0,
    kunyomiFromCol26: 0,
    missingRadikal: 0,
    missingContoh: 0,
    missingArtiId: 0,
    kosakataLinkedExamples: 0,
    totalExamples: 0,
    kanjiWithKosakataLink: 0,
  };
  const sourceReports = [];

  for (const source of sources) {
    const lines = source.text.split(/\r?\n/);
    const separator = detectSeparator(lines);
    let addedFromSource = 0;
    let skippedFromSource = 0;
    let duplicatesFromSource = 0;

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const rawLine = lines[lineIdx];
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      const cols = splitDelimitedLine(rawLine, separator.char);
      const kanji = stripHtml(cols[0] ?? '');
      if (!kanji) {
        skippedRows.push({
          source: source.label,
          line: lineIdx + 1,
          reason: 'empty kanji column',
        });
        skippedFromSource += 1;
        continue;
      }

      const firstChar = Array.from(kanji)[0];
      if (seenKanji.has(firstChar)) {
        duplicateKanji.push({
          source: source.label,
          line: lineIdx + 1,
          kanji: firstChar,
        });
        duplicatesFromSource += 1;
        continue;
      }

      const level = parseJlptLevel(cols[6] ?? '', cols[27] ?? '');
      if (!level || !buckets[level]) {
        skippedRows.push({
          source: source.label,
          line: lineIdx + 1,
          kanji: firstChar,
          reason: 'missing/invalid JLPT level',
        });
        skippedFromSource += 1;
        continue;
      }

      let onyomi = splitReadings(cols[2] ?? '');
      if (onyomi.length === 0) {
        const fallbackOn = splitReadings(cols[25] ?? '', true);
        if (fallbackOn.length > 0) {
          onyomi = fallbackOn;
          stats.onyomiFromCol25 += 1;
        }
      }

      let kunyomi = splitReadings(cols[3] ?? '');
      if (kunyomi.length === 0) {
        const fallbackKun = splitReadings(cols[26] ?? '', true);
        if (fallbackKun.length > 0) {
          kunyomi = fallbackKun;
          stats.kunyomiFromCol26 += 1;
        }
      }

      const artiEn = stripHtml(cols[5] ?? '');
      const artiId = (kanjiArtiMap && kanjiArtiMap[firstChar]) ? String(kanjiArtiMap[firstChar]).trim() : '';

      const parsedGoresan = Number.parseInt(stripHtml(cols[10] ?? ''), 10);
      let goresan =
        Number.isFinite(parsedGoresan) && parsedGoresan > 0 ? parsedGoresan : 0;
      if (goresan === 0) {
        const vgCount = countKanjiVgStrokes(cols[24] ?? '');
        if (vgCount > 0) {
          goresan = vgCount;
          stats.goresanFromKanjiVg += 1;
        }
      }

      const radikal = stripHtml(cols[11] ?? '');
      const txtExamples = parseExamples(cols[22] ?? '', level);
      const contoh =
        vocabByKanji || contohArtiMap || kanjiArtiMap
          ? selectIntegratedExamples(firstChar, level, txtExamples, {
              vocabByKanji,
              vocabByKata,
              kanjiArtiMap,
              contohArtiMap,
            })
          : txtExamples;

      if (!radikal) stats.missingRadikal += 1;
      if (contoh.length === 0) stats.missingContoh += 1;
      if (!artiId) stats.missingArtiId += 1;
      let hasLink = false;
      for (const ex of contoh) {
        stats.totalExamples += 1;
        if (ex.kosakataId) {
          stats.kosakataLinkedExamples += 1;
          hasLink = true;
        }
      }
      if (hasLink) stats.kanjiWithKosakataLink += 1;

      seenKanji.add(firstChar);
      addedFromSource += 1;

      const entry = {
        id: toUnicodeId(firstChar),
        kanji: firstChar,
        level,
        onyomi,
        kunyomi,
        arti: artiId,
        ...(artiEn ? { artiEn } : {}),
        goresan,
        ...(radikal ? { radikal } : {}),
        ...(contoh.length > 0 ? { contoh } : {}),
      };

      buckets[level].push(entry);
    }

    sourceReports.push({
      label: source.label,
      encoding: source.encoding,
      separator,
      added: addedFromSource,
      duplicates: duplicatesFromSource,
      skipped: skippedFromSource,
    });
  }

  return {
    sourceReports,
    separator: sourceReports[0]?.separator ?? { name: 'tab', char: '\t' },
    buckets,
    skippedRows,
    duplicateKanji,
    stats,
  };
}

export function buildKanjiDatasetsFromText(text, options = {}) {
  return buildKanjiDatasetsFromTexts(
    [{ label: '<inline>', encoding: 'utf-8', text }],
    options,
  );
}

function parseCliArgs(argv) {
  const inputs = [];
  let outDir = DEFAULT_OUT_DIR;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out' || arg === '-o') {
      const next = argv[i + 1];
      if (next) {
        outDir = path.resolve(process.cwd(), next);
        i += 1;
      }
    } else {
      inputs.push(path.resolve(process.cwd(), arg));
    }
  }

  if (inputs.length === 0) {
    const seenAbs = new Set();
    for (const rel of DEFAULT_INPUTS) {
      const abs = path.resolve(process.cwd(), rel);
      if (fs.existsSync(abs) && !seenAbs.has(abs)) {
        seenAbs.add(abs);
        inputs.push(abs);
      }
    }
    if (fs.existsSync(ASSETS_DIR)) {
      const extraNumbered = fs
        .readdirSync(ASSETS_DIR)
        .filter((name) => /^\d+_[0-9a-f]+\.txt$/i.test(name))
        .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
      for (const name of extraNumbered) {
        const abs = path.join(ASSETS_DIR, name);
        if (!seenAbs.has(abs)) {
          seenAbs.add(abs);
          inputs.push(abs);
        }
      }
    }
  }

  return { inputs, outDir };
}

function main() {
  const { inputs, outDir } = parseCliArgs(process.argv.slice(2));

  if (inputs.length === 0) {
    console.error('Tidak ada file sumber Kanji .txt yang ditemukan.');
    process.exit(1);
  }

  const sources = [];
  for (const inputPath of inputs) {
    if (!fs.existsSync(inputPath)) {
      console.error(`Input file not found: ${inputPath}`);
      process.exit(1);
    }
    const buffer = fs.readFileSync(inputPath);
    const { encoding, text } = detectEncodingAndDecode(buffer);
    sources.push({
      label: path.relative(process.cwd(), inputPath),
      encoding,
      text,
    });
  }

  const { kanjiArtiMap, contohArtiMap } = loadIndonesianDictionaries();
  const { vocabByKanji, vocabByKata, totalVocab } = loadKosakataIndex();

  const { sourceReports, buckets, skippedRows, duplicateKanji, stats } =
    buildKanjiDatasetsFromTexts(sources, {
      kanjiArtiMap,
      contohArtiMap,
      vocabByKanji,
      vocabByKata,
    });

  fs.mkdirSync(outDir, { recursive: true });

  const counts = {};
  let total = 0;
  for (const level of LEVELS) {
    const outFile = path.join(outDir, `kanji-${level.toLowerCase()}.json`);
    const list = buckets[level];
    fs.writeFileSync(outFile, JSON.stringify(list, null, 2) + '\n', 'utf8');
    counts[level] = list.length;
    total += list.length;
  }

  console.log('=== Kanji Build Pipeline Report ===');
  for (const rep of sourceReports) {
    console.log(
      `Source      : ${rep.label} | enc=${rep.encoding} | sep=${rep.separator.name} | added=${rep.added}, dup=${rep.duplicates}, skipped=${rep.skipped}`,
    );
  }
  console.log(`Output dir  : ${path.relative(process.cwd(), outDir)}`);
  console.log(
    `Counts      : ${LEVELS.map((l) => `${l}=${counts[l]}`).join(', ')} (Total=${total})`,
  );
  console.log(`Duplicates  : ${duplicateKanji.length} (digabung otomatis lintas berkas)`);
  console.log(
    `Skipped rows: ${skippedRows.length} (baris tanpa level N5-N1/N0 di sumber)`,
  );
  console.log(
    `Indonesian  : kanjiArti=${Object.keys(kanjiArtiMap).length}, contohArti=${Object.keys(contohArtiMap).length}, missingArtiId=${stats.missingArtiId}/${total}`,
  );
  console.log(
    `Kosakata    : loaded=${totalVocab}, kanjiLinked=${stats.kanjiWithKosakataLink}/${total}, examplesLinked=${stats.kosakataLinkedExamples}/${stats.totalExamples}`,
  );
  console.log(
    `Fallbacks   : goresan dari KanjiVG col[24]=${stats.goresanFromKanjiVg}, onyomi dari col[25]=${stats.onyomiFromCol25}, kunyomi dari col[26]=${stats.kunyomiFromCol26}`,
  );
  console.log(
    `Missing cols: arti(ID)=${stats.missingArtiId}/${total}, radikal=${stats.missingRadikal}/${total}, contoh=${stats.missingContoh}/${total}`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
