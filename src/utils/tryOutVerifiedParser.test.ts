import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  getTryOutPacketChoukaiTranscript,
  getTryOutPacketForms,
  getVerifiedTryOutPacketData,
} from '../data/tryOutN2AllPackets';
import { evaluatePartScore, isVerifiedTryOutPacket } from './tryOutPacket';
import {
  parseVerifiedTryOutDocument,
  parseVerifiedTryOutN1Document,
  parseVerifiedTryOutN3Document,
} from './tryOutVerifiedParser';

test('parseVerifiedTryOutDocument parses all 6 authentic JLPT N2 packets (2010.07-2012.12) with 639 questions, keys, and Choukai transcripts', () => {
  const sourcePath = path.resolve(
    process.cwd(),
    'public/assets/tryout/jlpt_n2_2010_2012_verified.txt',
  );
  const rawText = fs.readFileSync(sourcePath, 'utf8');
  const parsed = parseVerifiedTryOutDocument(rawText);

  assert.equal(parsed.length, 6);

  const expectedSummary = [
    { packetId: 'n2-2', examCode: '2010.07', mb: 54, dk: 21, ck: 32 },
    { packetId: 'n2-3', examCode: '2010.12', mb: 54, dk: 21, ck: 32 },
    { packetId: 'n2-4', examCode: '2011.07', mb: 54, dk: 21, ck: 31 },
    { packetId: 'n2-5', examCode: '2011.12', mb: 54, dk: 21, ck: 31 },
    { packetId: 'n2-6', examCode: '2012.07', mb: 54, dk: 21, ck: 31 },
    { packetId: 'n2-7', examCode: '2012.12', mb: 54, dk: 21, ck: 32 },
  ];

  let grandTotal = 0;

  for (let i = 0; i < expectedSummary.length; i += 1) {
    const exp = expectedSummary[i];
    const pkt = parsed[i];
    assert.equal(pkt.packetId, exp.packetId);
    assert.equal(pkt.examCode, exp.examCode);
    assert.equal(pkt.counts.mojiBunpou, exp.mb);
    assert.equal(pkt.counts.dokkai, exp.dk);
    assert.equal(pkt.counts.choukai, exp.ck);
    assert.equal(pkt.choukaiTranscript.length, 5);

    grandTotal += pkt.counts.total;

    // Verify bundled JSON matches parsed counts & transcript
    const bundledForms = getTryOutPacketForms(exp.packetId);
    const bundledTranscript = getTryOutPacketChoukaiTranscript(exp.packetId);
    assert.equal(bundledTranscript.length, 5);

    const choukaiChoices = bundledForms.choukai.flatMap((p) =>
      p.items.filter((it) => it.kind === 'choice'),
    );
    assert.equal(choukaiChoices.length, exp.ck);

    // Verify Moji-Goi target words are underlined and blank parentheses use (____)
    const emptyParenRe = /[（(][\s\u3000]*[）)]/;
    const mbChoices = bundledForms['moji-bunpou'].flatMap((p) =>
      p.items.filter((it) => it.kind === 'choice'),
    );
    for (const item of mbChoices) {
      assert.equal(
        emptyParenRe.test(item.prompt),
        false,
        `Found unformatted empty parentheses in ${exp.examCode} #${item.number}`,
      );
      if (
        (item.number >= 1 && item.number <= 10) ||
        (item.number >= 23 && item.number <= 27)
      ) {
        assert.match(
          item.prompt,
          /\[\[.+?\]\]/,
          `Expected underlined target kotoba in ${exp.examCode} #${item.number}`,
        );
      }
      if (item.number >= 28 && item.number <= 32) {
        assert.match(item.prompt, /^\[\[.+?\]\]$/);
        for (const opt of item.optionTexts ?? []) {
          assert.match(
            opt,
            /\[\[.+?\]\]/,
            `Expected underlined usage word in ${exp.examCode} #${item.number} option`,
          );
          assert.equal(/\s+文法$/.test(opt), false);
        }
      }
    }

    // Check wrong-answer evaluation carries Choukai transcript for learning
    const firstChoukai = choukaiChoices[0];
    assert.ok(firstChoukai.transcript && firstChoukai.transcript.length > 20);
    const wrongChoice = firstChoukai.options.find(
      (opt) => opt !== firstChoukai.correctAnswer,
    )!;
    const score = evaluatePartScore(bundledForms.choukai, {
      [firstChoukai.id]: wrongChoice,
    });
    const wrongEntry = score.wrongItems.find((w) => w.itemId === firstChoukai.id);
    assert.ok(wrongEntry);
    assert.equal(wrongEntry.transcript, firstChoukai.transcript);
  }

  assert.equal(grandTotal, 639);
});

test('all 4 authentic JLPT N2 illustrations exist on disk, attach to the exact questions, and leak no caption lines', () => {
  const expectedChoiceImages = [
    {
      packetId: 'n2-5',
      itemId: 'n2-5-ch-m1-2',
      src: '/assets/tryout/n2-2011-12-choukai-m1-q2.png',
      optionTexts: ['ア', 'イ', 'ウ', 'エ'],
    },
    {
      packetId: 'n2-6',
      itemId: 'n2-6-ch-m1-3',
      src: '/assets/tryout/n2-2012-07-choukai-m1-q3.png',
      optionTexts: ['1', '2', '3', '4'],
    },
    {
      packetId: 'n2-7',
      itemId: 'n2-7-ch-m1-4',
      src: '/assets/tryout/n2-2012-12-choukai-m1-q4.png',
      optionTexts: ['一', '二', '三', '四'],
    },
  ];

  for (const exp of expectedChoiceImages) {
    const filePath = path.resolve(process.cwd(), 'public', exp.src.slice(1));
    assert.equal(fs.existsSync(filePath), true, `Missing asset ${exp.src}`);

    const forms = getTryOutPacketForms(exp.packetId);
    const allChoukaiItems = forms.choukai.flatMap((p) => p.items);
    const target = allChoukaiItems.find(
      (it) => it.kind === 'choice' && it.id === exp.itemId,
    );
    assert.ok(target && target.kind === 'choice', `Missing ${exp.itemId}`);
    assert.equal(target.image?.src, exp.src);
    assert.deepEqual(target.optionTexts, exp.optionTexts);
  }

  // Paket 3 (n2-4, 2011.07) Dokkai Mondai 14 flowchart
  const dokkaiDiagramSrc = '/assets/tryout/n2-2011-07-dokkai-diagram.png';
  assert.equal(
    fs.existsSync(
      path.resolve(process.cwd(), 'public', dokkaiDiagramSrc.slice(1)),
    ),
    true,
  );
  const n24Dokkai = getTryOutPacketForms('n2-4').dokkai;
  const page14 = n24Dokkai.find((p) => p.id === 'n2-4-dk-page-14');
  assert.ok(page14, 'Expected n2-4-dk-page-14');
  const diagramItem = page14.items.find(
    (it) => it.kind === 'image' && it.id === 'n2-4-dk-m14-diagram',
  );
  assert.ok(diagramItem && diagramItem.kind === 'image');
  assert.equal(diagramItem.image.src, dokkaiDiagramSrc);

  // Zero leaked caption strings across all 6 packets
  for (const packetId of ['n2-2', 'n2-3', 'n2-4', 'n2-5', 'n2-6', 'n2-7']) {
    const forms = getTryOutPacketForms(packetId);
    for (const pages of Object.values(forms)) {
      for (const page of pages) {
        for (const item of page.items) {
          const serialized = JSON.stringify({ ...item, image: undefined });
          assert.equal(
            /Ilustrasi Soal|Diagram Alur/i.test(serialized),
            false,
            `Leaked illustration caption in ${packetId}/${item.id}`,
          );
        }
      }
    }
  }
});

test('parseVerifiedTryOutN1Document parses all 4 authentic JLPT N1 packets (2010.07-2011.12) with 427 questions and transcripts', () => {
  const sourcePath = path.resolve(
    process.cwd(),
    'public/assets/tryout/jlpt_n1_2010_2011_verified.txt',
  );
  const rawText = fs.readFileSync(sourcePath, 'utf8');
  const parsed = parseVerifiedTryOutN1Document(rawText);

  assert.equal(parsed.length, 4);
  const expected = [
    { packetId: 'n1-1', examCode: '2010.07', mb: 45, dk: 26, ck: 37 },
    { packetId: 'n1-2', examCode: '2010.12', mb: 45, dk: 26, ck: 36 },
    { packetId: 'n1-3', examCode: '2011.07', mb: 45, dk: 25, ck: 36 },
    { packetId: 'n1-4', examCode: '2011.12', mb: 45, dk: 25, ck: 36 },
  ];

  let total = 0;
  for (let i = 0; i < expected.length; i += 1) {
    const exp = expected[i];
    const pkt = parsed[i];
    assert.equal(pkt.packetId, exp.packetId);
    assert.equal(pkt.examCode, exp.examCode);
    assert.equal(pkt.counts.mojiBunpou, exp.mb);
    assert.equal(pkt.counts.dokkai, exp.dk);
    assert.equal(pkt.counts.choukai, exp.ck);
    assert.equal(pkt.choukaiTranscript.length, 5);
    total += pkt.counts.total;

    const bundledForms = getTryOutPacketForms(exp.packetId);
    assert.equal(getTryOutPacketChoukaiTranscript(exp.packetId).length, 5);
    const mbChoices = bundledForms['moji-bunpou'].flatMap((p) =>
      p.items.filter((it) => it.kind === 'choice'),
    );
    assert.equal(mbChoices.length, exp.mb);
  }

  assert.equal(total, 427);
});

test('parseVerifiedTryOutN3Document parses all 5 authentic JLPT N3 packets (2010.07-2012.12) with 508 questions and 12 Choukai illustrations', () => {
  const sourcePath = path.resolve(
    process.cwd(),
    'public/assets/tryout/jlpt_n3_2010_2012_verified.txt',
  );
  const rawText = fs.readFileSync(sourcePath, 'utf8');
  const parsed = parseVerifiedTryOutN3Document(rawText);

  assert.equal(parsed.length, 5);
  const expected = [
    { packetId: 'n3-1', examCode: '2010.07', mb: 58, dk: 16, ck: 28 },
    { packetId: 'n3-2', examCode: '2011.07', mb: 58, dk: 16, ck: 27 },
    { packetId: 'n3-3', examCode: '2011.12', mb: 58, dk: 16, ck: 27 },
    { packetId: 'n3-4', examCode: '2012.07', mb: 58, dk: 16, ck: 28 },
    { packetId: 'n3-5', examCode: '2012.12', mb: 58, dk: 16, ck: 28 },
  ];

  let total = 0;
  for (let i = 0; i < expected.length; i += 1) {
    const exp = expected[i];
    const pkt = parsed[i];
    assert.equal(pkt.packetId, exp.packetId);
    assert.equal(pkt.examCode, exp.examCode);
    assert.equal(pkt.counts.mojiBunpou, exp.mb);
    assert.equal(pkt.counts.dokkai, exp.dk);
    assert.equal(pkt.counts.choukai, exp.ck);
    assert.equal(pkt.choukaiTranscript.length, 5);
    total += pkt.counts.total;
  }

  assert.equal(total, 508);

  const expectedN3Images = [
    '/assets/tryout/n3-2010-07-choukai-m1-q1.png',
    '/assets/tryout/n3-2010-07-choukai-m4.png',
    '/assets/tryout/n3-2011-07-choukai-m1-q1.png',
    '/assets/tryout/n3-2011-07-choukai-m4.png',
    '/assets/tryout/n3-2011-12-choukai-m1-q2.png',
    '/assets/tryout/n3-2011-12-choukai-m1-q3.png',
    '/assets/tryout/n3-2011-12-choukai-m1-q5.png',
    '/assets/tryout/n3-2011-12-choukai-m4.png',
    '/assets/tryout/n3-2012-07-choukai-m4.png',
    '/assets/tryout/n3-2012-12-choukai-m1-q1.png',
    '/assets/tryout/n3-2012-12-choukai-m1-q5.png',
    '/assets/tryout/n3-2012-12-choukai-m4.png',
  ];

  for (const src of expectedN3Images) {
    const fullPath = path.resolve(process.cwd(), 'public', src.slice(1));
    assert.equal(fs.existsSync(fullPath), true, `Missing N3 asset ${src}`);
  }
});

test('parseVerifiedTryOutN3Document parses all 12 new JLPT N3 packets (2013.07-2018.12) with 1224 questions, 27 HD Choukai illustrations, and clean bundled JSON', () => {
  const batches = [
    {
      file: 'jlpt_n3_2013_2015_verified.txt',
      packets: [
        { packetId: 'n3-6', examCode: '2013.07' },
        { packetId: 'n3-7', examCode: '2013.12' },
        { packetId: 'n3-8', examCode: '2014.07' },
        { packetId: 'n3-9', examCode: '2014.12' },
        { packetId: 'n3-16', examCode: '2015.07' },
        { packetId: 'n3-10', examCode: '2015.12' },
      ],
    },
    {
      file: 'jlpt_n3_2016_2018_verified.txt',
      packets: [
        { packetId: 'n3-11', examCode: '2016.07' },
        { packetId: 'n3-12', examCode: '2016.12' },
        { packetId: 'n3-13', examCode: '2017.07' },
        { packetId: 'n3-14', examCode: '2017.12' },
        { packetId: 'n3-15', examCode: '2018.07' },
        { packetId: 'n3-17', examCode: '2018.12' },
      ],
    },
  ] as const;

  const expectedHdImages = [
    '/assets/tryout/n3-2013-07-choukai-m1-q1.png',
    '/assets/tryout/n3-2013-07-choukai-m1-q5.png',
    '/assets/tryout/n3-2013-07-choukai-m4.png',
    '/assets/tryout/n3-2013-12-choukai-m1-q1.png',
    '/assets/tryout/n3-2013-12-choukai-m1-q3.png',
    '/assets/tryout/n3-2013-12-choukai-m4.png',
    '/assets/tryout/n3-2014-07-choukai-m4.png',
    '/assets/tryout/n3-2014-12-choukai-m1-q1.png',
    '/assets/tryout/n3-2014-12-choukai-m1-q6.png',
    '/assets/tryout/n3-2014-12-choukai-m4.png',
    '/assets/tryout/n3-2015-07-choukai-m1-q2.png',
    '/assets/tryout/n3-2015-07-choukai-m4.png',
    '/assets/tryout/n3-2015-12-choukai-m1-q1.png',
    '/assets/tryout/n3-2015-12-choukai-m1-q6.png',
    '/assets/tryout/n3-2015-12-choukai-m4.png',
    '/assets/tryout/n3-2016-07-choukai-m4.png',
    '/assets/tryout/n3-2016-12-choukai-m1-q1.png',
    '/assets/tryout/n3-2016-12-choukai-m4.png',
    '/assets/tryout/n3-2017-07-choukai-m1-q2.png',
    '/assets/tryout/n3-2017-07-choukai-m4.png',
    '/assets/tryout/n3-2017-12-choukai-m1-q1.png',
    '/assets/tryout/n3-2017-12-choukai-m1-q4.png',
    '/assets/tryout/n3-2017-12-choukai-m4.png',
    '/assets/tryout/n3-2018-07-choukai-m4.png',
    '/assets/tryout/n3-2018-12-choukai-m1-q3.png',
    '/assets/tryout/n3-2018-12-choukai-m1-q5.png',
    '/assets/tryout/n3-2018-12-choukai-m4.png',
  ];

  const leakedNotePattern = /Catatan:|※原文|tidak tercetak|Ilustrasi Soal/i;
  const referencedImages = new Set<string>();
  let totalQuestions = 0;

  for (const batch of batches) {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'public/assets/tryout', batch.file),
      'utf8',
    );
    const parsed = parseVerifiedTryOutN3Document(raw);
    assert.equal(parsed.length, batch.packets.length, `Unexpected packet count in ${batch.file}`);

    for (const exp of batch.packets) {
      const data = parsed.find((packet) => packet.packetId === exp.packetId);
      assert.ok(data, `Missing parsed packet ${exp.packetId} (${exp.examCode})`);
      assert.equal(data.examCode, exp.examCode);

      const mbItems = data.forms['moji-bunpou'].flatMap((page) => page.items);
      const dkItems = data.forms.dokkai.flatMap((page) => page.items);
      const ckItems = data.forms.choukai.flatMap((page) => page.items);

      const mbChoices = mbItems.filter((item) => item.kind === 'choice');
      const dkChoices = dkItems.filter((item) => item.kind === 'choice');
      const ckChoices = ckItems.filter((item) => item.kind === 'choice');

      assert.equal(mbChoices.length, 58, `${exp.packetId} moji-bunpou count`);
      assert.equal(dkChoices.length, 16, `${exp.packetId} dokkai count`);
      assert.equal(ckChoices.length, 28, `${exp.packetId} choukai count`);
      assert.equal(data.choukaiTranscript.length, 5, `${exp.packetId} transcript sections`);

      totalQuestions += mbChoices.length + dkChoices.length + ckChoices.length;

      for (const section of data.choukaiTranscript) {
        assert.equal(
          leakedNotePattern.test(JSON.stringify(section)),
          false,
          `Leaked PDF note in transcript section for ${exp.packetId}`,
        );
      }

      for (const item of [...mbItems, ...dkItems, ...ckItems]) {
        const serialized = JSON.stringify({ ...item, image: undefined });
        assert.equal(
          leakedNotePattern.test(serialized),
          false,
          `Leaked PDF note in form item for ${exp.packetId}`,
        );

        if (item.kind === 'image' && item.image?.src) {
          referencedImages.add(item.image.src);
        } else if (item.kind === 'choice') {
          assert.ok(item.prompt.trim().length > 0, `Empty prompt in ${exp.packetId} ${item.id}`);
          assert.equal(
            item.options.includes(item.correctAnswer),
            true,
            `Invalid correctAnswer in ${exp.packetId} ${item.id}`,
          );
          if (item.optionTexts) {
            assert.equal(
              item.optionTexts.length,
              item.options.length,
              `Mismatched optionTexts length in ${exp.packetId} ${item.id}`,
            );
          }
          if (item.image?.src) {
            referencedImages.add(item.image.src);
          }
        }
      }

      const bundledForms = getTryOutPacketForms(exp.packetId);
      assert.ok(bundledForms, `Missing bundled forms for ${exp.packetId}`);
      const bundledTranscript = getTryOutPacketChoukaiTranscript(exp.packetId);

      if (isVerifiedTryOutPacket(exp.packetId)) {
        assert.equal(
          bundledForms['moji-bunpou'].flatMap((page) => page.items).filter((item) => item.kind === 'choice').length,
          35,
        );
        assert.equal(
          bundledForms.dokkai.flatMap((page) => page.items).filter((item) => item.kind === 'choice').length,
          39,
        );
        assert.equal(
          bundledForms.choukai.flatMap((page) => page.items).filter((item) => item.kind === 'choice').length,
          28,
        );
        assert.equal(bundledTranscript?.length, 5, `Bundled transcript sections mismatch for ${exp.packetId}`);
      } else {
        assert.equal(bundledForms['moji-bunpou'].length, 0);
        assert.equal(bundledForms.dokkai.length, 0);
        assert.equal(bundledForms.choukai.length, 0);
        assert.equal(bundledTranscript.length, 0);

        const preserved = getVerifiedTryOutPacketData(exp.packetId);
        assert.ok(preserved, `Missing preserved raw packet data for ${exp.packetId}`);
        assert.equal(
          preserved.forms['moji-bunpou'].flatMap((page) => page.items).filter((item) => item.kind === 'choice').length,
          58,
        );
        assert.equal(
          preserved.forms.dokkai.flatMap((page) => page.items).filter((item) => item.kind === 'choice').length,
          16,
        );
        assert.equal(
          preserved.forms.choukai.flatMap((page) => page.items).filter((item) => item.kind === 'choice').length,
          28,
        );
        assert.equal(preserved.choukaiTranscript.length, 5, `Preserved transcript sections mismatch for ${exp.packetId}`);
      }
    }
  }

  assert.equal(totalQuestions, 1224);

  for (const src of expectedHdImages) {
    assert.equal(referencedImages.has(src), true, `Expected HD image ${src} to be referenced in parsed packets`);
    const fullPath = path.resolve(process.cwd(), 'public', src.slice(1));
    assert.equal(fs.existsSync(fullPath), true, `Missing HD N3 asset on disk: ${src}`);
  }
  assert.equal(referencedImages.size, 27);

  const bundledN3Json = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'src/data/tryOutN3VerifiedPackets.json'), 'utf8'),
  ) as Record<string, unknown>;
  assert.deepEqual(Object.keys(bundledN3Json), [
    'n3-1',
    'n3-2',
    'n3-3',
    'n3-4',
    'n3-5',
    'n3-6',
    'n3-7',
    'n3-8',
    'n3-9',
    'n3-16',
    'n3-10',
    'n3-11',
    'n3-12',
    'n3-13',
    'n3-14',
    'n3-15',
    'n3-17',
  ]);
});

