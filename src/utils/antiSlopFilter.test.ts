import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectAiSlopPatterns,
  sanitizeAiSlopText,
  sanitizeTryOutExplanation,
} from './antiSlopFilter';

test('strips Indonesian sycophantic filler openers and capitalizes cleanly', () => {
  const dirty =
    'Tentu saja! Mari kita bahas bersama: pola ～わけにはいかない berarti tidak bisa melakukan sesuatu karena norma sosial.';
  const cleaned = sanitizeAiSlopText(dirty);
  assert.equal(
    cleaned,
    'Pola ～わけにはいかない berarti tidak bisa melakukan sesuatu karena norma sosial.',
  );
  assert.deepEqual(detectAiSlopPatterns(cleaned), []);
});

test('strips English filler openers and bloated AI clichés', () => {
  const dirty =
    "Great question! Let's dive into this: it is important to note that we should delve into the game-changer nuance of ことになる.";
  const cleaned = sanitizeAiSlopText(dirty);
  assert.ok(!cleaned.toLowerCase().includes('great question'));
  assert.ok(!cleaned.toLowerCase().includes('delve into'));
  assert.ok(!cleaned.toLowerCase().includes('game-changer'));
  assert.ok(cleaned.includes('ことになる'));
});

test('strips leaked Markdown syntax and emoji spam while keeping JLPT exam symbols', () => {
  const dirty =
    '### Pembahasan ✨🎉\n**Urutan benar**: 1 → 3 → ★2 → 4 (`～にもかかわらず`)!!!';
  const cleaned = sanitizeAiSlopText(dirty);
  assert.equal(
    cleaned,
    'Pembahasan\nUrutan benar: 1 → 3 → ★2 → 4 (～にもかかわらず)!',
  );
  assert.deepEqual(detectAiSlopPatterns(cleaned), []);
});

test('sanitizeTryOutExplanation cleans all fields and preserves fallback focusTag', () => {
  const result = sanitizeTryOutExplanation(
    {
      focusTag: '✨ **Pola Bunpou N2**',
      questionMeaning: 'Perlu diketahui bahwa kalimat ini menyatakan alasan.',
      whyChosenWrong:
        'Pertanyaan yang sangat bagus! Opsi **2** salah karena tidak cocok dengan kata kerja bentuk kamus.',
      whyCorrectRight:
        'Tentu saja! Opsi **3** benar karena `～にあたって` dipakai sebelum peristiwa penting.',
      distractorNotes: '- Opsi 1 berarti sebaliknya.',
      studyTip: 'Jangan lupa hafalkan sambungan 接続 agar tidak terkecoh!!! 🔥',
    },
    'Pembahasan JLPT',
  );

  assert.equal(result.focusTag, 'Pola Bunpou N2');
  assert.equal(result.questionMeaning, 'Kalimat ini menyatakan alasan.');
  assert.equal(
    result.whyChosenWrong,
    'Opsi 2 salah karena tidak cocok dengan kata kerja bentuk kamus.',
  );
  assert.equal(
    result.whyCorrectRight,
    'Opsi 3 benar karena ～にあたって dipakai sebelum peristiwa penting.',
  );
  assert.equal(result.distractorNotes, 'Opsi 1 berarti sebaliknya.');
  assert.equal(
    result.studyTip,
    'Jangan lupa hafalkan sambungan 接続 agar tidak terkecoh!',
  );
});

test('detectAiSlopPatterns identifies common AI slop violations', () => {
  const flags = detectAiSlopPatterns(
    'Certainly! **Here is** a ✨ game-changer tip — crucial stuff!!!',
  );
  assert.ok(flags.includes('filler_opener'));
  assert.ok(flags.includes('markdown_leak'));
  assert.ok(flags.includes('emoji_spam'));
  assert.ok(flags.includes('ai_cliche'));
  assert.ok(flags.includes('em_dash_overuse'));
  assert.ok(flags.includes('excessive_exclamation'));
});

test('replaces banned AI vocabulary and normalizes prose em dashes', () => {
  const dirty =
    'Moreover, this crucial grammar point utilizes わけにはいかない — it marks social obligation.';
  const cleaned = sanitizeAiSlopText(dirty);
  assert.equal(
    cleaned,
    'This important grammar point uses わけにはいかない, it marks social obligation.',
  );
  assert.deepEqual(detectAiSlopPatterns(cleaned), []);
});
