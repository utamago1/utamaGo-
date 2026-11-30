#!/usr/bin/env node
/**
 * Validation script for public/data/kanji/kanji-n5.json ... kanji-n1.json, kanji-n0.json
 *
 * Checks:
 * 1. Duplicates (id & kanji within and across all levels)
 * 2. Missing required fields (id, kanji, level, goresan, arti Indonesia, readings)
 * 3. Corrupted / broken characters (U+FFFD, control chars, leftover HTML/Anki brackets)
 * 4. Counts per level (N5..N1 + N0)
 *
 * Usage:
 *   node scripts/validate-kanji-data.mjs [dataDir]
 */

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'public/data/kanji');
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1', 'N0'];

const UNICODE_ID_RE = /^U\+[0-9A-F]{4,6}$/;
const BROKEN_CHAR_RE = /[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const LEFTOVER_HTML_RE = /<\/?[a-z][^>]*>/i;
const LEFTOVER_BRACKET_RE = /\[[^\]]*\]/;
const CJK_KANJI_RE = /^[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u{20000}-\u{323AF}々]$/u;

function checkStringsForCorruption(values, context, errors) {
  for (const val of values) {
    if (typeof val !== 'string') continue;
    if (BROKEN_CHAR_RE.test(val)) {
      errors.push(`${context}: karakter rusak / control char terdeteksi pada ${JSON.stringify(val)}`);
    }
    if (LEFTOVER_HTML_RE.test(val)) {
      errors.push(`${context}: sisa tag HTML terdeteksi pada ${JSON.stringify(val)}`);
    }
    if (LEFTOVER_BRACKET_RE.test(val)) {
      errors.push(`${context}: sisa bracket Anki [...] terdeteksi pada ${JSON.stringify(val)}`);
    }
  }
}

function main() {
  const dataDir = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : DEFAULT_DATA_DIR;

  const errors = [];
  const warnings = [];
  const counts = {};
  const globalIds = new Map();
  const globalKanji = new Map();

  let emptyArtiIdCount = 0;
  let emptyOnyomiCount = 0;
  let emptyKunyomiCount = 0;
  let emptyBothReadingsN0Count = 0;
  let zeroGoresanN0Count = 0;
  let totalEntries = 0;

  for (const level of LEVELS) {
    const filePath = path.join(dataDir, `kanji-${level.toLowerCase()}.json`);
    if (!fs.existsSync(filePath)) {
      errors.push(`File tidak ditemukan: ${path.relative(process.cwd(), filePath)}`);
      counts[level] = 0;
      continue;
    }

    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      errors.push(`JSON tidak valid di ${filePath}: ${err.message}`);
      counts[level] = 0;
      continue;
    }

    if (!Array.isArray(parsed)) {
      errors.push(`Root JSON bukan array di ${filePath}`);
      counts[level] = 0;
      continue;
    }

    counts[level] = parsed.length;
    totalEntries += parsed.length;

    if (parsed.length === 0) {
      warnings.push(`Level ${level} kosong (0 kanji di sumber .txt).`);
    }

    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const ctx = `${level}[${i}] (${item?.kanji ?? '?'})`;

      // 1. Required fields & schema validity
      if (!item || typeof item !== 'object') {
        errors.push(`${ctx}: item bukan objek`);
        continue;
      }

      if (typeof item.kanji !== 'string' || !CJK_KANJI_RE.test(item.kanji)) {
        errors.push(`${ctx}: kolom 'kanji' kosong atau bukan 1 karakter kanji CJK (${JSON.stringify(item.kanji)})`);
      }

      const expectedId =
        typeof item.kanji === 'string' && item.kanji.length > 0
          ? `U+${item.kanji.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`
          : '';

      if (typeof item.id !== 'string' || !UNICODE_ID_RE.test(item.id) || (expectedId && item.id !== expectedId)) {
        errors.push(`${ctx}: kolom 'id' tidak valid (${JSON.stringify(item.id)}, seharusnya ${expectedId})`);
      }

      if (item.level !== level) {
        errors.push(`${ctx}: kolom 'level' (${item.level}) tidak sesuai file ${level}`);
      }

      if (!Array.isArray(item.onyomi)) {
        errors.push(`${ctx}: kolom 'onyomi' harus berupa array`);
      } else if (item.onyomi.length === 0) {
        emptyOnyomiCount += 1;
      }

      if (!Array.isArray(item.kunyomi)) {
        errors.push(`${ctx}: kolom 'kunyomi' harus berupa array`);
      } else if (item.kunyomi.length === 0) {
        emptyKunyomiCount += 1;
      }

      if (
        Array.isArray(item.onyomi) &&
        Array.isArray(item.kunyomi) &&
        item.onyomi.length === 0 &&
        item.kunyomi.length === 0
      ) {
        if (level === 'N0') {
          emptyBothReadingsN0Count += 1;
        } else {
          errors.push(`${ctx}: onyomi dan kunyomi keduanya kosong`);
        }
      }

      if (typeof item.arti !== 'string') {
        errors.push(`${ctx}: kolom 'arti' harus bertipe string`);
      } else if (item.arti.trim().length === 0) {
        emptyArtiIdCount += 1;
      }

      if (typeof item.goresan !== 'number' || !Number.isInteger(item.goresan) || item.goresan < 0) {
        errors.push(`${ctx}: kolom 'goresan' tidak valid (${JSON.stringify(item.goresan)})`);
      } else if (item.goresan === 0) {
        if (level === 'N0') {
          zeroGoresanN0Count += 1;
        } else {
          errors.push(`${ctx}: kolom 'goresan' tidak valid (${JSON.stringify(item.goresan)})`);
        }
      }

      if (item.contoh !== undefined) {
        if (!Array.isArray(item.contoh)) {
          errors.push(`${ctx}: kolom 'contoh' harus berupa array`);
        } else {
          if (item.contoh.length > 3) {
            errors.push(`${ctx}: jumlah 'contoh' melebihi batas maks 3 (${item.contoh.length})`);
          }
          for (const ex of item.contoh) {
            if (!ex.kata || !ex.baca) {
              errors.push(`${ctx}: item 'contoh' kehilangan kata/baca (${JSON.stringify(ex)})`);
            }
            if (ex.kosakataId !== undefined && (typeof ex.kosakataId !== 'string' || !ex.kosakataId.trim())) {
              errors.push(`${ctx}: kosakataId tidak valid (${JSON.stringify(ex.kosakataId)})`);
            }
            if (
              ex.kosakataLevel !== undefined &&
              !['N5', 'N4', 'N3', 'N2', 'N1'].includes(ex.kosakataLevel)
            ) {
              errors.push(`${ctx}: kosakataLevel tidak valid (${JSON.stringify(ex.kosakataLevel)})`);
            }
            checkStringsForCorruption([ex.kata, ex.baca, ex.arti, ex.artiEn], `${ctx}.contoh`, errors);
          }
        }
      }

      // 2. Duplicate checks across all levels
      if (item.id) {
        if (globalIds.has(item.id)) {
          errors.push(`${ctx}: duplikat id ${item.id} (sudah ada di ${globalIds.get(item.id)})`);
        } else {
          globalIds.set(item.id, level);
        }
      }
      if (item.kanji) {
        if (globalKanji.has(item.kanji)) {
          errors.push(`${ctx}: duplikat kanji ${item.kanji} (sudah ada di ${globalKanji.get(item.kanji)})`);
        } else {
          globalKanji.set(item.kanji, level);
        }
      }

      // 3. Broken characters check
      checkStringsForCorruption(
        [
          item.id,
          item.kanji,
          item.arti,
          item.artiEn,
          item.radikal,
          ...(Array.isArray(item.onyomi) ? item.onyomi : []),
          ...(Array.isArray(item.kunyomi) ? item.kunyomi : []),
        ],
        ctx,
        errors,
      );
    }
  }

  if (emptyArtiIdCount > 0) {
    warnings.push(
      `Kolom 'arti' (Indonesia) kosong pada ${emptyArtiIdCount}/${totalEntries} kanji karena file .txt sumber tidak memuat kolom arti bahasa Indonesia (tidak dikarang).`,
    );
  }
  if (emptyKunyomiCount > 0) {
    warnings.push(
      `${emptyKunyomiCount} kanji tidak memiliki kun'yomi di sumber .txt (normal untuk kanji seperti 校, 王).`,
    );
  }
  if (emptyOnyomiCount > 0) {
    warnings.push(`${emptyOnyomiCount} kanji tidak memiliki on'yomi di sumber .txt.`);
  }
  if (emptyBothReadingsN0Count > 0) {
    warnings.push(
      `${emptyBothReadingsN0Count} kanji N0 (non-JLPT) tidak memiliki data bacaan di sumber .txt (dibiarkan kosong tanpa mengarang).`,
    );
  }
  if (zeroGoresanN0Count > 0) {
    warnings.push(
      `${zeroGoresanN0Count} kanji N0 (non-JLPT) tidak memiliki data jumlah goresan di sumber .txt (disimpan sebagai 0 tanpa mengarang).`,
    );
  }

  console.log('=== Kanji Data Validation Report ===');
  console.log(`Directory : ${path.relative(process.cwd(), dataDir)}`);
  console.log(`Counts    : ${LEVELS.map((l) => `${l}=${counts[l]}`).join(', ')} (Total=${totalEntries})`);
  console.log(`Errors    : ${errors.length}`);
  console.log(`Warnings  : ${warnings.length}`);

  for (const w of warnings) {
    console.log(`  [WARN] ${w}`);
  }
  for (const e of errors) {
    console.error(`  [ERR]  ${e}`);
  }

  if (errors.length > 0) {
    process.exit(1);
  }
}

main();
