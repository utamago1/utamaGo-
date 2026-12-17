import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import compression from 'compression';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import {
  AiDailyQuotaManager,
  extractBearerToken,
  verifyFirebaseIdToken,
  type AiQuotaCheckResult,
  type VerifiedFirebaseUser,
} from './src/utils/aiQuotaGuard';
import {
  sanitizeAiSlopText,
  sanitizeTryOutExplanation,
} from './src/utils/antiSlopFilter';
import {
  APP_VERSION,
  LEGAL_EFFECTIVE_DATE_ID,
  SUPPORT_EMAIL,
} from './src/utils/appLegal';
import {
  isAllowedNewsSourceId,
  isSafeArticleFetchUrl,
  isSafeFeedHostUrl,
  parseBbcJapaneseArticleHtml,
  parseBbcJapaneseRss,
  parseNipponArticleHtml,
  parseNipponJaRss,
  parseSafeRubyHtml,
  parseYasashiiAsahiRss,
  resolveAllowlistedFeedUrl,
  sanitizeArticleStudyPack,
  segmentsToPlainText,
  type ArticleFullContentResponse,
  type ArticleStudyPackResponse,
  type JapaneseNewsFeedResponse,
  type JapaneseNewsItem,
  type NewsContentBlock,
  type NewsSourceId,
} from './src/utils/japaneseNewsFeed';
import {
  READING_ARTICLES_PER_DAY,
  READING_BATCH_LEVELS,
  READING_CYCLE_DAYS,
  READING_CYCLE_MS,
  READING_TARGET_PER_LEVEL,
  analyzeJapaneseReadability,
  classifyArticleLevelHeuristic,
  createBatchIdFromDate,
  isReadingBatchFresh,
  planLevelRebalancing,
  type CuratedReadingArticle,
  type ReadingBatchJlptLevel,
  type ReadingBatchStore,
  type ReadingLevelBatchResponse,
} from './src/utils/readingBatchPlanner';
import { lookupLocalReadingWord } from './src/utils/readingLocalGlossary';

dotenv.config();

function resolveFirebaseProjectId(): string {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: unknown;
      };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Ignore config read failure and fail closed when verifying tokens
  }
  return '';
}

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
const ADMIN_OWNER_EMAIL = (
  process.env.ADMIN_OWNER_EMAIL?.trim() || 'utamaryan1@gmail.com'
).toLowerCase();
const GEMINI_TTS_ENABLED = process.env.ENABLE_GEMINI_TTS?.trim().toLowerCase() === 'true';
const GEMINI_UI_TRANSLATE_ENABLED =
  process.env.ENABLE_GEMINI_UI_TRANSLATE?.trim().toLowerCase() === 'true';

const aiDailyQuota = new AiDailyQuotaManager({
  globalDailyCap: parsePositiveIntEnv('GEMINI_DAILY_GLOBAL_CAP', 300),
  perUserDailyCaps: {
    tryout_explain: parsePositiveIntEnv('GEMINI_DAILY_USER_EXPLAIN_CAP', 15),
    reading_quiz: parsePositiveIntEnv('GEMINI_DAILY_USER_QUIZ_CAP', 10),
    reading_lookup: parsePositiveIntEnv('GEMINI_DAILY_USER_LOOKUP_CAP', 25),
    tts: parsePositiveIntEnv('GEMINI_DAILY_USER_TTS_CAP', 20),
    reading_batch: 15,
  },
});

async function authenticateAiRequest(
  req: Request,
): Promise<VerifiedFirebaseUser | null> {
  const token = extractBearerToken(req.headers.authorization);
  if (!token || !FIREBASE_PROJECT_ID) return null;
  return verifyFirebaseIdToken(token, FIREBASE_PROJECT_ID);
}

function sendAiAuthRequired(res: Response, lang: 'id' | 'en' = 'id'): void {
  res.status(401).json({
    code: 'AUTH_REQUIRED',
    error:
      lang === 'en'
        ? 'Please sign in to your UtamaGo! account to use AI study features (free with daily per-account quota).'
        : 'Masuk ke akun UtamaGo! terlebih dahulu untuk memakai fitur AI (gratis dengan kuota harian per akun).',
  });
}

function sendAiQuotaExceeded(
  res: Response,
  quota: AiQuotaCheckResult,
  lang: 'id' | 'en' = 'id',
): void {
  res.setHeader('Retry-After', String(quota.retryAfterSeconds));
  res.setHeader('X-AI-Quota-Remaining', '0');
  const isGlobal = quota.reason === 'GLOBAL_DAILY_LIMIT';
  res.status(429).json({
    code: 'DAILY_QUOTA_EXCEEDED',
    retryAfterSeconds: quota.retryAfterSeconds,
    error: isGlobal
      ? lang === 'en'
        ? 'Daily shared AI safety quota has been reached for today. It resets automatically at 00:00 UTC.'
        : 'Batas aman kuota AI harian server untuk hari ini sudah tercapai. Kuota akan otomatis direset pukul 07.00 WIB (00:00 UTC).'
      : lang === 'en'
        ? `Your daily AI quota for this feature (${quota.userLimit}/day) has been reached. It resets at 00:00 UTC.`
        : `Kuota harian akunmu untuk fitur AI ini (${quota.userLimit}×/hari) sudah habis. Kuota akan reset otomatis pukul 07.00 WIB (00:00 UTC).`,
  });
}

type TtsVoiceStyle = 'auto' | 'female' | 'male';

const TTS_MAX_TEXT_LENGTH = 260;
const TTS_CACHE_MAX_ENTRIES = 120;
const TTS_CACHE_MAX_BYTES = 16 * 1024 * 1024; // Hard cap 16 MB in container RAM
const RATE_BUCKET_MAX_KEYS = 2_000;
const TTS_RATE_LIMIT_WINDOW_MS = 60_000;
const TTS_RATE_LIMIT_MAX_REQUESTS = 240;
const TTS_SAMPLE_RATE = 24_000;
const TTS_QUOTA_COOLDOWN_MS = 60_000;
const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;

let geminiTtsClient: GoogleGenAI | null = null;
const ttsAudioCache = new Map<string, Buffer>();
let ttsAudioCacheBytes = 0;
const ttsRateLimitBuckets = new Map<string, number[]>();
const ttsModelCooldownUntil = new Map<string, number>();

function pruneRateBucketMap(
  buckets: Map<string, number[]>,
  windowMs: number,
  maxKeys = RATE_BUCKET_MAX_KEYS,
): void {
  const cutoff = Date.now() - windowMs;
  for (const [key, timestamps] of buckets.entries()) {
    const kept = timestamps.filter((t) => t > cutoff);
    if (kept.length === 0) buckets.delete(key);
    else if (kept.length !== timestamps.length) buckets.set(key, kept);
  }
  while (buckets.size > maxKeys) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

type GeminiTextModel = 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
const TEXT_MODEL_DEFAULT_RPM_COOLDOWN_MS = 65_000;
const TEXT_MODEL_DEFAULT_DAILY_COOLDOWN_MS = 30 * 60_000;
const TEXT_MODEL_MAX_COOLDOWN_MS = 6 * 60 * 60_000;
const textModelCooldownUntil = new Map<GeminiTextModel, number>();

function isGeminiQuotaError(err: unknown): boolean {
  if (!err) return false;
  const status = (err as { status?: number }).status;
  if (status === 429) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('"code":429') ||
    msg.includes('"code": 429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('exceeded your current quota')
  );
}

function parseGeminiRetryDelayMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (retryMatch) {
    const secs = Number(retryMatch[1]);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(
        TEXT_MODEL_MAX_COOLDOWN_MS,
        Math.max(TEXT_MODEL_DEFAULT_RPM_COOLDOWN_MS, Math.ceil(secs * 1000)),
      );
    }
  }
  const lower = msg.toLowerCase();
  if (lower.includes('per day') || lower.includes('requestsperday')) {
    return TEXT_MODEL_DEFAULT_DAILY_COOLDOWN_MS;
  }
  return TEXT_MODEL_DEFAULT_RPM_COOLDOWN_MS;
}

function markTextModelQuotaExhausted(model: GeminiTextModel, err: unknown): number {
  const cooldownMs = parseGeminiRetryDelayMs(err);
  const until = Date.now() + cooldownMs;
  const prev = textModelCooldownUntil.get(model) ?? 0;
  textModelCooldownUntil.set(model, Math.max(prev, until));
  return Math.ceil(cooldownMs / 1000);
}

function getAvailableTextModels(preferred: readonly GeminiTextModel[]): GeminiTextModel[] {
  const now = Date.now();
  return preferred.filter((m) => (textModelCooldownUntil.get(m) ?? 0) <= now);
}

function getMinTextCooldownRemainingSeconds(models: readonly GeminiTextModel[]): number {
  const now = Date.now();
  let minMs = TEXT_MODEL_MAX_COOLDOWN_MS;
  for (const m of models) {
    const rem = Math.max(0, (textModelCooldownUntil.get(m) ?? 0) - now);
    if (rem < minMs) minMs = rem;
  }
  return Math.max(10, Math.ceil(minMs / 1000));
}

function getAvailableTtsModels(): string[] {
  const now = Date.now();
  return TTS_MODELS.filter((m) => (ttsModelCooldownUntil.get(m) ?? 0) <= now);
}

function getMinTtsCooldownRemainingSeconds(): number {
  const now = Date.now();
  let minMs = TTS_QUOTA_COOLDOWN_MS;
  for (const m of TTS_MODELS) {
    const rem = Math.max(0, (ttsModelCooldownUntil.get(m) ?? 0) - now);
    if (rem < minMs) minMs = rem;
  }
  return Math.max(5, Math.ceil(minMs / 1000));
}

function getGeminiTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!geminiTtsClient) {
    geminiTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiTtsClient;
}

function getClientIp(req: Request): string {
  const ip = typeof req.ip === 'string' ? req.ip.trim() : '';
  if (ip) return ip;
  return req.socket.remoteAddress || 'unknown';
}

function checkTtsRateLimit(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - TTS_RATE_LIMIT_WINDOW_MS;
  const recent = (ttsRateLimitBuckets.get(ip) ?? []).filter((t) => t > cutoff);
  if (recent.length >= TTS_RATE_LIMIT_MAX_REQUESTS) {
    ttsRateLimitBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  ttsRateLimitBuckets.set(ip, recent);

  if (ttsRateLimitBuckets.size > 500) {
    pruneRateBucketMap(ttsRateLimitBuckets, TTS_RATE_LIMIT_WINDOW_MS);
  }
  return true;
}

function setTtsCacheEntry(cacheKey: string, wavBuffer: Buffer): void {
  if (wavBuffer.length > TTS_CACHE_MAX_BYTES / 2) {
    return;
  }
  const existing = ttsAudioCache.get(cacheKey);
  if (existing) {
    ttsAudioCacheBytes = Math.max(0, ttsAudioCacheBytes - existing.length);
    ttsAudioCache.delete(cacheKey);
  }
  ttsAudioCache.set(cacheKey, wavBuffer);
  ttsAudioCacheBytes += wavBuffer.length;
  while (
    ttsAudioCache.size > TTS_CACHE_MAX_ENTRIES ||
    ttsAudioCacheBytes > TTS_CACHE_MAX_BYTES
  ) {
    const oldest = ttsAudioCache.entries().next().value as
      | [string, Buffer]
      | undefined;
    if (!oldest) break;
    ttsAudioCache.delete(oldest[0]);
    ttsAudioCacheBytes = Math.max(0, ttsAudioCacheBytes - oldest[1].length);
  }
}

function wrapPcm24kMonoToWav(pcmBuffer: Buffer): Buffer {
  const header = Buffer.alloc(44);
  const dataSize = pcmBuffer.length;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(TTS_SAMPLE_RATE, 24);
  header.writeUInt32LE(TTS_SAMPLE_RATE * 2, 28); // Byte rate
  header.writeUInt16LE(2, 32); // Block align
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcmBuffer]);
}

function resolveTtsVoiceConfig(rawStyle: unknown): {
  voiceStyle: TtsVoiceStyle;
  voiceName: 'Charon' | 'Kore';
  styleInstruction: string;
} {
  const voiceStyle: TtsVoiceStyle =
    rawStyle === 'male' || rawStyle === 'female' || rawStyle === 'auto'
      ? rawStyle
      : 'auto';
  const voiceName: 'Charon' | 'Kore' = voiceStyle === 'male' ? 'Charon' : 'Kore';
  const styleInstruction =
    voiceStyle === 'male'
      ? 'Deep, clear, natural adult male standard Tokyo Japanese native speaker for JLPT pronunciation'
      : 'Clear, natural adult female standard Tokyo Japanese native speaker for JLPT pronunciation';
  return { voiceStyle, voiceName, styleInstruction };
}

async function handleJapaneseTts(req: Request, res: Response): Promise<void> {
  if (!GEMINI_TTS_ENABLED) {
    res.status(503).json({
      error:
        'Server Gemini TTS dinonaktifkan untuk menghemat kuota. Gunakan suara bawaan browser.',
    });
    return;
  }

  const user = await authenticateAiRequest(req);
  if (!user) {
    sendAiAuthRequired(res, 'id');
    return;
  }

  const body = req.body as { text?: unknown; voiceStyle?: unknown } | undefined;
  const rawText = typeof body?.text === 'string' ? body.text.trim() : '';

  if (!rawText) {
    res.status(400).json({ error: 'Text is required.' });
    return;
  }
  if (rawText.length > TTS_MAX_TEXT_LENGTH) {
    res.status(400).json({ error: 'Text exceeds maximum length.' });
    return;
  }

  const { voiceName, styleInstruction } = resolveTtsVoiceConfig(body?.voiceStyle);
  const normalizedText = rawText.replace(/\s+/g, ' ').trim();
  const cacheKey = `${voiceName}:${normalizedText}`;

  const cached = ttsAudioCache.get(cacheKey);
  if (cached) {
    ttsAudioCache.delete(cacheKey);
    ttsAudioCache.set(cacheKey, cached);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('X-TTS-Voice', voiceName);
    res.setHeader('X-TTS-Cache', 'HIT');
    res.status(200).send(cached);
    return;
  }

  const clientIp = getClientIp(req);
  if (!checkTtsRateLimit(clientIp)) {
    res.status(429).json({ error: 'Too many TTS requests. Please wait a moment.' });
    return;
  }

  const quota = aiDailyQuota.consume(user.uid, 'tts');
  if (!quota.allowed) {
    sendAiQuotaExceeded(res, quota, 'id');
    return;
  }
  res.setHeader('X-AI-Quota-Remaining', String(quota.userRemaining));

  const ai = getGeminiTtsClient();
  if (!ai) {
    res.status(503).json({ error: 'TTS service is not configured.' });
    return;
  }

  const availableModels = getAvailableTtsModels();
  if (availableModels.length === 0) {
    res.status(429).json({
      error: 'TTS quota temporarily reached.',
      code: 'QUOTA_EXCEEDED',
      retryAfterSeconds: getMinTtsCooldownRemainingSeconds(),
    });
    return;
  }

  let lastErr: unknown = null;
  let sawQuotaError = false;

  for (const modelName of availableModels) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: normalizedText,
                speechMetadata: {
                  style: styleInstruction,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        continue;
      }

      // Unary Gemini 3.8 TTS returns a complete RIFF WAV file (24kHz mono 16-bit).
      const wavBuffer = Buffer.from(base64Audio, 'base64');
      setTtsCacheEntry(cacheKey, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-TTS-Voice', voiceName);
      res.setHeader('X-TTS-Cache', 'MISS');
      res.status(200).send(wavBuffer);
      return;
    } catch (err) {
      lastErr = err;
      if (isGeminiQuotaError(err)) {
        sawQuotaError = true;
        ttsModelCooldownUntil.set(modelName, Date.now() + TTS_QUOTA_COOLDOWN_MS);
        continue;
      }
    }
  }

  if (sawQuotaError && getAvailableTtsModels().length === 0) {
    res.status(429).json({
      error: 'TTS quota temporarily reached.',
      code: 'QUOTA_EXCEEDED',
      retryAfterSeconds: getMinTtsCooldownRemainingSeconds(),
    });
    return;
  }

  console.error(
    '[TTS] Gemini TTS request failed:',
    lastErr instanceof Error ? lastErr.message.slice(0, 200) : 'unknown error',
  );
  res.status(503).json({ error: 'TTS service temporarily unavailable.' });
}

/**
 * Low-latency streaming TTS endpoint using Gemini 3.8 Flash Lite TTS `generateContentStream`.
 * Streams raw headerless 24kHz mono 16-bit LE PCM chunks as soon as Gemini yields them so the
 * browser can start playback in ~250-450ms instead of waiting for the entire WAV clip, while
 * simultaneously populating the shared WAV cache for 0ms replays.
 */
async function handleJapaneseTtsStream(req: Request, res: Response): Promise<void> {
  if (!GEMINI_TTS_ENABLED) {
    res.status(503).json({
      error:
        'Server Gemini TTS dinonaktifkan untuk menghemat kuota. Gunakan suara bawaan browser.',
    });
    return;
  }

  const user = await authenticateAiRequest(req);
  if (!user) {
    sendAiAuthRequired(res, 'id');
    return;
  }

  const body = req.body as { text?: unknown; voiceStyle?: unknown } | undefined;
  const rawText = typeof body?.text === 'string' ? body.text.trim() : '';

  if (!rawText) {
    res.status(400).json({ error: 'Text is required.' });
    return;
  }
  if (rawText.length > TTS_MAX_TEXT_LENGTH) {
    res.status(400).json({ error: 'Text exceeds maximum length.' });
    return;
  }

  const { voiceName, styleInstruction } = resolveTtsVoiceConfig(body?.voiceStyle);
  const normalizedText = rawText.replace(/\s+/g, ' ').trim();
  const cacheKey = `${voiceName}:${normalizedText}`;

  const cached = ttsAudioCache.get(cacheKey);
  if (cached && cached.length > 44) {
    ttsAudioCache.delete(cacheKey);
    ttsAudioCache.set(cacheKey, cached);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-TTS-Sample-Rate', String(TTS_SAMPLE_RATE));
    res.setHeader('X-TTS-Voice', voiceName);
    res.setHeader('X-TTS-Cache', 'HIT');
    res.status(200).send(cached.subarray(44));
    return;
  }

  const clientIp = getClientIp(req);
  if (!checkTtsRateLimit(clientIp)) {
    res.status(429).json({ error: 'Too many TTS requests. Please wait a moment.' });
    return;
  }

  const quota = aiDailyQuota.consume(user.uid, 'tts');
  if (!quota.allowed) {
    sendAiQuotaExceeded(res, quota, 'id');
    return;
  }
  res.setHeader('X-AI-Quota-Remaining', String(quota.userRemaining));

  const ai = getGeminiTtsClient();
  if (!ai) {
    res.status(503).json({ error: 'TTS service is not configured.' });
    return;
  }

  const availableModels = getAvailableTtsModels();
  if (availableModels.length === 0) {
    res.status(429).json({
      error: 'TTS quota temporarily reached.',
      code: 'QUOTA_EXCEEDED',
      retryAfterSeconds: getMinTtsCooldownRemainingSeconds(),
    });
    return;
  }

  let headersSent = false;
  let aborted = false;
  req.on('close', () => {
    aborted = true;
  });

  let lastErr: unknown = null;
  let sawQuotaError = false;

  for (const modelName of availableModels) {
    if (aborted) break;
    try {
      const responseStream = await ai.models.generateContentStream({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: normalizedText,
                speechMetadata: {
                  style: styleInstruction,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const pcmChunks: Buffer[] = [];
      for await (const chunk of responseStream) {
        if (aborted) break;
        const b64 = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!b64) continue;
        const pcmBuf = Buffer.from(b64, 'base64');
        if (pcmBuf.length === 0) continue;

        if (!headersSent) {
          headersSent = true;
          res.status(200);
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-TTS-Sample-Rate', String(TTS_SAMPLE_RATE));
          res.setHeader('X-TTS-Voice', voiceName);
          res.setHeader('X-TTS-Cache', 'MISS');
          res.flushHeaders?.();
        }
        pcmChunks.push(pcmBuf);
        res.write(pcmBuf);
      }

      if (headersSent) {
        if (!aborted && pcmChunks.length > 0) {
          const fullPcm = Buffer.concat(pcmChunks);
          if (fullPcm.length > 0) {
            setTtsCacheEntry(cacheKey, wrapPcm24kMonoToWav(fullPcm));
          }
        }
        res.end();
        return;
      }
    } catch (err) {
      lastErr = err;
      if (headersSent) {
        res.end();
        return;
      }
      if (isGeminiQuotaError(err)) {
        sawQuotaError = true;
        ttsModelCooldownUntil.set(modelName, Date.now() + TTS_QUOTA_COOLDOWN_MS);
        continue;
      }
    }
  }

  if (aborted) return;

  if (sawQuotaError && getAvailableTtsModels().length === 0) {
    res.status(429).json({
      error: 'TTS quota temporarily reached.',
      code: 'QUOTA_EXCEEDED',
      retryAfterSeconds: getMinTtsCooldownRemainingSeconds(),
    });
    return;
  }

  console.error(
    '[TTS-Stream] Gemini streaming TTS failed:',
    lastErr instanceof Error ? lastErr.message.slice(0, 200) : 'unknown error',
  );
  res.status(503).json({ error: 'TTS streaming temporarily unavailable.' });
}

interface TryOutExplanationResult {
  focusTag: string;
  questionMeaning: string;
  whyChosenWrong: string;
  whyCorrectRight: string;
  distractorNotes: string;
  studyTip: string;
}

const EXPLAIN_CACHE_MAX_ENTRIES = 250;
const EXPLAIN_RATE_LIMIT_WINDOW_MS = 60_000;
const EXPLAIN_RATE_LIMIT_MAX_REQUESTS = 45;
const ALLOWED_TRYOUT_PART_IDS = new Set(['moji-bunpou', 'dokkai', 'choukai']);

let geminiExplainClient: GoogleGenAI | null = null;
const explainCache = new Map<string, TryOutExplanationResult>();
const explainRateLimitBuckets = new Map<string, number[]>();

function getGeminiExplainClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!geminiExplainClient) {
    geminiExplainClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiExplainClient;
}

function checkExplainRateLimit(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - EXPLAIN_RATE_LIMIT_WINDOW_MS;
  const recent = (explainRateLimitBuckets.get(ip) ?? []).filter(
    (t) => t > cutoff,
  );
  if (recent.length >= EXPLAIN_RATE_LIMIT_MAX_REQUESTS) {
    explainRateLimitBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  explainRateLimitBuckets.set(ip, recent);

  if (explainRateLimitBuckets.size > 500) {
    pruneRateBucketMap(explainRateLimitBuckets, EXPLAIN_RATE_LIMIT_WINDOW_MS);
  }
  return true;
}

function setExplainCacheEntry(
  cacheKey: string,
  value: TryOutExplanationResult,
): void {
  if (explainCache.has(cacheKey)) {
    explainCache.delete(cacheKey);
  }
  explainCache.set(cacheKey, value);
  if (explainCache.size > EXPLAIN_CACHE_MAX_ENTRIES) {
    const oldestKey = explainCache.keys().next().value;
    if (oldestKey) explainCache.delete(oldestKey);
  }
}

function cleanBoundedText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

const TRYOUT_EXPLAIN_SYSTEM_INSTRUCTION = `Kamu adalah pengajar JLPT (Sensei) berbahasa Indonesia yang teliti, hangat, dan to-the-point untuk aplikasi belajar bahasa Jepang UtamaGo!.
Tugasmu adalah menjelaskan soal Try Out JLPT yang dijawab SALAH oleh peserta dalam bahasa Indonesia yang jelas, akurat, dan mudah dipahami.

Aturan wajib:
1. Jelaskan secara spesifik mengapa pilihan peserta (chosen) SALAH dan mengapa kunci jawaban resmi (correct) BENAR berdasarkan konteks soal Jepang yang diberikan.
2. Sesuaikan penjelasan dengan jenis Mondai:
   - Kanji / Cara Baca (問題1–2): sebutkan cara baca hiragana & arti kata target (yang ditandai [[...]]), lalu jelaskan kesalahan bacaan/kanji pada pilihan peserta (mis. salah dakuon/sokuon/vokal panjang/kanji mirip arti berbeda).
   - Pembentukan kata / Konteks / Sinonim / Penggunaan (問題3–6): jelaskan arti kata target, kolokasi, serta perbedaan nuansa antara pilihan peserta dan kunci benar.
   - Tata Bahasa Kalimat (問題7): jelaskan pola bunpou kunci benar, aturan sambungan (接続), dan alasan pola pilihan peserta tidak cocok secara struktur atau makna.
   - Susunan Kalimat Bintang ★ (問題8): WAJIB tuliskan urutan lengkap kalimat yang benar dari 4 potongan pilihan dan tandai posisi ★ secara jelas agar peserta paham kenapa posisi ★ jatuh pada jawaban kunci.
   - Tata Bahasa Wacana & Dokkai (問題9–14): rujuk langsung ide/kalimat bukti pada wacana (passageContext) yang membenarkan kunci dan menyanggah pilihan peserta.
   - Choukai (聴解): rujuk langsung kalimat/alur keputusan pembicara pada transkrip (transcript) dan jelaskan jebakan (distractor) yang membuat pilihan peserta salah (mis. berubah pikiran, bukan yang diminta pertanyaan, atau syarat tidak terpenuhi).
3. Tulis ringkas, aktif, dan langsung ke inti (2–4 kalimat per field). Jangan pakai pembuka basa-basi ("Tentu saja!", "Pertanyaan bagus!", "Mari kita bahas", "Pada intinya", "Perlu diketahui bahwa"), jangan pakai em dash (—), jangan pakai kalimat pasif bertele-tele atau pola tiga kalimat pendek yang sejajar, tanpa emoji dekoratif, dan tanpa markdown (**tebal**, ### judul, atau backtick). Tetap sertakan kata Jepang penting dan artinya.
4. Hindari penjelasan mengambang seperti "tidak sesuai konteks" tanpa bukti; selalu rujuk kata, pola gramatika, atau kutipan kalimat Jepang spesifik dari soal/wacana/transkrip.
5. Jangan pernah mengarang fakta di luar soal/wacana/transkrip. Jika soal Choukai hanya punya nomor opsi tanpa teks tercetak, rujuk langsung bunyi pilihan 1/2/3/4 di dalam transkrip.
6. Balas HANYA dalam JSON valid sesuai skema yang ditetapkan.`;

const TRYOUT_EXPLAIN_SYSTEM_INSTRUCTION_EN = `You are a thorough, friendly, and concise JLPT teacher (Sensei) for the Japanese learning app UtamaGo!.
Your task is to explain a JLPT Mock Exam question that the learner answered INCORRECTLY in clear, accurate, natural English.

Mandatory rules:
1. Explain specifically why the learner's choice (chosen) is WRONG and why the official answer key (correct) is RIGHT based on the Japanese question context.
2. Match the explanation to the Mondai type:
   - Kanji / Reading (問題1–2): give the hiragana reading & English meaning of the target word (marked [[...]]), then explain the reading/kanji mistake in the learner's choice (e.g., dakuon/sokuon/long vowel error or similar-looking kanji with a different meaning).
   - Word formation / Context / Synonyms / Usage (問題3–6): explain the target word meaning, collocation, and nuance difference between the learner's choice and the official answer.
   - Sentence Grammar (問題7): explain the correct bunpou pattern, connection rules (接続), and why the learner's choice fails grammatically or semantically.
   - Star Sentence Ordering ★ (問題8): MUST write out the complete correct sentence formed by the 4 pieces and clearly mark the ★ position so the learner sees why ★ lands on the official key.
   - Discourse Grammar & Reading / Dokkai (問題9–14): cite the exact supporting sentence/idea from passageContext proving the official key and refuting the learner's choice.
   - Listening / Choukai (聴解): cite the speaker's exact line/decision flow in transcript and explain the distractor trap that made the learner's choice wrong.
3. Write directly in active voice (2–4 sentences per field) with natural sentence variety. Never use filler openers ("Great question!", "Certainly!", "Let's dive in", "Moreover", "Furthermore", "It's worth noting"), never use em dashes (—), never use AI buzzwords (delve, crucial, pivotal, nuanced, utilize, leverage, seamless, tapestry, testament), zero decorative emojis, and zero markdown syntax (**bold**, ### headers, raw backticks), while keeping key Japanese terms with English glosses.
4. Never give vague circular claims ("does not fit the context") without citing the exact Japanese word, grammar rule, or transcript line.
5. Never invent facts outside the question/passage/transcript.
6. Reply ONLY with valid JSON matching the schema.`;

async function handleTryOutExplain(req: Request, res: Response): Promise<void> {
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Data soal tidak valid.' });
    return;
  }

  const lang = body.lang === 'en' ? 'en' : 'id';

  const levelLabel = cleanBoundedText(body.levelLabel, 24) || 'JLPT';
  const examCode = cleanBoundedText(body.examCode, 24);
  const partId = cleanBoundedText(body.partId, 24);
  const mondaiTitle = cleanBoundedText(body.mondaiTitle, 160);
  const mondaiInstruction = cleanBoundedText(body.mondaiInstruction, 500);
  const prompt = cleanBoundedText(body.prompt, 1500);
  const chosen = cleanBoundedText(body.chosen, 8);
  const chosenText = cleanBoundedText(body.chosenText, 400);
  const correct = cleanBoundedText(body.correct, 8);
  const correctText = cleanBoundedText(body.correctText, 400);
  const passageContext = cleanBoundedText(body.passageContext, 5000);
  const transcript = cleanBoundedText(body.transcript, 4500);
  const rawNum = Number(body.questionNumber);
  const questionNumber =
    Number.isFinite(rawNum) && rawNum >= 0 && rawNum <= 250
      ? Math.floor(rawNum)
      : 0;

  if (!ALLOWED_TRYOUT_PART_IDS.has(partId)) {
    res.status(400).json({ error: 'Bagian Try Out tidak valid.' });
    return;
  }
  if (!prompt || !chosen || !correct) {
    res.status(400).json({ error: 'Detail soal, jawabanmu, dan kunci wajib diisi.' });
    return;
  }

  const rawOptions = Array.isArray(body.options) ? body.options : [];
  const options = rawOptions
    .slice(0, 4)
    .map((opt) => cleanBoundedText(opt, 400))
    .filter(Boolean);

  const cacheFingerprint = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: 3,
        lang,
        levelLabel,
        partId,
        mondaiTitle,
        prompt,
        options,
        chosen,
        chosenText,
        correct,
        correctText,
        passageContext,
        transcript,
      }),
    )
    .digest('hex');

  const user = await authenticateAiRequest(req);
  if (!user) {
    sendAiAuthRequired(res, lang);
    return;
  }

  const cached = explainCache.get(cacheFingerprint);
  if (cached) {
    explainCache.delete(cacheFingerprint);
    explainCache.set(cacheFingerprint, cached);
    res.setHeader('X-Explain-Cache', 'HIT');
    res.status(200).json({ explanation: cached });
    return;
  }

  const clientIp = getClientIp(req);
  if (!checkExplainRateLimit(clientIp)) {
    res.status(429).json({
      error:
        'Terlalu banyak permintaan pembahasan dalam waktu singkat. Tunggu sebentar lalu coba lagi.',
    });
    return;
  }

  const ai = getGeminiExplainClient();
  if (!ai) {
    res.status(503).json({
      error: 'Layanan pembahasan otomatis belum tersedia di server.',
    });
    return;
  }

  const quota = aiDailyQuota.consume(user.uid, 'tryout_explain');
  if (!quota.allowed) {
    sendAiQuotaExceeded(res, quota, lang);
    return;
  }
  res.setHeader('X-AI-Quota-Remaining', String(quota.userRemaining));

  const structuredPayload = {
    level: levelLabel,
    examCode,
    part: partId,
    questionNumber,
    mondai: mondaiTitle,
    instruction: mondaiInstruction || undefined,
    prompt,
    allOptions:
      options.length > 0
        ? options.map((text, idx) => `${idx + 1}. ${text}`)
        : undefined,
    userChosenOption: chosenText ? `${chosen} (${chosenText})` : chosen,
    officialCorrectOption: correctText ? `${correct} (${correctText})` : correct,
    passageContext: passageContext || undefined,
    choukaiTranscript: transcript || undefined,
  };

  const explainModels: readonly GeminiTextModel[] = [
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
  ];
  const availableModels = getAvailableTextModels(explainModels);
  if (availableModels.length === 0) {
    res.status(429).json({
      error:
        lang === 'en'
          ? 'Automatic explanation quota is temporarily full. Please try again later.'
          : 'Kuota pembahasan otomatis sementara penuh. Silakan coba beberapa saat lagi.',
      retryAfterSeconds: getMinTextCooldownRemainingSeconds(explainModels),
    });
    return;
  }

  let lastErr: unknown = null;
  let sawQuotaError = false;

  for (const model of availableModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents:
          lang === 'en'
            ? `Analyze this JLPT question and explain in clear English why the learner's chosen option is wrong and why the official key is correct.\n\n<question_data>\n${JSON.stringify(structuredPayload, null, 2)}\n</question_data>`
            : `Analisislah soal JLPT berikut dan jelaskan dalam bahasa Indonesia mengapa jawaban peserta salah serta mengapa kunci jawaban resmi benar.\n\n<question_data>\n${JSON.stringify(structuredPayload, null, 2)}\n</question_data>`,
        config: {
          systemInstruction:
            lang === 'en'
              ? TRYOUT_EXPLAIN_SYSTEM_INSTRUCTION_EN
              : TRYOUT_EXPLAIN_SYSTEM_INSTRUCTION,
          thinkingConfig: {
            thinkingLevel:
              model === 'gemini-3.5-flash-lite'
                ? ThinkingLevel.MINIMAL
                : ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              focusTag: {
                type: Type.STRING,
                description:
                  'Label singkat topik/skill yang diuji (3-5 kata), mis. "Bacaan Kanji (On\'yomi)", "Pola Bunpou N2", "Susunan Kalimat ★", "Pemahaman Wacana", atau "Choukai · Poin Utama".',
              },
              questionMeaning: {
                type: Type.STRING,
                description:
                  'Terjemahan natural atau ringkasan inti kalimat/pertanyaan soal dalam bahasa Indonesia (1-2 kalimat).',
              },
              whyChosenWrong: {
                type: Type.STRING,
                description:
                  'Alasan spesifik mengapa pilihan peserta salah (jelaskan arti/bacaan/sambungan gramatika atau kontradiksi terhadap wacana/transkrip, 2-3 kalimat).',
              },
              whyCorrectRight: {
                type: Type.STRING,
                description:
                  'Alasan spesifik mengapa kunci jawaban resmi benar, sertakan bukti kalimat/urutan ★ lengkap bila relevan (2-4 kalimat).',
              },
              distractorNotes: {
                type: Type.STRING,
                description:
                  'Catatan singkat arti/kesalahan opsi pengecoh lain yang relevan (1-2 kalimat, atau string kosong jika tidak perlu).',
              },
              studyTip: {
                type: Type.STRING,
                description:
                  'Satu tips belajar cepat dan praktis agar tidak terkecoh pada soal JLPT bertipe sama (1-2 kalimat).',
              },
            },
            required: [
              'focusTag',
              'questionMeaning',
              'whyChosenWrong',
              'whyCorrectRight',
              'distractorNotes',
              'studyTip',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        continue;
      }

      const parsed = JSON.parse(rawText) as Partial<TryOutExplanationResult>;
      const explanation: TryOutExplanationResult = sanitizeTryOutExplanation(
        {
          focusTag:
            cleanBoundedText(parsed.focusTag, 80) ||
            (lang === 'en' ? 'JLPT Explanation' : 'Pembahasan JLPT'),
          questionMeaning: cleanBoundedText(parsed.questionMeaning, 600),
          whyChosenWrong: cleanBoundedText(parsed.whyChosenWrong, 1000),
          whyCorrectRight: cleanBoundedText(parsed.whyCorrectRight, 1200),
          distractorNotes: cleanBoundedText(parsed.distractorNotes, 600),
          studyTip: cleanBoundedText(parsed.studyTip, 400),
        },
        lang === 'en' ? 'JLPT Explanation' : 'Pembahasan JLPT',
      );

      if (!explanation.whyChosenWrong || !explanation.whyCorrectRight) {
        continue;
      }

      setExplainCacheEntry(cacheFingerprint, explanation);
      res.setHeader('X-Explain-Cache', 'MISS');
      res.status(200).json({ explanation });
      return;
    } catch (err) {
      lastErr = err;
      if (isGeminiQuotaError(err)) {
        sawQuotaError = true;
        markTextModelQuotaExhausted(model, err);
        continue;
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        break;
      }
    }
  }

  if (sawQuotaError && getAvailableTextModels(explainModels).length === 0) {
    res.status(429).json({
      error:
        lang === 'en'
          ? 'Automatic explanation quota is temporarily full. Please try again later.'
          : 'Kuota pembahasan otomatis sementara penuh. Silakan coba beberapa saat lagi.',
      retryAfterSeconds: getMinTextCooldownRemainingSeconds(explainModels),
    });
    return;
  }

  console.error(
    '[TryOutExplain] Gemini explain request failed:',
    lastErr instanceof Error ? lastErr.message.slice(0, 200) : 'unknown error',
  );
  res.status(503).json({
    error:
      lang === 'en'
        ? 'Automatic explanation service is busy or unavailable. Please try again shortly.'
        : 'Pembahasan otomatis sedang sibuk atau belum dapat dijangkau. Coba beberapa saat lagi.',
  });
}

// =========================================================================
// Full-App Indonesian -> English Batch Translation API (with LRU Cache)
// =========================================================================
const TRANSLATE_CACHE_MAX_ENTRIES = 3_000;
const TRANSLATE_RATE_LIMIT_WINDOW_MS = 60_000;
const TRANSLATE_RATE_LIMIT_MAX_REQUESTS = 120;
const TRANSLATE_MAX_ITEMS = 50;
const TRANSLATE_MAX_ITEM_CHARS = 2_000;
const TRANSLATE_MAX_TOTAL_CHARS = 24_000;

const translateEnCache = new Map<string, string>();
const translateInFlight = new Map<string, Promise<string>>();
const translateRateBuckets = new Map<string, number[]>();

function checkTranslateRateLimit(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - TRANSLATE_RATE_LIMIT_WINDOW_MS;
  const recent = (translateRateBuckets.get(ip) ?? []).filter((t) => t > cutoff);
  if (recent.length >= TRANSLATE_RATE_LIMIT_MAX_REQUESTS) {
    translateRateBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  translateRateBuckets.set(ip, recent);
  if (translateRateBuckets.size > 500) {
    pruneRateBucketMap(translateRateBuckets, TRANSLATE_RATE_LIMIT_WINDOW_MS);
  }
  return true;
}

function setTranslateCacheEntry(src: string, en: string): void {
  if (translateEnCache.has(src)) {
    translateEnCache.delete(src);
  }
  translateEnCache.set(src, en);
  if (translateEnCache.size > TRANSLATE_CACHE_MAX_ENTRIES) {
    const oldest = translateEnCache.keys().next().value;
    if (oldest !== undefined) translateEnCache.delete(oldest);
  }
}

const TRANSLATE_BATCH_SYSTEM_INSTRUCTION = `You are a fast, precise Indonesian-to-English translator for the JLPT Japanese learning web app UtamaGo!.
You receive a JSON array of strings from UI labels, Anki vocabulary definitions, example sentence translations, Bunpou grammar notes, FAQ answers, or Challenge Arena prompts.

Strict rules:
1. Return a JSON object {"translations": [...]} with the EXACT SAME number of elements and in the EXACT SAME order as the input array.
2. Translate ALL Indonesian words and sentences into crisp, natural, concise English appropriate for a modern language-learning app.
3. NEVER translate Japanese text (Kanji, Hiragana, Katakana, Furigana, Japanese example sentences). Keep every Japanese character 100% verbatim!
4. Keep JLPT & app terms intact: UtamaGo!, JLPT, N5, N4, N3, N2, N1, Anki, Bunpou, Choukai, Dokkai, Moji, Goi, Mondai, Kanji, Hiragana, Katakana, Romaji, On'yomi, Kun'yomi, SRS, XP.
5. Keep proper names (Ryan, Annisa), @usernames, emails, URLs, numbers, emojis, and formatting intact.
6. If an entry contains BOTH Japanese and Indonesian (e.g. "かばん　Tas (tas jinjing)"), keep the Japanese part verbatim and translate only the Indonesian part ("かばん　Bag (handbag)").
7. If an entry is already clean English or contains no Indonesian words, return it unchanged.`;

async function translateSingleViaGtxServer(text: string): Promise<string | null> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=id&tl=en&dt=t&q=${encodeURIComponent(text)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload) || !Array.isArray(payload[0])) return null;
    let combined = '';
    for (const seg of payload[0] as unknown[]) {
      if (Array.isArray(seg) && typeof seg[0] === 'string') {
        combined += seg[0];
      }
    }
    return combined.trim() || null;
  } catch {
    return null;
  }
}

async function translateTextsViaGtxServer(texts: string[]): Promise<string[] | null> {
  if (texts.length === 0) return [];
  const out = new Array<string>(texts.length);

  // Batch single-line strings in groups separated by newline for speed
  const singleIndices: number[] = [];
  const singleTexts: string[] = [];
  const multiIndices: number[] = [];
  for (let i = 0; i < texts.length; i += 1) {
    if (texts[i].includes('\n') || texts[i].length > 300) {
      multiIndices.push(i);
    } else {
      singleIndices.push(i);
      singleTexts.push(texts[i]);
    }
  }

  let succeeded = 0;
  if (singleTexts.length > 0) {
    const joined = singleTexts.join('\n');
    const joinedEn = await translateSingleViaGtxServer(joined);
    const lines = joinedEn ? joinedEn.split(/\r?\n/).map((l) => l.trim()) : null;
    if (lines && lines.length === singleTexts.length && lines.every((l) => l.length > 0)) {
      for (let k = 0; k < singleIndices.length; k += 1) {
        out[singleIndices[k]] = lines[k];
        succeeded += 1;
      }
    } else {
      for (const idx of singleIndices) {
        multiIndices.push(idx);
      }
    }
  }

  // Translate remaining items with bounded concurrency (4)
  let ptr = 0;
  const worker = async () => {
    while (ptr < multiIndices.length) {
      const idx = multiIndices[ptr];
      ptr += 1;
      const en = await translateSingleViaGtxServer(texts[idx]);
      if (en) {
        out[idx] = en;
        succeeded += 1;
      } else {
        out[idx] = texts[idx];
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, multiIndices.length) }, () => worker()));

  return succeeded > 0 ? out : null;
}

async function handleTranslateBatch(req: Request, res: Response): Promise<void> {
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Invalid translation payload.' });
    return;
  }

  const rawTexts = body.texts;
  if (!Array.isArray(rawTexts) || rawTexts.length === 0) {
    res.status(400).json({ error: 'texts must be a non-empty array.' });
    return;
  }
  if (rawTexts.length > TRANSLATE_MAX_ITEMS) {
    res.status(400).json({ error: `Maximum ${TRANSLATE_MAX_ITEMS} items per batch.` });
    return;
  }

  const normalizedTexts: string[] = [];
  let totalChars = 0;
  for (const item of rawTexts) {
    if (typeof item !== 'string') {
      res.status(400).json({ error: 'Every item in texts must be a string.' });
      return;
    }
    const cleaned = item.trim().slice(0, TRANSLATE_MAX_ITEM_CHARS);
    totalChars += cleaned.length;
    if (totalChars > TRANSLATE_MAX_TOTAL_CHARS) {
      res.status(400).json({ error: 'Batch text size limit exceeded.' });
      return;
    }
    normalizedTexts.push(cleaned);
  }

  const results: Array<string | null> = normalizedTexts.map((src) => {
    if (!src) return '';
    const hit = translateEnCache.get(src);
    if (hit !== undefined) {
      translateEnCache.delete(src);
      translateEnCache.set(src, hit);
      return hit;
    }
    return null;
  });

  // Group missing items by unique source string and join any in-flight translations
  const missingByText = new Map<string, number[]>();
  const awaitedInFlight = new Map<string, Promise<string>>();
  for (let i = 0; i < normalizedTexts.length; i += 1) {
    if (results[i] === null) {
      const src = normalizedTexts[i];
      const existingList = missingByText.get(src);
      if (existingList) {
        existingList.push(i);
      } else {
        missingByText.set(src, [i]);
        const inflight = translateInFlight.get(src);
        if (inflight) {
          awaitedInFlight.set(src, inflight);
        }
      }
    }
  }

  const missingTexts: string[] = [];
  for (const src of missingByText.keys()) {
    if (!awaitedInFlight.has(src)) {
      missingTexts.push(src);
    }
  }

  if (missingTexts.length === 0 && awaitedInFlight.size === 0) {
    res.setHeader('X-Translate-Cache', 'HIT');
    res.status(200).json({ translations: results });
    return;
  }

  const clientIp = getClientIp(req);
  if (missingTexts.length > 0 && !checkTranslateRateLimit(clientIp)) {
    res.status(429).json({ error: 'Translation rate limit exceeded. Please retry shortly.' });
    return;
  }

  const resolvers = new Map<string, (value: string) => void>();
  for (const src of missingTexts) {
    const promise = new Promise<string>((resolve) => {
      resolvers.set(src, resolve);
    });
    translateInFlight.set(src, promise);
  }

  let translatedList: string[] | null = null;
  let usedFallback = false;

  try {
    if (missingTexts.length > 0) {
      // Save Gemini API quota/cost: UI translation defaults to zero-cost GTX unless explicitly opted in + authenticated
      const authedUser = GEMINI_UI_TRANSLATE_ENABLED
        ? await authenticateAiRequest(req)
        : null;
      const ai =
        GEMINI_UI_TRANSLATE_ENABLED && authedUser
          ? getGeminiExplainClient()
          : null;
      const availableTranslateModels = ai
        ? getAvailableTextModels(['gemini-3.5-flash-lite'])
        : [];

      if (
        ai &&
        authedUser &&
        availableTranslateModels.length > 0 &&
        aiDailyQuota.consume(authedUser.uid, 'reading_lookup').allowed
      ) {
        const model = availableTranslateModels[0];
        const promptContent = `Translate each Indonesian string in this JSON array to English following all rules:\n${JSON.stringify(missingTexts)}`;
        const schemaConfig = {
          systemInstruction: TRANSLATE_BATCH_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['translations'],
          },
        };
        try {
          const response = await ai.models.generateContent({
            model,
            contents: promptContent,
            config: {
              ...schemaConfig,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            },
          });
          const parsed = JSON.parse((response.text ?? '').trim()) as { translations?: unknown };
          if (Array.isArray(parsed.translations) && parsed.translations.length === missingTexts.length) {
            translatedList = parsed.translations.map((c, j) =>
              typeof c === 'string' && c.trim().length > 0 ? c.trim() : missingTexts[j],
            );
          }
        } catch (err) {
          if (isGeminiQuotaError(err)) {
            const cooldownSec = markTextModelQuotaExhausted(model, err);
            console.info(
              `[TranslateBatch] ${model} quota reached; pausing Gemini translation for ${cooldownSec}s and using server GTX.`,
            );
          } else {
            console.info('[TranslateBatch] Gemini unavailable; using server GTX fallback.');
          }
        }
      }

      if (!translatedList) {
        translatedList = await translateTextsViaGtxServer(missingTexts);
      }

      if (!translatedList) {
        usedFallback = true;
      }

      for (let j = 0; j < missingTexts.length; j += 1) {
        const src = missingTexts[j];
        const candidate = translatedList?.[j];
        const en =
          typeof candidate === 'string' && candidate.trim().length > 0
            ? candidate.trim().slice(0, TRANSLATE_MAX_ITEM_CHARS + 400)
            : src;
        if (!usedFallback) {
          setTranslateCacheEntry(src, en);
        }
        const indices = missingByText.get(src) ?? [];
        for (const idx of indices) {
          results[idx] = en;
        }
        resolvers.get(src)?.(en);
        translateInFlight.delete(src);
      }
    }
  } finally {
    // Ensure no waiting requests hang even if an unexpected error occurred
    for (const src of missingTexts) {
      if (translateInFlight.has(src)) {
        resolvers.get(src)?.(src);
        translateInFlight.delete(src);
      }
    }
  }

  if (awaitedInFlight.size > 0) {
    const resolvedEntries = await Promise.all(
      Array.from(awaitedInFlight.entries()).map(async ([src, p]) => [src, await p] as const),
    );
    for (const [src, en] of resolvedEntries) {
      const indices = missingByText.get(src) ?? [];
      for (const idx of indices) {
        results[idx] = en;
      }
    }
  }

  if (usedFallback) {
    const fallbackOut = normalizedTexts.map((src, i) => results[i] ?? src);
    res.setHeader('X-Translate-Cache', 'BYPASS');
    res.status(200).json({ translations: fallbackOut, fallback: true });
    return;
  }

  res.setHeader('X-Translate-Cache', missingTexts.length === 0 ? 'HIT' : 'MISS');
  res.status(200).json({ translations: results });
}

interface DriveAudioAssetMeta {
  mimeType: string;
  fileName: string;
}

// Allowlisted official JLPT Choukai audio files hosted on Google Drive
const ALLOWED_DRIVE_AUDIO: Record<string, DriveAudioAssetMeta> = {
  // JLPT N2 (2010.07 - 2018.12)
  '1BijZlQrAGGx08Uuo0x49xLTQ63pzWE10': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2010_07_Choukai.mp3',
  },
  '1UEsUFDoJdGY8oX4eQfWqByaRb78Mm2ee': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2010_12_Choukai.mp3',
  },
  '17mCy0CaTGTS8s9mvfSFyJNfSP3doSPDP': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2011_07_Choukai.mp3',
  },
  '1kn8VnS_zvXdmpHWqww1YiU9bOFkdjc92': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2011_12_Choukai.mp3',
  },
  '1Le-Gd5r0g90jBXBVlVyF5m3BXwtQKDvC': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2012_07_Choukai.mp3',
  },
  '1BHvKVgeVPC-BNM_wuXiocYcmhZHFlK40': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2012_12_Choukai.mp3',
  },
  '1ao2afARgAExKJ-J9fMGqKvF3TFkPKw5H': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2013_07_Choukai.mp3',
  },
  '1Kv-yRdC2_4nU3n40gXtj8kLLa-5U6pOz': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2013_12_Choukai.mp3',
  },
  '1lL625WsBGMnjUeCO_B0sYPsx6VggRsZ_': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2014_07_Choukai.mp3',
  },
  '1qmLFyWy8ViferPZGmp0JpYH8NnLesgmR': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2014_12_Choukai.mp3',
  },
  '1yiA_Mq1TNapFgVB-myFrdXSNZWhUJUY_': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2015_07_Choukai.mp3',
  },
  '1bK2Xf2-6fFzO_9zdxWihJndiDbtWrLo2': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2015_12_Choukai.mp3',
  },
  '11iDebYEputE9JC_S7F9Tm_qSH6w14ky7': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2016_07_Choukai.mp3',
  },
  '1M9hANkTMe_HQDG2a0T6ebkHEE5D5dJgg': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2016_12_Choukai.mp3',
  },
  '1YjRhfuuUyx-Ri0zkZfPhoh51G7_Lhi7u': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2017_07_Choukai.mp3',
  },
  '14pIase7lYswPr4juFyJXOUZq6FwsHI-T': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2017_12_Choukai.mp3',
  },
  '1R1KCOqFFSw4nLfTQZAYzUSv7YiH6wIFH': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2018_07_Choukai.mp3',
  },
  '17qRZ8B8RXHo-tDhs9-O3vR3gYEs3Q4fH': {
    mimeType: 'audio/mpeg',
    fileName: 'JLPT_N2_2018_12_Choukai.mp3',
  },
  // JLPT N1 (2010.07 - 2018.12)
  '1C-e2n7BKlxMzYCp1NqfkxAfmOiqiz3z-': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2010_07_Choukai.m4a',
  },
  '1SFmPy5MFYFLDqrhRcgYKSTvTpHbwZQej': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2010_12_Choukai.m4a',
  },
  '12MDcEEtE0DyglEBKRR2gvPR-wG_w_U1k': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2011_07_Choukai.m4a',
  },
  '14PARWoCCw9wZZSlPjaviuceE8QpdQNxz': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2011_12_Choukai.m4a',
  },
  '1IOFbCAWLZnLn7D-PtJNJuzWCISmwkbGT': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2012_07_Choukai.m4a',
  },
  '1rXWQg1jHfSrTffLcidq8mZh-dy40v2QS': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2012_12_Choukai.m4a',
  },
  '1pLHBXNmF_jcwTAbs1BSni-62O0Cts4Xg': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2013_07_Choukai.m4a',
  },
  '1X-P496yHiBixcAcqbXMnIVt9J2LWDqwJ': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2013_12_Choukai.m4a',
  },
  '1oa-KDlxobIVa5XCq-rgLcpPcdkquAWvi': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2014_07_Choukai.m4a',
  },
  '1Kp7cijguVaf-HuyGdZ539mY0OBTEBodI': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2014_12_Choukai.m4a',
  },
  '1jSFlXwkH8t2sTiTCCc2Oe9nKq3UXmwPU': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2015_07_Choukai.m4a',
  },
  '14gz-OC_aYPH6iPVAScoFNM8f-68HzBKB': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2015_12_Choukai.m4a',
  },
  '1TYo9GSUq5ONE98dYzrvaY13ljqGwbQCt': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2016_07_Choukai.m4a',
  },
  '1_W0yIUn0CLx6ppNJIhRLnp9CmwEIa4Tj': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2016_12_Choukai.m4a',
  },
  '1xAVxWamYNm0dLfreSYaYc5ggpWiQkKkI': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2017_07_Choukai.m4a',
  },
  '1UEjGjKW532lioJYH_s4v1O-DUu6pb5q1': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2017_12_Choukai.m4a',
  },
  '1j4qkXniIaurqjB6AiKV_Y89_NcEuiKYV': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2018_07_Choukai.m4a',
  },
  '19jDX4zRZCr1u4MVkM_eNJLrjekdQsKWB': {
    mimeType: 'audio/mp4',
    fileName: 'JLPT_N1_2018_12_Choukai.m4a',
  },
};

function buildDriveDownloadUrl(fileId: string): string {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
}

// Official JLPT N3, N2, and N1 Choukai audio tracks hosted on Catbox.moe (51 files total:
// 15 N3 MP3 + 18 N2 MP3 + 18 N1 M4A). Hardcoded allowlist prevents SSRF and guarantees all
// files receive monthly access so Catbox's 2-year inactivity expiration never removes any audio.
const CATBOX_CHOUKAI_AUDIO: ReadonlyArray<{
  level: 'N3' | 'N2' | 'N1';
  examCode: string;
  fileName: string;
  url: string;
}> = [
  // JLPT N3 (2010.07 - 2018.07, 15 files)
  { level: 'N3', examCode: '2010.07', fileName: '2010年7月N3.mp3', url: 'https://files.catbox.moe/hpkzbw.mp3' },
  { level: 'N3', examCode: '2011.07', fileName: '2011年7月N3.mp3', url: 'https://files.catbox.moe/d6lbqh.mp3' },
  { level: 'N3', examCode: '2011.12', fileName: '2011年12月N3.mp3', url: 'https://files.catbox.moe/zhstka.mp3' },
  { level: 'N3', examCode: '2012.07', fileName: '2012年7月N3.mp3', url: 'https://files.catbox.moe/2atz7d.mp3' },
  { level: 'N3', examCode: '2012.12', fileName: '2012年12月N3.mp3', url: 'https://files.catbox.moe/74mi06.mp3' },
  { level: 'N3', examCode: '2013.07', fileName: '2013年7月N3.mp3', url: 'https://files.catbox.moe/qwu6ii.mp3' },
  { level: 'N3', examCode: '2013.12', fileName: '2013年12月N3.mp3', url: 'https://files.catbox.moe/1uszlx.mp3' },
  { level: 'N3', examCode: '2014.07', fileName: '2014年7月N3.mp3', url: 'https://files.catbox.moe/olokg6.mp3' },
  { level: 'N3', examCode: '2014.12', fileName: '2014年12月N3.mp3', url: 'https://files.catbox.moe/c8ip5f.mp3' },
  { level: 'N3', examCode: '2015.12', fileName: '2015年12月N3.mp3', url: 'https://files.catbox.moe/hzcpma.mp3' },
  { level: 'N3', examCode: '2016.07', fileName: '2016年7月N3.mp3', url: 'https://files.catbox.moe/y21tzz.mp3' },
  { level: 'N3', examCode: '2016.12', fileName: '2016年12月N3.mp3', url: 'https://files.catbox.moe/79fueb.mp3' },
  { level: 'N3', examCode: '2017.07', fileName: '2017年7月N3.mp3', url: 'https://files.catbox.moe/05sss5.mp3' },
  { level: 'N3', examCode: '2017.12', fileName: '2017年12月N3.mp3', url: 'https://files.catbox.moe/xo65sa.mp3' },
  { level: 'N3', examCode: '2018.07', fileName: '2018年7月N3.mp3', url: 'https://files.catbox.moe/jgc3zf.mp3' },
  // JLPT N2 (2010.07 - 2018.12, 18 files)
  { level: 'N2', examCode: '2010.07', fileName: '2010年7月N2.mp3', url: 'https://files.catbox.moe/9xbz7l.mp3' },
  { level: 'N2', examCode: '2010.12', fileName: '2010年12月N2.mp3', url: 'https://files.catbox.moe/asvevt.mp3' },
  { level: 'N2', examCode: '2011.07', fileName: '2011年7月N2.mp3', url: 'https://files.catbox.moe/jenpw0.mp3' },
  { level: 'N2', examCode: '2011.12', fileName: '2011年12月N2.mp3', url: 'https://files.catbox.moe/3pnhbw.mp3' },
  { level: 'N2', examCode: '2012.07', fileName: '2012年7月N2.mp3', url: 'https://files.catbox.moe/mrwty8.mp3' },
  { level: 'N2', examCode: '2012.12', fileName: '2012年12月N2.mp3', url: 'https://files.catbox.moe/vo21e8.mp3' },
  { level: 'N2', examCode: '2013.07', fileName: '2013年7月N2.mp3', url: 'https://files.catbox.moe/ry6rwd.mp3' },
  { level: 'N2', examCode: '2013.12', fileName: '2013年12月N2.mp3', url: 'https://files.catbox.moe/8pmmgd.mp3' },
  { level: 'N2', examCode: '2014.07', fileName: '2014年7月N2.mp3', url: 'https://files.catbox.moe/xvu6e9.mp3' },
  { level: 'N2', examCode: '2014.12', fileName: '2014年12月N2.mp3', url: 'https://files.catbox.moe/esi007.mp3' },
  { level: 'N2', examCode: '2015.07', fileName: '2015年7月N2.mp3', url: 'https://files.catbox.moe/kmeji2.mp3' },
  { level: 'N2', examCode: '2015.12', fileName: '2015年12月N2.mp3', url: 'https://files.catbox.moe/aq12c6.mp3' },
  { level: 'N2', examCode: '2016.07', fileName: '2016年7月N2.mp3', url: 'https://files.catbox.moe/07shiy.mp3' },
  { level: 'N2', examCode: '2016.12', fileName: '2016年12月N2.mp3', url: 'https://files.catbox.moe/rkpxrk.mp3' },
  { level: 'N2', examCode: '2017.07', fileName: '2017年7月N2.mp3', url: 'https://files.catbox.moe/oh7lfi.mp3' },
  { level: 'N2', examCode: '2017.12', fileName: '2017年12月N2.mp3', url: 'https://files.catbox.moe/odph8a.mp3' },
  { level: 'N2', examCode: '2018.07', fileName: '2018年7月N2.mp3', url: 'https://files.catbox.moe/iw65xx.mp3' },
  { level: 'N2', examCode: '2018.12', fileName: '2018年12月N2.mp3', url: 'https://files.catbox.moe/n1uprt.mp3' },
  // JLPT N1 (2010.07 - 2018.12, 18 files on Catbox)
  { level: 'N1', examCode: '2010.07', fileName: '2010年07月N1.m4a', url: 'https://files.catbox.moe/kssn7r.m4a' },
  { level: 'N1', examCode: '2010.12', fileName: '2010年12月N1.m4a', url: 'https://files.catbox.moe/yha7n7.m4a' },
  { level: 'N1', examCode: '2011.07', fileName: '2011年07月N1.m4a', url: 'https://files.catbox.moe/z0wq68.m4a' },
  { level: 'N1', examCode: '2011.12', fileName: '2011年12月N1.m4a', url: 'https://files.catbox.moe/hqktxl.m4a' },
  { level: 'N1', examCode: '2012.07', fileName: '2012年07月N1.m4a', url: 'https://files.catbox.moe/i5r5im.m4a' },
  { level: 'N1', examCode: '2012.12', fileName: '2012年12月N1.m4a', url: 'https://files.catbox.moe/10cffh.m4a' },
  { level: 'N1', examCode: '2013.07', fileName: '2013年07月N1.m4a', url: 'https://files.catbox.moe/gugw3n.m4a' },
  { level: 'N1', examCode: '2013.12', fileName: '2013年12月N1.m4a', url: 'https://files.catbox.moe/fonv77.m4a' },
  { level: 'N1', examCode: '2014.07', fileName: '2014年07月N1.m4a', url: 'https://files.catbox.moe/qlpjp1.m4a' },
  { level: 'N1', examCode: '2014.12', fileName: '2014年12月N1.m4a', url: 'https://files.catbox.moe/u6j4mv.m4a' },
  { level: 'N1', examCode: '2015.07', fileName: '2015年07月N1.m4a', url: 'https://files.catbox.moe/v9m3tc.m4a' },
  { level: 'N1', examCode: '2015.12', fileName: '2015年12月N1.m4a', url: 'https://files.catbox.moe/8o3176.m4a' },
  { level: 'N1', examCode: '2016.07', fileName: '2016年07月N1.m4a', url: 'https://files.catbox.moe/xdqxf9.m4a' },
  { level: 'N1', examCode: '2016.12', fileName: '2016年12月N1.m4a', url: 'https://files.catbox.moe/eftt4e.m4a' },
  { level: 'N1', examCode: '2017.07', fileName: '2017年07月N1.m4a', url: 'https://files.catbox.moe/1vhrdb.m4a' },
  { level: 'N1', examCode: '2017.12', fileName: '2017年12月N1.m4a', url: 'https://files.catbox.moe/afjymx.m4a' },
  { level: 'N1', examCode: '2018.07', fileName: '2018年07月N1.m4a', url: 'https://files.catbox.moe/9vlon0.m4a' },
  { level: 'N1', examCode: '2018.12', fileName: '2018年12月N1.m4a', url: 'https://files.catbox.moe/n2mwx5.m4a' },
];

// Touch every Catbox audio once every 25 days (< 1 month) via lightweight 64-byte Range GET
// to register genuine download activity and prevent 2-year inactivity deletion.
const CATBOX_KEEPALIVE_INTERVAL_MS = 25 * 24 * 60 * 60 * 1000;
const CATBOX_KEEPALIVE_CHECK_MS = 24 * 60 * 60 * 1000;
const CATBOX_KEEPALIVE_STATE_PATH = path.join(
  os.tmpdir(),
  'utamago-catbox-keepalive.json',
);

interface CatboxKeepAliveState {
  lastRunAt: number;
  nextDueAt: number;
  totalFiles: number;
  touchedCount: number;
  failedCount: number;
}

let activeCatboxKeepAlive: Promise<CatboxKeepAliveState> | null = null;

function readCatboxKeepAliveState(): CatboxKeepAliveState {
  try {
    if (fs.existsSync(CATBOX_KEEPALIVE_STATE_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(CATBOX_KEEPALIVE_STATE_PATH, 'utf8'),
      ) as Partial<CatboxKeepAliveState>;
      const lastRunAt =
        typeof parsed.lastRunAt === 'number' && Number.isFinite(parsed.lastRunAt)
          ? parsed.lastRunAt
          : 0;
      return {
        lastRunAt,
        nextDueAt:
          lastRunAt > 0 ? lastRunAt + CATBOX_KEEPALIVE_INTERVAL_MS : 0,
        totalFiles: CATBOX_CHOUKAI_AUDIO.length,
        touchedCount:
          typeof parsed.touchedCount === 'number' ? parsed.touchedCount : 0,
        failedCount:
          typeof parsed.failedCount === 'number' ? parsed.failedCount : 0,
      };
    }
  } catch {
    // Ignore corrupt state file and re-initialize
  }
  return {
    lastRunAt: 0,
    nextDueAt: 0,
    totalFiles: CATBOX_CHOUKAI_AUDIO.length,
    touchedCount: 0,
    failedCount: 0,
  };
}

function writeCatboxKeepAliveState(state: CatboxKeepAliveState): void {
  try {
    fs.writeFileSync(
      CATBOX_KEEPALIVE_STATE_PATH,
      JSON.stringify(state),
      'utf8',
    );
  } catch {
    // Ignore tmpfs write errors
  }
}

async function touchSingleCatboxAudio(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'audio/mpeg,audio/mp4,audio/*;q=0.9,*/*;q=0.8',
        Range: 'bytes=0-63',
      },
      redirect: 'follow',
      signal: controller.signal,
    });
    if (!res.ok && res.status !== 206) {
      return false;
    }
    // Drain the 64-byte slice so the request completes cleanly on upstream nginx
    await res.arrayBuffer();
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function runCatboxKeepAliveIfDue(force = false): {
  triggered: boolean;
  state: CatboxKeepAliveState;
  promise: Promise<CatboxKeepAliveState>;
} {
  const current = readCatboxKeepAliveState();
  const now = Date.now();
  const isDue =
    current.lastRunAt === 0 ||
    now - current.lastRunAt >= CATBOX_KEEPALIVE_INTERVAL_MS;
  const allowForce = force && now - current.lastRunAt >= 60 * 1000;

  if (activeCatboxKeepAlive) {
    return { triggered: false, state: current, promise: activeCatboxKeepAlive };
  }

  if (!isDue && !allowForce) {
    return {
      triggered: false,
      state: current,
      promise: Promise.resolve(current),
    };
  }

  const job = (async (): Promise<CatboxKeepAliveState> => {
    let touchedCount = 0;
    let failedCount = 0;
    for (const item of CATBOX_CHOUKAI_AUDIO) {
      const ok = await touchSingleCatboxAudio(item.url);
      if (ok) touchedCount += 1;
      else failedCount += 1;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    const completedAt = Date.now();
    const nextState: CatboxKeepAliveState = {
      lastRunAt: completedAt,
      nextDueAt: completedAt + CATBOX_KEEPALIVE_INTERVAL_MS,
      totalFiles: CATBOX_CHOUKAI_AUDIO.length,
      touchedCount,
      failedCount,
    };
    writeCatboxKeepAliveState(nextState);
    return nextState;
  })().finally(() => {
    activeCatboxKeepAlive = null;
  });

  activeCatboxKeepAlive = job;
  return { triggered: true, state: current, promise: job };
}

// Local disk cache for Google Drive fallback Choukai audio files (N1)
const AUDIO_CACHE_DIR = path.join(os.tmpdir(), 'utamago-audio-cache');
const AUDIO_CACHE_MAX_BYTES = 90 * 1024 * 1024; // Keep cache <= 90 MB (safe for Cloud Run tmpfs RAM)
// Cap every HTTP 206 chunk to 1 MB so 40-48 MB Choukai MP3s stay far below Cloud Run's 32 MB cap
// and respond rapidly over mobile & reverse-proxy connections.
const MAX_RANGE_CHUNK_BYTES = 1024 * 1024;
const STATIC_AUDIO_LAST_MODIFIED = 'Mon, 01 Jan 2024 00:00:00 GMT';

interface ActiveAudioDownload {
  fileId: string;
  tmpPath: string;
  finalPath: string;
  totalBytes: number | null;
  downloadedBytes: number;
  promise: Promise<void>;
}

const activeAudioDownloads = new Map<string, ActiveAudioDownload>();
const audioCacheLastAccess = new Map<string, number>();
const resolvedDriveUrlCache = new Map<
  string,
  { url: string; expiresAt: number }
>();

function ensureAudioCacheDir() {
  try {
    fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
  } catch {
    // Ignore directory creation race
  }
}

function getAudioCachePath(fileId: string): string {
  const safeId = fileId.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(AUDIO_CACHE_DIR, `${safeId}.audio`);
}

function recordAudioCacheAccess(filePath: string) {
  audioCacheLastAccess.set(filePath, Date.now());
}

function pruneAudioCacheIfNeeded(keepFilePath?: string) {
  try {
    ensureAudioCacheDir();
    const entries = fs
      .readdirSync(AUDIO_CACHE_DIR)
      .filter((name) => name.endsWith('.audio'))
      .map((name) => {
        const fullPath = path.join(AUDIO_CACHE_DIR, name);
        const stat = fs.statSync(fullPath);
        const lastUsed = audioCacheLastAccess.get(fullPath) ?? stat.mtimeMs;
        return { fullPath, size: stat.size, lastUsed };
      })
      .sort((a, b) => a.lastUsed - b.lastUsed);

    let totalSize = entries.reduce((sum, e) => sum + e.size, 0);
    for (const entry of entries) {
      if (totalSize <= AUDIO_CACHE_MAX_BYTES) break;
      if (keepFilePath && entry.fullPath === keepFilePath) continue;
      try {
        fs.unlinkSync(entry.fullPath);
        audioCacheLastAccess.delete(entry.fullPath);
        totalSize -= entry.size;
      } catch {
        // Ignore eviction errors
      }
    }
  } catch {
    // Ignore cache pruning errors
  }
}

function ensureDriveAudioCached(
  fileId: string,
  meta: DriveAudioAssetMeta,
): ActiveAudioDownload | null {
  ensureAudioCacheDir();
  const finalPath = getAudioCachePath(fileId);
  if (fs.existsSync(finalPath)) {
    recordAudioCacheAccess(finalPath);
    return null;
  }

  const existing = activeAudioDownloads.get(fileId);
  if (existing) return existing;

  const tmpPath = `${finalPath}.${process.pid}.${Date.now()}.tmp`;
  const task: ActiveAudioDownload = {
    fileId,
    tmpPath,
    finalPath,
    totalBytes: null,
    downloadedBytes: 0,
    promise: Promise.resolve(),
  };

  task.promise = (async () => {
    try {
      const upstream = await fetch(buildDriveDownloadUrl(fileId), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: `${meta.mimeType},audio/*,*/*;q=0.9`,
        },
        redirect: 'follow',
      });

      if (!upstream.ok || !upstream.body) {
        throw new Error(`Upstream status ${upstream.status}`);
      }
      const upstreamType = upstream.headers.get('content-type') ?? '';
      if (upstreamType.includes('text/html')) {
        throw new Error('Upstream returned HTML instead of audio');
      }

      if (upstream.url && upstream.url.startsWith('https://')) {
        resolvedDriveUrlCache.set(fileId, {
          url: upstream.url,
          expiresAt: Date.now() + 15 * 60 * 1000,
        });
      }

      const lenHeader = upstream.headers.get('content-length');
      const parsedLen = lenHeader ? Number.parseInt(lenHeader, 10) : Number.NaN;
      if (Number.isFinite(parsedLen) && parsedLen > 0) {
        task.totalBytes = parsedLen;
      }

      const writer = fs.createWriteStream(tmpPath);
      const reader = (
        upstream.body as unknown as WebReadableStream<Uint8Array>
      ).getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            if (!writer.write(value)) {
              await new Promise<void>((resolve) => writer.once('drain', resolve));
            }
            task.downloadedBytes += value.byteLength;
          }
        }
      } finally {
        reader.releaseLock();
      }

      await new Promise<void>((resolve, reject) => {
        writer.end(() => resolve());
        writer.on('error', reject);
      });

      if (task.totalBytes !== null && task.downloadedBytes < task.totalBytes) {
        throw new Error('Incomplete audio download');
      }

      fs.renameSync(tmpPath, finalPath);
      pruneAudioCacheIfNeeded(finalPath);
    } catch {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup errors
      }
    } finally {
      activeAudioDownloads.delete(fileId);
    }
  })();

  activeAudioDownloads.set(fileId, task);
  return task;
}

// Synthesize an uncompressed 8-bit 8kHz mono RIFF WAV buffer on the fly per byte range
// so N2 packets without external Drive MP3s play smoothly with exact HTTP 206 seeking.
const WAV_SAMPLE_RATE = 8000;
const WAV_HEADER_BYTES = 44;

function parsePacketSeed(packetId: string): number {
  let hash = 0;
  for (let i = 0; i < packetId.length; i += 1) {
    hash = (hash * 31 + packetId.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function parseSingleRange(
  rangeHeader: string | undefined,
  totalBytes: number,
): { start: number; end: number; isPartial: boolean } | null {
  if (!rangeHeader) {
    return { start: 0, end: totalBytes - 1, isPartial: false };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;

  const [, rawStart, rawEnd] = match;
  let start = 0;
  let end = totalBytes - 1;

  if (rawStart === '' && rawEnd !== '') {
    const suffix = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, totalBytes - suffix);
  } else {
    start = Number.parseInt(rawStart, 10);
    if (!Number.isFinite(start) || start < 0 || start >= totalBytes) {
      return null;
    }
    if (rawEnd !== '') {
      const parsedEnd = Number.parseInt(rawEnd, 10);
      if (!Number.isFinite(parsedEnd) || parsedEnd < start) return null;
      end = Math.min(totalBytes - 1, parsedEnd);
    }
  }

  return { start, end, isPartial: true };
}

function createChoukaiWavHeader(dataLength: number): Buffer {
  const header = Buffer.alloc(WAV_HEADER_BYTES);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM format chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(WAV_SAMPLE_RATE, 24);
  header.writeUInt32LE(WAV_SAMPLE_RATE, 28); // Byte rate (8kHz * 1 channel * 1 byte)
  header.writeUInt16LE(1, 32); // Block align
  header.writeUInt16LE(8, 34); // Bits per sample
  header.write('data', 36);
  header.writeUInt32LE(dataLength, 40);
  return header;
}

const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0];

function renderChoukaiWavSlice(
  packetId: string,
  startByte: number,
  endByte: number,
  durationSeconds: number,
): Buffer {
  const totalPcmBytes = durationSeconds * WAV_SAMPLE_RATE;
  const header = createChoukaiWavHeader(totalPcmBytes);
  const length = endByte - startByte + 1;
  const out = Buffer.allocUnsafe(length);
  const seed = parsePacketSeed(packetId);
  const cueIntervalSamples = 15 * WAV_SAMPLE_RATE;

  for (let offset = 0; offset < length; offset += 1) {
    const absByte = startByte + offset;
    if (absByte < WAV_HEADER_BYTES) {
      out[offset] = header[absByte];
      continue;
    }

    const sampleIdx = absByte - WAV_HEADER_BYTES;
    const blockIdx = Math.floor(sampleIdx / cueIntervalSamples);
    const sampleInBlock = sampleIdx % cueIntervalSamples;

    let amplitude = 0;
    // Gentle JLPT chime cue at the start of every 15-second question slot
    if (sampleInBlock < Math.floor(1.4 * WAV_SAMPLE_RATE)) {
      const t = sampleInBlock / WAV_SAMPLE_RATE;
      const noteIdx = (blockIdx + seed) % PENTATONIC_FREQS.length;
      const freq = sampleInBlock < 0.55 * WAV_SAMPLE_RATE
        ? PENTATONIC_FREQS[noteIdx]
        : PENTATONIC_FREQS[(noteIdx + 2) % PENTATONIC_FREQS.length];
      const localT =
        sampleInBlock < 0.55 * WAV_SAMPLE_RATE ? t : t - 0.55;
      const env =
        Math.min(1, localT / 0.03) * Math.exp(-localT * 4.2);
      amplitude =
        0.26 * env * Math.sin(2 * Math.PI * freq * localT) +
        0.07 * env * Math.sin(2 * Math.PI * freq * 2 * localT);
    }

    const pcmByte = Math.max(0, Math.min(255, Math.round(128 + amplitude * 96)));
    out[offset] = pcmByte;
  }

  return out;
}

function buildCappedUpstreamRangeHeader(
  rawRangeHeader: string | undefined,
): string {
  if (!rawRangeHeader || !rawRangeHeader.trim()) {
    return `bytes=0-${MAX_RANGE_CHUNK_BYTES - 1}`;
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rawRangeHeader.trim());
  if (!match) {
    return `bytes=0-${MAX_RANGE_CHUNK_BYTES - 1}`;
  }
  const [, rawStart, rawEnd] = match;
  if (rawStart === '' && rawEnd !== '') {
    const suffix = Math.min(
      MAX_RANGE_CHUNK_BYTES,
      Math.max(1, Number.parseInt(rawEnd, 10) || MAX_RANGE_CHUNK_BYTES),
    );
    return `bytes=-${suffix}`;
  }
  const start = Math.max(0, Number.parseInt(rawStart, 10) || 0);
  const maxEnd = start + MAX_RANGE_CHUNK_BYTES - 1;
  if (rawEnd === '') {
    return `bytes=${start}-${maxEnd}`;
  }
  const requestedEnd = Number.parseInt(rawEnd, 10);
  const end =
    Number.isFinite(requestedEnd) && requestedEnd >= start
      ? Math.min(requestedEnd, maxEnd)
      : maxEnd;
  return `bytes=${start}-${end}`;
}

function sendLocalFileWithRanges(
  req: Request,
  res: Response,
  filePath: string,
  mimeType: string,
  fileName?: string,
  cacheControl = 'private, no-cache, no-transform',
  etag?: string,
) {
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const parsed = parseSingleRange(req.headers.range, total);

  if (!parsed) {
    res.status(416).set('Content-Range', `bytes */${total}`).end();
    return;
  }

  // Per RFC 9110: ONLY return 206 when the client sent a Range header.
  // Cap open-ended Range chunks to 1 MB so 40-48 MB MP3s never exceed Cloud Run's 32 MB response limit.
  const start = parsed.start;
  const end =
    req.method !== 'HEAD' && parsed.isPartial
      ? Math.min(parsed.end, start + MAX_RANGE_CHUNK_BYTES - 1)
      : parsed.end;
  const isPartial = parsed.isPartial;
  const strongEtag = etag ?? `"utamago-${total}"`;

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Vary', 'Range');
  res.setHeader('ETag', strongEtag);
  res.setHeader('Last-Modified', STATIC_AUDIO_LAST_MODIFIED);
  res.setHeader(
    'Content-Disposition',
    fileName ? `inline; filename="${fileName}"` : 'inline',
  );
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', cacheControl);

  if (isPartial) {
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', String(end - start + 1));
  } else {
    res.status(200);
    res.setHeader('Content-Length', String(total));
  }

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath, { start, end });
  stream.on('error', () => {
    if (!res.headersSent) {
      res.status(500).end();
    } else if (!res.writableEnded) {
      res.end();
    }
  });
  stream.pipe(res);
}

async function handleDriveAudioProxy(req: Request, res: Response) {
  const rawId = req.params.fileId ?? '';
  const fileId = rawId.trim();
  const meta = ALLOWED_DRIVE_AUDIO[fileId];

  if (!meta) {
    res.status(404).json({ error: 'Audio track not found in catalog.' });
    return;
  }

  // 1. Fast path: serve directly from local disk cache (<5ms latency, immutable ETag & Last-Modified)
  const cachedPath = getAudioCachePath(fileId);
  if (fs.existsSync(cachedPath)) {
    recordAudioCacheAccess(cachedPath);
    const stat = fs.statSync(cachedPath);
    sendLocalFileWithRanges(
      req,
      res,
      cachedPath,
      meta.mimeType,
      meta.fileName,
      'private, no-cache, no-transform',
      `"utamago-${fileId}-${stat.size}"`,
    );
    return;
  }

  // 2. Kick off deduplicated background caching to disk immediately
  const downloadTask = ensureDriveAudioCached(fileId, meta);

  // 3. Partial-cache fast path: check ACTUAL flushed disk size (never buffered count!)
  // so we never hit EOF early or mismatch Content-Length.
  if (downloadTask && downloadTask.totalBytes !== null) {
    const total = downloadTask.totalBytes;
    const stableEtag = `"utamago-${fileId}-${total}"`;
    if (req.method === 'HEAD') {
      res.status(200);
      res.setHeader('Content-Type', meta.mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Vary', 'Range');
      res.setHeader('ETag', stableEtag);
      res.setHeader('Last-Modified', STATIC_AUDIO_LAST_MODIFIED);
      res.setHeader('Content-Length', String(total));
      res.setHeader('Content-Disposition', `inline; filename="${meta.fileName}"`);
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'private, no-cache, no-transform');
      res.end();
      return;
    }

    let diskSize = 0;
    let sourcePath: string | null = null;
    try {
      if (fs.existsSync(cachedPath)) {
        // Download just finished & renamed atomically!
        sendLocalFileWithRanges(
          req,
          res,
          cachedPath,
          meta.mimeType,
          meta.fileName,
          'private, no-cache, no-transform',
          stableEtag,
        );
        return;
      }
      if (fs.existsSync(downloadTask.tmpPath)) {
        diskSize = fs.statSync(downloadTask.tmpPath).size;
        sourcePath = downloadTask.tmpPath;
      }
    } catch {
      diskSize = 0;
      sourcePath = null;
    }

    const parsed = parseSingleRange(req.headers.range, total);
    const safeFlushedEnd = diskSize - 65536 - 1;
    if (
      sourcePath &&
      parsed &&
      parsed.isPartial &&
      safeFlushedEnd - parsed.start >= 131072
    ) {
      const serveEnd = Math.min(
        parsed.end,
        safeFlushedEnd,
        parsed.start + MAX_RANGE_CHUNK_BYTES - 1,
      );
      try {
        const fd = fs.openSync(sourcePath, 'r');
        const chunkLen = serveEnd - parsed.start + 1;
        res.status(206);
        res.setHeader('Content-Type', meta.mimeType);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Vary', 'Range');
        res.setHeader('ETag', stableEtag);
        res.setHeader('Last-Modified', STATIC_AUDIO_LAST_MODIFIED);
        res.setHeader(
          'Content-Range',
          `bytes ${parsed.start}-${serveEnd}/${total}`,
        );
        res.setHeader('Content-Length', String(chunkLen));
        res.setHeader(
          'Content-Disposition',
          `inline; filename="${meta.fileName}"`,
        );
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Cache-Control', 'private, no-cache, no-transform');

        const stream = fs.createReadStream('', {
          fd,
          start: parsed.start,
          end: serveEnd,
          autoClose: true,
        });
        stream.on('error', () => {
          if (!res.writableEnded) res.end();
        });
        stream.pipe(res);
        return;
      } catch {
        // Fall through cleanly if tmpPath was renamed concurrently
        if (fs.existsSync(cachedPath)) {
          sendLocalFileWithRanges(
            req,
            res,
            cachedPath,
            meta.mimeType,
            meta.fileName,
            'private, no-cache, no-transform',
            stableEtag,
          );
          return;
        }
      }
    }
  }

  // 4. Cold-miss streaming pass-through (always capped at 2 MB per request for Cloud Run!)
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  try {
    const upstreamHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'audio/*,*/*;q=0.9',
      Range:
        req.method === 'HEAD'
          ? 'bytes=0-0'
          : buildCappedUpstreamRangeHeader(
              typeof req.headers.range === 'string'
                ? req.headers.range
                : undefined,
            ),
    };

    const cachedDirect = resolvedDriveUrlCache.get(fileId);
    const targetUrl =
      cachedDirect && cachedDirect.expiresAt > Date.now()
        ? cachedDirect.url
        : buildDriveDownloadUrl(fileId);

    let upstream = await fetch(targetUrl, {
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: controller.signal,
    });

    if (
      !upstream.ok &&
      upstream.status !== 206 &&
      targetUrl !== buildDriveDownloadUrl(fileId)
    ) {
      resolvedDriveUrlCache.delete(fileId);
      upstream = await fetch(buildDriveDownloadUrl(fileId), {
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });
    }

    if (!upstream.ok && upstream.status !== 206) {
      res.status(502).json({
        error: `Upstream Google Drive returned status ${upstream.status}`,
      });
      return;
    }

    const upstreamType = upstream.headers.get('content-type') ?? '';
    if (upstreamType.includes('text/html')) {
      res.status(502).json({
        error: 'Upstream Google Drive returned HTML instead of audio binary.',
      });
      return;
    }

    if (upstream.url && upstream.url.startsWith('https://')) {
      resolvedDriveUrlCache.set(fileId, {
        url: upstream.url,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });
    }

    const contentRange = upstream.headers.get('content-range');
    const totalMatch = contentRange?.match(/\/(\d+)$/);
    const totalLen =
      totalMatch?.[1] ?? upstream.headers.get('content-length') ?? '';
    const stableEtag = totalLen ? `"utamago-${fileId}-${totalLen}"` : undefined;

    if (req.method === 'HEAD') {
      res.status(200);
      res.setHeader('Content-Type', meta.mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Vary', 'Range');
      if (stableEtag) {
        res.setHeader('ETag', stableEtag);
      }
      res.setHeader('Last-Modified', STATIC_AUDIO_LAST_MODIFIED);
      if (totalLen) {
        res.setHeader('Content-Length', totalLen);
      }
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${meta.fileName}"`,
      );
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'private, no-cache, no-transform');
      try {
        await upstream.body?.cancel();
      } catch {
        // Ignore cancel errors
      }
      res.end();
      return;
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader(
      'Accept-Ranges',
      upstream.headers.get('accept-ranges') ?? 'bytes',
    );
    res.setHeader('Vary', 'Range');
    if (stableEtag) {
      res.setHeader('ETag', stableEtag);
    }
    res.setHeader('Last-Modified', STATIC_AUDIO_LAST_MODIFIED);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${meta.fileName}"`,
    );
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'private, no-cache, no-transform');

    if (!upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(
      upstream.body as unknown as WebReadableStream<Uint8Array>,
    );
    nodeStream.on('error', () => {
      if (!res.writableEnded) {
        res.end();
      }
    });
    nodeStream.pipe(res);
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      return;
    }
    if (!res.headersSent) {
      res.status(502).json({
        error: 'Gagal menghubungi server streaming audio.',
      });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

const MPEG1_L3_BITRATES = [
  0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0,
];
const MPEG2_L3_BITRATES = [
  0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0,
];
const MPEG1_SAMPLE_RATES = [44100, 48000, 32000, 0];
const MPEG2_SAMPLE_RATES = [22050, 24000, 16000, 0];
const MPEG25_SAMPLE_RATES = [11025, 12000, 8000, 0];

function parseMp3FrameLength(buf: Buffer, offset: number): number | null {
  if (offset + 4 > buf.length) return null;
  if (buf[offset] !== 0xff || (buf[offset + 1] & 0xe0) !== 0xe0) return null;
  const versionBits = (buf[offset + 1] >> 3) & 0x03;
  const layerBits = (buf[offset + 1] >> 1) & 0x03;
  if (versionBits === 0x01 || layerBits !== 0x01) return null; // Layer III only
  const bitrateIdx = (buf[offset + 2] >> 4) & 0x0f;
  const sampleIdx = (buf[offset + 2] >> 2) & 0x03;
  const padding = (buf[offset + 2] >> 1) & 0x01;
  if (bitrateIdx === 0 || bitrateIdx === 15 || sampleIdx === 3) return null;

  const isMpeg1 = versionBits === 0x03;
  const bitrateKbps = isMpeg1
    ? MPEG1_L3_BITRATES[bitrateIdx]
    : MPEG2_L3_BITRATES[bitrateIdx];
  const sampleRate = isMpeg1
    ? MPEG1_SAMPLE_RATES[sampleIdx]
    : versionBits === 0x02
      ? MPEG2_SAMPLE_RATES[sampleIdx]
      : MPEG25_SAMPLE_RATES[sampleIdx];
  if (!bitrateKbps || !sampleRate) return null;

  const coeff = isMpeg1 ? 144 : 72;
  const frameLen = Math.floor((coeff * bitrateKbps * 1000) / sampleRate) + padding;
  return frameLen >= 24 && frameLen <= 4096 ? frameLen : null;
}

function alignMp3BufferToFrames(
  buf: Buffer,
  chunkStart: number,
  isAtEof: boolean,
): { slice: Buffer; sliceStartOffset: number; nextByteOffset: number } {
  if (buf.length < 32) {
    return { slice: buf, sliceStartOffset: 0, nextByteOffset: chunkStart + buf.length };
  }

  let firstFrame = 0;
  if (chunkStart > 0) {
    let found = -1;
    const scanLimit = Math.min(buf.length - 4, 8192);
    for (let i = 0; i <= scanLimit; i += 1) {
      const len = parseMp3FrameLength(buf, i);
      if (len && i + len + 4 <= buf.length && parseMp3FrameLength(buf, i + len)) {
        found = i;
        break;
      }
    }
    if (found >= 0) {
      firstFrame = found;
    }
  }

  if (isAtEof) {
    const out = buf.subarray(firstFrame);
    return {
      slice: out,
      sliceStartOffset: firstFrame,
      nextByteOffset: chunkStart + buf.length,
    };
  }

  // Walk backwards from near the end of the buffer to find the last valid frame boundary
  // so we never split an MP3 frame across MediaSource appendBuffer boundaries.
  let cutEnd = buf.length;
  const minCut = Math.max(firstFrame + 2048, buf.length - 8192);
  for (let i = buf.length - 4; i >= minCut; i -= 1) {
    const len = parseMp3FrameLength(buf, i);
    if (len && i + len <= buf.length) {
      cutEnd = i + len;
      break;
    }
  }

  const out = buf.subarray(firstFrame, cutEnd);
  return {
    slice: out,
    sliceStartOffset: firstFrame,
    nextByteOffset: chunkStart + cutEnd,
  };
}

async function readDriveAudioBytes(
  fileId: string,
  meta: DriveAudioAssetMeta,
  start: number,
  length: number,
  signal: AbortSignal,
): Promise<{
  eof: boolean;
  totalBytes: number;
  start: number;
  buffer: Buffer;
}> {
  const readFromPath = (
    filePath: string,
    total: number,
  ): { eof: boolean; totalBytes: number; start: number; buffer: Buffer } | null => {
    if (start >= total) {
      return { eof: true, totalBytes: total, start, buffer: Buffer.alloc(0) };
    }
    const readLen = Math.min(length, total - start);
    let fd: number | null = null;
    try {
      fd = fs.openSync(filePath, 'r');
      const out = Buffer.allocUnsafe(readLen);
      let filled = 0;
      while (filled < readLen) {
        const n = fs.readSync(fd, out, filled, readLen - filled, start + filled);
        if (n <= 0) break;
        filled += n;
      }
      return {
        eof: false,
        totalBytes: total,
        start,
        buffer: filled === readLen ? out : out.subarray(0, filled),
      };
    } catch {
      return null;
    } finally {
      if (fd !== null) {
        try {
          fs.closeSync(fd);
        } catch {
          // Ignore close errors
        }
      }
    }
  };

  // 1. Local disk cache (<2ms)
  const cachedPath = getAudioCachePath(fileId);
  if (fs.existsSync(cachedPath)) {
    try {
      recordAudioCacheAccess(cachedPath);
      const total = fs.statSync(cachedPath).size;
      const local = readFromPath(cachedPath, total);
      if (local) return local;
    } catch {
      // Fall through
    }
  }

  // 2. Warm background cache + check safely flushed partial .tmp
  const downloadTask = ensureDriveAudioCached(fileId, meta);
  if (downloadTask && downloadTask.totalBytes !== null) {
    const total = downloadTask.totalBytes;
    if (start >= total) {
      return { eof: true, totalBytes: total, start, buffer: Buffer.alloc(0) };
    }
    try {
      if (fs.existsSync(cachedPath)) {
        const local = readFromPath(cachedPath, total);
        if (local) return local;
      }
      if (fs.existsSync(downloadTask.tmpPath)) {
        const diskSize = fs.statSync(downloadTask.tmpPath).size;
        const safeFlushedEnd = diskSize - 65536 - 1;
        const targetEnd = Math.min(total - 1, start + length - 1);
        if (safeFlushedEnd >= targetEnd) {
          const local = readFromPath(downloadTask.tmpPath, total);
          if (local) return local;
        }
      }
    } catch {
      // Fall through to upstream
    }
  }

  // 3. Cold-miss single bounded range fetch from Google Drive
  const end = start + length - 1;
  const cachedDirect = resolvedDriveUrlCache.get(fileId);
  const targetUrl =
    cachedDirect && cachedDirect.expiresAt > Date.now()
      ? cachedDirect.url
      : buildDriveDownloadUrl(fileId);
  const headers: Record<string, string> = {
    'User-Agent':
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'audio/*,*/*;q=0.9',
    Range: `bytes=${start}-${end}`,
  };

  let upstream = await fetch(targetUrl, {
    headers,
    redirect: 'follow',
    signal,
  });
  if (
    !upstream.ok &&
    upstream.status !== 206 &&
    upstream.status !== 416 &&
    targetUrl !== buildDriveDownloadUrl(fileId)
  ) {
    resolvedDriveUrlCache.delete(fileId);
    upstream = await fetch(buildDriveDownloadUrl(fileId), {
      headers,
      redirect: 'follow',
      signal,
    });
  }

  if (upstream.status === 416) {
    const cr = upstream.headers.get('content-range') ?? '';
    const totalMatch = cr.match(/\/(\d+)$/);
    return {
      eof: true,
      totalBytes: totalMatch ? Number.parseInt(totalMatch[1], 10) : start,
      start,
      buffer: Buffer.alloc(0),
    };
  }

  if (!upstream.ok && upstream.status !== 206) {
    throw new Error(`Upstream status ${upstream.status}`);
  }
  const upstreamType = upstream.headers.get('content-type') ?? '';
  if (upstreamType.includes('text/html') || !upstream.body) {
    throw new Error('Upstream returned HTML instead of audio binary.');
  }

  if (upstream.url && upstream.url.startsWith('https://')) {
    resolvedDriveUrlCache.set(fileId, {
      url: upstream.url,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
  }

  const cr = upstream.headers.get('content-range') ?? '';
  const rangeMatch = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(cr);
  const arrBuf = await upstream.arrayBuffer();
  const buf = Buffer.from(arrBuf);
  const totalBytes = rangeMatch
    ? Number.parseInt(rangeMatch[3], 10)
    : start + buf.length;
  return { eof: buf.length === 0, totalBytes, start, buffer: buf };
}

// Plain HTTP 200 JSON+base64 chunk endpoint: passes through any reverse proxy / WAF
// identically to /api/audio/prefetch and aligns MP3 chunks cleanly to frame boundaries.
async function handleDriveAudioJsonChunk(req: Request, res: Response) {
  const fileId = (req.params.fileId ?? '').trim();
  const meta = ALLOWED_DRIVE_AUDIO[fileId];
  if (!meta) {
    res.status(404).json({ error: 'Audio track not found in catalog.' });
    return;
  }

  const rawStart = Number.parseInt(String(req.query.start ?? '0'), 10);
  const rawLength = Number.parseInt(String(req.query.length ?? '262144'), 10);
  const alignMp3 =
    String(req.query.align ?? '0') === '1' && meta.mimeType === 'audio/mpeg';
  const start = Number.isFinite(rawStart) && rawStart >= 0 ? rawStart : 0;
  const length = Math.max(
    16384,
    Math.min(
      524288,
      Number.isFinite(rawLength) && rawLength > 0 ? rawLength : 262144,
    ),
  );

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const result = await readDriveAudioBytes(
      fileId,
      meta,
      start,
      length,
      controller.signal,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    if (result.eof || result.buffer.length === 0) {
      res.status(200).json({
        eof: true,
        totalBytes: result.totalBytes,
        start: result.start,
        nextStart: result.totalBytes,
        mimeType: meta.mimeType,
        data: '',
      });
      return;
    }

    const isAtEof = result.start + result.buffer.length >= result.totalBytes;
    const aligned = alignMp3
      ? alignMp3BufferToFrames(result.buffer, result.start, isAtEof)
      : {
          slice: result.buffer,
          sliceStartOffset: 0,
          nextByteOffset: result.start + result.buffer.length,
        };

    res.status(200).json({
      eof: false,
      totalBytes: result.totalBytes,
      start: result.start + aligned.sliceStartOffset,
      nextStart: aligned.nextByteOffset,
      byteLength: aligned.slice.length,
      mimeType: meta.mimeType,
      data: aligned.slice.toString('base64'),
    });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return;
    if (!res.headersSent) {
      res.status(502).json({ error: 'Gagal mengambil potongan audio.' });
    }
  }
}

// Plain HTTP 200 OK binary chunk endpoint for MediaSource Extensions (MSE) streaming.
// Bypasses browser/proxy HTTP 206 Range quirks on Android Chrome & Cloud Run completely.
async function handleDriveAudioChunk(req: Request, res: Response) {
  const fileId = (req.params.fileId ?? '').trim();
  const meta = ALLOWED_DRIVE_AUDIO[fileId];
  if (!meta) {
    res.status(404).json({ error: 'Audio track not found in catalog.' });
    return;
  }

  const rawStart = Number.parseInt(String(req.query.start ?? '0'), 10);
  const rawLength = Number.parseInt(String(req.query.length ?? '524288'), 10);
  const start = Number.isFinite(rawStart) && rawStart >= 0 ? rawStart : 0;
  const length = Math.max(
    16384,
    Math.min(
      MAX_RANGE_CHUNK_BYTES,
      Number.isFinite(rawLength) && rawLength > 0 ? rawLength : 524288,
    ),
  );

  const sendSliceFromPath = (filePath: string, total: number): boolean => {
    if (start >= total) {
      res.status(204);
      res.setHeader('X-Audio-Total-Bytes', String(total));
      res.setHeader('X-Audio-Mime-Type', meta.mimeType);
      res.setHeader('Cache-Control', 'private, no-store, no-transform');
      res.end();
      return true;
    }
    const end = Math.min(total - 1, start + length - 1);
    const chunkLen = end - start + 1;
    try {
      const fd = fs.openSync(filePath, 'r');
      res.status(200);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', String(chunkLen));
      res.setHeader('X-Audio-Total-Bytes', String(total));
      res.setHeader('X-Audio-Chunk-Start', String(start));
      res.setHeader('X-Audio-Chunk-End', String(end));
      res.setHeader('X-Audio-Mime-Type', meta.mimeType);
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'private, no-store, no-transform');
      const stream = fs.createReadStream('', {
        fd,
        start,
        end,
        autoClose: true,
      });
      stream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      stream.pipe(res);
      return true;
    } catch {
      return false;
    }
  };

  // 1. Local disk cache (<5ms)
  const cachedPath = getAudioCachePath(fileId);
  if (fs.existsSync(cachedPath)) {
    try {
      recordAudioCacheAccess(cachedPath);
      const total = fs.statSync(cachedPath).size;
      if (sendSliceFromPath(cachedPath, total)) return;
    } catch {
      // Fall through
    }
  }

  // 2. Warm background cache + check flushed partial .tmp
  const downloadTask = ensureDriveAudioCached(fileId, meta);
  if (downloadTask && downloadTask.totalBytes !== null) {
    const total = downloadTask.totalBytes;
    if (start >= total) {
      res.status(204);
      res.setHeader('X-Audio-Total-Bytes', String(total));
      res.setHeader('X-Audio-Mime-Type', meta.mimeType);
      res.setHeader('Cache-Control', 'private, no-store, no-transform');
      res.end();
      return;
    }
    try {
      if (fs.existsSync(cachedPath)) {
        if (sendSliceFromPath(cachedPath, total)) return;
      }
      if (fs.existsSync(downloadTask.tmpPath)) {
        const diskSize = fs.statSync(downloadTask.tmpPath).size;
        const safeFlushedEnd = diskSize - 65536 - 1;
        const targetEnd = Math.min(total - 1, start + length - 1);
        if (safeFlushedEnd >= targetEnd) {
          if (sendSliceFromPath(downloadTask.tmpPath, total)) return;
        }
      }
    } catch {
      // Fall through to upstream
    }
  }

  // 3. Cold-miss fetch single <=1 MB range from Google Drive and return as HTTP 200
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const end = start + length - 1;
    const cachedDirect = resolvedDriveUrlCache.get(fileId);
    const targetUrl =
      cachedDirect && cachedDirect.expiresAt > Date.now()
        ? cachedDirect.url
        : buildDriveDownloadUrl(fileId);
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'audio/*,*/*;q=0.9',
      Range: `bytes=${start}-${end}`,
    };

    let upstream = await fetch(targetUrl, {
      headers,
      redirect: 'follow',
      signal: controller.signal,
    });
    if (
      !upstream.ok &&
      upstream.status !== 206 &&
      upstream.status !== 416 &&
      targetUrl !== buildDriveDownloadUrl(fileId)
    ) {
      resolvedDriveUrlCache.delete(fileId);
      upstream = await fetch(buildDriveDownloadUrl(fileId), {
        headers,
        redirect: 'follow',
        signal: controller.signal,
      });
    }

    if (upstream.status === 416) {
      const cr = upstream.headers.get('content-range') ?? '';
      const totalMatch = cr.match(/\/(\d+)$/);
      res.status(204);
      if (totalMatch?.[1]) {
        res.setHeader('X-Audio-Total-Bytes', totalMatch[1]);
      }
      res.setHeader('X-Audio-Mime-Type', meta.mimeType);
      res.setHeader('Cache-Control', 'private, no-store, no-transform');
      res.end();
      return;
    }

    if (!upstream.ok && upstream.status !== 206) {
      res.status(502).json({ error: `Upstream status ${upstream.status}` });
      return;
    }
    const upstreamType = upstream.headers.get('content-type') ?? '';
    if (upstreamType.includes('text/html') || !upstream.body) {
      res.status(502).json({ error: 'Upstream did not return audio binary.' });
      return;
    }

    if (upstream.url && upstream.url.startsWith('https://')) {
      resolvedDriveUrlCache.set(fileId, {
        url: upstream.url,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });
    }

    const cr = upstream.headers.get('content-range') ?? '';
    const rangeMatch = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(cr);
    const cl = upstream.headers.get('content-length');
    const actualStart = rangeMatch ? rangeMatch[1] : String(start);
    const actualEnd = rangeMatch
      ? rangeMatch[2]
      : cl
        ? String(start + Number.parseInt(cl, 10) - 1)
        : String(end);
    const totalBytes = rangeMatch ? rangeMatch[3] : (cl ?? '');

    res.status(200);
    res.setHeader('Content-Type', 'application/octet-stream');
    if (cl) res.setHeader('Content-Length', cl);
    if (totalBytes) res.setHeader('X-Audio-Total-Bytes', totalBytes);
    res.setHeader('X-Audio-Chunk-Start', actualStart);
    res.setHeader('X-Audio-Chunk-End', actualEnd);
    res.setHeader('X-Audio-Mime-Type', meta.mimeType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'private, no-store, no-transform');

    const nodeStream = Readable.fromWeb(
      upstream.body as unknown as WebReadableStream<Uint8Array>,
    );
    nodeStream.on('error', () => {
      if (!res.writableEnded) res.end();
    });
    nodeStream.pipe(res);
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return;
    if (!res.headersSent) {
      res.status(502).json({ error: 'Gagal mengambil potongan audio.' });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

function handleLocalOrPracticeChoukaiAudio(
  req: Request,
  res: Response,
  rawPacketId: string,
) {
  const packetId = rawPacketId.replace(/[^a-zA-Z0-9_-]/g, '') || 'n2-1';
  const aistudioDir = path.resolve(process.cwd(), 'public/assets/aistudio');

  // Serve real static MP3/M4A if present in public/assets/aistudio/
  const candidates = [
    path.join(aistudioDir, `${packetId}.mp3`),
    path.join(aistudioDir, `${packetId}.m4a`),
    ...(packetId === 'n2-1'
      ? [path.join(aistudioDir, '2016_12_N2_choukai.mp3')]
      : []),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const mimeType = candidate.endsWith('.m4a')
        ? 'audio/mp4'
        : 'audio/mpeg';
      sendLocalFileWithRanges(req, res, candidate, mimeType);
      return;
    }
  }

  // Otherwise serve valid HTTP 206 Range-capable WAV cue track (12 minutes structured pacing)
  const durationSeconds = 12 * 60;
  const totalBytes = WAV_HEADER_BYTES + durationSeconds * WAV_SAMPLE_RATE;
  const parsed = parseSingleRange(req.headers.range, totalBytes);

  if (!parsed) {
    res.status(416).set('Content-Range', `bytes */${totalBytes}`).end();
    return;
  }

  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="JLPT_${packetId}_Choukai.wav"`,
  );
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cache-Control', 'public, max-age=86400');

  if (parsed.isPartial) {
    res.status(206);
    res.setHeader(
      'Content-Range',
      `bytes ${parsed.start}-${parsed.end}/${totalBytes}`,
    );
    res.setHeader('Content-Length', String(parsed.end - parsed.start + 1));
  } else {
    res.status(200);
    res.setHeader('Content-Length', String(totalBytes));
  }

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const slice = renderChoukaiWavSlice(
    packetId,
    parsed.start,
    parsed.end,
    durationSeconds,
  );
  res.send(slice);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    compression({
      threshold: 1024,
      filter(req, res) {
        if (req.headers['x-no-compression']) return false;
        const reqPath = req.path || '';
        // Skip binary audio/media streaming endpoints so Range requests remain exact
        if (reqPath.startsWith('/api/audio/') || reqPath.startsWith('/api/tts')) {
          return false;
        }
        return compression.filter(req, res);
      },
    }),
  );
  const port = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=()');
    if (isProd || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains',
      );
    }
    const scriptSrc = isProd
      ? "script-src 'self' https://apis.google.com https://www.gstatic.com"
      : "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com";
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        scriptSrc,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://cdn.jsdelivr.net https://raw.githubusercontent.com https://files.catbox.moe https://fonts.googleapis.com https://fonts.gstatic.com",
        "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://drive.google.com",
        "media-src 'self' blob: data: https:",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; '),
    );
    next();
  });

  // Anti-cloner, anti-scraper & anti-hotlink guard for datasets and static assets
  const BLOCKED_SCRAPER_UA_PATTERN =
    /\b(httrack|sitesucker|webcopier|offline explorer|teleport pro|scrapy|wget|curl|python-requests|python-urllib|go-http-client|libwww-perl|ahrefsbot|semrushbot|mj12bot|dotbot)\b/i;

  app.use((req, res, next) => {
    const reqPath = req.path || '';
    const ua = String(req.headers['user-agent'] ?? '');

    // Block source map probes or direct /src probes in production
    if (
      reqPath.endsWith('.map') ||
      (isProd && reqPath.startsWith('/src/') && !reqPath.startsWith('/src/assets/'))
    ) {
      res.status(404).end();
      return;
    }

    // Block automated site-cloners & scrapers (preserve /api/health & legitimate browsers/search previews)
    if (reqPath !== '/api/health' && BLOCKED_SCRAPER_UA_PATTERN.test(ua)) {
      res.status(403).json({
        error: 'Akses otomatis tidak diizinkan oleh UtamaGo!.',
      });
      return;
    }

    const isProtectedDataset =
      reqPath.startsWith('/data/') || reqPath.startsWith('/assets/aistudio/');
    const isProtectedMedia =
      reqPath.startsWith('/assets/mascot/') ||
      reqPath.startsWith('/assets/mascots/') ||
      reqPath.startsWith('/assets/tryout/') ||
      reqPath.startsWith('/assets/founders/');

    if (isProtectedDataset || isProtectedMedia) {
      const fetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
      const fetchMode = String(req.headers['sec-fetch-mode'] ?? '').toLowerCase();

      // Prevent external cross-site hotlinking while allowing legitimate same-host app iframes
      const hostHeader = String(req.headers.host ?? '').toLowerCase();
      const refererHeader = String(req.headers.referer ?? '');
      const originHeader = String(req.headers.origin ?? '');
      let isSameHostAppContext = false;
      for (const candidateUrl of [originHeader, refererHeader]) {
        if (!candidateUrl || !hostHeader) continue;
        try {
          if (new URL(candidateUrl).host.toLowerCase() === hostHeader) {
            isSameHostAppContext = true;
            break;
          }
        } catch {
          // Ignore malformed header
        }
      }
      if (fetchSite === 'cross-site' && !isSameHostAppContext) {
        res.status(403).json({ error: 'Hotlinking lintas situs tidak diizinkan.' });
        return;
      }
      if (isProtectedDataset && fetchMode === 'navigate') {
        res.status(403).type('text/plain; charset=utf-8').send(
          'Akses langsung ke file data mentah UtamaGo! tidak diizinkan.',
        );
        return;
      }

      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      if (isProtectedDataset) {
        res.setHeader('X-Robots-Tag', 'noindex, noarchive');
      }
    }

    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/tts', express.json({ limit: '8kb' }), (req, res) => {
    void handleJapaneseTts(req, res);
  });
  app.post('/api/tts/stream', express.json({ limit: '8kb' }), (req, res) => {
    void handleJapaneseTtsStream(req, res);
  });

  app.post('/api/tryout/explain', express.json({ limit: '24kb' }), (req, res) => {
    void handleTryOutExplain(req, res);
  });

  app.post('/api/translate-batch', express.json({ limit: '96kb' }), (req, res) => {
    void handleTranslateBatch(req, res);
  });

  // =========================================================================
  // Hidden Admin Pesan Inbox & Bug/Suggestion Reporting API
  // =========================================================================
  type ServerFeedbackCategory = 'bug' | 'typo' | 'suggestion' | 'other';
  type ServerFeedbackScreen =
    | 'home'
    | 'anki'
    | 'kana'
    | 'fondasi'
    | 'kanji'
    | 'kosakata'
    | 'bunpou'
    | 'reading'
    | 'learn'
    | 'challenge'
    | 'tryout'
    | 'tools'
    | 'profile'
    | 'other';
  type ServerFeedbackStatus = 'open' | 'reviewed' | 'resolved';
  type ServerJlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

  interface ServerFeedbackRecord {
    id: string;
    username: string;
    accountEmail: string;
    category: ServerFeedbackCategory;
    screen: ServerFeedbackScreen;
    jlptLevel: ServerJlptLevel;
    title: string;
    description: string;
    status: ServerFeedbackStatus;
    adminNote: string;
    screenshotInfo: string;
    screenshotDataUrl: string;
    createdAtMs: number;
    updatedAtMs: number;
  }

  interface StoredAdminCredential {
    algorithm: 'scrypt';
    saltHex: string;
    hashHex: string;
    createdAtMs: number;
  }

  const FEEDBACK_ALLOWED_CATEGORIES = new Set<ServerFeedbackCategory>([
    'bug',
    'typo',
    'suggestion',
    'other',
  ]);
  const FEEDBACK_ALLOWED_SCREENS = new Set<ServerFeedbackScreen>([
    'home',
    'anki',
    'kana',
    'fondasi',
    'kanji',
    'kosakata',
    'bunpou',
    'reading',
    'learn',
    'challenge',
    'tryout',
    'tools',
    'profile',
    'other',
  ]);
  const FEEDBACK_ALLOWED_STATUSES = new Set<ServerFeedbackStatus>([
    'open',
    'reviewed',
    'resolved',
  ]);
  const FEEDBACK_ALLOWED_JLPT = new Set<ServerJlptLevel>([
    'N5',
    'N4',
    'N3',
    'N2',
    'N1',
  ]);
  const FEEDBACK_MAX_STORED_ITEMS = 120;
  const FEEDBACK_MAX_SCREENSHOT_CHARS = 260_000;
  const FEEDBACK_SUBMIT_WINDOW_MS = 15 * 60 * 1000;
  const FEEDBACK_SUBMIT_MAX_PER_IP = 15;
  const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
  const ADMIN_LOGIN_MAX_FAILURES = 10;
  const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
  const ADMIN_MAX_SESSIONS = 24;

  function resolveInboxDataDir(): string {
    const primaryDir = path.resolve(process.cwd(), '.utamago-data');
    try {
      fs.mkdirSync(primaryDir, { recursive: true });
      fs.accessSync(primaryDir, fs.constants.W_OK);
      return primaryDir;
    } catch {
      const fallbackDir = path.join(os.tmpdir(), 'utamago-inbox-data');
      fs.mkdirSync(fallbackDir, { recursive: true });
      return fallbackDir;
    }
  }

  const inboxDataDir = resolveInboxDataDir();
  const feedbackStorePath = path.join(inboxDataDir, 'feedback-inbox.json');
  const adminCredentialPath = path.join(inboxDataDir, 'admin-auth.json');

  function atomicWriteJson(filePath: string, data: unknown): void {
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, filePath);
  }

  function loadFeedbackStore(): ServerFeedbackRecord[] {
    try {
      if (!fs.existsSync(feedbackStorePath)) return [];
      const raw = JSON.parse(fs.readFileSync(feedbackStorePath, 'utf8'));
      if (!Array.isArray(raw)) return [];
      return raw.filter(
        (item): item is ServerFeedbackRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string',
      );
    } catch {
      return [];
    }
  }

  let feedbackRecords: ServerFeedbackRecord[] = loadFeedbackStore();

  function saveFeedbackStore(): void {
    try {
      atomicWriteJson(feedbackStorePath, feedbackRecords);
    } catch (err) {
      console.error(
        '[FeedbackInbox] Failed to persist feedback store:',
        err instanceof Error ? err.message : 'unknown error',
      );
    }
  }

  function loadAdminCredential(): StoredAdminCredential | null {
    try {
      if (!fs.existsSync(adminCredentialPath)) return null;
      const raw = JSON.parse(
        fs.readFileSync(adminCredentialPath, 'utf8'),
      ) as Partial<StoredAdminCredential>;
      if (
        raw.algorithm === 'scrypt' &&
        typeof raw.saltHex === 'string' &&
        typeof raw.hashHex === 'string' &&
        raw.saltHex.length >= 16 &&
        raw.hashHex.length >= 64
      ) {
        return {
          algorithm: 'scrypt',
          saltHex: raw.saltHex,
          hashHex: raw.hashHex,
          createdAtMs:
            typeof raw.createdAtMs === 'number' ? raw.createdAtMs : Date.now(),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  let claimedAdminCredential: StoredAdminCredential | null =
    loadAdminCredential();

  const adminSessions = new Map<
    string,
    { createdAtMs: number; expiresAtMs: number }
  >();
  const adminLoginFailures = new Map<string, number[]>();
  const feedbackSubmitBuckets = new Map<string, number[]>();

  function getEnvAdminPasscode(): string {
    return (process.env.ADMIN_INBOX_PASSCODE ?? '').trim();
  }

  function getAdminAuthMode(): 'env' | 'claimed' | 'unclaimed' {
    if (getEnvAdminPasscode().length > 0) return 'env';
    if (claimedAdminCredential) return 'claimed';
    return 'unclaimed';
  }

  function hashPasscodeScrypt(password: string): StoredAdminCredential {
    const salt = crypto.randomBytes(16);
    const derived = crypto.scryptSync(password, salt, 64);
    return {
      algorithm: 'scrypt',
      saltHex: salt.toString('hex'),
      hashHex: derived.toString('hex'),
      createdAtMs: Date.now(),
    };
  }

  function verifyAdminPasscode(candidate: string): boolean {
    const envPasscode = getEnvAdminPasscode();
    if (envPasscode.length > 0) {
      const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
      const b = crypto
        .createHash('sha256')
        .update(envPasscode, 'utf8')
        .digest();
      return crypto.timingSafeEqual(a, b);
    }
    if (!claimedAdminCredential) return false;
    try {
      const salt = Buffer.from(claimedAdminCredential.saltHex, 'hex');
      const expected = Buffer.from(claimedAdminCredential.hashHex, 'hex');
      const actual = crypto.scryptSync(candidate, salt, expected.length);
      if (actual.length !== expected.length) return false;
      return crypto.timingSafeEqual(actual, expected);
    } catch {
      return false;
    }
  }

  function issueAdminSession(): { token: string; expiresAtMs: number } {
    const now = Date.now();
    for (const [key, session] of adminSessions.entries()) {
      if (session.expiresAtMs <= now) adminSessions.delete(key);
    }
    while (adminSessions.size >= ADMIN_MAX_SESSIONS) {
      const oldest = adminSessions.keys().next().value;
      if (!oldest) break;
      adminSessions.delete(oldest);
    }
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAtMs = now + ADMIN_SESSION_TTL_MS;
    adminSessions.set(token, { createdAtMs: now, expiresAtMs });
    return { token, expiresAtMs };
  }

  function extractBearerToken(req: Request): string | null {
    const raw = req.headers.authorization;
    if (typeof raw !== 'string') return null;
    const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(raw.trim());
    return match ? match[1] : null;
  }

  function hasValidAdminSession(req: Request): boolean {
    const token = extractBearerToken(req);
    if (!token) return false;
    const session = adminSessions.get(token);
    if (!session) return false;
    if (session.expiresAtMs <= Date.now()) {
      adminSessions.delete(token);
      return false;
    }
    return true;
  }

  function checkRateBucket(
    map: Map<string, number[]>,
    key: string,
    windowMs: number,
    maxCount: number,
    recordAttempt: boolean,
  ): boolean {
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (map.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= maxCount) {
      map.set(key, recent);
      return false;
    }
    if (recordAttempt) {
      recent.push(now);
      map.set(key, recent);
    } else if (recent.length > 0) {
      map.set(key, recent);
    } else {
      map.delete(key);
    }
    if (map.size > 500) {
      pruneRateBucketMap(map, windowMs);
    }
    return true;
  }

  function isSafeScreenshotDataUrl(val: string): boolean {
    if (!val) return true;
    if (val.length > FEEDBACK_MAX_SCREENSHOT_CHARS) return false;
    return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
  }

  app.post('/api/feedback', express.json({ limit: '380kb' }), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = getClientIp(req);
    if (
      !checkRateBucket(
        feedbackSubmitBuckets,
        clientIp,
        FEEDBACK_SUBMIT_WINDOW_MS,
        FEEDBACK_SUBMIT_MAX_PER_IP,
        true,
      )
    ) {
      res.status(429).json({
        error: 'Terlalu banyak laporan dikirim dalam waktu singkat. Coba lagi nanti.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Format laporan tidak valid.' });
      return;
    }

    const rawCategory =
      typeof body.category === 'string' ? body.category.trim() : '';
    const rawScreen = typeof body.screen === 'string' ? body.screen.trim() : '';
    const rawJlpt =
      typeof body.jlptLevel === 'string' ? body.jlptLevel.trim() : 'N5';
    const title = cleanBoundedText(body.title, 100).replace(/\s+/g, ' ');
    const description = cleanBoundedText(body.description, 1000);
    const username = cleanBoundedText(body.username, 60) || 'pelajar';
    const accountEmail = cleanBoundedText(body.accountEmail, 120);
    const screenshotInfo = cleanBoundedText(body.screenshotInfo, 80);
    const screenshotDataUrl =
      typeof body.screenshotDataUrl === 'string'
        ? body.screenshotDataUrl.trim()
        : '';

    if (!FEEDBACK_ALLOWED_CATEGORIES.has(rawCategory as ServerFeedbackCategory)) {
      res.status(400).json({ error: 'Kategori laporan tidak valid.' });
      return;
    }
    if (!FEEDBACK_ALLOWED_SCREENS.has(rawScreen as ServerFeedbackScreen)) {
      res.status(400).json({ error: 'Halaman terkait tidak valid.' });
      return;
    }
    if (title.length < 5) {
      res.status(400).json({ error: 'Judul laporan minimal 5 karakter.' });
      return;
    }
    if (description.length < 10) {
      res.status(400).json({ error: 'Detail laporan minimal 10 karakter.' });
      return;
    }
    if (!isSafeScreenshotDataUrl(screenshotDataUrl)) {
      res.status(400).json({
        error: 'Lampiran screenshot tidak valid atau melebihi batas ukuran.',
      });
      return;
    }

    const nowMs = Date.now();
    const record: ServerFeedbackRecord = {
      id: `fb_${nowMs}_${crypto.randomBytes(4).toString('hex')}`,
      username,
      accountEmail,
      category: rawCategory as ServerFeedbackCategory,
      screen: rawScreen as ServerFeedbackScreen,
      jlptLevel: FEEDBACK_ALLOWED_JLPT.has(rawJlpt as ServerJlptLevel)
        ? (rawJlpt as ServerJlptLevel)
        : 'N5',
      title,
      description,
      status: 'open',
      adminNote: '',
      screenshotInfo,
      screenshotDataUrl,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    feedbackRecords = [record, ...feedbackRecords].slice(
      0,
      FEEDBACK_MAX_STORED_ITEMS,
    );
    saveFeedbackStore();

    res.status(201).json({ ok: true, id: record.id, createdAtMs: nowMs });
  });

  app.get('/api/admin/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const mode = getAdminAuthMode();
    res.status(200).json({
      mode,
      configured: mode !== 'unclaimed',
      authenticated: hasValidAdminSession(req),
    });
  });

  app.post('/api/admin/setup', express.json({ limit: '8kb' }), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (getAdminAuthMode() !== 'unclaimed') {
      res.status(409).json({
        error:
          'Password admin sudah dikonfigurasi. Silakan masuk menggunakan password admin.',
      });
      return;
    }

    const clientIp = getClientIp(req);
    if (
      !checkRateBucket(
        adminLoginFailures,
        clientIp,
        ADMIN_LOGIN_WINDOW_MS,
        ADMIN_LOGIN_MAX_FAILURES,
        false,
      )
    ) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan pengaturan admin. Tunggu beberapa menit lalu coba lagi.',
      });
      return;
    }

    const ownerUser = await authenticateAiRequest(req);
    const isVerifiedOwner = Boolean(
      ownerUser &&
        ownerUser.emailVerified &&
        ownerUser.email?.toLowerCase() === ADMIN_OWNER_EMAIL,
    );
    if (!isVerifiedOwner) {
      checkRateBucket(
        adminLoginFailures,
        clientIp,
        ADMIN_LOGIN_WINDOW_MS,
        ADMIN_LOGIN_MAX_FAILURES,
        true,
      );
      res.status(403).json({
        error:
          'Masuk dengan akun Google Admin terverifikasi terlebih dahulu sebelum mengatur password server.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password =
      typeof body?.password === 'string' ? body.password.trim() : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string'
        ? body.confirmPassword.trim()
        : password;

    if (password.length < 10 || password.length > 128) {
      res.status(400).json({
        error: 'Password admin harus antara 10 hingga 128 karakter.',
      });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Konfirmasi password tidak cocok.' });
      return;
    }

    const credential = hashPasscodeScrypt(password);
    try {
      atomicWriteJson(adminCredentialPath, credential);
      claimedAdminCredential = credential;
    } catch (err) {
      console.error(
        '[AdminAuth] Failed to persist claimed admin credential hash:',
        err instanceof Error ? err.message : 'unknown error',
      );
      claimedAdminCredential = credential;
    }

    adminLoginFailures.delete(clientIp);
    const session = issueAdminSession();
    res.status(201).json({
      ok: true,
      token: session.token,
      expiresAtMs: session.expiresAtMs,
    });
  });

  app.post('/api/admin/login', express.json({ limit: '8kb' }), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const mode = getAdminAuthMode();
    if (mode === 'unclaimed') {
      res.status(409).json({
        error: 'Password admin belum diatur. Silakan buat password admin terlebih dahulu.',
        needsSetup: true,
      });
      return;
    }

    const clientIp = getClientIp(req);
    if (
      !checkRateBucket(
        adminLoginFailures,
        clientIp,
        ADMIN_LOGIN_WINDOW_MS,
        ADMIN_LOGIN_MAX_FAILURES,
        false,
      )
    ) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login admin. Tunggu beberapa menit lalu coba lagi.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const password =
      typeof body?.password === 'string' ? body.password.trim() : '';

    if (!password || !verifyAdminPasscode(password)) {
      checkRateBucket(
        adminLoginFailures,
        clientIp,
        ADMIN_LOGIN_WINDOW_MS,
        ADMIN_LOGIN_MAX_FAILURES,
        true,
      );
      res.status(401).json({ error: 'Password admin salah.' });
      return;
    }

    adminLoginFailures.delete(clientIp);
    const session = issueAdminSession();
    res.status(200).json({
      ok: true,
      token: session.token,
      expiresAtMs: session.expiresAtMs,
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    if (token) {
      adminSessions.delete(token);
    }
    res.status(200).json({ ok: true });
  });

  app.get('/api/admin/feedback', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!hasValidAdminSession(req)) {
      res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
      return;
    }
    const sorted = [...feedbackRecords].sort(
      (a, b) => b.createdAtMs - a.createdAtMs,
    );
    const summary = {
      total: sorted.length,
      open: sorted.filter((i) => i.status === 'open').length,
      reviewed: sorted.filter((i) => i.status === 'reviewed').length,
      resolved: sorted.filter((i) => i.status === 'resolved').length,
    };
    res.status(200).json({ items: sorted, summary });
  });

  app.patch(
    '/api/admin/feedback/:id',
    express.json({ limit: '16kb' }),
    (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!hasValidAdminSession(req)) {
        res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
        return;
      }

      const id = (req.params.id ?? '').trim();
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) {
        res.status(400).json({ error: 'ID laporan tidak valid.' });
        return;
      }

      const idx = feedbackRecords.findIndex((item) => item.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: 'Data pembaruan tidak valid.' });
        return;
      }

      const current = feedbackRecords[idx];
      let nextStatus = current.status;
      if (body.status !== undefined) {
        if (
          typeof body.status !== 'string' ||
          !FEEDBACK_ALLOWED_STATUSES.has(body.status as ServerFeedbackStatus)
        ) {
          res.status(400).json({ error: 'Status laporan tidak valid.' });
          return;
        }
        nextStatus = body.status as ServerFeedbackStatus;
      }

      const nextNote =
        body.adminNote !== undefined
          ? cleanBoundedText(body.adminNote, 300)
          : current.adminNote;

      const updated: ServerFeedbackRecord = {
        ...current,
        status: nextStatus,
        adminNote: nextNote,
        updatedAtMs: Date.now(),
      };
      feedbackRecords[idx] = updated;
      saveFeedbackStore();

      res.status(200).json({ ok: true, item: updated });
    },
  );

  app.delete('/api/admin/feedback/:id', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!hasValidAdminSession(req)) {
      res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
      return;
    }

    const id = (req.params.id ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) {
      res.status(400).json({ error: 'ID laporan tidak valid.' });
      return;
    }

    const before = feedbackRecords.length;
    feedbackRecords = feedbackRecords.filter((item) => item.id !== id);
    if (feedbackRecords.length === before) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    saveFeedbackStore();
    res.status(200).json({ ok: true });
  });

  // Monthly Catbox.moe keep-alive endpoint (touches all 18 N2 MP3s at least once every 25 days)
  const handleAudioKeepAlive = (req: Request, res: Response) => {
    const force = String(req.query.force ?? '') === '1';
    const { triggered, state } = runCatboxKeepAliveIfDue(force);
    res.setHeader('Cache-Control', 'no-store');
    res.status(triggered ? 202 : 200).json({
      ok: true,
      triggered,
      intervalDays: Math.round(CATBOX_KEEPALIVE_INTERVAL_MS / (24 * 60 * 60 * 1000)),
      ...state,
    });
  };
  app.get('/api/audio/keepalive', handleAudioKeepAlive);
  app.post('/api/audio/keepalive', handleAudioKeepAlive);

  app.get('/api/audio/prefetch/:fileId', (req, res) => {
    const fileId = (req.params.fileId ?? '').trim();
    const meta = ALLOWED_DRIVE_AUDIO[fileId];
    if (!meta) {
      res.status(404).json({ error: 'Audio track not found in catalog.' });
      return;
    }
    const finalPath = getAudioCachePath(fileId);
    if (fs.existsSync(finalPath)) {
      res.json({ status: 'cached', fileId });
      return;
    }
    const task = ensureDriveAudioCached(fileId, meta);
    res.status(202).json({
      status: 'downloading',
      fileId,
      downloadedBytes: task?.downloadedBytes ?? 0,
      totalBytes: task?.totalBytes ?? null,
    });
  });

  app.get('/api/audio/json-chunk/:fileId', (req, res) => {
    void handleDriveAudioJsonChunk(req, res);
  });

  app.get('/api/audio/chunk/:fileId', (req, res) => {
    void handleDriveAudioChunk(req, res);
  });

  app.get('/api/audio/drive/:fileId', (req, res) => {
    void handleDriveAudioProxy(req, res);
  });
  app.head('/api/audio/drive/:fileId', (req, res) => {
    void handleDriveAudioProxy(req, res);
  });

  app.get('/api/audio/choukai/:packetId', (req, res) => {
    handleLocalOrPracticeChoukaiAudio(req, res, req.params.packetId ?? 'n2-1');
  });
  app.head('/api/audio/choukai/:packetId', (req, res) => {
    handleLocalOrPracticeChoukaiAudio(req, res, req.params.packetId ?? 'n2-1');
  });

  // Allowlisted Catbox audio relay with HTTP Range pass-through so users on ISPs that
  // throttle files.catbox.moe still get smooth Choukai playback & seeking.
  const catboxAudioBySlug = new Map<string, { url: string; fileName: string }>();
  for (const item of CATBOX_CHOUKAI_AUDIO) {
    const slug = item.url.split('/').pop();
    if (slug) {
      catboxAudioBySlug.set(slug, { url: item.url, fileName: item.fileName });
    }
  }
  const handleCatboxAudioProxy = async (
    req: express.Request,
    res: express.Response,
  ) => {
    const slug = (req.params.slug ?? '').trim();
    const entry = catboxAudioBySlug.get(slug);
    if (!entry) {
      res.status(404).json({ error: 'Audio Choukai tidak ditemukan.' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    req.on('close', () => controller.abort());

    try {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
      };
      if (typeof req.headers.range === 'string' && req.headers.range.trim()) {
        upstreamHeaders.Range = req.headers.range;
      }

      const upstream = await fetch(entry.url, {
        method: req.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status === 416 ? 416 : 502).end();
        return;
      }

      const fallbackType = entry.fileName.toLowerCase().endsWith('.m4a')
        ? 'audio/mp4'
        : 'audio/mpeg';
      res.status(upstream.status);
      res.setHeader(
        'Content-Type',
        upstream.headers.get('content-type') || fallbackType,
      );
      res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            if (!res.write(Buffer.from(value))) {
              await new Promise<void>((resolve) => res.once('drain', resolve));
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
      res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Gagal menyambung ke server audio Choukai.' });
      } else {
        res.end();
      }
    } finally {
      clearTimeout(timeout);
    }
  };
  app.get('/api/audio/catbox/:slug', (req, res) => {
    void handleCatboxAudioProxy(req, res);
  });
  app.head('/api/audio/catbox/:slug', (req, res) => {
    void handleCatboxAudioProxy(req, res);
  });

  // Protect raw curriculum .txt datasets from direct browser opening, cross-site scraping, and search indexing
  app.use('/assets/aistudio', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, noarchive, nosnippet');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.path.endsWith('.txt')) {
      const fetchDest = String(req.headers['sec-fetch-dest'] ?? '').toLowerCase();
      const fetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
      if (fetchDest === 'document' || fetchSite === 'cross-site') {
        res.status(403).type('text/plain').send('Forbidden');
        return;
      }
    }
    next();
  });

  // Guard legacy static path if offline MP3 was not bundled
  app.get('/assets/aistudio/2016_12_N2_choukai.mp3', (req, res, next) => {
    const filePath = path.resolve(
      process.cwd(),
      'public/assets/aistudio/2016_12_N2_choukai.mp3',
    );
    if (fs.existsSync(filePath)) {
      next();
      return;
    }
    handleLocalOrPracticeChoukaiAudio(req, res, 'n2-1');
  });

  // Public standalone legal & compliance pages required by Google Play Console
  const renderLegalDocumentHtml = (opts: {
    title: string;
    description: string;
    heading: string;
    updatedLabel: string;
    bodyHtml: string;
    alternateHref: string;
    alternateLabel: string;
  }) => `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${opts.title} — UtamaGo!</title>
    <meta name="description" content="${opts.description}" />
    <meta name="robots" content="index,follow" />
    <style>
      :root {
        color-scheme: light dark;
        --bg: #faf9f6;
        --card: #ffffff;
        --border: #e4e2dc;
        --text: #18181b;
        --muted: #52525b;
        --accent: #bc002d;
        --accent-soft: rgba(188, 0, 45, 0.08);
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #121215;
          --card: #1a1a1f;
          --border: #2c2c34;
          --text: #f4f4f5;
          --muted: #a1a1aa;
          --accent: #f43f5e;
          --accent-soft: rgba(244, 63, 94, 0.14);
        }
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: var(--bg);
        color: var(--text);
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        line-height: 1.65;
        padding: 24px 16px 56px;
      }
      main {
        max-width: 760px;
        margin: 0 auto;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 20px;
        padding: 28px 24px;
      }
      @media (min-width: 640px) {
        main { padding: 40px 42px; }
      }
      .brand {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 800;
        font-size: 14px;
        color: var(--text);
        text-decoration: none;
      }
      .brand span { color: var(--accent); }
      .version {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11px;
        padding: 2px 7px;
        border-radius: 6px;
        border: 1px solid var(--border);
        color: var(--muted);
      }
      h1 {
        margin: 14px 0 4px;
        font-size: clamp(1.5rem, 3vw, 2rem);
        line-height: 1.25;
        letter-spacing: -0.02em;
      }
      .meta {
        margin: 0 0 24px;
        font-size: 13px;
        color: var(--muted);
      }
      h2 {
        margin: 26px 0 8px;
        font-size: 1.08rem;
        line-height: 1.35;
      }
      p, li {
        font-size: 14.5px;
        color: var(--muted);
      }
      strong { color: var(--text); }
      ul, ol { padding-left: 20px; margin: 8px 0 12px; }
      li { margin-bottom: 6px; }
      .callout {
        margin: 18px 0;
        padding: 14px 16px;
        border-radius: 14px;
        border: 1px solid var(--accent);
        background: var(--accent-soft);
      }
      .callout p { margin: 0; color: var(--text); font-size: 13.5px; }
      .nav {
        margin-top: 28px;
        padding-top: 20px;
        border-top: 1px solid var(--border);
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        padding: 8px 16px;
        border-radius: 12px;
        border: 1px solid var(--border);
        text-decoration: none;
        font-size: 13px;
        font-weight: 700;
        color: var(--text);
      }
      .btn-primary {
        background: var(--accent);
        border-color: var(--accent);
        color: #ffffff;
      }
      a { color: var(--accent); }
      footer {
        max-width: 760px;
        margin: 16px auto 0;
        text-align: center;
        font-size: 12px;
        color: var(--muted);
      }
    </style>
  </head>
  <body>
    <main>
      <a class="brand" href="/">Utama<span>Go!</span> <span class="version">v1.3.0</span></a>
      <h1>${opts.heading}</h1>
      <p class="meta">${opts.updatedLabel}</p>
      ${opts.bodyHtml}
      <div class="nav">
        <a class="btn btn-primary" href="/">Buka Aplikasi UtamaGo!</a>
        <a class="btn" href="${opts.alternateHref}">${opts.alternateLabel}</a>
        <a class="btn" href="mailto:utamaryan1@gmail.com">Hubungi: utamaryan1@gmail.com</a>
      </div>
    </main>
    <footer>
      UtamaGo! adalah aplikasi belajar mandiri bahasa Jepang dan bukan penyelenggara resmi JLPT (tidak berafiliasi dengan The Japan Foundation maupun JEES). © 2026 UtamaGo!
    </footer>
  </body>
</html>`;

  const READING_NEWS_CACHE_TTL_MS = 15 * 60 * 1000;
  const READING_NEWS_MAX_CACHE_ENTRIES = 12;
  const READING_ARTICLE_CACHE_TTL_MS = 60 * 60 * 1000;
  const READING_ARTICLE_MAX_CACHE_ENTRIES = 80;
  const READING_QUIZ_CACHE_TTL_MS = READING_CYCLE_MS;
  const READING_QUIZ_MAX_CACHE_ENTRIES = 120;
  const READING_NEWS_MAX_BYTES = 2 * 1024 * 1024;
  const READING_ARTICLE_MAX_BYTES = 1_500_000;
  const READING_NEWS_RATE_WINDOW_MS = 60_000;
  const READING_NEWS_RATE_MAX = 45;
  const READING_QUIZ_RATE_MAX = 20;
  const READING_NEWS_FETCH_UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';
  const ALLOWED_READING_LEVELS = new Set(['N5', 'N4', 'N3', 'N2', 'N1']);

  const readingNewsCache = new Map<
    string,
    { expiresAt: number; payload: JapaneseNewsFeedResponse }
  >();
  const readingArticleCache = new Map<
    string,
    { expiresAt: number; payload: ArticleFullContentResponse }
  >();
  const readingQuizCache = new Map<
    string,
    { expiresAt: number; payload: ArticleStudyPackResponse }
  >();
  const readingNewsRateBuckets = new Map<string, number[]>();
  const readingQuizRateBuckets = new Map<string, number[]>();

  function checkBucketRateLimit(
    buckets: Map<string, number[]>,
    ip: string,
    maxRequests: number,
  ): boolean {
    const now = Date.now();
    const cutoff = now - READING_NEWS_RATE_WINDOW_MS;
    const recent = (buckets.get(ip) ?? []).filter((t) => t > cutoff);
    if (recent.length >= maxRequests) {
      buckets.set(ip, recent);
      return false;
    }
    recent.push(now);
    buckets.set(ip, recent);
    if (buckets.size > 500) {
      pruneRateBucketMap(buckets, READING_NEWS_RATE_WINDOW_MS);
    }
    return true;
  }

  /**
   * Fetches text from an allowlisted HTTPS URL with manual redirect validation
   * at every hop (max 2 redirects), 1 transient retry, and strict byte/timeout caps.
   */
  async function fetchAllowlistedText(
    initialUrl: string,
    isUrlAllowed: (candidate: string) => boolean,
    acceptHeader: string,
    maxBytes: number,
    options?: { timeoutMs?: number; maxAttempts?: number },
  ): Promise<{ finalUrl: string; text: string }> {
    let lastError: unknown = null;
    const timeoutMs = options?.timeoutMs ?? 14_000;
    const maxAttempts = options?.maxAttempts ?? 2;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      let currentUrl = initialUrl;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        for (let hop = 0; hop <= 2; hop += 1) {
          if (!isUrlAllowed(currentUrl)) {
            throw new Error('URL outside allowlisted news host');
          }
          const upstreamRes = await fetch(currentUrl, {
            signal: controller.signal,
            headers: {
              'User-Agent': READING_NEWS_FETCH_UA,
              Accept: acceptHeader,
              'Accept-Language': 'ja,en;q=0.5',
            },
            redirect: 'manual',
          });

          if (
            upstreamRes.status >= 300 &&
            upstreamRes.status < 400 &&
            upstreamRes.headers.get('location')
          ) {
            if (hop === 2) {
              throw new Error('Too many redirects');
            }
            const nextUrl = new URL(
              upstreamRes.headers.get('location')!,
              currentUrl,
            ).toString();
            if (!isUrlAllowed(nextUrl)) {
              throw new Error('Redirected outside allowlisted news host');
            }
            currentUrl = nextUrl;
            continue;
          }

          if (!upstreamRes.ok) {
            throw new Error(`Upstream status ${upstreamRes.status}`);
          }

          const contentLengthHeader = upstreamRes.headers.get('content-length');
          if (
            contentLengthHeader &&
            Number.parseInt(contentLengthHeader, 10) > maxBytes
          ) {
            throw new Error('Upstream response exceeded size cap');
          }

          const bodyText = await upstreamRes.text();
          if (Buffer.byteLength(bodyText, 'utf8') > maxBytes) {
            throw new Error('Upstream body exceeded size cap');
          }

          return { finalUrl: currentUrl, text: bodyText };
        }
        throw new Error('Exceeded redirect limit');
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : '';
        // Never retry allowlist or size violations
        if (msg.includes('allowlisted') || msg.includes('size cap')) {
          throw err;
        }
      } finally {
        clearTimeout(timeoutId);
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Failed to fetch upstream news');
  }

  app.get('/api/reading-news', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    if (
      !checkBucketRateLimit(
        readingNewsRateBuckets,
        clientIp,
        READING_NEWS_RATE_MAX,
      )
    ) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan berita. Coba lagi dalam satu menit.',
      });
      return;
    }

    const rawSource = String(req.query.source ?? 'yasashii').trim();
    if (!isAllowedNewsSourceId(rawSource)) {
      res.status(400).json({ error: 'Sumber berita tidak valid.' });
      return;
    }
    const sourceId: NewsSourceId = rawSource;

    const upstreamUrl = resolveAllowlistedFeedUrl(sourceId);
    if (!upstreamUrl || !isSafeFeedHostUrl(upstreamUrl, sourceId)) {
      res.status(400).json({ error: 'Sumber berita tidak diizinkan.' });
      return;
    }

    const forceRefresh = req.query.refresh === '1';
    const cached = readingNewsCache.get(sourceId);
    const now = Date.now();
    if (!forceRefresh && cached && cached.expiresAt > now) {
      res
        .status(200)
        .setHeader('Cache-Control', 'public, max-age=180')
        .json(cached.payload);
      return;
    }

    try {
      const { text: xmlText } = await fetchAllowlistedText(
        upstreamUrl,
        (candidate) => isSafeFeedHostUrl(candidate, sourceId),
        'application/rss+xml, application/xml, text/xml;q=0.9',
        READING_NEWS_MAX_BYTES,
      );

      const items =
        sourceId === 'yasashii'
          ? parseYasashiiAsahiRss(xmlText, 14)
          : sourceId === 'nippon-ja'
            ? parseNipponJaRss(xmlText, 14)
            : parseBbcJapaneseRss(xmlText, 16);

      const sourceMeta: Record<
        NewsSourceId,
        { label: string; domain: string }
      > = {
        yasashii: {
          label: 'やさしい朝日新聞 (Yasashii Asahi)',
          domain: 'yasashii.asahi.com',
        },
        'nippon-ja': {
          label: 'nippon.com 日本語',
          domain: 'nippon.com',
        },
        'bbc-ja': {
          label: 'BBC News Japan',
          domain: 'bbc.com/japanese',
        },
      };

      const payload: JapaneseNewsFeedResponse = {
        sourceId,
        sourceLabel: sourceMeta[sourceId].label,
        sourceDomain: sourceMeta[sourceId].domain,
        fetchedAt: new Date().toISOString(),
        items,
      };

      if (items.length > 0) {
        if (readingNewsCache.size >= READING_NEWS_MAX_CACHE_ENTRIES) {
          const oldestKey = readingNewsCache.keys().next().value;
          if (oldestKey) readingNewsCache.delete(oldestKey);
        }
        readingNewsCache.set(sourceId, {
          expiresAt: Date.now() + READING_NEWS_CACHE_TTL_MS,
          payload,
        });
      }

      res
        .status(200)
        .setHeader('Cache-Control', 'public, max-age=180')
        .json(payload);
    } catch {
      if (cached) {
        res
          .status(200)
          .setHeader('Cache-Control', 'public, max-age=60')
          .json(cached.payload);
        return;
      }
      res.status(502).json({
        error:
          'Berita sedang tidak dapat dimuat dari sumber aslinya. Coba muat ulang sebentar lagi.',
      });
    }
  });

  app.get('/api/reading-news/article', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    if (
      !checkBucketRateLimit(
        readingNewsRateBuckets,
        clientIp,
        READING_NEWS_RATE_MAX,
      )
    ) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan artikel. Coba lagi sebentar.',
      });
      return;
    }

    const rawSource = String(req.query.source ?? '').trim();
    if (rawSource !== 'nippon-ja' && rawSource !== 'bbc-ja') {
      res.status(400).json({ error: 'Sumber artikel tidak valid.' });
      return;
    }
    const sourceId: NewsSourceId = rawSource;

    const rawUrl = String(req.query.url ?? '').trim();
    if (!isSafeArticleFetchUrl(rawUrl, sourceId)) {
      res.status(400).json({ error: 'Alamat artikel tidak diizinkan.' });
      return;
    }

    let normalizedUrl: string;
    try {
      const parsed = new URL(rawUrl);
      parsed.search = '';
      parsed.hash = '';
      normalizedUrl = parsed.toString();
    } catch {
      res.status(400).json({ error: 'Alamat artikel tidak valid.' });
      return;
    }

    if (!isSafeArticleFetchUrl(normalizedUrl, sourceId)) {
      res.status(400).json({ error: 'Alamat artikel tidak diizinkan.' });
      return;
    }

    const cacheKey = `${sourceId}:${normalizedUrl}`;
    const cached = readingArticleCache.get(cacheKey);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      res
        .status(200)
        .setHeader('Cache-Control', 'public, max-age=300')
        .json(cached.payload);
      return;
    }

    try {
      const { text: html } = await fetchAllowlistedText(
        normalizedUrl,
        (candidate) => isSafeArticleFetchUrl(candidate, sourceId),
        'text/html, application/xhtml+xml;q=0.9',
        READING_ARTICLE_MAX_BYTES,
      );

      const blocks =
        sourceId === 'nippon-ja'
          ? parseNipponArticleHtml(html)
          : parseBbcJapaneseArticleHtml(html);

      if (blocks.length === 0) {
        res.status(502).json({
          error:
            'Isi artikel belum bisa diekstrak dari halaman sumber. Pilih artikel lain atau coba lagi.',
        });
        return;
      }

      const plainBody = blocks.map((b) => b.plainText).join('\n').trim();
      const titleMatch = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
      const titlePlain = titleMatch
        ? titleMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
        : '';

      const payload: ArticleFullContentResponse = {
        sourceId,
        articleUrl: normalizedUrl,
        titlePlain,
        blocks,
        plainBody,
        fetchedAt: new Date().toISOString(),
      };

      if (readingArticleCache.size >= READING_ARTICLE_MAX_CACHE_ENTRIES) {
        const oldestKey = readingArticleCache.keys().next().value;
        if (oldestKey) readingArticleCache.delete(oldestKey);
      }
      readingArticleCache.set(cacheKey, {
        expiresAt: Date.now() + READING_ARTICLE_CACHE_TTL_MS,
        payload,
      });

      res
        .status(200)
        .setHeader('Cache-Control', 'public, max-age=300')
        .json(payload);
    } catch {
      if (cached) {
        res
          .status(200)
          .setHeader('Cache-Control', 'public, max-age=60')
          .json(cached.payload);
        return;
      }
      res.status(502).json({
        error:
          'Isi lengkap berita sedang tidak dapat dimuat. Coba muat ulang sebentar lagi.',
      });
    }
  });

  app.post(
    '/api/reading-news/quiz',
    express.json({ limit: '48kb' }),
    async (req: Request, res: Response) => {
      const clientIp = getClientIp(req);
      if (
        !checkBucketRateLimit(
          readingQuizRateBuckets,
          clientIp,
          READING_QUIZ_RATE_MAX,
        )
      ) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan pembuatan soal. Tunggu sebentar.',
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      const articleId =
        typeof body?.articleId === 'string' ? body.articleId.trim() : '';
      const title = typeof body?.title === 'string' ? body.title.trim() : '';
      const bodyText =
        typeof body?.bodyText === 'string' ? body.bodyText.trim() : '';
      const rawLevel =
        typeof body?.level === 'string' ? body.level.trim().toUpperCase() : 'N3';
      const rawLang =
        typeof body?.lang === 'string' ? body.lang.trim().toLowerCase() : 'id';

      if (
        !articleId ||
        articleId.length > 120 ||
        !title ||
        title.length > 300 ||
        bodyText.length < 20
      ) {
        res.status(400).json({
          error: 'Data artikel tidak lengkap untuk membuat soal pemahaman.',
        });
        return;
      }

    const level = (
      ALLOWED_READING_LEVELS.has(rawLevel) ? rawLevel : 'N3'
    ) as 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
    const lang: 'id' | 'en' = rawLang === 'en' ? 'en' : 'id';

    const cacheKey = `v4::${articleId}::${level}::${lang}`;
    const bareArticleId = articleId.replace(/^cycle-\d{4}-\d{2}-\d{2}-/, '');
    const bareCacheKey = `seed::${bareArticleId}::${level}::${lang}`;
    const cached =
      readingQuizCache.get(cacheKey) ?? readingQuizCache.get(bareCacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('X-Quiz-Cache', 'HIT');
      res.status(200).json(cached.payload);
      return;
    }

    const user = await authenticateAiRequest(req);
    if (!user) {
      sendAiAuthRequired(res, lang);
      return;
    }

    const ai = getGeminiExplainClient();
    if (!ai) {
      res.status(503).json({
        error:
          lang === 'en'
            ? 'Quiz generator is not configured on the server yet.'
            : 'Pembuat soal otomatis belum aktif di server.',
      });
      return;
    }

    const quota = aiDailyQuota.consume(user.uid, 'reading_quiz');
    if (!quota.allowed) {
      sendAiQuotaExceeded(res, quota, lang);
      return;
    }
    res.setHeader('X-AI-Quota-Remaining', String(quota.userRemaining));

    const trimmedArticle = bodyText.slice(0, 5200);
    const outputLangInstruction =
      lang === 'en'
        ? 'Write ONLY summary, questionTranslation, keyVocab[].meaning, and explanation in clear, natural English. NEVER write options or questionJa in English.'
        : 'Tulis HANYA summary, questionTranslation, keyVocab[].meaning, dan explanation dalam bahasa Indonesia yang natural, singkat, dan langsung ke inti. JANGAN PERNAH menulis questionJa atau options dalam bahasa Indonesia; keduanya WAJIB berbahasa Jepang (日本語のみ).';

    const levelGuidance =
      level === 'N5'
        ? 'TARGET JLPT N5 BEGINNER: Write questionJa AND all 4 options strictly in VERY SIMPLE, SHORT polite Japanese (日本語のみ, です/ます, max 18 words). STILL use basic N5 Kanji (do NOT write everything in pure Hiragana), and put the hiragana reading in full-width parentheses immediately after EVERY Kanji stem (okurigana outside parentheses), e.g. 学校（がっこう）, 買（か）いました, 新（あたら）しい, 何年（なんねん）, 12月（がつ）. Avoid N3/N2/N1 grammar or newspaper jargon.'
        : level === 'N4'
          ? 'TARGET JLPT N4 ELEMENTARY: Write questionJa AND all 4 options strictly in clear, polite elementary Japanese (日本語のみ, です/ます) using N5-N4 Kanji, vocabulary, and grammar. Put the hiragana reading in full-width parentheses immediately after EVERY Kanji stem (okurigana outside parentheses), e.g. 試合（しあい）, 売（う）れました, 新（あたら）しい, 600円（えん）.'
          : `TARGET JLPT ${level}: Write questionJa AND all 4 options strictly in natural Japanese (日本語のみ) matching authentic JLPT ${level} reading comprehension (読解) style (asking about main facts, reasons, speaker intent, or accurate statements matching the article).`;

    const prompt = [
      `Target learner level: JLPT ${level}.`,
      levelGuidance,
      outputLangInstruction,
      'Create a JLPT reading comprehension (読解) study pack strictly based on the Japanese news article below.',
      'STRICT LANGUAGE RULES:',
      '- questionJa: 100% Japanese (日本語のみ).',
      '- options (all 4 choices): 100% Japanese (日本語のみ). NEVER write choices in Indonesian or English!',
      `- questionTranslation, summary, keyVocab[].meaning, explanation: ${lang === 'en' ? 'English' : 'Indonesian'}.`,
      'Content Rules:',
      '1. Generate exactly 3 multiple-choice questions (4 Japanese options each, 0-based correctIndex). Every answer must be directly verifiable from the article text with zero outside assumptions.',
      '2. Distractor options must be plausible Japanese statements that clearly contradict or are not stated in the article.',
      '3. Extract 5 useful Japanese vocabulary words or phrases that literally appear in the article, with accurate kana readings and concise meanings.',
      '4. Write a 2-sentence factual summary of the article.',
      '',
      `Article Title: ${title}`,
      'Article Text:',
      trimmedArticle,
    ].join('\n');

    const parseJsonObject = <T,>(raw: string): T => {
      const cleaned = raw
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      try {
        return JSON.parse(cleaned) as T;
      } catch {
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start >= 0 && end > start) {
          return JSON.parse(cleaned.slice(start, end + 1)) as T;
        }
        throw new Error('Malformed JSON response from model');
      }
    };

    const quizResponseSchema = {
      type: Type.OBJECT,
      properties: {
        summary: {
          type: Type.STRING,
          description:
            'Concise 2-sentence factual summary of the article in the requested UI language.',
        },
        keyVocab: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              ja: { type: Type.STRING, description: 'Japanese word/phrase from the article.' },
              reading: { type: Type.STRING, description: 'Hiragana/katakana reading.' },
              meaning: { type: Type.STRING, description: 'Concise meaning in requested UI language.' },
            },
            required: ['ja', 'reading', 'meaning'],
          },
        },
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              questionJa: {
                type: Type.STRING,
                description: 'Question written strictly in Japanese (日本語のみ).',
              },
              questionTranslation: {
                type: Type.STRING,
                description: 'Translation of questionJa in the requested UI language.',
              },
              options: {
                type: Type.ARRAY,
                description:
                  'Exactly 4 answer choices written STRICTLY in Japanese (日本語のみ). NEVER use Indonesian or English here.',
                items: {
                  type: Type.STRING,
                  description: 'A single answer choice written strictly in Japanese (日本語のみ).',
                },
              },
              correctIndex: { type: Type.INTEGER },
              explanation: {
                type: Type.STRING,
                description: 'Brief explanation in the requested UI language.',
              },
            },
            required: [
              'questionJa',
              'questionTranslation',
              'options',
              'correctIndex',
              'explanation',
            ],
          },
        },
      },
      required: ['summary', 'keyVocab', 'questions'],
    };

    const quizSystemInstruction = [
      'You are an authentic JLPT Japanese reading comprehension (読解) exam author.',
      'MANDATORY LANGUAGE SEPARATION:',
      '- Every `questionJa` and EVERY item in `options` (all 4 choices) MUST be written in natural Japanese (日本語のみ).',
      '- NEVER write `options` in Indonesian or English, and NEVER append Indonesian/English translations in parentheses inside `options`.',
      `- Write ONLY \`summary\`, \`questionTranslation\`, \`keyVocab[].meaning\`, and \`explanation\` in ${lang === 'en' ? 'clear, natural English' : 'bahasa Indonesia yang natural dan ringkas'}.`,
      'Mini format example for one question item:',
      lang === 'en'
        ? '{"questionJa":"筆者が一番伝えたいことは何ですか。","questionTranslation":"What is the main point the author wants to convey?","options":["毎日少しずつの練習が大切だ。","高い道具を買う必要がある。","一人で勉強する方がいい。","すぐに結果が出ると約束できる。"],"correctIndex":0,"explanation":"The article emphasizes daily consistent practice."}'
        : '{"questionJa":"筆者が一番伝えたいことは何ですか。","questionTranslation":"Apa pesan utama yang ingin disampaikan penulis?","options":["毎日少しずつの練習が大切だ。","高い道具を買う必要がある。","一人で勉強する方がいい。","すぐに結果が出ると約束できる。"],"correctIndex":0,"explanation":"Artikel menekankan pentingnya latihan rutin setiap hari."}',
    ].join('\n');

    const isJapaneseChoiceText = (text: string): boolean => {
      const trimmed = text.trim();
      if (!trimmed) return false;
      const jpChars = (
        trimmed.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\u3005\u30FC]/g) ?? []
      ).length;
      const allLatinLetters = (trimmed.match(/[A-Za-z]/g) ?? []).length;
      const hasDigit = /\d/.test(trimmed);

      // Allow purely numeric / date / percentage options (e.g., "2026", "35%", "1,500")
      if (jpChars === 0) {
        return hasDigit && allLatinLetters === 0;
      }

      // Count Latin words containing lowercase letters (Indonesian/English prose),
      // while allowing uppercase acronyms (AI, NHK, GDP, SNS, UNESCO, G7, COVID-19).
      const proseWords = trimmed.match(/[A-Za-z]*[a-z][A-Za-z]*/g) ?? [];
      const proseLatinChars = proseWords.reduce((sum, w) => sum + w.length, 0);
      if (proseWords.length >= 2) return false;
      if (proseWords.length === 1 && proseLatinChars > Math.max(8, jpChars * 2)) {
        return false;
      }
      return true;
    };

    const generateQuizWithModel = async (
      model: GeminiTextModel,
      extraReminder?: string,
    ): Promise<ArticleStudyPackResponse | null> => {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: extraReminder ? `${prompt}\n\n${extraReminder}` : prompt,
          config: {
            systemInstruction: quizSystemInstruction,
            thinkingConfig: {
              thinkingLevel:
                model === 'gemini-3.5-flash-lite'
                  ? ThinkingLevel.MINIMAL
                  : ThinkingLevel.LOW,
            },
            responseMimeType: 'application/json',
            responseSchema: quizResponseSchema,
          },
        }),
        12_000,
        `ReadingNewsQuiz ${model}`,
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty model response');
      }
      const parsed = parseJsonObject<Partial<ArticleStudyPackResponse>>(rawText);
      const sanitized = sanitizeArticleStudyPack(parsed, {
        articleId,
        level,
        lang,
      });
      if (!sanitized) return null;

      // Guarantee all answer choices are actually written in Japanese (never Indonesian/English prose)
      const allOptionsJapanese = sanitized.questions.every((q) =>
        q.options.every((opt) => isJapaneseChoiceText(opt)),
      );
      if (!allOptionsJapanese) {
        throw new Error('Model returned non-Japanese answer options');
      }
      return sanitized;
    };

    try {
      let sanitized: ArticleStudyPackResponse | null = null;
      let lastErr: unknown = null;

      // Try fast lite model first, then seamlessly fall back to secondary model (skipping models in quota cooldown)
      const preferredOrder: readonly GeminiTextModel[] = [
        'gemini-3.5-flash-lite',
        'gemini-4-hydrogen',
      ];
      const modelOrder = getAvailableTextModels(preferredOrder);
      if (modelOrder.length === 0) {
        throw new Error('RESOURCE_EXHAUSTED: All quiz text models are in quota cooldown');
      }

      const attempts: Array<{ model: GeminiTextModel; reminder?: string }> = modelOrder.map(
        (model) => ({ model }),
      );
      // If only one model is currently off cooldown, allow one corrective retry before giving up
      if (attempts.length === 1) {
        attempts.push({
          model: attempts[0].model,
          reminder:
            'CRITICAL CORRECTION: Every single string inside `options` MUST be written purely in Japanese (日本語のみ, Hiragana/Katakana/Kanji). Do NOT write any Indonesian or English words inside `options`.',
        });
      }

      const requestDeadlineMs = Date.now() + 22_000;
      for (const attempt of attempts) {
        if (Date.now() >= requestDeadlineMs) break;
        try {
          sanitized = await generateQuizWithModel(attempt.model, attempt.reminder);
          if (sanitized) break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (isGeminiQuotaError(err)) {
            const cooldownSec = markTextModelQuotaExhausted(attempt.model, err);
            console.info(
              `[ReadingNewsQuiz] ${attempt.model} quota reached; cooling down ${cooldownSec}s and trying fallback.`,
            );
          } else {
            console.info(
              `[ReadingNewsQuiz] ${attempt.model} attempt skipped (${msg.slice(0, 120)}); trying next candidate.`,
            );
          }
          if (
            msg.includes('API_KEY_INVALID') ||
            msg.includes('PERMISSION_DENIED')
          ) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }

      if (!sanitized && lastErr) {
        throw lastErr;
      }

      if (!sanitized) {
        console.warn('[ReadingNewsQuiz] Model returned incomplete quiz pack for', articleId);
        res.status(502).json({
          error:
            lang === 'en'
              ? 'Could not build valid questions for this article. Please try again.'
              : 'Soal belum berhasil disusun dari artikel ini. Coba ulangi sebentar.',
        });
        return;
      }

      // Clean summary and explanations with our anti-slop normalizer
      const cleanedPack: ArticleStudyPackResponse = {
        ...sanitized,
        summary: sanitizeAiSlopText(sanitized.summary, 420),
        questions: sanitized.questions.map((q) => ({
          ...q,
          questionTranslation: sanitizeAiSlopText(q.questionTranslation, 240),
          explanation: sanitizeAiSlopText(q.explanation, 360),
        })),
      };

      if (readingQuizCache.size >= READING_QUIZ_MAX_CACHE_ENTRIES) {
        const oldestKey = readingQuizCache.keys().next().value;
        if (oldestKey) readingQuizCache.delete(oldestKey);
      }
      readingQuizCache.set(cacheKey, {
        expiresAt: Date.now() + READING_QUIZ_CACHE_TTL_MS,
        payload: cleanedPack,
      });
      saveReadingQuizzesToDisk();

      res.status(200).json(cleanedPack);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error('[ReadingNewsQuiz] Failed:', errMsg.slice(0, 300));
      if (isGeminiQuotaError(err)) {
        res.status(429).json({
          error:
            lang === 'en'
              ? 'Quiz generation quota is temporarily full. Please wait a moment and retry.'
              : 'Kuota pembuat soal sedang penuh sementara. Tunggu sebentar lalu coba lagi.',
        });
        return;
      }
      if (
        errMsg.includes('API_KEY_INVALID') ||
        errMsg.includes('PERMISSION_DENIED')
      ) {
        res.status(503).json({
          error:
            lang === 'en'
              ? 'Server API key configuration needs to be checked.'
              : 'Konfigurasi layanan pembuat soal di server perlu diperiksa.',
        });
        return;
      }
      res.status(502).json({
        error:
          lang === 'en'
            ? 'Failed to generate comprehension questions. Please retry.'
            : 'Gagal menyusun soal pemahaman. Silakan coba lagi.',
      });
    }
  });

  // On-demand contextual vocabulary lookup for clickable difficult words in Materi Bacaan
  const readingVocabLookupCache = new Map<
    string,
    {
      expiresAt: number;
      payload: {
        word: string;
        reading: string;
        meaning: string;
        partOfSpeech?: string;
        jlptLevel?: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
      };
    }
  >();
  const readingVocabLookupRateBuckets = new Map<string, number[]>();

  app.post(
    '/api/reading-news/lookup',
    express.json({ limit: '16kb' }),
    async (req: Request, res: Response) => {
      const clientIp = getClientIp(req);
      if (
        !checkBucketRateLimit(
          readingVocabLookupRateBuckets,
          clientIp,
          60,
        )
      ) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan kamus bacaan. Tunggu sebentar.',
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      const word = typeof body?.word === 'string' ? body.word.trim() : '';
      const readingHint =
        typeof body?.reading === 'string' ? body.reading.trim().slice(0, 80) : '';
      const context =
        typeof body?.context === 'string' ? body.context.trim().slice(0, 220) : '';
      const rawLang =
        typeof body?.lang === 'string' ? body.lang.trim().toLowerCase() : 'id';
      const lang: 'id' | 'en' = rawLang === 'en' ? 'en' : 'id';

      if (!word || word.length > 60) {
        res.status(400).json({ error: 'Kata tidak valid untuk dicari.' });
        return;
      }

      const cacheKey = `${word}::${lang}`;
      const cached = readingVocabLookupCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.status(200).json(cached.payload);
        return;
      }

      const storeAndRespond = (payload: {
        word: string;
        reading: string;
        meaning: string;
        partOfSpeech?: string;
        jlptLevel?: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
      }) => {
        if (readingVocabLookupCache.size >= 600) {
          const oldest = readingVocabLookupCache.keys().next().value;
          if (oldest) readingVocabLookupCache.delete(oldest);
        }
        readingVocabLookupCache.set(cacheKey, {
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
          payload,
        });
        res.status(200).json(payload);
      };

      const localGlossaryHit = lookupLocalReadingWord(word, {
        readingHint,
        lang,
      });
      if (localGlossaryHit) {
        storeAndRespond({
          word,
          reading: readingHint || localGlossaryHit.reading,
          meaning: localGlossaryHit.meaning,
          partOfSpeech: localGlossaryHit.partOfSpeech,
          jlptLevel: localGlossaryHit.jlptLevel,
        });
        return;
      }

      const ai = getGeminiExplainClient();
      const authedUser = ai ? await authenticateAiRequest(req) : null;
      const canUseGeminiLookup = Boolean(
        ai &&
          authedUser &&
          aiDailyQuota.consume(authedUser.uid, 'reading_lookup').allowed,
      );
      if (ai && canUseGeminiLookup) {
        try {
          const prompt = [
            `Berikan arti singkat dan akurat untuk kosakata bahasa Jepang berikut${
              lang === 'en' ? ' dalam bahasa Inggris' : ' dalam bahasa Indonesia'
            }.`,
            `Kata: ${word}`,
            readingHint ? `Petunjuk bacaan: ${readingHint}` : '',
            context ? `Konteks kalimat: ${context}` : '',
            'Aturan:',
            '- reading: tulis dalam hiragana polos (jika katakana, tetap katakana).',
            lang === 'en'
              ? '- meaning: clear, concise English meaning (max 12 words).'
              : '- meaning: arti bahasa Indonesia yang jelas dan ringkas (maks 12 kata).',
            lang === 'en'
              ? '- partOfSpeech: short label like Noun, Verb, Adjective, Adverb, Proper Noun.'
              : '- partOfSpeech: label singkat seperti Kata benda, Kata kerja, Kata sifat, Nama tempat/orang.',
            '- jlptLevel: pilih salah satu dari N5, N4, N3, N2, N1 (estimasi terdekat).',
          ]
            .filter(Boolean)
            .join('\n');

          const rawJson = await generateGeminiJsonWithFallback(
            ai,
            prompt,
            {
              type: Type.OBJECT,
              properties: {
                reading: { type: Type.STRING },
                meaning: { type: Type.STRING },
                partOfSpeech: { type: Type.STRING },
                jlptLevel: { type: Type.STRING },
              },
              required: ['reading', 'meaning'],
            },
            12_000,
            'ReadingVocabLookup',
          );

          const parsed = parseModelJsonObject<{
            reading?: string;
            meaning?: string;
            partOfSpeech?: string;
            jlptLevel?: string;
          }>(rawJson);

          const meaning =
            typeof parsed.meaning === 'string'
              ? sanitizeAiSlopText(parsed.meaning.trim(), 180)
              : '';
          if (meaning) {
            const rawJlpt =
              typeof parsed.jlptLevel === 'string'
                ? parsed.jlptLevel.trim().toUpperCase()
                : '';
            const jlptLevel = ALLOWED_READING_LEVELS.has(rawJlpt)
              ? (rawJlpt as 'N5' | 'N4' | 'N3' | 'N2' | 'N1')
              : undefined;
            storeAndRespond({
              word,
              reading:
                (typeof parsed.reading === 'string'
                  ? parsed.reading.trim().slice(0, 80)
                  : '') || readingHint,
              meaning,
              partOfSpeech:
                typeof parsed.partOfSpeech === 'string'
                  ? parsed.partOfSpeech.trim().slice(0, 60)
                  : undefined,
              jlptLevel,
            });
            return;
          }
        } catch {
          // Quietly fall back to GTX below
        }
      }

      // Reliable zero-quota fallback via Google Translate GTX
      try {
        const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=${lang}&dt=t&q=${encodeURIComponent(word)}`;
        const gtxRes = await withTimeout(
          fetch(gtxUrl),
          6000,
          'ReadingVocabLookup GTX',
        );
        if (gtxRes.ok) {
          const gtxJson = (await gtxRes.json()) as unknown;
          const segments = Array.isArray(gtxJson) && Array.isArray(gtxJson[0])
            ? (gtxJson[0] as unknown[])
            : [];
          const translated = segments
            .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
            .join('')
            .trim();
          if (translated) {
            storeAndRespond({
              word,
              reading: readingHint,
              meaning: translated.slice(0, 180),
              partOfSpeech: lang === 'en' ? 'Vocabulary' : 'Kosakata',
            });
            return;
          }
        }
      } catch {
        // Fall through to 502 error
      }

      res.status(502).json({
        error:
          lang === 'en'
            ? 'Could not look up the meaning right now. Please try again.'
            : 'Arti kosakata belum dapat diambil saat ini. Coba lagi sebentar.',
      });
    },
  );

  // =========================================================================
  // 3-Day Curated Reading Batch Engine (Download -> Sort N5-N1 -> Auto-Adapt)
  // Formula: X = 3 days x 2 articles/day = 6 articles per JLPT level (30 total)
  // =========================================================================
  const READING_BATCH_FILE_PATH = path.join(
    os.tmpdir(),
    'utamago-reading-3day-batch-v3.json',
  );
  const READING_QUIZZES_FILE_PATH = path.join(
    os.tmpdir(),
    'utamago-reading-quizzes-v4.json',
  );
  const READING_BATCH_VERSION = 3;
  let activeReadingBatch: ReadingBatchStore | null = null;
  let activeReadingBatchPromise: Promise<ReadingBatchStore> | null = null;

  function loadReadingQuizzesFromDisk(): void {
    // 1. Hydrate from bundled curated reading quiz seed so all 30 curated articles respond in <5ms
    const seedCandidates = [
      path.resolve(process.cwd(), 'public', 'data', 'reading-quiz-seed.json'),
      path.resolve(process.cwd(), 'dist', 'data', 'reading-quiz-seed.json'),
    ];
    for (const seedPath of seedCandidates) {
      try {
        if (!fs.existsSync(seedPath)) continue;
        const rawSeed = fs.readFileSync(seedPath, 'utf8');
        const parsedSeed = JSON.parse(rawSeed) as {
          batchId?: string;
          packs?: Record<string, ArticleStudyPackResponse>;
        };
        if (parsedSeed?.packs && typeof parsedSeed.packs === 'object') {
          const farFuture = Date.now() + 365 * 24 * 60 * 60 * 1000;
          for (const [k, pack] of Object.entries(parsedSeed.packs)) {
            if (!pack || !Array.isArray(pack.questions) || pack.questions.length === 0) {
              continue;
            }
            readingQuizCache.set(`seed::${k}`, {
              expiresAt: farFuture,
              payload: pack,
            });
            if (pack.articleId) {
              readingQuizCache.set(
                `v4::${pack.articleId}::${pack.level}::${pack.lang}`,
                {
                  expiresAt: farFuture,
                  payload: pack,
                },
              );
            }
          }
          break;
        }
      } catch {
        // Ignore unreadable seed file
      }
    }

    // 2. Overlay any newer runtime-generated quizzes persisted in /tmp
    try {
      if (!fs.existsSync(READING_QUIZZES_FILE_PATH)) return;
      const raw = fs.readFileSync(READING_QUIZZES_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Record<
        string,
        { expiresAt: number; payload: ArticleStudyPackResponse }
      >;
      if (!parsed || typeof parsed !== 'object') return;
      const now = Date.now();
      for (const [k, entry] of Object.entries(parsed)) {
        if (
          entry &&
          typeof entry.expiresAt === 'number' &&
          entry.expiresAt > now &&
          entry.payload &&
          Array.isArray(entry.payload.questions)
        ) {
          readingQuizCache.set(k, entry);
        }
      }
    } catch {
      // Ignore corrupt quiz cache file
    }
  }

  function saveReadingQuizzesToDisk(): void {
    try {
      const now = Date.now();
      const obj: Record<
        string,
        { expiresAt: number; payload: ArticleStudyPackResponse }
      > = {};
      for (const [k, entry] of readingQuizCache.entries()) {
        if (entry.expiresAt > now) {
          obj[k] = entry;
        }
      }
      const tmpPath = `${READING_QUIZZES_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(obj), 'utf8');
      fs.renameSync(tmpPath, READING_QUIZZES_FILE_PATH);
    } catch {
      // Non-fatal
    }
  }

  loadReadingQuizzesFromDisk();

  async function generateGeminiJsonWithFallback(
    ai: GoogleGenAI,
    contents: string,
    responseSchema: Record<string, unknown>,
    timeoutMs: number,
    label: string,
  ): Promise<string> {
    const preferredModels: readonly GeminiTextModel[] = [
      'gemini-3.5-flash-lite',
      'gemini-4-hydrogen',
    ];
    const models = getAvailableTextModels(preferredModels);
    if (models.length === 0) {
      throw new Error(`${label}: RESOURCE_EXHAUSTED (models in quota cooldown)`);
    }
    let lastErr: unknown = null;
    for (const model of models) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents,
            config: {
              thinkingConfig: {
                thinkingLevel:
                  model === 'gemini-3.5-flash-lite'
                    ? ThinkingLevel.MINIMAL
                    : ThinkingLevel.LOW,
              },
              responseMimeType: 'application/json',
              responseSchema,
            },
          }),
          timeoutMs,
          `${label} (${model})`,
        );
        const text = (response.text ?? '').trim();
        if (text) return text;
        throw new Error('Empty model response');
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (isGeminiQuotaError(err)) {
          const cooldownSec = markTextModelQuotaExhausted(model, err);
          console.info(
            `[ReadingBatch] ${label} (${model}) quota reached; cooling down ${cooldownSec}s.`,
          );
        } else {
          console.warn(`[ReadingBatch] ${label} (${model}) failed:`, msg.slice(0, 160));
        }
        if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    throw lastErr ?? new Error(`${label} failed on all models`);
  }

  function parseModelJsonObject<T>(raw: string): T {
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start >= 0 && end > start) {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      }
      throw new Error('Malformed JSON object from model');
    }
  }

  function parseReadingBatchFile(filePath: string): ReadingBatchStore | null {
    try {
      if (!fs.existsSync(filePath)) return null;
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ReadingBatchStore>;
      if (
        parsed.version !== READING_BATCH_VERSION ||
        typeof parsed.generatedAt !== 'string' ||
        typeof parsed.nextRefreshAt !== 'string' ||
        !parsed.levels
      ) {
        return null;
      }
      for (const lvl of READING_BATCH_LEVELS) {
        if (!Array.isArray(parsed.levels[lvl])) return null;
      }
      return parsed as ReadingBatchStore;
    } catch {
      return null;
    }
  }

  function loadReadingBatchFromDisk(): ReadingBatchStore | null {
    const primary = parseReadingBatchFile(READING_BATCH_FILE_PATH);
    if (primary) return primary;

    // Fallback to bundled seed snapshot so cold starts serve reading articles immediately
    const seedCandidates = [
      path.resolve(process.cwd(), 'public', 'data', 'reading-batch-seed.json'),
      path.resolve(process.cwd(), 'dist', 'data', 'reading-batch-seed.json'),
    ];
    for (const candidate of seedCandidates) {
      const seed = parseReadingBatchFile(candidate);
      if (seed) return seed;
    }
    return null;
  }

  function saveReadingBatchToDisk(batch: ReadingBatchStore): void {
    try {
      const tmpPath = `${READING_BATCH_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(batch), 'utf8');
      fs.renameSync(tmpPath, READING_BATCH_FILE_PATH);
    } catch (err) {
      console.warn(
        '[ReadingBatch] Failed to persist batch file:',
        err instanceof Error ? err.message : 'unknown error',
      );
    }
  }

  async function mapWithConcurrency<T, R>(
    items: T[],
    concurrency: number,
    worker: (item: T, index: number) => Promise<R>,
  ): Promise<R[]> {
    const results = new Array<R>(items.length);
    let cursor = 0;
    const runners = Array.from(
      { length: Math.min(concurrency, items.length) },
      async () => {
        while (true) {
          const idx = cursor;
          cursor += 1;
          if (idx >= items.length) break;
          results[idx] = await worker(items[idx], idx);
        }
      },
    );
    await Promise.all(runners);
    return results;
  }

  function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    label: string,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`${label} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        },
      );
    });
  }

  async function downloadFullNewsPool(): Promise<JapaneseNewsItem[]> {
    const sources: NewsSourceId[] = ['yasashii', 'nippon-ja', 'bbc-ja'];
    const feedResults = await Promise.allSettled(
      sources.map(async (sourceId) => {
        const feedUrl = resolveAllowlistedFeedUrl(sourceId);
        if (!feedUrl || !isSafeFeedHostUrl(feedUrl, sourceId)) return [];
        const { text: xml } = await fetchAllowlistedText(
          feedUrl,
          (candidate) => isSafeFeedHostUrl(candidate, sourceId),
          'application/rss+xml, application/xml, text/xml;q=0.9',
          READING_NEWS_MAX_BYTES,
          { timeoutMs: 9_000, maxAttempts: 1 },
        );
        if (sourceId === 'yasashii') return parseYasashiiAsahiRss(xml, 14);
        if (sourceId === 'nippon-ja') return parseNipponJaRss(xml, 8);
        return parseBbcJapaneseRss(xml, 8);
      }),
    );

    const yasashiiItems =
      feedResults[0].status === 'fulfilled' ? feedResults[0].value : [];
    const nipponRss =
      feedResults[1].status === 'fulfilled' ? feedResults[1].value : [];
    const bbcRss =
      feedResults[2].status === 'fulfilled' ? feedResults[2].value : [];

    const externalRssItems = [...nipponRss, ...bbcRss];
    const fetchedExternal = await mapWithConcurrency(
      externalRssItems,
      8,
      async (rssItem): Promise<JapaneseNewsItem | null> => {
        if (!isSafeArticleFetchUrl(rssItem.articleUrl, rssItem.sourceId)) {
          return null;
        }
        try {
          const { text: html } = await fetchAllowlistedText(
            rssItem.articleUrl,
            (candidate) => isSafeArticleFetchUrl(candidate, rssItem.sourceId),
            'text/html, application/xhtml+xml;q=0.9',
            READING_ARTICLE_MAX_BYTES,
            { timeoutMs: 7_500, maxAttempts: 1 },
          );
          const blocks =
            rssItem.sourceId === 'nippon-ja'
              ? parseNipponArticleHtml(html)
              : parseBbcJapaneseArticleHtml(html);
          if (blocks.length === 0) return null;
          const plainBody = blocks.map((b) => b.plainText).join('\n').trim();
          if (plainBody.length < 60) return null;
          return {
            ...rssItem,
            blocks,
            plainBody,
            hasFullBodyInFeed: true,
          };
        } catch {
          return null;
        }
      },
    );

    const pool: JapaneseNewsItem[] = [];
    const seenUrls = new Set<string>();
    for (const item of [
      ...yasashiiItems,
      ...fetchedExternal.filter((x): x is JapaneseNewsItem => x !== null),
    ]) {
      if (item.blocks.length === 0 || item.plainBody.length < 40) continue;
      if (seenUrls.has(item.articleUrl)) continue;
      seenUrls.add(item.articleUrl);
      pool.push(item);
    }

    return pool;
  }

  interface ArticleClassificationMeta {
    level: ReadingBatchJlptLevel;
    reason?: string;
    keyGrammar?: string[];
    outlierVocab?: string[];
  }

  async function classifyPoolWithGemini(
    pool: JapaneseNewsItem[],
  ): Promise<Map<string, ArticleClassificationMeta>> {
    const map = new Map<string, ArticleClassificationMeta>();
    for (const item of pool) {
      map.set(item.id, { level: classifyArticleLevelHeuristic(item) });
    }

    const ai = getGeminiExplainClient();
    if (!ai || pool.length === 0) return map;
    if (!aiDailyQuota.consume(null, 'reading_batch').allowed) return map;

    const summaries = pool.map((item) => {
      const metrics = analyzeJapaneseReadability(item.plainBody);
      return {
        id: item.id,
        source: item.sourceId,
        hasFurigana: item.hasFurigana,
        charCount: metrics.charCount,
        kanjiRatio: metrics.kanjiRatio,
        title: item.titlePlain.slice(0, 80),
        excerpt: item.plainBody.slice(0, 320),
      };
    });

    const prompt = [
      'Kamu adalah seorang pengajar bahasa Jepang dan ahli kurikulum JLPT (N5 sampai N1).',
      'Tugasmu adalah menganalisis dan mengklasifikasikan setiap artikel berita bahasa Jepang berikut ke dalam satu level JLPT yang paling sesuai (N5, N4, N3, N2, atau N1).',
      '',
      'Gunakan 4 kriteria ini untuk menilai:',
      '1. Tata Bahasa (Bunpou): Pola kalimat dominan yang digunakan (bukan hanya satu pola tersulit, tapi pola yang paling sering muncul).',
      '2. Kosakata (Goi): Tingkat kesulitan kata kerja, kata sifat, dan istilah umum.',
      '3. Kanji: Tingkat kerumitan kanji (abaikan jika teks dilengkapi furigana, nilai dari tingkat kesulitannya).',
      '4. Struktur Kalimat: Panjang kalimat, penggunaan kalimat majemuk, bentuk pasif/kausatif, dan gaya bahasa jurnalistik (seperti bentuk である, penghilangan partikel, atau gaya koran).',
      '',
      'Aturan Penting (Wajib Diikuti):',
      '- Abaikan Proper Nouns: Nama orang, nama kota, nama perusahaan, atau nama jabatan tidak boleh menaikkan level teks menjadi N1.',
      '- Fokus pada Pemahaman Keseluruhan: Jika 80% teks adalah N3 tetapi ada 1-2 kosakata N1, tetap klasifikasikan sebagai N3 (tulis kosakata N1 tersebut di outlierVocab).',
      '- Artikel NHK News Web Easy / Yasashii Asahi yang masih memuat istilah ekonomi, bisnis, pemerintahan, konstruksi, atau pola N3 (seperti 経済効果, 買収, 起工式, 設備, 〜以来, 〜を理由とする, 〜によると) WAJIB diklasifikasikan sebagai N3 (JANGAN N5, dan hanya N4 jika seluruh kosakata & tata bahasanya benar-benar keseharian tingkat dasar N4).',
      '',
      'Kembalikan JSON dengan field: id, level (N5/N4/N3/N2/N1), reason (1-2 kalimat singkat dalam bahasa Indonesia), keyGrammar (array 2-3 pola bunpou kunci), dan outlierVocab (array kosakata sulit yang lebih tinggi dari level utama, boleh kosong).',
      '',
      JSON.stringify(summaries),
    ].join('\n');

    try {
      const rawText = await generateGeminiJsonWithFallback(
        ai,
        prompt,
        {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  level: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  keyGrammar: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  outlierVocab: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['id', 'level', 'reason', 'keyGrammar', 'outlierVocab'],
              },
            },
          },
          required: ['items'],
        },
        26_000,
        'ReadingBatch classify',
      );

      const parsed = parseModelJsonObject<{
        items?: Array<{
          id?: string;
          level?: string;
          reason?: string;
          keyGrammar?: string[];
          outlierVocab?: string[];
        }>;
      }>(rawText);
      if (Array.isArray(parsed.items)) {
        for (const row of parsed.items) {
          const id = typeof row?.id === 'string' ? row.id.trim() : '';
          const lvl =
            typeof row?.level === 'string'
              ? row.level.trim().toUpperCase()
              : '';
          if (id && map.has(id) && ALLOWED_READING_LEVELS.has(lvl)) {
            const reason =
              typeof row.reason === 'string'
                ? sanitizeAiSlopText(row.reason, 220)
                : undefined;
            const keyGrammar = Array.isArray(row.keyGrammar)
              ? row.keyGrammar
                  .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
                  .map((g) => g.trim().slice(0, 60))
                  .slice(0, 3)
              : undefined;
            const outlierVocab = Array.isArray(row.outlierVocab)
              ? row.outlierVocab
                  .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                  .map((v) => v.trim().slice(0, 60))
                  .slice(0, 5)
              : undefined;
            map.set(id, {
              level: lvl as ReadingBatchJlptLevel,
              reason: reason || undefined,
              keyGrammar: keyGrammar && keyGrammar.length > 0 ? keyGrammar : undefined,
              outlierVocab: outlierVocab && outlierVocab.length > 0 ? outlierVocab : undefined,
            });
          }
        }
      }
    } catch (err) {
      console.warn(
        '[ReadingBatch] Gemini classification fallback to heuristic:',
        err instanceof Error ? err.message.slice(0, 200) : 'unknown error',
      );
    }

    return map;
  }

  function buildAdaptedCuratedArticle(
    donor: JapaneseNewsItem,
    donorLevel: ReadingBatchJlptLevel,
    targetLevel: ReadingBatchJlptLevel,
    rawTitle: string,
    rawParas: string[],
    reason?: string,
    keyGrammar?: string[],
  ): CuratedReadingArticle | null {
    const cleanTitle = rawTitle.trim();
    const cleanParas = rawParas
      .map((p) => (typeof p === 'string' ? p.trim() : ''))
      .filter((p) => p.length >= 10)
      .slice(0, 14);

    if (!cleanTitle || cleanParas.length < 2) return null;

    const titleSegments = parseSafeRubyHtml(cleanTitle);
    const titlePlain = segmentsToPlainText(titleSegments) || donor.titlePlain;
    const blocks: NewsContentBlock[] = cleanParas
      .map((paraHtml) => {
        const segments = parseSafeRubyHtml(paraHtml);
        const plainText = segmentsToPlainText(segments);
        return { kind: 'p' as const, segments, plainText };
      })
      .filter((b) => b.plainText.length >= 8);

    if (blocks.length < 2) return null;

    const plainBody = blocks.map((b) => b.plainText).join('\n').trim();
    const hasFurigana =
      titleSegments.some((s) => Boolean(s.reading)) ||
      blocks.some((b) => b.segments.some((s) => Boolean(s.reading)));
    const metrics = analyzeJapaneseReadability(plainBody);

    return {
      ...donor,
      id: `${donor.id}-adapt-${targetLevel.toLowerCase()}`,
      titlePlain,
      titleSegments,
      excerptPlain: blocks[0]?.plainText.slice(0, 140),
      blocks,
      plainBody,
      hasFullBodyInFeed: true,
      hasFurigana,
      assignedLevel: targetLevel,
      originalLevel: donorLevel,
      isAdapted: true,
      adaptedFromLevel: donorLevel,
      estimatedMinutes: metrics.estimatedMinutes,
      kanjiRatio: metrics.kanjiRatio,
      classificationReason:
        reason ||
        (targetLevel === 'N5'
          ? 'Berita asli ini disederhanakan khusus untuk pemula JLPT N5 dengan kalimat pendek, tata bahasa です/ます dasar, dan furigana lengkap.'
          : `Berita asli dari level ${donorLevel} ini disesuaikan agar tata bahasa dan kosakatanya cocok untuk level JLPT ${targetLevel}.`),
      keyGrammar:
        keyGrammar && keyGrammar.length > 0
          ? keyGrammar
          : targetLevel === 'N5'
            ? ['〜は〜です', '〜ます / 〜ました', '〜で / 〜に / 〜を']
            : undefined,
    };
  }

  async function adaptBatchForLevel(
    ai: GoogleGenAI,
    plans: Array<{
      donor: JapaneseNewsItem;
      donorLevel: ReadingBatchJlptLevel;
      targetLevel: ReadingBatchJlptLevel;
    }>,
    targetLevel: ReadingBatchJlptLevel,
  ): Promise<Map<string, CuratedReadingArticle>> {
    const out = new Map<string, CuratedReadingArticle>();
    if (plans.length === 0) return out;

    const wantsFurigana = targetLevel === 'N5' || targetLevel === 'N4';
    const levelRules: Record<ReadingBatchJlptLevel, string> = {
      N5: [
        'STRICT JLPT N5 ABSOLUTE BEGINNER LEVEL (super easy, textbook Genki 1 / Minna no Nihongo Lesson 1-20 style):',
        '- Write ONLY 3 to 4 very short paragraphs (140 to 210 Japanese characters total per article).',
        '- Every sentence MUST be a single short clause (under 22 Japanese characters per sentence). Put spaces between phrases (bunsetsu) for easy reading.',
        '- Use ONLY basic JLPT N5 grammar: 〜は〜です, 〜ます / 〜ました / 〜ません, 〜があります / 〜います, basic い/な adjectives, 〜たいです, 〜てください, 〜から, 〜と〜.',
        '- STRICTLY FORBIDDEN at N5: passive (〜られる), causative, 〜べき, 〜てほしい, 〜ことができます, 〜てくれる, 〜たり〜たり, politics/economics/corporate/legal terms, and rare proper-noun Kanji!',
        '- Write mostly in Hiragana and Katakana. Use ONLY basic JLPT N5 Kanji (日, 人, 今, 年, 月, 大, 小, 行, 来, 見, 食, 山, 川, 車, 電, 話, 学, 校, 友, 家, 水, 雨, 花, 国, 前, 後, 上, 下, 中, 新, 高, 安, 時, 分, 円, 男, 女, 子, 町, 店, 買, 休, 母, 名, 魚, 寺, 白). Write all harder words in plain Hiragana or rephrase with everyday words.',
        '- Wrap EVERY SINGLE Kanji (kanji stem ONLY, keep okurigana outside <ruby>) in <ruby>漢字<rt>かんじ</rt></ruby> tags so zero Kanji are left without furigana.',
      ].join('\n'),
      N4: [
        'STRICT JLPT N4 ELEMENTARY LEVEL (Minna no Nihongo Lesson 26-50 / Genki 2 style):',
        '- Write 4 clear paragraphs (220 to 320 Japanese characters total per article). Keep sentences concise and put spaces between phrases (bunsetsu) when helpful.',
        '- Use clear, everyday polite Japanese (です/ます) with N5-N4 grammar: 〜と思います, 〜たり〜たり, 〜ことができます, 〜ので, 〜予定です, 〜たあとで, 〜てみてください, 〜ようです.',
        '- STRICTLY FORBIDDEN at N4: N3/N2 news, corporate, construction, or economic jargon (e.g. 買収, 経済効果, 内訳, 起工式, 円筒形, 設備, 契約, 運営する, 〜以来, 〜を理由とする, 〜によると, 〜ことで). Always paraphrase news facts into everyday conversational words.',
        '- Wrap EVERY SINGLE Kanji (kanji stem ONLY, keep okurigana outside <ruby>) in <ruby>漢字<rt>かんじ</rt></ruby> tags so zero Kanji are left without furigana.',
      ].join('\n'),
      N3: 'JLPT N3 intermediate level: 5 to 7 well-structured paragraphs (480-720 Japanese characters). Use clear modern Japanese news style with N3 grammar and everyday Kanji. Do not use ruby tags.',
      N2: 'JLPT N2 upper-intermediate level: 6 to 8 paragraphs (700-1000 Japanese characters). Use formal Japanese newspaper style with N2 connectors and compound Kanji. Do not use ruby tags.',
      N1: 'JLPT N1 advanced level: 6 to 9 paragraphs (850-1200 Japanese characters). Use sophisticated Japanese journalism phrasing, nuanced clauses, and N1-level Kanji compounds. Do not use ruby tags.',
    };

    const payload = plans.map((p) => ({
      donorId: p.donor.id,
      title: p.donor.titlePlain.slice(0, 100),
      body: p.donor.plainBody.slice(0, 950),
    }));

    const prompt = [
      `Kamu adalah pengajar JLPT profesional. Tugasmu menulis ulang ${plans.length} artikel berita Jepang asli di bawah ini agar BENAR-BENAR sesuai untuk pembaca JLPT ${targetLevel}, sambil tetap setia pada fakta inti berita aslinya.`,
      '',
      `Aturan Ketat untuk JLPT ${targetLevel}:`,
      levelRules[targetLevel],
      '',
      'Aturan Tambahan:',
      '1. Pertahankan fakta inti (siapa, di mana, apa yang terjadi) dari berita aslinya, jangan mengarang kejadian baru.',
      wantsFurigana
        ? '2. Gunakan HANYA tag <ruby>漢字<rt>ふりがな</rt></ruby> untuk semua kanji (jangan pakai tag HTML lain).'
        : '2. Gunakan teks Jepang polos tanpa tag HTML atau markdown.',
      '3. Kembalikan JSON object { "articles": [...] } dengan jumlah item yang sama persis dan donorId yang cocok.',
      '',
      JSON.stringify(payload),
    ].join('\n');

    try {
      const rawText = await generateGeminiJsonWithFallback(
        ai,
        prompt,
        {
          type: Type.OBJECT,
          properties: {
            articles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  donorId: { type: Type.STRING },
                  titleRuby: { type: Type.STRING },
                  paragraphsRuby: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  keyGrammar: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['donorId', 'titleRuby', 'paragraphsRuby'],
              },
            },
          },
          required: ['articles'],
        },
        36_000,
        `ReadingBatch adaptBatch ${targetLevel}`,
      );

      const parsed = parseModelJsonObject<{
        articles?: Array<{
          donorId?: string;
          titleRuby?: string;
          paragraphsRuby?: string[];
          keyGrammar?: string[];
        }>;
      }>(rawText);

      const planById = new Map(plans.map((p) => [p.donor.id, p]));
      if (Array.isArray(parsed.articles)) {
        for (const row of parsed.articles) {
          const donorId =
            typeof row?.donorId === 'string' ? row.donorId.trim() : '';
          const plan = planById.get(donorId);
          if (!plan) continue;
          const built = buildAdaptedCuratedArticle(
            plan.donor,
            plan.donorLevel,
            targetLevel,
            typeof row.titleRuby === 'string' ? row.titleRuby : '',
            Array.isArray(row.paragraphsRuby) ? row.paragraphsRuby : [],
            undefined,
            Array.isArray(row.keyGrammar) ? row.keyGrammar.slice(0, 3) : undefined,
          );
          if (built) {
            out.set(donorId, built);
          }
        }
      }
    } catch (err) {
      console.warn(
        `[ReadingBatch] Batch adaptation failed for ${targetLevel}:`,
        err instanceof Error ? err.message.slice(0, 200) : 'unknown error',
      );
    }

    return out;
  }

  function toCuratedArticle(
    item: JapaneseNewsItem,
    level: ReadingBatchJlptLevel,
    meta?: ArticleClassificationMeta,
  ): CuratedReadingArticle {
    const metrics = analyzeJapaneseReadability(item.plainBody);
    return {
      ...item,
      assignedLevel: level,
      originalLevel: level,
      isAdapted: false,
      estimatedMinutes: metrics.estimatedMinutes,
      kanjiRatio: metrics.kanjiRatio,
      classificationReason: meta?.reason,
      keyGrammar: meta?.keyGrammar,
      outlierVocab: meta?.outlierVocab,
    };
  }

  async function buildThreeDayReadingBatch(): Promise<ReadingBatchStore> {
    const pool = await downloadFullNewsPool();
    if (pool.length === 0) {
      throw new Error('Tidak ada berita Jepang yang berhasil diunduh saat ini.');
    }

    const metaMap = await classifyPoolWithGemini(pool);
    const classified = pool.map((item) => ({
      item,
      level: metaMap.get(item.id)?.level ?? classifyArticleLevelHeuristic(item),
    }));

    const { buckets, donorPlans } = planLevelRebalancing(
      classified,
      READING_TARGET_PER_LEVEL,
    );

    const levels: Record<ReadingBatchJlptLevel, CuratedReadingArticle[]> = {
      N5: buckets.N5.map((it) => toCuratedArticle(it, 'N5', metaMap.get(it.id))),
      N4: buckets.N4.map((it) => toCuratedArticle(it, 'N4', metaMap.get(it.id))),
      N3: buckets.N3.map((it) => toCuratedArticle(it, 'N3', metaMap.get(it.id))),
      N2: buckets.N2.map((it) => toCuratedArticle(it, 'N2', metaMap.get(it.id))),
      N1: buckets.N1.map((it) => toCuratedArticle(it, 'N1', metaMap.get(it.id))),
    };

    const ai = getGeminiExplainClient();
    if (donorPlans.length > 0) {
      // Group scarce plans by targetLevel so each scarce level needs ONLY 1 Gemini API call!
      const plansByTarget = new Map<
        ReadingBatchJlptLevel,
        Array<{
          donor: JapaneseNewsItem;
          donorLevel: ReadingBatchJlptLevel;
          targetLevel: ReadingBatchJlptLevel;
        }>
      >();
      for (const plan of donorPlans) {
        const list = plansByTarget.get(plan.targetLevel) ?? [];
        list.push(plan);
        plansByTarget.set(plan.targetLevel, list);
      }

      for (const [targetLevel, levelPlans] of plansByTarget.entries()) {
        const adaptedMap =
          ai && aiDailyQuota.consume(null, 'reading_batch').allowed
            ? await adaptBatchForLevel(ai, levelPlans, targetLevel)
            : new Map<string, CuratedReadingArticle>();

        for (const plan of levelPlans) {
          if (levels[targetLevel].length >= READING_TARGET_PER_LEVEL) break;
          const adapted = adaptedMap.get(plan.donor.id);
          if (adapted) {
            levels[targetLevel].push(adapted);
          } else {
            const fallbackArticle = toCuratedArticle(
              plan.donor,
              targetLevel,
              metaMap.get(plan.donor.id),
            );
            fallbackArticle.originalLevel = plan.donorLevel;
            fallbackArticle.id = `${plan.donor.id}-curated-${targetLevel.toLowerCase()}`;
            levels[targetLevel].push(fallbackArticle);
          }
        }
      }
    }

    // Guarantee N5 and N4 articles are ALWAYS rewritten to true beginner/elementary JLPT
    // difficulty with complete furigana (<ruby>), even if a raw Yasashii Asahi article was
    // placed directly into buckets.N5 or buckets.N4
    if (ai) {
      for (const beginnerLevel of ['N5', 'N4'] as const) {
        const needsBeginnerAdaptation = levels[beginnerLevel].filter(
          (art) => !art.isAdapted || !art.hasFurigana,
        );
        if (needsBeginnerAdaptation.length === 0) continue;

        const beginnerPlans = needsBeginnerAdaptation.map((art) => ({
          donor: art,
          donorLevel: art.originalLevel,
          targetLevel: beginnerLevel,
        }));
        const enrichedMap = await adaptBatchForLevel(
          ai,
          beginnerPlans,
          beginnerLevel,
        );
        if (enrichedMap.size > 0) {
          levels[beginnerLevel] = levels[beginnerLevel].map(
            (art) => enrichedMap.get(art.id) ?? art,
          );
        }
      }
    }

    const nowDate = new Date();
    const batch: ReadingBatchStore = {
      version: READING_BATCH_VERSION,
      batchId: createBatchIdFromDate(nowDate),
      generatedAt: nowDate.toISOString(),
      nextRefreshAt: new Date(
        nowDate.getTime() + READING_CYCLE_MS,
      ).toISOString(),
      cycleDays: READING_CYCLE_DAYS,
      articlesPerDay: READING_ARTICLES_PER_DAY,
      targetPerLevel: READING_TARGET_PER_LEVEL,
      levels,
    };

    activeReadingBatch = batch;
    saveReadingBatchToDisk(batch);
    return batch;
  }

  async function ensureFreshThreeDayBatch(): Promise<ReadingBatchStore> {
    if (!activeReadingBatch) {
      const onDisk = loadReadingBatchFromDisk();
      if (onDisk) {
        activeReadingBatch = onDisk;
      }
    }

    if (
      activeReadingBatch &&
      isReadingBatchFresh(activeReadingBatch.generatedAt)
    ) {
      return activeReadingBatch;
    }

    if (!activeReadingBatchPromise) {
      activeReadingBatchPromise = buildThreeDayReadingBatch().finally(() => {
        activeReadingBatchPromise = null;
      });
    }

    // Stale-while-revalidate: if we already have a persisted or bundled seed batch,
    // return it immediately so requests never hang 30-60s waiting for RSS + Gemini.
    if (activeReadingBatch) {
      void activeReadingBatchPromise.catch((err) => {
        console.warn(
          '[ReadingBatch] Background refresh failed; keeping cached batch:',
          err instanceof Error ? err.message : 'unknown error',
        );
      });
      return activeReadingBatch;
    }

    return await activeReadingBatchPromise;
  }

  // Hydrate persisted 3-day batch on startup and auto-refresh every 3 days (checked hourly)
  activeReadingBatch = loadReadingBatchFromDisk();
  setTimeout(() => {
    if (
      !activeReadingBatch ||
      !isReadingBatchFresh(activeReadingBatch.generatedAt)
    ) {
      void ensureFreshThreeDayBatch().catch((err) => {
        console.warn(
          '[ReadingBatch] Startup warmup skipped:',
          err instanceof Error ? err.message : 'unknown error',
        );
      });
    }
  }, 3_000).unref();

  setInterval(() => {
    if (
      !activeReadingBatch ||
      !isReadingBatchFresh(activeReadingBatch.generatedAt)
    ) {
      void ensureFreshThreeDayBatch().catch((err) => {
        console.warn(
          '[ReadingBatch] Scheduled 3-day refresh failed:',
          err instanceof Error ? err.message : 'unknown error',
        );
      });
    }
  }, 60 * 60 * 1000).unref();

  app.get('/api/reading-batch', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    if (
      !checkBucketRateLimit(
        readingNewsRateBuckets,
        clientIp,
        READING_NEWS_RATE_MAX,
      )
    ) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan bacaan. Coba lagi sebentar.',
      });
      return;
    }

    const rawLevel = String(req.query.level ?? 'N5').trim().toUpperCase();
    const level: ReadingBatchJlptLevel = ALLOWED_READING_LEVELS.has(rawLevel)
      ? (rawLevel as ReadingBatchJlptLevel)
      : 'N5';

    try {
      const batch = await ensureFreshThreeDayBatch();
      const levelCounts: Record<ReadingBatchJlptLevel, number> = {
        N5: batch.levels.N5.length,
        N4: batch.levels.N4.length,
        N3: batch.levels.N3.length,
        N2: batch.levels.N2.length,
        N1: batch.levels.N1.length,
      };
      const payload: ReadingLevelBatchResponse = {
        batchId: batch.batchId,
        level,
        generatedAt: batch.generatedAt,
        nextRefreshAt: batch.nextRefreshAt,
        cycleDays: batch.cycleDays,
        articlesPerDay: batch.articlesPerDay,
        targetPerLevel: batch.targetPerLevel,
        levelCounts,
        items: batch.levels[level],
      };

      res
        .status(200)
        .setHeader('Cache-Control', 'public, max-age=300')
        .json(payload);
    } catch (err) {
      console.error(
        '[ReadingBatch] Failed to serve reading batch:',
        err instanceof Error ? err.message : 'unknown error',
      );
      res.status(502).json({
        error:
          'Paket bacaan 3 hari sedang disiapkan atau sumber berita belum dapat dijangkau. Coba muat ulang sebentar lagi.',
      });
    }
  });

  app.get('/privacy-policy', (_req, res) => {
    res
      .status(200)
      .type('text/html; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=300')
      .send(
        renderLegalDocumentHtml({
          title: 'Kebijakan Privasi (Privacy Policy)',
          description:
            'Kebijakan Privasi resmi aplikasi belajar bahasa Jepang dan persiapan JLPT UtamaGo!.',
          heading: 'Kebijakan Privasi UtamaGo! (Privacy Policy)',
          updatedLabel: `Versi ${APP_VERSION} · Diperbarui ${LEGAL_EFFECTIVE_DATE_ID} · Pengembang: UtamaGo! (Ryan Alief Utama)`,
          alternateHref: '/delete-account',
          alternateLabel: 'Panduan Hapus Akun Permanen',
          bodyHtml: `
            <p>Kebijakan Privasi ini menjelaskan bagaimana <strong>UtamaGo! (${APP_VERSION})</strong> mengumpulkan, menggunakan, menyimpan, dan melindungi informasi pengguna saat kamu menggunakan aplikasi web maupun aplikasi Android UtamaGo!.</p>

            <div class="callout">
              <p><strong>Ringkasan Singkat:</strong> UtamaGo! 100% gratis tanpa iklan pelacak dan tidak pernah menjual data pribadi. Progres belajar (Kartu Hafalan, Tersimpan, catatan, kuis, dan Try Out) disimpan lokal di perangkat dan disinkronkan ke akunmu saat login, serta dapat dihapus permanen kapan saja.</p>
            </div>

            <h2>1. Data yang Kami Kumpulkan</h2>
            <ul>
              <li><strong>Informasi Akun:</strong> Alamat email, username, nama panggilan (opsional), preferensi avatar, level JLPT saat ini &amp; target, serta target durasi belajar harian.</li>
              <li><strong>Progres &amp; Preferensi Belajar:</strong> Jadwal dan status Kartu Hafalan (Anki SRS), materi yang ditandai dipelajari, item Tersimpan (bookmark &amp; catatan pribadi), riwayat Terakhir Dibuka, XP, streak harian, hasil Kuis Cepat/Arena/Try Out, serta preferensi tampilan dan kecepatan suara. Data disimpan lokal di perangkat (<code>localStorage</code>) dan disinkronkan ke Google Firebase Cloud Firestore saat kamu masuk ke akun.</li>
              <li><strong>Laporan Bug &amp; Masukan (Opsional):</strong> Kategori laporan, isi pesan, dan konteks halaman aktif yang hanya dikirim apabila pengguna secara sukarela mengisi formulir Lapor Bug &amp; Saran.</li>
            </ul>

            <h2>2. Dasar Pemrosesan &amp; Tujuan Penggunaan Data</h2>
            <p>Sesuai <strong>UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</strong>, data diproses berdasarkan persetujuan eksplisit pengguna saat mendaftar akun atau menggunakan fitur terkait, untuk tujuan:</p>
            <ul>
              <li>Menyediakan autentikasi akun (masuk, daftar, dan reset kata sandi).</li>
              <li>Menyinkronkan progres belajar, materi tersimpan, dan Kartu Hafalan lintas perangkat.</li>
              <li>Menyimpan preferensi tampilan (bahasa ID/EN, tema terang/gelap, Mode Mahir, kecepatan suara Jepang).</li>
              <li>Menjaga keamanan layanan (pembatasan trafik / rate limiting) dan menanggapi laporan kesalahan materi atau bug teknis.</li>
            </ul>

            <h2>3. Keamanan Data, Layanan Pihak Ketiga &amp; Transfer Lintas Negara</h2>
            <p>UtamaGo! <strong>tidak menjual data pribadi</strong> pengguna kepada pihak mana pun dan <strong>tidak memasang pelacak iklan pihak ketiga</strong>. Seluruh pengiriman data dienkripsi menggunakan HTTPS/TLS.</p>
            <ul>
              <li><strong>Google Firebase &amp; Hosting Cloud:</strong> Autentikasi akun (Authentication), penyimpanan progres cloud (Cloud Firestore dengan aturan akses khusus pemilik), dan hosting web (Vercel/Google Cloud) dapat memproses data di server luar wilayah Indonesia dengan standar keamanan internasional.</li>
              <li><strong>Google Gemini API &amp; Google Translate:</strong> Teks soal/kosakata yang dikirim dari fitur Pembahasan AI Try Out, kuis bacaan Dokkai, atau kamus konteks diproses tanpa menyertakan email atau nama akun. Alamat IP diproses sementara di memori server untuk keamanan dan rate limiting, tidak disimpan permanen.</li>
              <li><strong>Suara Pelafalan &amp; Audio Try Out:</strong> Pelafalan kata Jepang memakai suara bawaan perangkat (Web Speech API). Audio Choukai Try Out berdurasi penuh dimuat dari server audio eksternal.</li>
              <li><strong>Data Urutan Goresan Kanji (KanjiVG):</strong> Animasi kakijun Kanji memuat data grafik SVG terbuka dari KanjiVG (CC BY-SA 3.0) dan menyimpannya di cache perangkat tanpa mengirim data pengguna.</li>
              <li><strong>Tautan Eksternal:</strong> Tautan opsional ke UtamaGo! CV, UtamaGo! KK, sumber berita Jepang, dan Instagram pengajar dibuka di luar aplikasi dan mengikuti kebijakan privasi masing-masing layanan.</li>
            </ul>

            <h2>4. Masa Simpan (Retensi) &amp; Hak Subjek Data</h2>
            <ul>
              <li><strong>Retensi Data:</strong> Data akun dan progres belajar disimpan selama akun aktif. Laporan bug dan lampiran screenshot disimpan maksimal 90 hari untuk perbaikan lalu dihapus. Data yang dihapus melalui fitur hapus akun di aplikasi akan dihapus segera (retensi 0 hari).</li>
              <li><strong>Hak Pengguna:</strong> Kamu berhak mengakses dan memperbarui data profil, mengunduh salinan cadangan progres (portabilitas data) melalui <strong>Pengaturan &rarr; Unduh Cadangan (.json)</strong>, serta menghapus akun beserta seluruh data belajar secara permanen kapan saja melalui <strong>Profil / Pengaturan &rarr; Hapus Akun Permanen</strong> atau mengikuti panduan di <a href="/delete-account">/delete-account</a>.</li>
            </ul>

            <div class="callout">
              <p><strong>Disclaimer Non-Afiliasi JLPT:</strong> UtamaGo! adalah aplikasi belajar mandiri independen dan bukan penyelenggara resmi ujian JLPT. UtamaGo! tidak berafiliasi dengan The Japan Foundation maupun Japan Educational Exchanges and Services (JEES). Materi Bahasa Kerja, Konverter Angka/Yen (kurs estimasi), dan skor Try Out hanya untuk latihan mandiri.</p>
            </div>

            <h2>5. Kontak Pengembang (Privacy Contact)</h2>
            <p>Jika ada pertanyaan terkait privasi atau permintaan penghapusan data, hubungi kami melalui email: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
          `,
        }),
      );
  });

  app.get('/delete-account', (_req, res) => {
    res
      .status(200)
      .type('text/html; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=300')
      .send(
        renderLegalDocumentHtml({
          title: 'Hapus Akun & Data (Delete Account)',
          description:
            'Langkah penghapusan akun dan data permanen untuk pengguna aplikasi UtamaGo!.',
          heading: 'Penghapusan Akun & Data UtamaGo! (Account Deletion)',
          updatedLabel: `Versi ${APP_VERSION} · Diperbarui ${LEGAL_EFFECTIVE_DATE_ID} · Pengembang: UtamaGo! (Ryan Alief Utama)`,
          alternateHref: '/privacy-policy',
          alternateLabel: 'Baca Kebijakan Privasi',
          bodyHtml: `
            <p>Pengguna <strong>UtamaGo!</strong> memiliki kendali penuh untuk menghapus akun beserta seluruh data pribadi dan progres belajar secara permanen kapan saja.</p>

            <h2>Cara 1 — Hapus Langsung di Dalam Aplikasi (Otomatis &amp; Instan)</h2>
            <ol>
              <li>Buka aplikasi <strong>UtamaGo!</strong> dan masuk (login) ke akun yang ingin dihapus.</li>
              <li>Buka tab <strong>Profil</strong> (atau ikon <strong>Pengaturan</strong> di pojok kanan atas).</li>
              <li>Pilih menu <strong>Hapus Akun Permanen</strong>.</li>
              <li>Masukkan kata sandi saat ini untuk verifikasi keamanan, ketik <strong>HAPUS</strong>, lalu konfirmasi.</li>
            </ol>

            <h2>Cara 2 — Permintaan via Email (Jika Tidak Bisa Mengakses Aplikasi)</h2>
            <p>Kirim email dari alamat email yang terdaftar di akun UtamaGo! ke <a href="mailto:utamaryan1@gmail.com">utamaryan1@gmail.com</a> dengan subjek <strong>"Permintaan Hapus Akun UtamaGo!"</strong> serta sertakan username akunmu. Permintaan akan diproses maksimal dalam <strong>7 hari kerja</strong>.</p>

            <h2>Data yang Dihapus Secara Permanen</h2>
            <ul>
              <li>Kredensial akun dan alamat email pada <strong>Firebase Authentication</strong>.</li>
              <li>Dokumen profil pengguna (<code>users/{uid}</code>) dan reservasi username (<code>usernames/{username}</code>) di Cloud Firestore.</li>
              <li>Seluruh deck dan progres kartu Anki tersinkronisasi (<code>ankiDecks</code> &amp; <code>ankiCards</code>).</li>
              <li>Laporan bug dan saran yang dikirim menggunakan akun tersebut.</li>
              <li>Data progres belajar lokal yang tersimpan di perangkat saat penghapusan dilakukan dari aplikasi.</li>
            </ul>

            <div class="callout">
              <p><strong>Kebijakan Retensi Data:</strong> Penghapusan melalui menu dalam aplikasi berlangsung langsung dan permanen (<strong>retensi 0 hari</strong>). Data tidak dapat dipulihkan kembali setelah akun dihapus.</p>
            </div>
          `,
        }),
      );
  });

  // Guarantee /api/* errors (e.g. malformed JSON or body-size limits) always return JSON rather than HTML
  app.use(
    '/api',
    (
      err: unknown,
      _req: Request,
      res: Response,
      next: express.NextFunction,
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error:
          status === 413
            ? 'Data permintaan terlalu besar.'
            : status === 400
              ? 'Format permintaan tidak valid.'
              : 'Terjadi kesalahan sementara di server. Silakan coba lagi.',
      });
    },
  );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : undefined,
      },
      appType: 'spa',
    });
    if (disableHmr) {
      app.get('/@vite/client', (_req, res) => {
        res
          .type('application/javascript; charset=utf-8')
          .setHeader('Cache-Control', 'no-cache')
          .send(`const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    app.use(
      '/audio',
      express.static(path.resolve(process.cwd(), 'public', 'audio'), {
        acceptRanges: true,
        maxAge: '365d',
        immutable: true,
      }),
    );
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const NO_CACHE_FILES = new Set([
      'index.html',
      'sw.js',
      'registerSW.js',
      'manifest.webmanifest',
      'version.json',
    ]);
    app.use(
      express.static(distDir, {
        index: false,
        acceptRanges: true,
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (NO_CACHE_FILES.has(base) || base.startsWith('workbox-')) {
            res.setHeader(
              'Cache-Control',
              'no-cache, no-store, must-revalidate',
            );
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (
            filePath.includes(`${path.sep}assets${path.sep}`) ||
            filePath.includes(`${path.sep}audio${path.sep}`)
          ) {
            res.setHeader(
              'Cache-Control',
              'public, max-age=31536000, immutable',
            );
          } else {
            res.setHeader('Cache-Control', 'public, max-age=300');
          }
        },
      }),
    );

    let cachedDistHtml: string | null = null;
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      const indexPath = path.join(distDir, 'index.html');
      try {
        if (cachedDistHtml === null) {
          cachedDistHtml = fs.readFileSync(indexPath, 'utf8');
        }
        const envBase = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
        const proto = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? 'https')
          .split(',')[0]
          .trim();
        const host = String(req.headers['x-forwarded-host'] ?? req.get('host') ?? '')
          .split(',')[0]
          .trim();
        const origin =
          envBase && /^https?:\/\//i.test(envBase)
            ? envBase
            : host && /^[a-z0-9.-]+(?::\d+)?$/i.test(host)
              ? `${proto === 'http' ? 'http' : 'https'}://${host}`
              : '';

        if (origin) {
          const safeOrigin = origin.replace(/"/g, '&quot;');
          const ogImageAbs = `${safeOrigin}/og-card.jpg`;
          const html = cachedDistHtml
            .replace(/content="\/og-card\.jpg"/g, `content="${ogImageAbs}"`)
            .replace(
              '<meta property="og:type" content="website" />',
              `<meta property="og:type" content="website" />\n    <meta property="og:url" content="${safeOrigin}/" />\n    <link rel="canonical" href="${safeOrigin}/" />`,
            );
          res.type('text/html; charset=utf-8').send(html);
          return;
        }
      } catch {
        // Fallback to raw sendFile below
      }
      res.sendFile(indexPath);
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`UtamaGo! server listening on http://0.0.0.0:${port}`);
    // Run monthly Catbox.moe keep-alive check on startup and once per day thereafter
    // so all 18 JLPT N2 Choukai MP3 files stay active (< 25 days between accesses).
    setTimeout(() => {
      runCatboxKeepAliveIfDue(false);
    }, 3000);
    setInterval(() => {
      runCatboxKeepAliveIfDue(false);
    }, CATBOX_KEEPALIVE_CHECK_MS).unref();

    // Periodic lightweight RAM & /tmp cache sweep every 10 minutes so public traffic
    // never causes unbounded memory or tmpfs growth on Cloud Run containers.
    setInterval(() => {
      const now = Date.now();
      pruneRateBucketMap(ttsRateLimitBuckets, TTS_RATE_LIMIT_WINDOW_MS);
      pruneRateBucketMap(explainRateLimitBuckets, EXPLAIN_RATE_LIMIT_WINDOW_MS);
      pruneRateBucketMap(translateRateBuckets, TRANSLATE_RATE_LIMIT_WINDOW_MS);
      pruneRateBucketMap(adminLoginFailures, ADMIN_LOGIN_WINDOW_MS);
      pruneRateBucketMap(feedbackSubmitBuckets, FEEDBACK_SUBMIT_WINDOW_MS);
      pruneRateBucketMap(readingNewsRateBuckets, READING_NEWS_RATE_WINDOW_MS);
      pruneRateBucketMap(readingQuizRateBuckets, READING_NEWS_RATE_WINDOW_MS);
      pruneRateBucketMap(
        readingVocabLookupRateBuckets,
        READING_NEWS_RATE_WINDOW_MS,
      );
      for (const [k, v] of readingNewsCache.entries()) {
        if (v.expiresAt <= now) readingNewsCache.delete(k);
      }
      for (const [k, v] of readingArticleCache.entries()) {
        if (v.expiresAt <= now) readingArticleCache.delete(k);
      }
      for (const [k, v] of readingQuizCache.entries()) {
        if (v.expiresAt <= now) readingQuizCache.delete(k);
      }
      for (const [k, v] of readingVocabLookupCache.entries()) {
        if (v.expiresAt <= now) readingVocabLookupCache.delete(k);
      }
      for (const [k, v] of resolvedDriveUrlCache.entries()) {
        if (v.expiresAt <= now) resolvedDriveUrlCache.delete(k);
      }
      while (resolvedDriveUrlCache.size > 60) {
        const oldest = resolvedDriveUrlCache.keys().next().value;
        if (oldest === undefined) break;
        resolvedDriveUrlCache.delete(oldest);
      }
      for (const [k, v] of adminSessions.entries()) {
        if (v.expiresAtMs <= now) adminSessions.delete(k);
      }
      pruneAudioCacheIfNeeded();
    }, 10 * 60 * 1000).unref();
  });
}

void startServer();
