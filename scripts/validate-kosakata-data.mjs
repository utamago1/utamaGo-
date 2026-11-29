#!/usr/bin/env node
/**
 * Validation script for public/data/kosakata/kosakata-n5.json ... kosakata-n1.json
 * Checks duplicates (id), required fields, corrupted characters, and per-level counts.
 */

import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'public/data/kosakata');
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const BROKEN_CHAR_RE = /[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const LEFTOVER_HTML_RE = /<\/?[a-z][^>]*>/i;

function main() {
  const errors = [];
  const warnings = [];
  const counts = {};
  const globalIds = new Set();
  let total = 0;

  for (const level of LEVELS) {
    const filePath = path.join(DATA_DIR, `kosakata-${level.toLowerCase()}.json`);
    if (!fs.existsSync(filePath)) {
      errors.push(`File tidak ditemukan: ${path.relative(process.cwd(), filePath)}`);
      counts[level] = 0;
      continue;
    }

    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) {
      errors.push(`Root JSON bukan array di ${filePath}`);
      counts[level] = 0;
      continue;
    }

    counts[level] = parsed.length;
    total += parsed.length;

    const idRe = new RegExp(`^${level.toLowerCase()}-\\d{4}$`);

    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const ctx = `${level}[${i}] (${item?.kata ?? '?'})`;

      if (!item || typeof item !== 'object') {
        errors.push(`${ctx}: item bukan objek`);
        continue;
      }
      if (typeof item.id !== 'string' || !idRe.test(item.id)) {
        errors.push(`${ctx}: id tidak valid (${JSON.stringify(item.id)})`);
      } else if (globalIds.has(item.id)) {
        errors.push(`${ctx}: duplikat id ${item.id}`);
      } else {
        globalIds.add(item.id);
      }

      if (!item.kata || typeof item.kata !== 'string') {
        errors.push(`${ctx}: kata kosong`);
      }
      if (!item.baca || typeof item.baca !== 'string') {
        errors.push(`${ctx}: baca kosong`);
      }
      if (!item.arti || typeof item.arti !== 'string') {
        warnings.push(`${ctx}: arti kosong`);
      }
      if (item.level !== level) {
        errors.push(`${ctx}: level tidak sesuai (${item.level})`);
      }

      const strings = [
        item.id,
        item.kata,
        item.baca,
        item.arti,
        item.jenis,
        ...(Array.isArray(item.contoh)
          ? item.contoh.flatMap((c) => [c?.jp, c?.id])
          : []),
      ];
      for (const s of strings) {
        if (typeof s !== 'string') continue;
        if (BROKEN_CHAR_RE.test(s)) {
          errors.push(`${ctx}: karakter rusak pada ${JSON.stringify(s)}`);
        }
        if (LEFTOVER_HTML_RE.test(s)) {
          errors.push(`${ctx}: sisa HTML pada ${JSON.stringify(s)}`);
        }
      }
    }
  }

  console.log('=== Kosakata Data Validation Report ===');
  console.log(
    `Counts  : ${LEVELS.map((l) => `${l}=${counts[l]}`).join(', ')} (Total=${total})`,
  );
  console.log(`Errors  : ${errors.length}`);
  console.log(`Warnings: ${warnings.length}`);
  for (const w of warnings.slice(0, 10)) console.log(`  [WARN] ${w}`);
  for (const e of errors.slice(0, 20)) console.error(`  [ERR]  ${e}`);

  if (errors.length > 0) process.exit(1);
}

main();
