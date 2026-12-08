import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnkiStudySession } from './ankiEngine';
import type { AnkiCard } from './ankiParser';
import {
  applyAnkiCardCustomizations,
  createCustomCardRecord,
  createDeletedBuiltInCardRecord,
  createEditedBuiltInCardRecord,
  makeAnkiCustomizationKey,
  mergeAnkiCustomizations,
  removeCardFromAnkiSession,
  sanitizeAnkiCardFormInput,
  type AnkiCustomCardsMap,
} from './ankiCustomCards';

const BASE_N5_CARDS: AnkiCard[] = [
  {
    id: 'n5-1',
    index: 1,
    word: '学校',
    partOfSpeech: 'Kata benda',
    categoryGroup: 'Kata benda',
    readingTerm: '学校(がっこう)',
    furigana: 'がっこう',
    meaning: 'sekolah',
    examples: [{ jp: '学校へ行きます。', id: 'Pergi ke sekolah.' }],
    tag: 'N5',
    deckId: 'N5',
    category: 'kosakata',
    jlptLevel: 'N5',
    cardKind: 'vocab',
  },
  {
    id: 'n5-2',
    index: 2,
    word: '食べる',
    partOfSpeech: 'Kata kerja',
    categoryGroup: 'Kata kerja',
    readingTerm: '食べる(たべる)',
    furigana: 'たべる',
    meaning: 'makan',
    examples: [{ jp: 'ご飯を食べます。', id: 'Makan nasi.' }],
    tag: 'N5',
    deckId: 'N5',
    category: 'kosakata',
    jlptLevel: 'N5',
    cardKind: 'vocab',
  },
];

test('sanitizeAnkiCardFormInput enforces required fields and bounds lengths', () => {
  const emptyWord = sanitizeAnkiCardFormInput(
    {
      word: '   ',
      furigana: '',
      meaning: 'arti',
      partOfSpeech: '',
      formula: '',
      note: '',
      exampleJp: '',
      exampleId: '',
    },
    false,
  );
  assert.equal(emptyWord.valid, false);

  const valid = sanitizeAnkiCardFormInput(
    {
      word: ' 図書館 ',
      furigana: 'としょかん',
      meaning: 'perpustakaan',
      partOfSpeech: 'Kata benda',
      formula: '',
      note: 'Sering keluar di JLPT N5',
      exampleJp: '図書館で本を読みます。',
      exampleId: 'Membaca buku di perpustakaan.',
    },
    false,
  );
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.data.word, '図書館');
    assert.equal(valid.data.meaning, 'perpustakaan');
  }
});

test('applyAnkiCardCustomizations adds custom cards, edits built-in cards, and hides deleted cards', () => {
  const customRec = createCustomCardRecord(
    'N5',
    {
      word: '図書館',
      furigana: 'としょかん',
      meaning: 'perpustakaan',
      partOfSpeech: 'Kata benda',
      formula: '',
      note: 'Catatan pribadi',
      exampleJp: '図書館へ行きます。',
      exampleId: 'Pergi ke perpustakaan.',
    },
    'custom_N5_1',
    '2026-12-08T01:00:00.000Z',
  );
  const editedRec = createEditedBuiltInCardRecord(
    'N5',
    'n5-1',
    {
      word: '学校',
      furigana: 'がっこう',
      meaning: 'sekolah (gedung belajar)',
      partOfSpeech: 'Kata benda',
      formula: '',
      note: 'Diedit sendiri',
      exampleJp: '毎日学校へ行きます。',
      exampleId: 'Setiap hari pergi ke sekolah.',
    },
    '2026-12-08T02:00:00.000Z',
  );
  const deletedRec = createDeletedBuiltInCardRecord(
    'N5',
    'n5-2',
    '2026-12-08T03:00:00.000Z',
  );

  const map: AnkiCustomCardsMap = {
    [makeAnkiCustomizationKey('N5', customRec.cardId)]: customRec,
    [makeAnkiCustomizationKey('N5', editedRec.cardId)]: editedRec,
    [makeAnkiCustomizationKey('N5', deletedRec.cardId)]: deletedRec,
  };

  const result = applyAnkiCardCustomizations('N5', BASE_N5_CARDS, map);
  assert.equal(result.customCount, 1);
  assert.equal(result.editedCount, 1);
  assert.equal(result.deletedBuiltInCards.length, 1);
  assert.equal(result.deletedBuiltInCards[0].id, 'n5-2');

  assert.equal(result.cards.length, 2);
  assert.equal(result.cards[0].id, 'custom_N5_1');
  assert.equal(result.cards[0].readingTerm, '図書館(としょかん)');
  assert.equal(result.cards[1].id, 'n5-1');
  assert.equal(result.cards[1].meaning, 'sekolah (gedung belajar)');
  assert.equal(result.cards[1].examples[0].jp, '毎日学校へ行きます。');
});

test('mergeAnkiCustomizations prefers newer timestamps cleanly', () => {
  const key = makeAnkiCustomizationKey('N5', 'n5-1');
  const older = createEditedBuiltInCardRecord(
    'N5',
    'n5-1',
    {
      word: '学校',
      furigana: 'がっこう',
      meaning: 'lama',
      partOfSpeech: 'Kata benda',
      formula: '',
      note: '',
      exampleJp: '',
      exampleId: '',
    },
    '2026-12-07T00:00:00.000Z',
  );
  const newer = { ...older, meaning: 'baru', updatedAt: '2026-12-08T00:00:00.000Z' };

  const merged = mergeAnkiCustomizations({ [key]: older }, { [key]: newer });
  assert.equal(merged[key].meaning, 'baru');
});

test('removeCardFromAnkiSession removes card safely and clamps index', () => {
  const session: AnkiStudySession = {
    sessionId: 'sess-1',
    deckId: 'N5',
    scope: 'due',
    dateKey: '2026-12-08',
    queueCardIds: ['a', 'b', 'c'],
    currentIndex: 2,
    completedCardIds: ['a'],
    startedAt: '2026-12-08T00:00:00.000Z',
    updatedAt: '2026-12-08T00:00:00.000Z',
  };

  const afterRemoveLast = removeCardFromAnkiSession(session, 'c');
  assert.ok(afterRemoveLast);
  assert.deepEqual(afterRemoveLast.queueCardIds, ['a', 'b']);
  assert.equal(afterRemoveLast.currentIndex, 1);

  const single: AnkiStudySession = { ...session, queueCardIds: ['only'], currentIndex: 0 };
  assert.equal(removeCardFromAnkiSession(single, 'only'), null);
});
