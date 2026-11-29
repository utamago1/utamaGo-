#!/usr/bin/env node
/**
 * Build pipeline: converts existing JLPT Indonesia Anki vocabulary .txt files
 * into lazy-loaded per-level JSON files:
 *   public/data/kosakata/kosakata-n5.json ... kosakata-n1.json
 *
 * Schema per item:
 *   { id: "n5-0001", kata, baca, arti, jenis?, level, contoh? }
 *
 * Never fabricates missing fields.
 */

import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public/data/kosakata');

const LEVEL_SOURCES = [
  { level: 'N5', file: 'public/assets/aistudio/JLPT_N5_Indonesia_7e38cf1d.txt' },
  { level: 'N4', file: 'public/assets/aistudio/JLPT_N4_Indonesia.txt' },
  { level: 'N3', file: 'public/assets/aistudio/JLPT_N3_Indonesia.txt' },
  { level: 'N2', file: 'public/assets/aistudio/JLPT_N2_Indonesia.txt' },
  { level: 'N1', file: 'public/assets/aistudio/JLPT_N1_Indonesia.txt' },
];

function decodeHtmlEntities(str) {
  return String(str ?? '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function cleanText(str) {
  return decodeHtmlEntities(String(str ?? '').replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

function splitFirstIdeographicSpace(input) {
  const idx = input.indexOf('\u3000');
  if (idx !== -1) {
    return [input.slice(0, idx).trim(), input.slice(idx + 1).trim()];
  }
  const spaceIdx = input.search(/\s+/);
  if (spaceIdx !== -1) {
    return [input.slice(0, spaceIdx).trim(), input.slice(spaceIdx).trim()];
  }
  return [input.trim(), ''];
}

function extractBaca(readingTerm, fallbackKata) {
  const cleanTerm = cleanText(readingTerm);
  const parenMatch = cleanTerm.match(/^.+?\(([^)]+)\)$/);
  if (parenMatch && parenMatch[1].trim()) {
    return parenMatch[1].trim();
  }
  return cleanTerm || fallbackKata;
}

function parseVocabTxt(rawText, level) {
  const lines = rawText.split(/\r?\n/);
  const items = [];
  const prefix = level.toLowerCase();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const cols = line.split('\t');
    if (cols.length < 2) continue;

    const [frontRaw, backRaw] = cols;
    const [wordRaw, posRaw] = splitFirstIdeographicSpace(frontRaw);
    const kata = cleanText(wordRaw);
    if (!kata) continue;

    const jenis = cleanText(posRaw);
    const blocks = backRaw.split(/<br\s*\/?>\s*<br\s*\/?>/i);
    const headerBlock = blocks[0] ?? '';
    const [readingTermRaw, meaningRaw] = splitFirstIdeographicSpace(headerBlock);

    const baca = extractBaca(readingTermRaw, kata);
    const arti = cleanText(meaningRaw);

    const contoh = [];
    for (let i = 1; i < blocks.length; i++) {
      const block = blocks[i].trim();
      if (!block) continue;
      const parts = block.split(/<br\s*\/?>/i).map((p) => cleanText(p));
      const jp = (parts[0] ?? '').replace(/^\d+\.\s*/, '').trim();
      const id = parts.slice(1).join(' ').trim();
      if (jp) {
        contoh.push({ jp, id });
      }
    }

    const seq = String(items.length + 1).padStart(4, '0');
    items.push({
      id: `${prefix}-${seq}`,
      kata,
      baca,
      arti,
      ...(jenis ? { jenis } : {}),
      level,
      ...(contoh.length > 0 ? { contoh } : {}),
    });
  }

  return items;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const counts = {};
  let total = 0;

  for (const { level, file } of LEVEL_SOURCES) {
    const absPath = path.resolve(process.cwd(), file);
    let items = [];
    if (fs.existsSync(absPath)) {
      const raw = fs.readFileSync(absPath, 'utf8');
      items = parseVocabTxt(raw, level);
    }
    const outFile = path.join(OUT_DIR, `kosakata-${level.toLowerCase()}.json`);
    fs.writeFileSync(outFile, JSON.stringify(items, null, 2) + '\n', 'utf8');
    counts[level] = items.length;
    total += items.length;
  }

  console.log('=== Kosakata Build Pipeline Report ===');
  console.log(`Output dir: ${path.relative(process.cwd(), OUT_DIR)}`);
  console.log(
    `Counts    : ${LEVEL_SOURCES.map((s) => `${s.level}=${counts[s.level]}`).join(', ')} (Total=${total})`,
  );
}

main();
