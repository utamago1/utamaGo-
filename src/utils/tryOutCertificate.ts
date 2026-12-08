import { APP_VERSION } from './appLegal';
import type { JlptN2PacketScore } from './jlptN2Scoring';
import { hashSeed } from './practiceGenerators';
import type { TryOutLevelOption } from './tryOutPacket';

export interface TryOutCertificateSectionScore {
  scaledScore: number;
  maxScaledScore: number;
  correctCount: number;
  totalQuestions: number;
  passedCutoff: boolean;
}

export interface TryOutCertificateData {
  level: TryOutLevelOption;
  packetId: string;
  packetCode: string;
  packetTitle: string;
  participantName: string;
  registrationNo: string;
  certificateNo: string;
  dateSlash: string; // e.g. 2026/12/07
  dateJp: string; // e.g. 2026年12月7日
  dateId: string; // e.g. 7 Desember 2026
  isPassed: boolean;
  status: JlptN2PacketScore['status'];
  passingTotal: number;
  passingSectionCutoff: number;
  totalScore: number;
  maxTotalScore: number;
  sections: {
    mojiBunpou: TryOutCertificateSectionScore;
    dokkai: TryOutCertificateSectionScore;
    choukai: TryOutCertificateSectionScore;
  };
  accuracyPercent: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  isSample?: boolean;
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export function formatCertificateDates(date: Date): {
  dateSlash: string;
  dateJp: string;
  dateId: string;
} {
  const year = date.getFullYear();
  const monthIdx = date.getMonth();
  const month = monthIdx + 1;
  const day = date.getDate();
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');

  return {
    dateSlash: `${year}/${mm}/${dd}`,
    dateJp: `${year}年${month}月${day}日`,
    dateId: `${day} ${INDONESIAN_MONTHS[monthIdx] ?? 'Januari'} ${year}`,
  };
}

export function resolveCertificateGrade(
  totalScore: number,
  isPassed: boolean,
): 'S' | 'A' | 'B' | 'C' | 'D' {
  if (isPassed && totalScore >= 150) return 'S';
  if (isPassed && totalScore >= 125) return 'A';
  if (isPassed) return 'B';
  if (totalScore >= 75) return 'C';
  return 'D';
}

export function normalizeCertificateName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'PELAJAR UTAMAGO!';
  return cleaned.slice(0, 48).toUpperCase();
}

export function buildCertificateFilename(
  data: Pick<TryOutCertificateData, 'level' | 'packetCode' | 'isSample'>,
  ext: 'pdf' | 'png',
): string {
  const safeCode = data.packetCode
    .replace(/[^a-zA-Z0-9]+/g, '')
    .slice(0, 16) || 'TryOut';
  const prefix = data.isSample ? 'Contoh-' : '';
  return `UtamaGo-${prefix}Sertifikat-TryOut-${data.level}-${safeCode}.${ext}`;
}

export function buildTryOutCertificateData(params: {
  level: TryOutLevelOption;
  packetId: string;
  packetCode: string;
  packetTitle: string;
  participantName: string;
  summary: JlptN2PacketScore;
  issuedAt?: Date;
  isSample?: boolean;
}): TryOutCertificateData {
  const {
    level,
    packetId,
    packetCode,
    packetTitle,
    participantName,
    summary,
    issuedAt = new Date(),
    isSample = false,
  } = params;

  const normalizedName = normalizeCertificateName(participantName);
  const { dateSlash, dateJp, dateId } = formatCertificateDates(issuedAt);
  const yy = String(issuedAt.getFullYear()).slice(-2);
  const compactCode = packetCode.replace(/[^0-9A-Za-z]/g, '').slice(0, 8) || '0000';
  const hashNum = hashSeed(`${packetId}:${normalizedName}:${dateSlash}`) % 90000;
  const suffix = String(10000 + hashNum);
  const regNo = `UG${yy}${level}-${compactCode}-${suffix.slice(0, 4)}`;
  const certNo = `UG${level}${summary.isPassed ? 'P' : 'R'}${compactCode}${suffix.slice(1)}`;

  const moji = summary.parts['moji-bunpou'];
  const dokkai = summary.parts.dokkai;
  const choukai = summary.parts.choukai;

  const totalCorrect =
    moji.correctCount + dokkai.correctCount + choukai.correctCount;
  const totalQuestions =
    moji.totalQuestions + dokkai.totalQuestions + choukai.totalQuestions;
  const accuracyPercent =
    totalQuestions > 0
      ? Math.round((totalCorrect / totalQuestions) * 1000) / 10
      : 0;

  return {
    level,
    packetId,
    packetCode,
    packetTitle,
    participantName: normalizedName,
    registrationNo: regNo,
    certificateNo: certNo,
    dateSlash,
    dateJp,
    dateId,
    isPassed: summary.isPassed,
    status: summary.status,
    passingTotal: summary.passingTotal,
    passingSectionCutoff: summary.passingSectionCutoff,
    totalScore: summary.totalScaledScore,
    maxTotalScore: summary.maxTotalScore,
    sections: {
      mojiBunpou: {
        scaledScore: moji.scaledScore,
        maxScaledScore: moji.maxScaledScore,
        correctCount: moji.correctCount,
        totalQuestions: moji.totalQuestions,
        passedCutoff: moji.passedCutoff,
      },
      dokkai: {
        scaledScore: dokkai.scaledScore,
        maxScaledScore: dokkai.maxScaledScore,
        correctCount: dokkai.correctCount,
        totalQuestions: dokkai.totalQuestions,
        passedCutoff: dokkai.passedCutoff,
      },
      choukai: {
        scaledScore: choukai.scaledScore,
        maxScaledScore: choukai.maxScaledScore,
        correctCount: choukai.correctCount,
        totalQuestions: choukai.totalQuestions,
        passedCutoff: choukai.passedCutoff,
      },
    },
    accuracyPercent,
    grade: resolveCertificateGrade(summary.totalScaledScore, summary.isPassed),
    isSample,
  };
}

export function createSampleCertificateData(
  participantName: string,
): TryOutCertificateData {
  const sampleSummary: JlptN2PacketScore = {
    totalScaledScore: 128,
    maxTotalScore: 180,
    passingTotal: 90,
    passingSectionCutoff: 19,
    submittedPartCount: 3,
    isComplete: true,
    status: 'passed',
    isPassed: true,
    failedCutoffs: [],
    statusLabel: 'Lulus Simulasi N2',
    statusDetail: 'Contoh sertifikat simulasi Try Out UtamaGo!.',
    parts: {
      'moji-bunpou': {
        partId: 'moji-bunpou',
        partLabel: 'Moji-Goi & Bunpou',
        japaneseLabel: '言語知識',
        scaledScore: 44,
        maxScaledScore: 60,
        passingCutoff: 19,
        passedCutoff: true,
        earnedRawPoints: 41,
        maxRawPoints: 56,
        correctCount: 40,
        totalQuestions: 54,
        accuracyPercent: 74,
        mondaiBreakdown: [],
        isSubmitted: true,
      },
      dokkai: {
        partId: 'dokkai',
        partLabel: 'Dokkai',
        japaneseLabel: '読解',
        scaledScore: 42,
        maxScaledScore: 60,
        passingCutoff: 19,
        passedCutoff: true,
        earnedRawPoints: 42,
        maxRawPoints: 60,
        correctCount: 15,
        totalQuestions: 21,
        accuracyPercent: 71,
        mondaiBreakdown: [],
        isSubmitted: true,
      },
      choukai: {
        partId: 'choukai',
        partLabel: 'Choukai',
        japaneseLabel: '聴解',
        scaledScore: 42,
        maxScaledScore: 60,
        passingCutoff: 19,
        passedCutoff: true,
        earnedRawPoints: 39,
        maxRawPoints: 56,
        correctCount: 23,
        totalQuestions: 32,
        accuracyPercent: 72,
        mondaiBreakdown: [],
        isSubmitted: true,
      },
    },
  };

  return buildTryOutCertificateData({
    level: 'N2',
    packetId: 'sample-n2-2010-07',
    packetCode: '2010.07',
    packetTitle: 'Paket Contoh JLPT N2 · 2010.07',
    participantName,
    summary: sampleSummary,
    isSample: true,
  });
}

// ============================================================================
// High-Resolution A4 Canvas Certificate Renderer (1654 x 2339 px = 200 DPI A4)
// ============================================================================

const CERT_WIDTH = 1654;
const CERT_HEIGHT = 2339;
const SERIF_JP =
  '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", Georgia, "Times New Roman", serif';
const SANS_JP =
  '"Noto Sans JP", "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif';
const MONO_FONT = '"IBM Plex Mono", ui-monospace, monospace';

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawJapaneseWrappedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  let line = '';
  let currentY = y;
  for (const char of text) {
    const test = line + char;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = char;
      currentY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawRedHankoStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  topRight: string,
  bottomRight: string,
  topLeft: string,
  bottomLeft: string,
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.86)';
  ctx.fillStyle = 'rgba(185, 28, 28, 0.86)';

  // Outer slightly rounded traditional vermilion seal border
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 8);
  ctx.stroke();

  // Inner thin border
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 9, y + 9, size - 18, size - 18, 4);
  ctx.stroke();

  // Subtle vertical divider in traditional 2x2 square seal
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + size / 2, y + 12);
  ctx.lineTo(x + size / 2, y + size - 12);
  ctx.stroke();

  // 4 seal characters (traditional right-to-left vertical reading)
  ctx.font = `900 ${Math.round(size * 0.34)}px ${SERIF_JP}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const leftColX = x + size * 0.28;
  const rightColX = x + size * 0.72;
  const topRowY = y + size * 0.31;
  const bottomRowY = y + size * 0.7;

  ctx.fillText(topRight, rightColX, topRowY);
  ctx.fillText(bottomRight, rightColX, bottomRowY);
  ctx.fillText(topLeft, leftColX, topRowY);
  ctx.fillText(bottomLeft, leftColX, bottomRowY);

  ctx.restore();
}

function drawHologramBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  level: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.closePath();

  const grad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(0.28, '#4c1d95');
  grad.addColorStop(0.52, '#be123c');
  grad.addColorStop(0.76, '#312e81');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fill();

  // Iridescent diagonal highlight bands
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 10;
  for (let i = -rx * 2; i <= rx * 2; i += 24) {
    ctx.beginPath();
    ctx.moveTo(cx + i - 40, cy - ry - 20);
    ctx.lineTo(cx + i + 40, cy + ry + 20);
    ctx.stroke();
  }

  // Soft gold inner oval rim
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 8, ry - 8, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp UtamaGo! mark inside badge
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 30px ${SANS_JP}`;
  ctx.fillText('UtamaGo!', cx, cy - 11);

  ctx.fillStyle = 'rgba(254, 240, 138, 0.95)';
  ctx.font = `700 18px ${MONO_FONT}`;
  ctx.fillText(`TRY OUT · ${level}`, cx, cy + 20);

  ctx.restore();
}

function drawTableRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  labelW: number,
  valueW: number,
  rowH: number,
  jpLabel: string,
  enLabel: string,
  valueText: string,
  options?: {
    valueColor?: string;
    valueFont?: string;
    highlightBg?: string;
  },
) {
  ctx.save();
  if (options?.highlightBg) {
    ctx.fillStyle = options.highlightBg;
    ctx.fillRect(x, y, labelW + valueW, rowH);
  }

  ctx.strokeStyle = '#333333';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, labelW + valueW, rowH);

  // Vertical divider
  ctx.beginPath();
  ctx.moveTo(x + labelW, y);
  ctx.lineTo(x + labelW, y + rowH);
  ctx.stroke();

  // Label (Japanese + Indonesian/English)
  ctx.fillStyle = '#222222';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 25px ${SERIF_JP}`;
  ctx.fillText(jpLabel, x + 22, y + rowH / 2);

  ctx.fillStyle = '#3f3f46';
  ctx.font = `500 23px ${SANS_JP}`;
  ctx.fillText(enLabel, x + 158, y + rowH / 2);

  // Value
  ctx.fillStyle = options?.valueColor ?? '#111111';
  ctx.font = options?.valueFont ?? `700 27px ${MONO_FONT}`;
  ctx.fillText(valueText, x + labelW + 26, y + rowH / 2);

  ctx.restore();
}

export async function loadImageElement(
  src: string,
): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderTryOutCertificateCanvas(
  data: TryOutCertificateData,
  logoSrc?: string,
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness rejects
    }
  }

  const logoImg = logoSrc ? await loadImageElement(logoSrc) : null;

  const canvas = document.createElement('canvas');
  canvas.width = CERT_WIDTH;
  canvas.height = CERT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  // 1. Warm Washi Ivory Paper Base
  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);

  // Subtle paper vignette
  const bgGrad = ctx.createRadialGradient(
    CERT_WIDTH / 2,
    CERT_HEIGHT * 0.42,
    200,
    CERT_WIDTH / 2,
    CERT_HEIGHT / 2,
    CERT_HEIGHT * 0.72,
  );
  bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
  bgGrad.addColorStop(1, 'rgba(214, 206, 189, 0.22)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);

  // Subtle diagonal repeating UtamaGo! watermark (classic certificate micro-pattern)
  ctx.save();
  ctx.translate(CERT_WIDTH / 2, CERT_HEIGHT / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.fillStyle = 'rgba(120, 113, 108, 0.042)';
  ctx.font = `700 28px ${SANS_JP}`;
  ctx.textAlign = 'center';
  for (let wy = -1500; wy <= 1500; wy += 130) {
    for (let wx = -1200; wx <= 1200; wx += 360) {
      ctx.fillText('UtamaGo! PRACTICE', wx + ((wy / 130) % 2) * 180, wy);
    }
  }
  ctx.restore();

  // Sample watermark diagonal if viewing Contoh Sertifikat
  if (data.isSample) {
    ctx.save();
    ctx.translate(CERT_WIDTH / 2, CERT_HEIGHT / 2);
    ctx.rotate(-Math.PI / 5);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.08)';
    ctx.font = `900 130px ${SANS_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONTOH · SAMPLE', 0, 0);
    ctx.restore();
  }

  // Outer classic double frame
  ctx.strokeStyle = '#C7C0B0';
  ctx.lineWidth = 3;
  ctx.strokeRect(58, 58, CERT_WIDTH - 116, CERT_HEIGHT - 116);
  ctx.strokeStyle = '#DDD6C7';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(70, 70, CERT_WIDTH - 140, CERT_HEIGHT - 140);

  const marginX = 140;
  const contentW = CERT_WIDTH - marginX * 2;

  // 2. Top-Left Level Box (exact reference placement)
  const levelBoxX = 132;
  const levelBoxY = 124;
  const levelBoxW = 228;
  const levelBoxH = 222;
  ctx.strokeStyle = '#3A3A3A';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(levelBoxX, levelBoxY, levelBoxW, levelBoxH);

  ctx.fillStyle = '#18181B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 66px ${SERIF_JP}`;
  ctx.fillText(
    `${data.level[0]} ${data.level.slice(1)}`,
    levelBoxX + levelBoxW / 2,
    levelBoxY + 94,
  );

  ctx.fillStyle = '#3F3F46';
  ctx.font = `500 23px ${SERIF_JP}`;
  ctx.fillText('レベル   Level', levelBoxX + levelBoxW / 2, levelBoxY + 186);

  // 3. Top-Right Hologram-style UtamaGo! Seal
  drawHologramBadge(ctx, CERT_WIDTH - 246, 212, 108, 66, data.level);

  // 4. Centered Official-Style Japanese + English Header
  ctx.fillStyle = '#18181B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `700 44px ${SERIF_JP}`;
  ctx.fillText('UtamaGo! 日本語能力試験 模擬テスト', CERT_WIDTH / 2, 272);

  ctx.font = `900 50px ${SERIF_JP}`;
  ctx.fillText('模擬結果及び成績に関する証明書', CERT_WIDTH / 2, 344);

  ctx.font = `800 32px ${SERIF_JP}`;
  ctx.fillText('UTAMAGO! JLPT PRACTICE TEST', CERT_WIDTH / 2, 412);

  ctx.font = `800 32px ${SERIF_JP}`;
  ctx.fillText('CERTIFICATE OF RESULT AND SCORES', CERT_WIDTH / 2, 458);

  // Thin ornamental divider below title
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginX + 120, 488);
  ctx.lineTo(CERT_WIDTH - marginX - 120, 488);
  ctx.stroke();

  // 5. Issuer & Red Hanko Stamp Row (inspired by reference's twin-issuer band)
  const issuerY = 560;

  // Left Issuer Block + Red Hanko
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1F2937';
  ctx.font = `600 25px ${SERIF_JP}`;
  ctx.fillText('UtamaGo! 日本語学習プラットフォーム', marginX + 18, issuerY);

  ctx.font = `700 30px ${SERIF_JP}`;
  ctx.fillText('代表　Ryan Alief Utama', marginX + 18, issuerY + 52);

  ctx.fillStyle = '#3F3F46';
  ctx.font = `600 23px ${SERIF_JP}`;
  ctx.fillText('Founder & Lead Instructor', marginX + 18, issuerY + 96);
  ctx.fillText('UtamaGo! Japanese Learning', marginX + 18, issuerY + 130);

  // Red Hanko Stamp overlapping right edge of founder signature line
  drawRedHankoStamp(ctx, marginX + 492, issuerY - 36, 168, '宇', '玉', '五', '印');

  // Right Block: Practice Board Verification + Red Seal (or Logo)
  const rightColX = CERT_WIDTH / 2 + 88;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1F2937';
  ctx.font = `600 25px ${SERIF_JP}`;
  ctx.fillText('UtamaGo! 模擬試験評価部', rightColX, issuerY);

  ctx.font = `700 29px ${SERIF_JP}`;
  ctx.fillText(`模擬検定 ${data.level} 判定`, rightColX, issuerY + 52);

  ctx.fillStyle = '#3F3F46';
  ctx.font = `600 23px ${SERIF_JP}`;
  ctx.fillText('Self-Study Evaluation', rightColX, issuerY + 96);
  ctx.fillText(`UtamaGo! App ${APP_VERSION}`, rightColX, issuerY + 130);

  // Second vermilion square stamp ("模擬検定") on far right
  drawRedHankoStamp(
    ctx,
    CERT_WIDTH - marginX - 178,
    issuerY - 36,
    168,
    '模',
    '擬',
    '検',
    '定',
  );

  // Optional subtle UtamaGo! logo centered softly between stamps if loaded
  if (logoImg) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const logoSize = 64;
    ctx.drawImage(
      logoImg,
      CERT_WIDTH / 2 - logoSize / 2,
      issuerY + 148,
      logoSize,
      logoSize,
    );
    ctx.restore();
  }

  // 6. Formal Bilingual Certification Statement
  const stmtY = 815;
  ctx.fillStyle = '#1F2937';
  ctx.textAlign = 'left';
  ctx.font = `500 25px ${SERIF_JP}`;
  const jpStatement = `${data.dateJp} に、UtamaGo! にて実施した日本語能力試験模擬テスト（JLPT ${data.level}・${data.packetCode}）に関し、模擬結果及び成績を次のとおり証明します。`;
  const afterJpY = drawJapaneseWrappedLine(
    ctx,
    jpStatement,
    marginX,
    stmtY,
    contentW,
    42,
  );

  ctx.font = `500 24px ${SERIF_JP}`;
  const idStatement = `This is to certify the practice result and scaled scores of the UtamaGo! JLPT ${data.level} Try Out (${data.packetCode}) completed on ${data.dateId} via UtamaGo! for independent self-study evaluation.`;
  drawWrappedText(ctx, idStatement, marginX, afterJpY + 20, contentW, 38);

  // 7. Table 1 — Date of Issue
  const labelW = 472;
  const valueW = contentW - labelW;
  const rowH = 74;

  const table1Y = 1042;
  drawTableRow(
    ctx,
    marginX,
    table1Y,
    labelW,
    valueW,
    rowH,
    '発 行 日',
    'Date of Issue (y/m/d)',
    data.dateSlash,
  );

  // 8. Table 2 — Examinee & Packet Details (4 rows)
  const table2Y = table1Y + rowH + 34;
  drawTableRow(
    ctx,
    marginX,
    table2Y,
    labelW,
    valueW,
    rowH,
    '受験番号',
    'Registration No.',
    data.registrationNo,
  );
  drawTableRow(
    ctx,
    marginX,
    table2Y + rowH,
    labelW,
    valueW,
    rowH,
    '氏　　名',
    'Name',
    data.participantName,
    { valueFont: `800 28px ${SANS_JP}` },
  );
  drawTableRow(
    ctx,
    marginX,
    table2Y + rowH * 2,
    labelW,
    valueW,
    rowH,
    '試験パック',
    'Try Out Packet',
    `JLPT ${data.level} · ${data.packetCode}`,
  );
  drawTableRow(
    ctx,
    marginX,
    table2Y + rowH * 3,
    labelW,
    valueW,
    rowH,
    '受験形式',
    'Test Platform',
    'UtamaGo! App · Simulasi Mandiri',
    { valueFont: `600 24px ${SANS_JP}` },
  );

  // 9. Table 3 — Level, Result, Certificate No. (3 rows)
  const table3Y = table2Y + rowH * 4 + 34;
  drawTableRow(
    ctx,
    marginX,
    table3Y,
    labelW,
    valueW,
    rowH,
    'レ ベ ル',
    'Level',
    data.level,
    { valueFont: `800 29px ${MONO_FONT}` },
  );
  drawTableRow(
    ctx,
    marginX,
    table3Y + rowH,
    labelW,
    valueW,
    rowH,
    '結　　果',
    'Result',
    data.isPassed
      ? '合格   LULUS (Passed · Simulasi)'
      : '不合格   BELUM LULUS (Not Passed)',
    {
      valueColor: data.isPassed ? '#166534' : '#B91C1C',
      valueFont: `800 26px ${SANS_JP}`,
      highlightBg: data.isPassed
        ? 'rgba(22, 163, 74, 0.06)'
        : 'rgba(220, 38, 38, 0.05)',
    },
  );
  drawTableRow(
    ctx,
    marginX,
    table3Y + rowH * 2,
    labelW,
    valueW,
    rowH,
    '認定番号',
    'Certification No.',
    data.certificateNo,
  );

  // 10. Table 4 — Scores by Scoring Section + Total Score + Right Accuracy Box
  const table4Y = table3Y + rowH * 3 + 42;
  const rightBoxGap = 32;
  const rightBoxW = 266;
  const mainScoreW = contentW - rightBoxW - rightBoxGap;
  const totalColW = 258;
  const sectionsAreaW = mainScoreW - totalColW;
  const secColW = sectionsAreaW / 3;

  const topBannerH = 54;
  const subHeaderH = 114;
  const scoreRowH = 88;
  const totalTableH = topBannerH + subHeaderH + scoreRowH;

  // Main scores outer box
  ctx.strokeStyle = '#333333';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(marginX, table4Y, mainScoreW, totalTableH);

  // Top banner across 3 sections: 得点区分別得点 Scores by Scoring Section
  ctx.beginPath();
  ctx.moveTo(marginX, table4Y + topBannerH);
  ctx.lineTo(marginX + sectionsAreaW, table4Y + topBannerH);
  ctx.stroke();

  // Horizontal line above score values across entire main score table
  ctx.beginPath();
  ctx.moveTo(marginX, table4Y + topBannerH + subHeaderH);
  ctx.lineTo(marginX + mainScoreW, table4Y + topBannerH + subHeaderH);
  ctx.stroke();

  // Vertical divider between 3 sections and Total Score
  ctx.beginPath();
  ctx.moveTo(marginX + sectionsAreaW, table4Y);
  ctx.lineTo(marginX + sectionsAreaW, table4Y + totalTableH);
  ctx.stroke();

  // Vertical dividers between the 3 sections
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(marginX + secColW * i, table4Y + topBannerH);
    ctx.lineTo(marginX + secColW * i, table4Y + totalTableH);
    ctx.stroke();
  }

  // Banner Text
  ctx.fillStyle = '#18181B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 23px ${SERIF_JP}`;
  ctx.fillText(
    '得点区分別得点   Scores by Scoring Section',
    marginX + sectionsAreaW / 2,
    table4Y + topBannerH / 2,
  );

  // 3 Section Subheaders & Scores
  const secDefs = [
    {
      jp: '言語知識',
      sub1: '文字・語彙・文法',
      en: 'Vocab & Grammar',
      score: data.sections.mojiBunpou,
    },
    {
      jp: '読　解',
      sub1: 'Dokkai',
      en: 'Reading',
      score: data.sections.dokkai,
    },
    {
      jp: '聴　解',
      sub1: 'Choukai',
      en: 'Listening',
      score: data.sections.choukai,
    },
  ] as const;

  secDefs.forEach((sec, idx) => {
    const cx = marginX + secColW * idx + secColW / 2;
    const headerMidY = table4Y + topBannerH;

    ctx.fillStyle = '#18181B';
    ctx.font = `700 22px ${SERIF_JP}`;
    ctx.fillText(sec.jp, cx, headerMidY + 30);

    ctx.fillStyle = '#3F3F46';
    ctx.font = `500 18px ${SANS_JP}`;
    ctx.fillText(sec.sub1, cx, headerMidY + 60);
    ctx.fillText(sec.en, cx, headerMidY + 88);

    // Score value
    ctx.fillStyle = sec.score.passedCutoff ? '#111111' : '#B91C1C';
    ctx.font = `800 32px ${MONO_FONT}`;
    ctx.fillText(
      `${sec.score.scaledScore} / ${sec.score.maxScaledScore}`,
      cx,
      table4Y + topBannerH + subHeaderH + scoreRowH / 2,
    );
  });

  // Total Score Column Header & Value
  const totalCx = marginX + sectionsAreaW + totalColW / 2;
  ctx.fillStyle = '#18181B';
  ctx.font = `700 24px ${SERIF_JP}`;
  ctx.fillText('総合得点', totalCx, table4Y + 62);
  ctx.font = `600 22px ${SANS_JP}`;
  ctx.fillText('Total Score', totalCx, table4Y + 104);

  ctx.fillStyle = data.isPassed ? '#166534' : '#B91C1C';
  ctx.font = `800 36px ${MONO_FONT}`;
  ctx.fillText(
    `${data.totalScore} / ${data.maxTotalScore}`,
    totalCx,
    table4Y + topBannerH + subHeaderH + scoreRowH / 2,
  );

  // Right Standalone Box — Accuracy & Grade (mirrors Percentile Rank box in reference)
  const rightBoxX = marginX + mainScoreW + rightBoxGap;
  ctx.strokeStyle = '#333333';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(rightBoxX, table4Y, rightBoxW, totalTableH);

  ctx.beginPath();
  ctx.moveTo(rightBoxX, table4Y + topBannerH + subHeaderH);
  ctx.lineTo(rightBoxX + rightBoxW, table4Y + topBannerH + subHeaderH);
  ctx.stroke();

  const rightCx = rightBoxX + rightBoxW / 2;
  ctx.fillStyle = '#18181B';
  ctx.font = `700 22px ${SERIF_JP}`;
  ctx.fillText('正答率・評価', rightCx, table4Y + 62);
  ctx.font = `600 20px ${SANS_JP}`;
  ctx.fillText('Accuracy & Grade', rightCx, table4Y + 104);

  ctx.fillStyle = '#18181B';
  ctx.font = `800 31px ${MONO_FONT}`;
  ctx.fillText(
    `${data.accuracyPercent.toFixed(1)}% (${data.grade})`,
    rightCx,
    table4Y + topBannerH + subHeaderH + scoreRowH / 2,
  );

  // 11. Passing Criteria & Non-Official Disclaimer Footer
  const footerY = table4Y + totalTableH + 56;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3F3F46';
  ctx.font = `600 21px ${SANS_JP}`;
  ctx.fillText(
    `Standar Lulus Simulasi JLPT ${data.level}: Total ≥ ${data.passingTotal}/${data.maxTotalScore} dan setiap bagian ≥ ${data.passingSectionCutoff}/60`,
    CERT_WIDTH / 2,
    footerY,
  );

  ctx.fillStyle = '#71717A';
  ctx.font = `500 18px ${SANS_JP}`;
  ctx.fillText(
    `※ Sertifikat ini adalah bukti simulasi latihan mandiri UtamaGo! (${APP_VERSION}), BUKAN sertifikat resmi JLPT.`,
    CERT_WIDTH / 2,
    footerY + 42,
  );
  ctx.fillText(
    'UtamaGo! tidak berafiliasi dengan The Japan Foundation maupun Japan Educational Exchanges and Services (JEES).',
    CERT_WIDTH / 2,
    footerY + 72,
  );

  return canvas;
}

export async function downloadTryOutCertificatePdf(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  pdf.save(filename);
}

export function downloadTryOutCertificatePng(
  canvas: HTMLCanvasElement,
  filename: string,
): void {
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
