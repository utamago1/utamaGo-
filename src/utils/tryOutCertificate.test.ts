import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCertificateFilename,
  buildTryOutCertificateData,
  createSampleCertificateData,
  formatCertificateDates,
  normalizeCertificateName,
  resolveCertificateGrade,
} from './tryOutCertificate';
import type { JlptN2PacketScore } from './jlptN2Scoring';

const PASSING_SUMMARY: JlptN2PacketScore = {
  totalScaledScore: 132,
  maxTotalScore: 180,
  passingTotal: 90,
  passingSectionCutoff: 19,
  submittedPartCount: 3,
  isComplete: true,
  status: 'passed',
  isPassed: true,
  failedCutoffs: [],
  statusLabel: 'Lulus N2',
  statusDetail: 'Memenuhi syarat lulus',
  parts: {
    'moji-bunpou': {
      partId: 'moji-bunpou',
      partLabel: 'Moji-Goi & Bunpou',
      japaneseLabel: '言語知識',
      scaledScore: 45,
      maxScaledScore: 60,
      passingCutoff: 19,
      passedCutoff: true,
      earnedRawPoints: 42,
      maxRawPoints: 56,
      correctCount: 40,
      totalQuestions: 50,
      accuracyPercent: 80,
      mondaiBreakdown: [],
      isSubmitted: true,
    },
    dokkai: {
      partId: 'dokkai',
      partLabel: 'Dokkai',
      japaneseLabel: '読解',
      scaledScore: 44,
      maxScaledScore: 60,
      passingCutoff: 19,
      passedCutoff: true,
      earnedRawPoints: 44,
      maxRawPoints: 60,
      correctCount: 16,
      totalQuestions: 20,
      accuracyPercent: 80,
      mondaiBreakdown: [],
      isSubmitted: true,
    },
    choukai: {
      partId: 'choukai',
      partLabel: 'Choukai',
      japaneseLabel: '聴解',
      scaledScore: 43,
      maxScaledScore: 60,
      passingCutoff: 19,
      passedCutoff: true,
      earnedRawPoints: 40,
      maxRawPoints: 56,
      correctCount: 24,
      totalQuestions: 30,
      accuracyPercent: 80,
      mondaiBreakdown: [],
      isSubmitted: true,
    },
  },
};

test('formatCertificateDates returns slash, Japanese, and Indonesian date formats', () => {
  const d = new Date(2026, 11, 7); // 7 Dec 2026
  const formatted = formatCertificateDates(d);
  assert.equal(formatted.dateSlash, '2026/12/07');
  assert.equal(formatted.dateJp, '2026年12月7日');
  assert.equal(formatted.dateId, '7 Desember 2026');
});

test('normalizeCertificateName uppercases, trims, and falls back for empty names', () => {
  assert.equal(normalizeCertificateName('  Ryan  Alief  '), 'RYAN ALIEF');
  assert.equal(normalizeCertificateName('   '), 'PELAJAR UTAMAGO!');
});

test('resolveCertificateGrade assigns S/A/B for passed and C/D for not passed', () => {
  assert.equal(resolveCertificateGrade(155, true), 'S');
  assert.equal(resolveCertificateGrade(130, true), 'A');
  assert.equal(resolveCertificateGrade(95, true), 'B');
  assert.equal(resolveCertificateGrade(85, false), 'C');
  assert.equal(resolveCertificateGrade(60, false), 'D');
});

test('buildTryOutCertificateData produces deterministic numbers, accuracy, and safe filenames', () => {
  const issuedAt = new Date(2026, 11, 7);
  const cert = buildTryOutCertificateData({
    level: 'N2',
    packetId: 'n2-2010-07',
    packetCode: '2010.07',
    packetTitle: 'JLPT N2 2010.07',
    participantName: 'Sagar Putra',
    summary: PASSING_SUMMARY,
    issuedAt,
  });

  assert.equal(cert.participantName, 'SAGAR PUTRA');
  assert.equal(cert.isPassed, true);
  assert.equal(cert.totalScore, 132);
  assert.equal(cert.accuracyPercent, 80);
  assert.equal(cert.grade, 'A');
  assert.match(cert.registrationNo, /^UG26N2-201007-\d{4}$/);
  assert.match(cert.certificateNo, /^UGN2P201007\d{4}$/);
  assert.equal(
    buildCertificateFilename(cert, 'pdf'),
    'UtamaGo-Sertifikat-TryOut-N2-201007.pdf',
  );
});

test('createSampleCertificateData creates a valid sample N2 certificate', () => {
  const sample = createSampleCertificateData('Budi Santoso');
  assert.equal(sample.isSample, true);
  assert.equal(sample.participantName, 'BUDI SANTOSO');
  assert.equal(
    buildCertificateFilename(sample, 'png'),
    'UtamaGo-Contoh-Sertifikat-TryOut-N2-201007.png',
  );
});
