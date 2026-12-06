import { ALL_KANA_ENTRIES, type KanaCharEntry } from '../data/kanaCompleteData';
import {
  CONJUGATION_ENTRIES,
  COUNTER_GROUPS,
  KEIGO_TABLE,
  PARTICLE_COMPARISON_GROUPS,
} from '../data/jlptFoundationsData';
import {
  buildJapaneseSearchVariants,
  isExactJapaneseVariantMatch,
  matchesJapaneseVariant,
} from './japaneseRomajiSearch';

export type FoundationSearchKind =
  | 'kana'
  | 'konjugasi'
  | 'partikel'
  | 'counter'
  | 'keigo';

export interface FoundationSearchDetailRow {
  label: string;
  value: string;
}

export interface FoundationSearchItem {
  id: string;
  kind: FoundationSearchKind;
  kindLabel: string;
  title: string;
  reading?: string;
  subtitle: string;
  summary: string;
  speechText?: string;
  tip?: string;
  details: FoundationSearchDetailRow[];
  keywords: string;
}

function buildKanaSearchItems(): FoundationSearchItem[] {
  const categoryLabels: Record<KanaCharEntry['category'], string> = {
    seion: 'Kana Dasar (Seion)',
    dakuten: 'Kana Dakuten',
    youon: 'Kana Gabungan (Youon)',
  };

  return ALL_KANA_ENTRIES.map((entry) => ({
    id: `kana-${entry.category}-${entry.romaji}-${entry.hiragana}`,
    kind: 'kana',
    kindLabel: 'Kana',
    title: `${entry.hiragana} · ${entry.katakana}`,
    reading: entry.romaji,
    subtitle: `${categoryLabels[entry.category]} · Baris ${entry.rowLabel}`,
    summary: `Dibaca "${entry.romaji}". Contoh: ${entry.exampleJa} (${entry.exampleReading}) = ${entry.exampleId}.`,
    speechText: entry.hiragana,
    tip: entry.tipId,
    details: [
      { label: 'Hiragana', value: entry.hiragana },
      { label: 'Katakana', value: entry.katakana },
      { label: 'Romaji', value: entry.romaji },
      {
        label: 'Contoh Kata',
        value: `${entry.exampleJa} (${entry.exampleReading}) — ${entry.exampleId}`,
      },
    ],
    keywords: [
      'kana',
      'hiragana',
      'katakana',
      entry.category,
      entry.rowLabel,
      entry.hiragana,
      entry.katakana,
      entry.romaji,
      entry.exampleJa,
      entry.exampleReading,
      entry.exampleId,
      entry.tipId,
    ]
      .join(' ')
      .toLowerCase(),
  }));
}

function buildConjugationSearchItems(): FoundationSearchItem[] {
  return CONJUGATION_ENTRIES.map((entry) => ({
    id: `konjugasi-${entry.id}`,
    kind: 'konjugasi',
    kindLabel: 'Konjugasi',
    title: entry.word,
    reading: entry.reading,
    subtitle: `${entry.meaningId} · ${entry.groupLabel}`,
    summary: `Bentuk sopan: ${entry.forms.polite} · Bentuk て: ${entry.forms.teForm} · Negatif: ${entry.forms.naiForm}`,
    speechText: entry.reading || entry.word,
    tip: entry.ruleNoteId,
    details: [
      { label: 'Bentuk Kamus', value: entry.forms.dictionary },
      { label: 'Sopan (ます)', value: entry.forms.polite },
      { label: 'Bentuk て (Te-form)', value: entry.forms.teForm },
      { label: 'Negatif (ない)', value: entry.forms.naiForm },
      { label: 'Lampau (た)', value: entry.forms.taForm },
      { label: 'Bisa / Potensial', value: entry.forms.potential },
      { label: 'Ajakan / Volisional', value: entry.forms.volitional },
      { label: 'Pasif', value: entry.forms.passive },
      { label: 'Menyuruh / Kausatif', value: entry.forms.causative },
    ],
    keywords: [
      'konjugasi',
      'perubahan kata kerja',
      'kata kerja',
      'kata sifat',
      'bentuk te',
      'te form',
      'bentuk nai',
      'bentuk ta',
      'bentuk masu',
      'potensial',
      'pasif',
      'kausatif',
      entry.word,
      entry.reading,
      entry.meaningId,
      entry.group,
      entry.groupLabel,
      entry.ruleNoteId,
      ...Object.values(entry.forms),
    ]
      .join(' ')
      .toLowerCase(),
  }));
}

function buildParticleSearchItems(): FoundationSearchItem[] {
  return PARTICLE_COMPARISON_GROUPS.map((group) => ({
    id: `partikel-${group.id}`,
    kind: 'partikel',
    kindLabel: 'Partikel',
    title: group.pairLabel,
    subtitle: `${group.levelTag} · ${group.titleId}`,
    summary: group.items
      .map((item) => `${item.particle}: ${item.roleId}`)
      .join(' '),
    speechText: group.items[0]?.exampleJa,
    tip: group.memoryTrickId,
    details: group.items.map((item) => ({
      label: item.particle,
      value: `${item.roleId} Contoh: ${item.exampleJa} (${item.exampleReading}) — ${item.exampleId}`,
    })),
    keywords: [
      'partikel',
      'particle',
      group.pairLabel,
      group.titleId,
      group.titleEn,
      group.levelTag,
      group.memoryTrickId,
      ...group.items.flatMap((it) => [
        it.particle,
        it.roleId,
        it.exampleJa,
        it.exampleReading,
        it.exampleId,
      ]),
    ]
      .join(' ')
      .toLowerCase(),
  }));
}

function buildCounterSearchItems(): FoundationSearchItem[] {
  return COUNTER_GROUPS.map((group) => ({
    id: `counter-${group.id}`,
    kind: 'counter',
    kindLabel: 'Counter & Waktu',
    title: group.title,
    reading: group.questionWord,
    subtitle: group.usageId,
    summary: group.entries
      .slice(0, 5)
      .map((e) => `${e.kanji} (${e.reading})`)
      .join(' · '),
    speechText: group.entries[0]?.kanji,
    details: group.entries.map((e) => ({
      label: `${e.num} · ${e.kanji}`,
      value: `${e.reading}${e.irregular ? ' (bacaan khusus)' : ''}`,
    })),
    keywords: [
      'counter',
      'satuan',
      'angka',
      'hitung',
      'waktu',
      'tanggal',
      'jam',
      'menit',
      group.title,
      group.usageId,
      group.questionWord,
      ...group.entries.flatMap((e) => [e.num, e.kanji, e.reading]),
    ]
      .join(' ')
      .toLowerCase(),
  }));
}

function buildKeigoSearchItems(): FoundationSearchItem[] {
  return KEIGO_TABLE.map((row) => ({
    id: `keigo-${row.id}`,
    kind: 'keigo',
    kindLabel: 'Keigo',
    title: `${row.plain} → ${row.sonkeigo}`,
    subtitle: `Arti: ${row.meaningId} · Bahasa Sopan / Hormat`,
    summary: `Hormat (Sonkeigo): ${row.sonkeigo} · Merendah (Kenjougo): ${row.kenjougo}`,
    speechText: row.exampleJa,
    details: [
      { label: 'Bentuk Biasa', value: row.plain },
      { label: 'Sopan (Teineigo)', value: row.teineigo },
      { label: 'Hormat (Sonkeigo)', value: row.sonkeigo },
      { label: 'Merendah (Kenjougo)', value: row.kenjougo },
      { label: 'Contoh Kalimat', value: `${row.exampleJa} — ${row.exampleId}` },
    ],
    keywords: [
      'keigo',
      'bahasa sopan',
      'bahasa hormat',
      'sonkeigo',
      'kenjougo',
      'teineigo',
      row.meaningId,
      row.plain,
      row.teineigo,
      row.sonkeigo,
      row.kenjougo,
      row.exampleJa,
      row.exampleId,
    ]
      .join(' ')
      .toLowerCase(),
  }));
}

let cachedAllItems: FoundationSearchItem[] | null = null;

export function getAllFoundationSearchItems(): FoundationSearchItem[] {
  if (!cachedAllItems) {
    cachedAllItems = [
      ...buildParticleSearchItems(),
      ...buildConjugationSearchItems(),
      ...buildCounterSearchItems(),
      ...buildKeigoSearchItems(),
      ...buildKanaSearchItems(),
    ];
  }
  return cachedAllItems;
}

const KIND_ORDER: Record<FoundationSearchKind, number> = {
  partikel: 1,
  konjugasi: 2,
  counter: 3,
  keigo: 4,
  kana: 5,
};

export function searchFoundations(query: string): FoundationSearchItem[] {
  const all = getAllFoundationSearchItems();
  const trimmed = query.trim();
  if (!trimmed) return all;

  const variants = buildJapaneseSearchVariants(trimmed);
  const qLower = variants.lower;
  const tokens = qLower.split(/\s+/).filter(Boolean);

  const scored: Array<{ item: FoundationSearchItem; score: number }> = [];

  for (const item of all) {
    let score = 0;

    if (
      isExactJapaneseVariantMatch(item.title, variants) ||
      (item.reading && isExactJapaneseVariantMatch(item.reading, variants)) ||
      (item.reading && item.reading.toLowerCase() === qLower)
    ) {
      score = 600;
    } else if (
      item.kind === 'kana' &&
      item.title
        .split('·')
        .some((ch) => ch.trim() === trimmed)
    ) {
      score = 620;
    } else if (
      matchesJapaneseVariant(item.title, variants) ||
      (item.reading && matchesJapaneseVariant(item.reading, variants))
    ) {
      score = 420;
    } else if (item.subtitle.toLowerCase().includes(qLower)) {
      score = 340;
    } else if (item.keywords.includes(qLower)) {
      score = 260;
    } else if (
      tokens.length > 1 &&
      tokens.every((tok) => {
        if (item.keywords.includes(tok)) return true;
        const tokVariants = buildJapaneseSearchVariants(tok);
        return (
          matchesJapaneseVariant(item.title, tokVariants) ||
          matchesJapaneseVariant(item.keywords, tokVariants)
        );
      })
    ) {
      score = 220;
    } else if (matchesJapaneseVariant(item.keywords, variants)) {
      score = 180;
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind];
  });

  return scored.map((entry) => entry.item);
}
