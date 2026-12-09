import { ANKI_DECK_META, type AnkiStudySession } from './ankiEngine';
import type {
  AnkiCard,
  AnkiCategoryGroup,
  AnkiDeckId,
  AnkiExample,
} from './ankiParser';

export type AnkiCustomCardAction = 'custom' | 'edit' | 'delete';

export interface AnkiCardCustomization {
  cardId: string;
  deckId: AnkiDeckId;
  action: AnkiCustomCardAction;
  word: string;
  readingTerm: string;
  furigana: string;
  meaning: string;
  partOfSpeech: string;
  formula: string;
  note: string;
  exampleJp: string;
  exampleId: string;
  updatedAt: string;
}

export type AnkiCustomCardsMap = Record<string, AnkiCardCustomization>;

export interface AnkiCardFormInput {
  word: string;
  furigana: string;
  meaning: string;
  partOfSpeech: string;
  formula: string;
  note: string;
  exampleJp: string;
  exampleId: string;
}

export const ANKI_CUSTOM_CARDS_STORAGE_KEY = 'utamago_anki_custom_cards_v1';

export function makeAnkiCustomizationKey(
  deckId: AnkiDeckId,
  cardId: string,
): string {
  return `${deckId}::${cardId}`;
}

export function isCustomAnkiCardId(cardId: string): boolean {
  return cardId.startsWith('custom_');
}

export function buildCustomAnkiCardId(deckId: AnkiDeckId): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `custom_${deckId}_${Date.now()}_${rand}`.slice(0, 120);
}

export function classifyAnkiPartOfSpeechGroup(
  partOfSpeech: string,
): Exclude<AnkiCategoryGroup, 'Semua'> {
  const lower = partOfSpeech.toLowerCase();
  if (lower.includes('benda') || lower.includes('noun') || lower.includes('名詞')) {
    return 'Kata benda';
  }
  if (lower.includes('kerja') || lower.includes('verb') || lower.includes('動詞')) {
    return 'Kata kerja';
  }
  if (lower.includes('sifat') || lower.includes('adj') || lower.includes('形容')) {
    return 'Kata sifat';
  }
  return 'Kata keterangan & Lainnya';
}

export function formatAnkiReadingTerm(word: string, furigana: string): string {
  const w = word.trim();
  const f = furigana.trim();
  if (!f || f === w) return w;
  return `${w}(${f})`;
}

export function sanitizeAnkiCardFormInput(
  input: AnkiCardFormInput,
  isBunpou: boolean,
): { valid: true; data: AnkiCardFormInput } | { valid: false; error: string } {
  const word = input.word.trim().slice(0, 120);
  const furigana = input.furigana.trim().slice(0, 120);
  const meaning = input.meaning.trim().slice(0, 300);
  const partOfSpeech = (
    input.partOfSpeech.trim() ||
    (isBunpou ? 'Pola Bunpou' : 'Kata benda')
  ).slice(0, 60);
  const formula = input.formula.trim().slice(0, 240);
  const note = input.note.trim().slice(0, 400);
  const exampleJp = input.exampleJp.trim().slice(0, 260);
  const exampleId = input.exampleId.trim().slice(0, 260);

  if (!word) {
    return {
      valid: false,
      error: isBunpou
        ? 'Pola tata bahasa wajib diisi.'
        : 'Kata atau kanji wajib diisi.',
    };
  }
  if (!meaning) {
    return {
      valid: false,
      error: 'Arti dalam bahasa Indonesia wajib diisi.',
    };
  }

  return {
    valid: true,
    data: {
      word,
      furigana,
      meaning,
      partOfSpeech,
      formula,
      note,
      exampleJp,
      exampleId,
    },
  };
}

export function createCustomCardRecord(
  deckId: AnkiDeckId,
  form: AnkiCardFormInput,
  existingCardId?: string,
  nowIso = new Date().toISOString(),
): AnkiCardCustomization {
  const cardId = existingCardId || buildCustomAnkiCardId(deckId);
  return {
    cardId,
    deckId,
    action: 'custom',
    word: form.word,
    readingTerm: formatAnkiReadingTerm(form.word, form.furigana),
    furigana: form.furigana,
    meaning: form.meaning,
    partOfSpeech: form.partOfSpeech,
    formula: form.formula,
    note: form.note,
    exampleJp: form.exampleJp,
    exampleId: form.exampleId,
    updatedAt: nowIso,
  };
}

export function createEditedBuiltInCardRecord(
  deckId: AnkiDeckId,
  cardId: string,
  form: AnkiCardFormInput,
  nowIso = new Date().toISOString(),
): AnkiCardCustomization {
  return {
    cardId,
    deckId,
    action: 'edit',
    word: form.word,
    readingTerm: formatAnkiReadingTerm(form.word, form.furigana),
    furigana: form.furigana,
    meaning: form.meaning,
    partOfSpeech: form.partOfSpeech,
    formula: form.formula,
    note: form.note,
    exampleJp: form.exampleJp,
    exampleId: form.exampleId,
    updatedAt: nowIso,
  };
}

export function createDeletedBuiltInCardRecord(
  deckId: AnkiDeckId,
  cardId: string,
  nowIso = new Date().toISOString(),
): AnkiCardCustomization {
  return {
    cardId,
    deckId,
    action: 'delete',
    word: '',
    readingTerm: '',
    furigana: '',
    meaning: '',
    partOfSpeech: '',
    formula: '',
    note: '',
    exampleJp: '',
    exampleId: '',
    updatedAt: nowIso,
  };
}

const ankiCustomListeners = new Set<(map: AnkiCustomCardsMap) => void>();

export function subscribeAnkiCustomizations(
  listener: (map: AnkiCustomCardsMap) => void,
): () => void {
  ankiCustomListeners.add(listener);
  return () => {
    ankiCustomListeners.delete(listener);
  };
}

export function findExistingCustomAnkiCard(
  map: AnkiCustomCardsMap,
  deckId: AnkiDeckId,
  word: string,
): AnkiCardCustomization | null {
  const normalized = word.trim();
  if (!normalized) return null;
  for (const rec of Object.values(map)) {
    if (
      rec.deckId === deckId &&
      rec.action === 'custom' &&
      rec.word.trim() === normalized
    ) {
      return rec;
    }
  }
  return null;
}

export function loadLocalAnkiCustomizations(): AnkiCustomCardsMap {
  try {
    const raw = localStorage.getItem(ANKI_CUSTOM_CARDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as AnkiCustomCardsMap;
  } catch {
    return {};
  }
}

export function saveLocalAnkiCustomizations(map: AnkiCustomCardsMap): void {
  try {
    localStorage.setItem(ANKI_CUSTOM_CARDS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
  for (const listener of ankiCustomListeners) {
    try {
      listener(map);
    } catch {
      // Isolate listener errors
    }
  }
}

export function mergeAnkiCustomizations(
  localMap: AnkiCustomCardsMap,
  remoteMap: AnkiCustomCardsMap,
): AnkiCustomCardsMap {
  const merged: AnkiCustomCardsMap = { ...localMap };
  for (const [key, remoteItem] of Object.entries(remoteMap)) {
    const localItem = merged[key];
    if (!localItem) {
      merged[key] = remoteItem;
      continue;
    }
    const localTs = Date.parse(localItem.updatedAt || '') || 0;
    const remoteTs = Date.parse(remoteItem.updatedAt || '') || 0;
    if (remoteTs >= localTs) {
      merged[key] = remoteItem;
    }
  }
  return merged;
}

export interface AppliedDeckCustomizationsResult {
  cards: AnkiCard[];
  customCount: number;
  editedCount: number;
  deletedBuiltInCards: AnkiCard[];
  editedCardIds: Set<string>;
}

/**
 * Applies user-added custom cards, edits to built-in cards, and built-in deletions
 * to a single deck while preserving strict deck/category/level isolation.
 */
export function applyAnkiCardCustomizations(
  deckId: AnkiDeckId,
  baseCards: readonly AnkiCard[],
  customizations: AnkiCustomCardsMap,
): AppliedDeckCustomizationsResult {
  const meta = ANKI_DECK_META[deckId];
  const isBunpou = meta.category === 'bunpou';

  const deletedBuiltInCards: AnkiCard[] = [];
  const editedCardIds = new Set<string>();
  const mergedBuiltIn: AnkiCard[] = [];

  for (const card of baseCards) {
    const key = makeAnkiCustomizationKey(deckId, card.id);
    const custom = customizations[key];
    if (!custom) {
      mergedBuiltIn.push(card);
      continue;
    }

    if (custom.action === 'delete') {
      deletedBuiltInCards.push(card);
      continue;
    }

    if (custom.action === 'edit') {
      editedCardIds.add(card.id);
      const nextWord = custom.word || card.word;
      const nextFurigana = custom.furigana ? custom.furigana : null;
      const nextReading =
        custom.readingTerm ||
        formatAnkiReadingTerm(nextWord, custom.furigana || '');
      const nextExamples: AnkiExample[] = custom.exampleJp
        ? [
            { jp: custom.exampleJp, id: custom.exampleId || '' },
            ...card.examples.slice(1),
          ]
        : card.examples;

      mergedBuiltIn.push({
        ...card,
        word: nextWord,
        furigana: nextFurigana,
        readingTerm: nextReading,
        meaning: custom.meaning || card.meaning,
        partOfSpeech: custom.partOfSpeech || card.partOfSpeech,
        categoryGroup: isBunpou
          ? card.categoryGroup
          : classifyAnkiPartOfSpeechGroup(
              custom.partOfSpeech || card.partOfSpeech,
            ),
        formula: isBunpou ? custom.formula || card.formula : card.formula,
        note: custom.note !== undefined ? custom.note || undefined : card.note,
        examples: nextExamples,
      });
      continue;
    }

    mergedBuiltIn.push(card);
  }

  const customRecords = Object.values(customizations)
    .filter((rec) => rec.deckId === deckId && rec.action === 'custom')
    .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));

  const customCards: AnkiCard[] = customRecords.map((rec, idx) => {
    const examples: AnkiExample[] = rec.exampleJp
      ? [{ jp: rec.exampleJp, id: rec.exampleId || '' }]
      : [];
    return {
      id: rec.cardId,
      index: -(idx + 1),
      word: rec.word,
      partOfSpeech: rec.partOfSpeech || (isBunpou ? 'Pola Bunpou' : 'Kata benda'),
      categoryGroup: isBunpou
        ? 'Kata keterangan & Lainnya'
        : classifyAnkiPartOfSpeechGroup(rec.partOfSpeech || 'Kata benda'),
      readingTerm:
        rec.readingTerm || formatAnkiReadingTerm(rec.word, rec.furigana),
      furigana: rec.furigana || null,
      meaning: rec.meaning,
      examples,
      tag: 'Kartu Buatan Sendiri',
      deckId,
      category: meta.category,
      jlptLevel: meta.jlptLevel,
      cardKind: isBunpou ? 'bunpou' : 'vocab',
      formula: isBunpou && rec.formula ? rec.formula : undefined,
      note: rec.note || undefined,
    };
  });

  return {
    cards: [...customCards, ...mergedBuiltIn],
    customCount: customCards.length,
    editedCount: editedCardIds.size,
    deletedBuiltInCards,
    editedCardIds,
  };
}

export function removeCardFromAnkiSession(
  session: AnkiStudySession | null,
  cardId: string,
): AnkiStudySession | null {
  if (!session) return null;
  const removedIndex = session.queueCardIds.indexOf(cardId);
  if (removedIndex === -1) return session;

  const nextQueue = session.queueCardIds.filter((id) => id !== cardId);
  if (nextQueue.length === 0) return null;

  const nextCompleted = session.completedCardIds.filter((id) => id !== cardId);
  let nextIndex = session.currentIndex;
  if (removedIndex < session.currentIndex) {
    nextIndex = Math.max(0, session.currentIndex - 1);
  }
  nextIndex = Math.min(nextIndex, nextQueue.length - 1);

  return {
    ...session,
    queueCardIds: nextQueue,
    completedCardIds: nextCompleted,
    currentIndex: nextIndex,
    updatedAt: new Date().toISOString(),
  };
}
