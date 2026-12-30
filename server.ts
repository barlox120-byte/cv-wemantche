import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import multer from 'multer';
import mammoth from 'mammoth';
import { getDb, getPool, isDatabaseConfigured } from './src/db/index.ts';
import { extractCvWithoutAi } from './src/utils/cvSqlExtractor.ts';
import { extractTextFromPdfBuffer } from './src/server/pdfTextExtractor.ts';
import {
  ConflictError,
  InsufficientCreditsError,
  OtpError,
  checkRegistrationAvailability,
  consumeCvDownloadQuotaDb,
  createEmailOtpRecord,
  createJobApplication,
  createPublicContactMessageDb,
  deleteCoverLetterDb,
  deleteCvDocument,
  deleteJobApplicationDb,
  deleteOnlineCvDb,
  deleteOnlineCvMessageDb,
  findUserByEmail,
  findUserById,
  getOnlineCvAnalyticsDb,
  getPgErrorCode,
  getPublicOnlineCvAndTrackViewDb,
  getUserCvDownloadQuotasDb,
  getWorkspaceForUser,
  listFedapayPaymentsDb,
  listOnlineCvMessagesDb,
  listOnlineCvsDb,
  listPortfolioRevisionsWithSnapshotsDb,
  logAiUsageDb,
  mapRowToOnlineCv,
  recordCreditMovement,
  recordPublicOnlineCvEventDb,
  registerUserWithWelcomeCredits,
  resetUserPasswordByEmail,
  resetUserTemplateDownloadQuotaDb,
  rollbackPortfolioRevisionDb,
  saveAtsAnalysisDb,
  searchPublicTalentsDb,
  searchUserCvs,
  updateJobApplicationDb,
  updateJobApplicationStatusDb,
  updateOnlineCvMessageReadDb,
  updateUserFavoritesDb,
  updateUserProfileDb,
  upsertCoverLetterDb,
  upsertCvDocument,
  upsertFedapayPaymentDb,
  upsertOnlineCvDb,
  verifyAndConsumeEmailOtp,
} from './src/db/queries.ts';
import {
  normalizeAvailabilityStatus,
  normalizeExperienceYears,
  normalizeWorkModes,
  sanitizeOptionalText,
} from './src/utils/talentDirectory.ts';
import {
  generateNumericOtp,
  hashOtpCode,
  hashPassword,
  requireSession,
  signSessionToken,
  verifyOtpHash,
  verifyPassword,
  verifySessionToken,
  type AuthenticatedRequest,
} from './src/lib/auth.ts';
import {
  getAdminAnalyticsDb,
  recordAnalyticsEventsDb,
  type RawAnalyticsEventInput,
} from './src/db/adminAnalyticsQueries.ts';
import {
  detectBrowser,
  detectDeviceType,
  detectOs,
  extractCountryFromAcceptLanguage,
  extractReferrerHost,
  isValidAnalyticsEventType,
  normalizeCountryCode,
  sanitizeAnalyticsPath,
} from './src/utils/adminAnalytics.ts';
import {
  isSmtpConfigured,
  sendCreditPurchaseEmail,
  sendOnlineCvContactNotificationEmail,
  sendOtpEmail,
  sendPasswordResetSuccessEmail,
  sendWelcomeEmail,
} from './src/lib/mailer.ts';
import { ALLOWED_ONLINE_CV_EVENT_TYPES } from './src/utils/portfolioNavbar.ts';
import type { OnlineCvEventType } from './src/types/wemantche.ts';
import { createDbToolStore } from './src/server/mcpRouter.ts';
import { McpToolError } from './src/server/mcpPortfolioService.ts';
import {
  executeStudioAgentTool,
  getStudioAgentPrompt,
  listStudioAgentPrompts,
  listStudioAgentResources,
  listStudioAgentTools,
  readStudioAgentResource,
  resolvePublicBaseUrlFromReq,
  runStudioAgentTurn,
} from './src/server/studioAgent.ts';
import {
  PortfolioImageUploadError,
  savePortfolioImageFromDataUrlOrBase64,
} from './src/server/portfolioImageStorage.ts';
import {
  AdminGuardError,
  adjustUserCreditsAdminDb,
  createAdminUserDb,
  deleteAdminMessageDb,
  deleteAdminOnlineCvDb,
  deleteAdminUserDb,
  exportAdminSnapshotDb,
  getAdminOverviewDb,
  getAdminUserDetailsDb,
  getPublicAiActionCostsDb,
  getPublicTemplatePricesDb,
  isValidAdminRole,
  isUserSuspendedSafeDb,
  listAdminAiActionCostsDb,
  listAdminAiUsageDb,
  listAdminAuditLogsDb,
  listAdminMessagesDb,
  listAdminOnlineCvsDb,
  listAdminPaymentsDb,
  listAdminTemplatePricesDb,
  listAdminUsersDb,
  listUserUnlockedTemplatesDb,
  logAdminAuditDb,
  seedInitialAdminIfConfiguredDb,
  touchUserLastLoginDb,
  unlockTemplateForUserDb,
  updateAdminMessageReadDb,
  updateAdminOnlineCvDb,
  updateAdminUserDb,
  upsertAdminAiActionCostsDb,
  upsertAdminTemplatePricesDb,
  activateOrExtendSubscriptionDb,
  getPublicSubscriptionPlansDb,
  getSubscriptionPlanByKeyDb,
  getUserActiveEntitlementsDb,
  grantOrExtendUserSubscriptionAdminDb,
  listAdminSubscriptionPlansDb,
  listAdminUserSubscriptionsDb,
  listUserSubscriptionsDb,
  revokeUserSubscriptionAdminDb,
  createAdminSubscriptionPlanDb,
  deleteAdminSubscriptionPlanDb,
  upsertAdminSubscriptionPlanDb,
} from './src/db/adminQueries.ts';
import { isValidAiActionKey } from './src/utils/aiCreditPricing.ts';
import {
  buildSubscriptionPackId,
  computeSubscriptionEntitlements,
  isValidSubscriptionPlanKey,
  parseSubscriptionPlanKeyFromPackId,
} from './src/utils/subscriptions.ts';
import type { AdminPlatformStatus } from './src/types/wemantche.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

const allowedOrigins = new Set(
  [
    ...(process.env.CORS_ORIGIN || '')
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    ...(process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL)
      ? [process.env.APP_URL.trim().replace(/\/+$/, '')]
      : []),
    'https://cv.wemantche.com',
  ]
);

app.use('/api', (req, res, next) => {
  const origin = typeof req.headers.origin === 'string'
    ? req.headers.origin.trim().replace(/\/+$/, '')
    : '';
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Groq-Api-Key,X-Gemini-Api-Keys,X-AI-Model');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Larger JSON limits only on routes that legitimately accept base64 image payloads
const largeJsonParser = express.json({ limit: '6mb' });
app.use('/api/ai/studio-agent', largeJsonParser);
app.use('/api/uploads/portfolio-image', largeJsonParser);

app.use(
  express.json({
    limit: '2mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);

const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
  },
});

// Groq AI Client (OpenAI-compatible REST endpoint, Qwen 3.8 27B)
const GROQ_API_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';

function getGroqApiKey(req?: express.Request): string {
  const headerKey =
    typeof req?.header('x-groq-api-key') === 'string'
      ? req.header('x-groq-api-key')!.trim()
      : '';
  if (headerKey.length >= 16) {
    return headerKey;
  }
  return (process.env.GROQ_API_KEY || process.env.GROQ_API || '').trim();
}

function getGroqModel(): string {
  return (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim() || DEFAULT_GROQ_MODEL;
}

class AiConfigError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 503) {
    super(message);
    this.statusCode = statusCode;
  }
}

function parseJsonFromModelText(raw: string): any {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned || '{}');
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('La réponse JSON renvoyée par le modèle IA est invalide.');
  }
}

const FREE_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
] as const;
type FreeGeminiModel = (typeof FREE_GEMINI_MODELS)[number];
const DEFAULT_GEMINI_MODEL: FreeGeminiModel = 'gemini-3.5-flash-lite';

function isFreeGeminiModel(value: string): value is FreeGeminiModel {
  return (FREE_GEMINI_MODELS as readonly string[]).includes(value);
}

function getDefaultGeminiModel(): FreeGeminiModel {
  const configured = (process.env.GEMINI_MODEL || '').trim();
  return isFreeGeminiModel(configured) ? configured : DEFAULT_GEMINI_MODEL;
}

function getRequestedAiModelPreference(req?: express.Request): string {
  const raw =
    typeof req?.header('x-ai-model') === 'string'
      ? req.header('x-ai-model')!.trim()
      : '';
  if (raw === 'groq' || isFreeGeminiModel(raw)) {
    return raw;
  }
  return '';
}

function parseUserGeminiKeysHeader(req?: express.Request): string[] {
  const raw =
    typeof req?.header('x-gemini-api-keys') === 'string'
      ? req.header('x-gemini-api-keys')!.trim()
      : '';
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  let candidates: unknown[] = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      candidates = parsed;
    }
  } catch {
    candidates = raw.split(',');
  }
  for (const item of candidates) {
    const key = typeof item === 'string' ? item.trim() : '';
    if (key.length >= 16 && !seen.has(key)) {
      seen.add(key);
      out.push(key);
      if (out.length >= 3) break;
    }
  }
  return out;
}

function getServerGeminiKeys(): string[] {
  const envVals = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of envVals) {
    const key = (raw || '').trim();
    if (key.length >= 16 && !seen.has(key)) {
      seen.add(key);
      out.push(key);
      if (out.length >= 3) break;
    }
  }
  return out;
}

function getGeminiApiKeysForRequest(req?: express.Request): string[] {
  const userKeys = parseUserGeminiKeysHeader(req);
  if (userKeys.length > 0) return userKeys;
  return getServerGeminiKeys();
}

let geminiKeyCursor = 0;

function extractGeminiErrorInfo(err: unknown): { status: number; message: string; retryable: boolean } {
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const statusMatch =
    (typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 0) ||
    (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')
      ? 429
      : rawMsg.includes('403') || rawMsg.includes('PERMISSION_DENIED')
        ? 403
        : rawMsg.includes('400') || rawMsg.includes('API_KEY_INVALID')
          ? 400
          : rawMsg.includes('404') || rawMsg.includes('NOT_FOUND')
            ? 404
            : 502);

  if (statusMatch === 400 || statusMatch === 403) {
    return {
      status: statusMatch,
      message:
        'Clé Gemini invalide ou non autorisée. Vérifiez vos clés Gemini dans le Studio AI ou dans Paramètres.',
      retryable: true,
    };
  }
  if (statusMatch === 429) {
    return {
      status: 429,
      message:
        'Quota gratuit Gemini atteint sur toutes les clés configurées (HTTP 429). Ajoutez jusqu’à 3 clés Gemini ou réessayez plus tard.',
      retryable: true,
    };
  }
  if (statusMatch === 404) {
    return {
      status: 404,
      message: 'Modèle Gemini introuvable. Sélectionnez gemini-3.5-flash-lite, gemini-helium ou gemini-4-hydrogen.',
      retryable: false,
    };
  }
  return {
    status: statusMatch >= 400 && statusMatch < 600 ? statusMatch : 502,
    message: rawMsg || 'Erreur Gemini API côté serveur.',
    retryable: statusMatch >= 500 || statusMatch === 429,
  };
}

function createGeminiClientForKey(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiFreeJson(params: {
  req?: express.Request;
  model?: FreeGeminiModel;
  systemInstruction: string;
  prompt: string;
}): Promise<any> {
  const keys = getGeminiApiKeysForRequest(params.req);
  if (keys.length === 0) {
    throw new AiConfigError(
      'Aucune clé API Gemini renseignée. Ajoutez jusqu’à 3 clés Gemini (aistudio.google.com/app/apikey) dans le Studio AI ou dans Paramètres.',
      503
    );
  }

  const model =
    params.model && isFreeGeminiModel(params.model)
      ? params.model
      : getDefaultGeminiModel();

  const startIdx = geminiKeyCursor % keys.length;
  geminiKeyCursor = (geminiKeyCursor + 1) % 100000;

  let lastInfo: { status: number; message: string } = {
    status: 502,
    message: 'Erreur Gemini API.',
  };

  for (let offset = 0; offset < keys.length; offset++) {
    const key = keys[(startIdx + offset) % keys.length];
    try {
      const client = createGeminiClientForKey(key);
      const interaction = await client.interactions.create({
        model,
        store: false,
        system_instruction: `${params.systemInstruction}\n\nIMPORTANT : Réponds uniquement avec un objet JSON valide, sans texte avant ou après, sans bloc markdown.`,
        input: params.prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
      });
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error(`Le modèle Gemini (${model}) n’a renvoyé aucun contenu JSON exploitable.`);
      }
      return parseJsonFromModelText(text);
    } catch (err) {
      const info = extractGeminiErrorInfo(err);
      lastInfo = info;
      if (!info.retryable || offset === keys.length - 1) {
        break;
      }
      console.warn(`Gemini key #${((startIdx + offset) % keys.length) + 1} failed (${info.status}), rotating to next key...`);
    }
  }

  throw new AiConfigError(lastInfo.message, lastInfo.status);
}

async function callGroqJson(params: {
  req?: express.Request;
  systemInstruction: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<any> {
  const preference = getRequestedAiModelPreference(params.req);
  const userGeminiKeys = parseUserGeminiKeysHeader(params.req);
  const serverGeminiKeys = getServerGeminiKeys();
  const hasGemini = userGeminiKeys.length > 0 || serverGeminiKeys.length > 0;
  const userGroqHeader =
    typeof params.req?.header('x-groq-api-key') === 'string' &&
    params.req.header('x-groq-api-key')!.trim().length >= 16;
  const apiKey = getGroqApiKey(params.req);

  // Explicit free Gemini model requested
  if (isFreeGeminiModel(preference)) {
    return callGeminiFreeJson({
      req: params.req,
      model: preference,
      systemInstruction: params.systemInstruction,
      prompt: params.prompt,
    });
  }

  // Auto mode: prefer user Gemini keys first, then user Groq key, then server Gemini (Flash Lite), then server Groq
  if (preference !== 'groq') {
    if (userGeminiKeys.length > 0) {
      return callGeminiFreeJson({
        req: params.req,
        model: getDefaultGeminiModel(),
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
      });
    }
    if (!userGroqHeader && hasGemini) {
      return callGeminiFreeJson({
        req: params.req,
        model: getDefaultGeminiModel(),
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
      });
    }
  }

  if (!apiKey) {
    throw new AiConfigError(
      preference === 'groq'
        ? 'Aucune clé API Groq renseignée. Ajoutez une clé Groq ou sélectionnez Gemini 3.5 Flash Lite (gratuit).'
        : 'Aucune clé API IA configurée. Ajoutez jusqu’à 3 clés Gemini gratuites (aistudio.google.com/app/apikey) ou une clé Groq dans le Studio AI ou Paramètres.',
      503
    );
  }

  const model = getGroqModel();
  const response = await fetch(GROQ_API_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: `${params.systemInstruction}\n\nIMPORTANT : Réponds uniquement avec un objet JSON valide, sans texte avant ou après, sans bloc markdown.`,
        },
        {
          role: 'user',
          content: params.prompt,
        },
      ],
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      reasoning_format: 'parsed',
      stream: false,
      temperature: params.temperature ?? 0.3,
      max_tokens: params.maxTokens ?? 4096,
    }),
  });

  const payload = await response.json().catch(() => ({} as any));
  if (!response.ok) {
    const msg =
      payload?.error?.message ||
      `Erreur Groq API (HTTP ${response.status}) sur le modèle ${model}.`;
    throw new AiConfigError(msg, response.status >= 400 && response.status < 600 ? response.status : 502);
  }

  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Le modèle Groq Qwen 3.8 27B n’a renvoyé aucun contenu JSON exploitable.');
  }

  return parseJsonFromModelText(content);
}

// Optional Gemini client configured strictly server-side via GEMINI_API_KEY (used for PDF OCR)
const geminiPdfClient = process.env.GEMINI_API_KEY?.trim()
  ? createGeminiClientForKey(process.env.GEMINI_API_KEY.trim())
  : null;

// In-memory sliding-window rate limiter for AI endpoints (bounded map to prevent memory growth)
const aiRateLimitBuckets = new Map<string, number[]>();

function createAiRateLimiter(
  bucket: string,
  maxRequests: number,
  windowMs = 60_000
): express.RequestHandler {
  return (req: AuthenticatedRequest, res, next) => {
    const now = Date.now();
    const actor = req.session?.uid || req.ip || 'anon';
    const key = `${bucket}:${actor}`;
    const cutoff = now - windowMs;
    const prev = aiRateLimitBuckets.get(key) || [];
    const recent = prev.filter((ts) => ts > cutoff);
    if (recent.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: 'Trop de requêtes IA envoyées en peu de temps. Réessayez dans quelques instants.',
      });
    }
    recent.push(now);
    aiRateLimitBuckets.set(key, recent);
    if (aiRateLimitBuckets.size > 5000) {
      for (const [k, list] of aiRateLimitBuckets.entries()) {
        const filtered = list.filter((ts) => ts > cutoff);
        if (filtered.length === 0) aiRateLimitBuckets.delete(k);
        else aiRateLimitBuckets.set(k, filtered);
      }
    }
    next();
  };
}

function safeAiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AiConfigError || error instanceof McpToolError) {
    return error.message || fallback;
  }
  return fallback;
}

function hasValidUploadSignature(
  buffer: Buffer,
  kind: 'pdf' | 'docx' | 'txt'
): boolean {
  if (kind === 'pdf') {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (kind === 'docx') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
        (buffer[2] === 0x05 && buffer[3] === 0x06) ||
        (buffer[2] === 0x07 && buffer[3] === 0x08))
    );
  }
  const sample = buffer.subarray(0, Math.min(512, buffer.length));
  return !sample.includes(0x00);
}

const aiStandardRateLimit = createAiRateLimiter('ai-std', 30, 60_000);
const aiAgentRateLimit = createAiRateLimiter('ai-agent', 20, 60_000);
const aiToolRateLimit = createAiRateLimiter('ai-tool', 40, 60_000);

// Read-only AI model availability (authenticated; never exposes any secret key)
app.get('/api/ai/models', requireSession, (req, res) => {
  const geminiKeys = getGeminiApiKeysForRequest(req);
  return res.json({
    geminiConfigured: geminiKeys.length > 0,
    geminiKeyCount: geminiKeys.length,
    groqConfigured: Boolean(getGroqApiKey(req)),
    defaultGeminiModel: getDefaultGeminiModel(),
    freeGeminiModels: [
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (gratuit)', recommended: true },
      { id: 'gemini-helium', label: 'Gemini Helium (gratuit)' },
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (raisonnement / OCR)' },
    ],
    groqModel: getGroqModel(),
  });
});

// AI API Endpoints (all require a valid session and rate limiting)
app.post('/api/ai/enhance-bullet', requireSession, aiStandardRateLimit, async (req, res) => {
  try {
    const { text, role } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Texte requis' });
    }

    const result = await callGroqJson({
      req,
      systemInstruction:
        "Tu es un expert en recrutement et rédaction professionnelle de CV (standard international et marché francophone/africain). Tu renvoies strictement un objet JSON avec les clés enhancedText (string) et keyHighlight (string).",
      prompt: `Améliore cette description de tâche ou d'expérience pour le poste de "${role || 'Professionnel'}".
Rends-la percutante, orientée résultats avec des verbes d'action forts et des métriques suggérées si pertinent.
Texte original : "${text}"

Schéma JSON exact attendu :
{
  "enhancedText": "Le texte amélioré et percutant",
  "keyHighlight": "Point fort mis en avant"
}`,
      temperature: 0.4,
    });

    res.json({
      enhancedText: typeof result?.enhancedText === 'string' ? result.enhancedText.trim() : '',
      keyHighlight: typeof result?.keyHighlight === 'string' ? result.keyHighlight.trim() : '',
    });
  } catch (error: any) {
    console.error('Enhance bullet error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 500;
    res.status(status).json({ error: safeAiErrorMessage(error, "Erreur lors de l'amélioration par IA.") });
  }
});

app.post('/api/ai/ats-analysis', requireSession, aiStandardRateLimit, async (req, res) => {
  try {
    const {
      cvData,
      coverLetterData,
      jobDescription,
      targetRole,
      company,
    } = req.body ?? {};

    const cleanJob = typeof jobDescription === 'string' ? jobDescription.trim() : '';
    if (!cleanJob || cleanJob.length < 15) {
      return res.status(400).json({
        error: 'Collez le texte complet de l’offre d’emploi (au moins 15 caractères).',
      });
    }

    const hasCoverLetter = Boolean(
      coverLetterData &&
        typeof coverLetterData === 'object' &&
        (coverLetterData.content?.hook ||
          coverLetterData.content?.valuePitch ||
          coverLetterData.content?.companyFit ||
          coverLetterData.meta?.objectLine)
    );

    const clampScore = (val: unknown) =>
      Math.min(100, Math.max(0, Math.round(Number(val) || 0)));

    const letterTextBlock = hasCoverLetter
      ? `Lettre de motivation (JSON) : ${JSON.stringify({
          objectLine: coverLetterData.meta?.objectLine || '',
          company: coverLetterData.recipient?.company || '',
          recipientName: coverLetterData.recipient?.recipientName || '',
          tone: coverLetterData.tone || '',
          salutation: coverLetterData.content?.salutation || '',
          hook: coverLetterData.content?.hook || '',
          valuePitch: coverLetterData.content?.valuePitch || '',
          companyFit: coverLetterData.content?.companyFit || '',
          extraParagraphs: Array.isArray(coverLetterData.content?.extraParagraphs)
            ? coverLetterData.content.extraParagraphs
            : [],
          closing: coverLetterData.content?.closing || '',
        })}`
      : 'Lettre de motivation : NON FOURNIE (évalue uniquement le CV, mets letterScore et alignmentScore à 0).';

    const parsed = await callGroqJson({
      req,
      systemInstruction:
        "Tu es un expert senior en recrutement et systèmes ATS (marché francophone & international). Tu renvoies strictement un objet JSON valide en français respectant exactement le schéma demandé, sans inventer de diplômes ni d'expériences inexistants.",
      prompt: `Analyse conjointement le CV${hasCoverLetter ? ', la lettre de motivation' : ''} et l'offre d'emploi ci-dessous.

Contexte cible :
- Poste visé : ${typeof targetRole === 'string' && targetRole.trim() ? targetRole.trim() : 'Déduire de l’offre'}
- Entreprise : ${typeof company === 'string' && company.trim() ? company.trim() : 'Déduire de l’offre'}

CV (JSON) : ${JSON.stringify(cvData || {})}
${letterTextBlock}
Offre d'emploi : ${cleanJob}

Consignes :
- Calcule un score ATS global ("atsScore", entier 0-100)${hasCoverLetter ? ' combinant le CV (55%), la lettre de motivation (25%) et la cohérence CV↔Lettre↔Offre (20%).' : ' basé sur le CV.'}
- Donne "cvScore" (entier 0-100), "letterScore" (entier 0-100${hasCoverLetter ? '' : ', mets 0'}), "alignmentScore" (entier 0-100${hasCoverLetter ? ', cohérence faits/ton/arguments entre le CV, la lettre et l’offre' : ', mets 0'}).
- Liste les mots-clés trouvés dans le CV ("cvKeywordsMatched"), dans la lettre ("letterKeywordsMatched"), et les mots-clés critiques manquants ("missingKeywords").
- Sépare clairement les recommandations concrètes pour le CV ("cvRecommendations") et pour la lettre de motivation ("letterRecommendations").

Schéma JSON exact attendu :
{
  "atsScore": 78,
  "cvScore": 80,
  "letterScore": 75,
  "alignmentScore": 76,
  "summary": "Résumé clair en français",
  "strengths": ["Force 1"],
  "weaknesses": ["Lacune 1"],
  "cvKeywordsMatched": ["Mot-clé CV"],
  "letterKeywordsMatched": ["Mot-clé lettre"],
  "missingKeywords": ["Mot-clé manquant"],
  "cvRecommendations": ["Action CV"],
  "letterRecommendations": ["Action lettre"],
  "recommendations": ["Action globale"]
}`,
      temperature: 0.25,
    });
    const cleanArr = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? arr
            .map((v) => (typeof v === 'string' ? v.trim() : ''))
            .filter(Boolean)
        : [];

    const cvRecommendations = cleanArr(parsed.cvRecommendations);
    const letterRecommendations = cleanArr(parsed.letterRecommendations);
    const recommendations = cleanArr(parsed.recommendations);

    return res.json({
      atsScore: clampScore(parsed.atsScore),
      cvScore: clampScore(parsed.cvScore),
      letterScore: hasCoverLetter ? clampScore(parsed.letterScore) : 0,
      alignmentScore: hasCoverLetter ? clampScore(parsed.alignmentScore) : 0,
      hasCoverLetter,
      summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
      strengths: cleanArr(parsed.strengths),
      weaknesses: cleanArr(parsed.weaknesses),
      cvKeywordsMatched: cleanArr(parsed.cvKeywordsMatched),
      letterKeywordsMatched: hasCoverLetter ? cleanArr(parsed.letterKeywordsMatched) : [],
      missingKeywords: cleanArr(parsed.missingKeywords),
      cvRecommendations,
      letterRecommendations: hasCoverLetter ? letterRecommendations : [],
      recommendations:
        recommendations.length > 0
          ? recommendations
          : [...cvRecommendations, ...(hasCoverLetter ? letterRecommendations : [])],
    });
  } catch (error: any) {
    console.error('ATS Analysis error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 500;
    return res.status(status).json({
      error: safeAiErrorMessage(error, "Erreur lors de l'analyse ATS."),
    });
  }
});

app.post('/api/ai/interview-prep', requireSession, aiStandardRateLimit, async (req, res) => {
  try {
    const { targetJob, cvSummary } = req.body;

    const result = await callGroqJson({
      req,
      systemInstruction:
        "Tu es un coach senior en recrutement francophone. Tu renvoies strictement un objet JSON avec la clé questions (tableau de 5 objets ayant question, intention, advice).",
      prompt: `Génère 5 questions d'entretien d'embauche pertinentes et des conseils pour y répondre pour le poste de "${targetJob}", en tenant compte du profil : ${cvSummary}.

Schéma JSON exact attendu :
{
  "questions": [
    {
      "question": "Question 1",
      "intention": "Ce que cherche à évaluer le recruteur",
      "advice": "Conseil concret pour réussir sa réponse"
    }
  ]
}`,
      temperature: 0.5,
    });

    res.json({
      questions: Array.isArray(result?.questions) ? result.questions : [],
    });
  } catch (error: any) {
    console.error('Interview prep error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 500;
    res.status(status).json({ error: safeAiErrorMessage(error, "Erreur lors de la préparation d'entretien.") });
  }
});

async function callAiJsonWithFallback(params: {
  req?: express.Request;
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
  temperature?: number;
  maxTokens?: number;
}): Promise<any> {
  const groqKey = getGroqApiKey(params.req);
  if (groqKey) {
    try {
      return await callGroqJson({
        req: params.req,
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
        temperature: params.temperature,
        maxTokens: params.maxTokens,
      });
    } catch (groqErr) {
      if (!geminiPdfClient) {
        throw groqErr;
      }
      console.warn('Groq cover letter call failed, falling back to Gemini:', groqErr);
    }
  }

  if (geminiPdfClient) {
    const interaction = await geminiPdfClient.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction: `${params.systemInstruction}\n\nRéponds uniquement avec un objet JSON valide conforme au schéma demandé.`,
      input: params.prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: params.schema,
      },
    });
    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error('Le modèle IA n’a renvoyé aucun contenu exploitable.');
    }
    return parseJsonFromModelText(text);
  }

  throw new AiConfigError(
    'Service de rédaction IA non configuré côté serveur (ajoutez GEMINI_API_KEY ou GROQ_API_KEY).',
    503
  );
}

app.post('/api/ai/cover-letter', requireSession, aiStandardRateLimit, async (req, res) => {
  try {
    const {
      cvData,
      targetRole,
      company,
      recipientName,
      tone,
      jobDescription,
      instructions,
      currentLetter,
    } = req.body ?? {};
    const cleanRole = typeof targetRole === 'string' ? targetRole.trim() : '';
    const cleanCompany = typeof company === 'string' ? company.trim() : '';
    const cleanTone = typeof tone === 'string' ? tone.trim() : 'moderne';
    const cleanJobDesc = typeof jobDescription === 'string' ? jobDescription.trim() : '';
    const cleanRecipient = typeof recipientName === 'string' ? recipientName.trim() : '';
    const cleanInstructions = typeof instructions === 'string' ? instructions.trim() : '';
    const hasCurrentDraft =
      currentLetter &&
      typeof currentLetter === 'object' &&
      (currentLetter.hook || currentLetter.valuePitch || currentLetter.companyFit);

    if (!cleanRole && !cleanCompany && !cleanJobDesc && !cleanInstructions) {
      return res.status(400).json({
        error: 'Précisez au moins le poste ciblé, l’entreprise, l’offre ou une consigne.',
      });
    }

    const result = await callAiJsonWithFallback({
      req,
      systemInstruction:
        "Tu es un rédacteur exécutif francophone spécialisé en lettres de motivation A4. Tu n'inventes jamais de diplômes, employeurs ou chiffres absents de cvData, et tu ne laisses aucun texte entre crochets ni variable à remplacer. Rédige une lettre fluide, naturelle, percutante et calibrée pour tenir proprement sur une seule page A4 (230 à 290 mots au total).",
      prompt: `Rédige une lettre de motivation professionnelle en français adaptée au marché francophone et international.

Données réelles du candidat (CV) :
${JSON.stringify(cvData || {})}

Cible de la candidature :
- Poste visé : ${cleanRole || 'Selon profil du CV'}
- Entreprise : ${cleanCompany || 'Entreprise ciblée'}
- Destinataire : ${cleanRecipient || 'Direction des Ressources Humaines'}
- Ton souhaité : ${cleanTone} (formel | moderne | percutant | academique)
- Offre d'emploi / Contexte : ${cleanJobDesc || 'Non précisé'}
${cleanInstructions ? `- Consignes personnalisées du candidat : ${cleanInstructions}` : ''}
${hasCurrentDraft ? `- Brouillon actuel à améliorer (optionnel) : ${JSON.stringify(currentLetter)}` : ''}

Schéma JSON exact attendu :
{
  "objectLine": "Candidature au poste de ...",
  "salutation": "Madame, Monsieur,",
  "hook": "Paragraphe d'accroche (2 à 3 phrases)",
  "valuePitch": "Paragraphe sur les compétences et réalisations prouvées (3 à 4 phrases)",
  "companyFit": "Paragraphe sur l'adéquation avec l'entreprise et l'offre (2 à 3 phrases)",
  "closing": "Formule de clôture et de politesse professionnelle (1 à 2 phrases)"
}`,
      schema: {
        type: 'object',
        properties: {
          objectLine: { type: 'string' },
          salutation: { type: 'string' },
          hook: { type: 'string' },
          valuePitch: { type: 'string' },
          companyFit: { type: 'string' },
          closing: { type: 'string' },
        },
        required: ['objectLine', 'salutation', 'hook', 'valuePitch', 'companyFit', 'closing'],
      },
      temperature: 0.45,
    });

    return res.json({
      objectLine: typeof result?.objectLine === 'string' ? result.objectLine.trim() : '',
      salutation: typeof result?.salutation === 'string' ? result.salutation.trim() : '',
      hook: typeof result?.hook === 'string' ? result.hook.trim() : '',
      valuePitch: typeof result?.valuePitch === 'string' ? result.valuePitch.trim() : '',
      companyFit: typeof result?.companyFit === 'string' ? result.companyFit.trim() : '',
      closing: typeof result?.closing === 'string' ? result.closing.trim() : '',
    });
  } catch (error: any) {
    console.error('Cover letter AI error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 500;
    return res.status(status).json({
      error: safeAiErrorMessage(error, 'Erreur lors de la rédaction de la lettre par IA.'),
    });
  }
});

app.post('/api/ai/cover-letter/rewrite', requireSession, aiStandardRateLimit, async (req, res) => {
  try {
    const { text, sectionLabel, action, tone, targetRole, company, cvData } = req.body ?? {};
    const cleanText = typeof text === 'string' ? text.trim() : '';
    const cleanLabel = typeof sectionLabel === 'string' ? sectionLabel.trim() : 'Paragraphe de lettre';
    const cleanAction = typeof action === 'string' ? action.trim() : 'improve';
    const cleanTone = typeof tone === 'string' ? tone.trim() : 'moderne';
    const cleanRole = typeof targetRole === 'string' ? targetRole.trim() : '';
    const cleanCompany = typeof company === 'string' ? company.trim() : '';

    if (!cleanText) {
      return res.status(400).json({
        error: 'Écrivez d’abord quelques mots dans ce paragraphe avant de le réécrire.',
      });
    }

    const actionDirective: Record<string, string> = {
      improve: 'Améliore le style, la fluidité, la clarté et l’impact professionnel tout en restant naturel.',
      concise: 'Rends ce paragraphe nettement plus concis et direct (environ 25 à 35 % plus court) sans perdre l’idée principale.',
      impactful: 'Rends ce paragraphe plus percutant et orienté résultats, avec des verbes d’action forts et zéro formule creuse.',
      formal: 'Adopte un registre soutenu et formel adapté à une direction générale ou un grand groupe.',
    };

    const result = await callAiJsonWithFallback({
      req,
      systemInstruction:
        "Tu es un éditeur francophone expert en lettres de motivation professionnelles. Tu n'inventes jamais de faits, chiffres ou employeurs absents du texte ou du CV. Tu ne mets aucun crochet ni variable à remplacer.",
      prompt: `Réécris uniquement le paragraphe ci-dessous selon la consigne demandée.

Section : ${cleanLabel}
Consigne : ${actionDirective[cleanAction] || actionDirective.improve}
Ton cible : ${cleanTone}
Poste visé : ${cleanRole || 'Non précisé'}
Entreprise : ${cleanCompany || 'Non précisée'}

Texte actuel :
"""
${cleanText}
"""

Contexte CV (pour rester fidèle, optionnel) :
${JSON.stringify({
  title: cvData?.personal?.title || '',
  skills: Array.isArray(cvData?.skills) ? cvData.skills.slice(0, 6).map((s: any) => s?.name).filter(Boolean) : [],
  topExperience: cvData?.experiences?.[0]?.role || '',
})}

Réponds uniquement au format JSON : { "rewritten": "..." }`,
      schema: {
        type: 'object',
        properties: {
          rewritten: { type: 'string' },
        },
        required: ['rewritten'],
      },
      temperature: 0.4,
    });

    const rewritten = typeof result?.rewritten === 'string' ? result.rewritten.trim() : '';
    if (!rewritten) {
      throw new Error('La reformulation n’a renvoyé aucun texte.');
    }

    return res.json({ rewritten });
  } catch (error: any) {
    console.error('Cover letter rewrite AI error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 500;
    return res.status(status).json({
      error: safeAiErrorMessage(error, 'Erreur lors de la réécriture du paragraphe par IA.'),
    });
  }
});

async function runGeminiOcr(opts: {
  mimeType: string;
  buffer: Buffer;
  kind: 'document' | 'image';
  label: string;
}): Promise<string> {
  if (!geminiPdfClient) {
    throw new Error('GEMINI_API_KEY non configurée pour l’extraction OCR.');
  }
  const interaction = await geminiPdfClient.interactions.create({
    model: 'gemini-4-hydrogen',
    store: false,
    system_instruction:
      "Tu es l'Agent OCR de Wemantche. Transcris fidèlement et mot pour mot uniquement le texte visible dans le document ou l'image (titres, coordonnées, tableaux, listes, dates, colonnes), dans l'ordre naturel de lecture. Ne résume pas, ne reformule pas, ne corrige pas et n'invente rien.",
    input: [
      {
        type: opts.kind,
        mime_type: opts.mimeType,
        data: opts.buffer.toString('base64'),
      },
      {
        type: 'text',
        text: `Extrais par OCR tout le texte lisible contenu dans : ${opts.label}.`,
      },
    ],
  });
  return (interaction.output_text || '').trim();
}

// Agent 1: Extracteur OCR unifié depuis PDF / Word (.docx) / TXT
app.post('/api/ai/cv-import/extract', requireSession, aiStandardRateLimit, (req, res) => {
  cvUpload.single('file')(req, res, async (uploadErr: any) => {
    if (uploadErr) {
      if (uploadErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'Le fichier dépasse la taille maximale autorisée de 10 Mo.',
        });
      }
      return res.status(400).json({
        error: uploadErr.message || 'Erreur lors de la réception du fichier.',
      });
    }

    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Aucun fichier reçu.' });
      }

      const originalName = file.originalname || 'document-importe';
      const ext = path.extname(originalName).toLowerCase();
      const mime = (file.mimetype || '').toLowerCase();

      if (ext === '.doc') {
        return res.status(422).json({
          error:
            'Le format Word ancien (.doc) n’est pas pris en charge directement. Enregistrez votre document en .docx ou .pdf puis réessayez.',
        });
      }

      const isPdf = ext === '.pdf' || mime === 'application/pdf';
      const isDocx =
        ext === '.docx' ||
        mime ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const isTxt = ext === '.txt' || mime === 'text/plain';

      if (!isPdf && !isDocx && !isTxt) {
        return res.status(415).json({
          error:
            'Format non pris en charge. Importez un fichier PDF (.pdf), Word (.docx) ou texte (.txt).',
        });
      }

      let extractedText = '';
      let sourceFormat = 'Document';
      let ocrApplied = false;
      let ocrMode: 'pdf-ocr' | 'docx-hybrid-ocr' | 'docx-text' | 'plain-text' = 'plain-text';
      let ocrImagesCount = 0;

      if (isTxt) {
        if (!hasValidUploadSignature(file.buffer, 'txt')) {
          return res.status(415).json({ error: 'Fichier texte invalide ou contenu binaire non autorisé.' });
        }
        sourceFormat = 'Texte (.txt)';
        extractedText = file.buffer.toString('utf8').trim();
        ocrApplied = false;
        ocrMode = 'plain-text';
      } else if (isDocx) {
        if (!hasValidUploadSignature(file.buffer, 'docx')) {
          return res.status(415).json({ error: 'Le fichier envoyé n’est pas un document Word (.docx) valide.' });
        }
        // 1. Extract native Word text
        const rawResult = await mammoth.extractRawText({ buffer: file.buffer });
        const baseText = (rawResult.value || '').trim();

        // 2. Collect embedded raster images inside the .docx (scans, screenshots, headers) for OCR
        const embeddedImages: Array<{ mimeType: string; buffer: Buffer }> = [];
        try {
          await mammoth.convertToHtml(
            { buffer: file.buffer },
            {
              convertImage: mammoth.images.imgElement(async (image: any) => {
                if (embeddedImages.length >= 6) return { src: '' };
                const contentType = String(image?.contentType || '').toLowerCase();
                if (!/^image\/(png|jpe?g|webp)$/.test(contentType)) {
                  return { src: '' };
                }
                const b64 = await image.read('base64');
                const buf = Buffer.from(b64, 'base64');
                if (buf.length >= 1500) {
                  embeddedImages.push({ mimeType: contentType, buffer: buf });
                }
                return { src: '' };
              }),
            }
          );
        } catch {
          // Non-fatal: continue with extracted Word text
        }

        const ocrSegments: string[] = [];
        if (geminiPdfClient && embeddedImages.length > 0) {
          const ocrResults = await Promise.allSettled(
            embeddedImages.map((img, i) =>
              runGeminiOcr({
                mimeType: img.mimeType,
                buffer: img.buffer,
                kind: 'image',
                label: `${originalName} (image intégrée ${i + 1})`,
              })
            )
          );
          ocrResults.forEach((result, idx) => {
            if (result.status === 'fulfilled' && result.value.length > 0) {
              ocrSegments.push(`[Texte OCR — image intégrée ${idx + 1}]\n${result.value}`);
              ocrImagesCount += 1;
            }
          });
        }

        if (ocrSegments.length > 0) {
          extractedText = [baseText, ...ocrSegments].filter(Boolean).join('\n\n').trim();
          sourceFormat = 'Word (.docx · OCR)';
          ocrApplied = true;
          ocrMode = 'docx-hybrid-ocr';
        } else {
          extractedText = baseText;
          sourceFormat = 'Word (.docx · Texte & OCR)';
          ocrApplied = true;
          ocrMode = 'docx-text';
        }
      } else if (isPdf) {
        if (!hasValidUploadSignature(file.buffer, 'pdf')) {
          return res.status(415).json({ error: 'Le fichier envoyé n’est pas un document PDF valide.' });
        }
        if (!geminiPdfClient) {
          return res.status(503).json({
            error:
              'L’extraction OCR des documents PDF nécessite GEMINI_API_KEY côté serveur. Vérifiez la configuration dans Settings > Secrets.',
          });
        }
        extractedText = await runGeminiOcr({
          mimeType: 'application/pdf',
          buffer: file.buffer,
          kind: 'document',
          label: originalName,
        });
        sourceFormat = 'PDF (OCR)';
        ocrApplied = true;
        ocrMode = 'pdf-ocr';
      }

      if (!extractedText || extractedText.length < 15) {
        return res.status(422).json({
          error:
            "Aucun texte lisible n'a pu être extrait par OCR depuis ce document. Vérifiez que le fichier n'est pas vide, flou ou protégé par mot de passe.",
        });
      }

      const lineCount = extractedText
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0).length;

      return res.json({
        extractedText,
        fileName: originalName,
        sourceFormat,
        charCount: extractedText.length,
        lineCount,
        ocrApplied,
        ocrMode,
        ocrImagesCount,
      });
    } catch (error: any) {
      console.error('OCR extract agent error:', error);
      const status = error instanceof AiConfigError ? error.statusCode : 500;
      return res.status(status).json({
        error: safeAiErrorMessage(error, "Erreur lors de l'extraction OCR du document."),
      });
    }
  });
});

// Extraction SQL & structurée 100% SANS IA (aucun appel LLM, aucune exécution SQL dynamique)
app.post('/api/cv-import/sql-extract', (req, res) => {
  const isMultipart = String(req.headers['content-type'] || '')
    .toLowerCase()
    .includes('multipart/form-data');

  const handleExtraction = async (input: {
    rawText: string;
    fileName: string;
    sourceFormat: string;
  }) => {
    const trimmed = input.rawText.trim();
    if (!trimmed || trimmed.length < 10) {
      return res.status(400).json({
        error:
          'Aucun contenu exploitable trouvé. Fournissez un fichier lisible (.sql, .json, .txt, .docx, .pdf texte) ou collez votre CV/SQL.',
      });
    }

    const extracted = extractCvWithoutAi(trimmed, input.fileName);
    const { structuredCv, filledSections } = sanitizeStructuredCvPayload(
      extracted.structuredCv,
      input.fileName
        ? `CV — ${path.basename(input.fileName, path.extname(input.fileName))}`
        : 'CV importé (SQL sans IA)'
    );

    const lineCount = trimmed
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0).length;

    return res.json({
      extractedText: trimmed.slice(0, 100_000),
      fileName: input.fileName || 'saisie-directe',
      sourceFormat: input.sourceFormat,
      charCount: trimmed.length,
      lineCount,
      extractionMode: extracted.mode,
      detectedTables: extracted.detectedTables,
      sqlPreview: extracted.sqlPreview,
      warnings: extracted.warnings,
      structuredCv,
      filledSections,
      aiUsed: false,
    });
  };

  if (!isMultipart) {
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText : '';
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : '';
    const lowerName = fileName.toLowerCase();
    const sourceFormat = lowerName.endsWith('.sql')
      ? 'SQL (.sql · Sans IA)'
      : lowerName.endsWith('.json')
        ? 'JSON (.json · Sans IA)'
        : 'Texte / SQL collé (Sans IA)';
    void handleExtraction({ rawText, fileName, sourceFormat }).catch((err: any) => {
      console.error('SQL extract JSON error:', err);
      return res.status(500).json({
        error: 'Erreur lors de l’extraction SQL sans IA.',
      });
    });
    return;
  }

  cvUpload.single('file')(req, res, async (uploadErr: any) => {
    if (uploadErr) {
      if (uploadErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'Le fichier dépasse la taille maximale autorisée de 10 Mo.',
        });
      }
      return res.status(400).json({
        error: uploadErr.message || 'Erreur lors de la réception du fichier.',
      });
    }

    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Aucun fichier reçu.' });
      }

      const originalName = path.basename(file.originalname || 'cv-importe');
      const ext = path.extname(originalName).toLowerCase();
      const mime = (file.mimetype || '').toLowerCase();

      if (ext === '.doc') {
        return res.status(422).json({
          error:
            'Le format Word ancien (.doc) n’est pas lisible directement. Enregistrez-le en .docx, .pdf texte, .txt ou .sql.',
        });
      }

      const isSql = ext === '.sql' || mime === 'application/sql' || mime === 'text/x-sql';
      const isJson = ext === '.json' || mime === 'application/json';
      const isTxt = ext === '.txt' || mime === 'text/plain';
      const isDocx =
        ext === '.docx' ||
        mime ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const isPdf = ext === '.pdf' || mime === 'application/pdf';

      if (!isSql && !isJson && !isTxt && !isDocx && !isPdf) {
        return res.status(415).json({
          error:
            'Format non pris en charge sans IA. Importez un fichier .sql, .json, .txt, .docx ou .pdf texte.',
        });
      }

      let rawText = '';
      let sourceFormat = 'Document (Sans IA)';

      if (isSql) {
        rawText = file.buffer.toString('utf8');
        sourceFormat = 'SQL (.sql · Sans IA)';
      } else if (isJson) {
        rawText = file.buffer.toString('utf8');
        sourceFormat = 'JSON (.json · Sans IA)';
      } else if (isTxt) {
        rawText = file.buffer.toString('utf8');
        sourceFormat = 'Texte (.txt · Sans IA)';
      } else if (isDocx) {
        const rawResult = await mammoth.extractRawText({ buffer: file.buffer });
        rawText = rawResult.value || '';
        sourceFormat = 'Word (.docx · Sans IA)';
      } else if (isPdf) {
        rawText = extractTextFromPdfBuffer(file.buffer);
        sourceFormat = 'PDF texte (Sans IA)';
        if (rawText.trim().length < 20) {
          return res.status(422).json({
            error:
              'Ce PDF semble scanné (image sans texte intégrable) ou protégé. Utilisez un fichier .docx / .sql / .txt ou passez sur l’onglet « Import IA (OCR) ».',
          });
        }
      }

      await handleExtraction({ rawText, fileName: originalName, sourceFormat });
    } catch (error: any) {
      console.error('SQL extract upload error:', error);
      return res.status(500).json({
        error: 'Erreur lors de la lecture du fichier sans IA.',
      });
    }
  });
});


function sanitizeStructuredCvPayload(parsed: any, fallbackTitle = 'CV importé') {
  const safeStr = (val: unknown) =>
    typeof val === 'string' ? val.trim() : '';

  const sanitizeExpList = (arr: unknown) =>
    Array.isArray(arr)
      ? arr
          .filter((item) => item && typeof item === 'object')
          .map((item: any) => ({
            role: safeStr(item.role),
            company: safeStr(item.company),
            location: safeStr(item.location),
            period: safeStr(item.period),
            description: safeStr(item.description),
          }))
          .filter((item) => item.role || item.company || item.description)
      : [];

  const sanitizeStrList = (arr: unknown) =>
    Array.isArray(arr) ? arr.map((s) => safeStr(s)).filter(Boolean) : [];

  const personalRaw =
    parsed?.personal && typeof parsed.personal === 'object'
      ? parsed.personal
      : {};

  const structuredCv = {
    docTitle:
      safeStr(parsed?.docTitle) ||
      (safeStr(personalRaw.fullName)
        ? `CV — ${safeStr(personalRaw.fullName)}`
        : fallbackTitle),
    personal: {
      fullName: safeStr(personalRaw.fullName),
      title: safeStr(personalRaw.title),
      email: safeStr(personalRaw.email),
      phone: safeStr(personalRaw.phone),
      location: safeStr(personalRaw.location),
      linkedin: safeStr(personalRaw.linkedin),
      website: safeStr(personalRaw.website),
      summary: safeStr(personalRaw.summary),
    },
    experiences: sanitizeExpList(parsed?.experiences),
    education: Array.isArray(parsed?.education)
      ? parsed.education
          .filter((item: unknown) => item && typeof item === 'object')
          .map((item: any) => ({
            degree: safeStr(item.degree),
            school: safeStr(item.school),
            year: safeStr(item.year),
            details: safeStr(item.details),
          }))
          .filter((item: any) => item.degree || item.school)
      : [],
    skills: Array.isArray(parsed?.skills)
      ? parsed.skills
          .filter((item: unknown) => item && typeof item === 'object')
          .map((item: any) => ({
            name: safeStr(item.name),
            level: Math.min(5, Math.max(1, Math.round(Number(item.level) || 4))),
          }))
          .filter((item: any) => item.name)
      : [],
    languages: Array.isArray(parsed?.languages)
      ? parsed.languages
          .filter((item: unknown) => item && typeof item === 'object')
          .map((item: any) => ({
            name: safeStr(item.name),
            level: safeStr(item.level),
          }))
          .filter((item: any) => item.name)
      : [],
    certifications: Array.isArray(parsed?.certifications)
      ? parsed.certifications
          .filter((item: unknown) => item && typeof item === 'object')
          .map((item: any) => ({
            title: safeStr(item.title),
            issuer: safeStr(item.issuer),
            year: safeStr(item.year),
          }))
          .filter((item: any) => item.title || item.issuer)
      : [],
    projects: Array.isArray(parsed?.projects)
      ? parsed.projects
          .filter((item: unknown) => item && typeof item === 'object')
          .map((item: any) => ({
            title: safeStr(item.title),
            role: safeStr(item.role),
            period: safeStr(item.period),
            description: safeStr(item.description),
          }))
          .filter((item: any) => item.title || item.description)
      : [],
    internships: sanitizeExpList(parsed?.internships),
    volunteering: sanitizeExpList(parsed?.volunteering),
    publications: sanitizeStrList(parsed?.publications),
    achievements: sanitizeStrList(parsed?.achievements),
    interests: sanitizeStrList(parsed?.interests),
    references: safeStr(parsed?.references),
  };

  const filledSections: string[] = [];
  if (structuredCv.personal.fullName || structuredCv.personal.summary) filledSections.push('profile');
  if (structuredCv.experiences.length) filledSections.push('experiences');
  if (structuredCv.education.length) filledSections.push('education');
  if (structuredCv.skills.length) filledSections.push('skills');
  if (structuredCv.languages.length) filledSections.push('languages');
  if (structuredCv.certifications.length) filledSections.push('certifications');
  if (structuredCv.projects.length) filledSections.push('projects');
  if (structuredCv.internships.length) filledSections.push('internships');
  if (structuredCv.volunteering.length) filledSections.push('volunteering');
  if (structuredCv.publications.length) filledSections.push('publications');
  if (structuredCv.achievements.length) filledSections.push('achievements');
  if (structuredCv.interests.length) filledSections.push('interests');
  if (structuredCv.references) filledSections.push('references');

  return { structuredCv, filledSections };
}

// Agent 2: Remplisseur JSON IA (strictement sans rien inventer ni ajouter)
app.post('/api/ai/cv-import/fill', requireSession, aiStandardRateLimit, async (req, res) => {
  try {
    const rawText = typeof req.body?.extractedText === 'string'
      ? req.body.extractedText.trim()
      : '';
    const fileName = typeof req.body?.fileName === 'string'
      ? req.body.fileName.trim()
      : '';

    if (!rawText || rawText.length < 15) {
      return res.status(400).json({
        error: 'Texte extrait requis pour alimenter l’Agent Remplisseur JSON.',
      });
    }

    const boundedText = rawText.slice(0, 80000);

    const parsed = await callGroqJson({
      req,
      systemInstruction:
        "Tu es l'Agent Remplisseur JSON de Wemantche. Ta mission unique est de trier, classer et ranger fidèlement les informations du texte source dans les champs du schéma JSON.\nRÈGLES STRICTES :\n1. N'AJOUTE, n'invente, ne reformule avec de faux détails et n'extrapole JAMAIS aucune information absente du texte fourni.\n2. Si une rubrique ou un champ est absent du texte source, laisse impérativement une chaîne vide \"\" ou un tableau vide [].\n3. Pour skills.level (entier de 1 à 5), utilise 4 si aucun niveau chiffré n'est mentionné.\n4. Pour docTitle, utilise simplement le nom ou le titre du poste trouvé dans le CV (ou \"CV importé\" si absent).",
      prompt: `Voici le texte brut extrait du CV (${fileName || 'document'}).
Range chaque information exactement dans le schéma JSON suivant sans rien ajouter d'autre :

{
  "docTitle": "",
  "personal": { "fullName": "", "title": "", "email": "", "phone": "", "location": "", "linkedin": "", "website": "", "summary": "" },
  "experiences": [{ "role": "", "company": "", "location": "", "period": "", "description": "" }],
  "education": [{ "degree": "", "school": "", "year": "", "details": "" }],
  "skills": [{ "name": "", "level": 4 }],
  "languages": [{ "name": "", "level": "" }],
  "certifications": [{ "title": "", "issuer": "", "year": "" }],
  "projects": [{ "title": "", "role": "", "period": "", "description": "" }],
  "internships": [{ "role": "", "company": "", "location": "", "period": "", "description": "" }],
  "volunteering": [{ "role": "", "company": "", "location": "", "period": "", "description": "" }],
  "publications": [],
  "achievements": [],
  "interests": [],
  "references": ""
}

---
${boundedText}
---`,
      temperature: 0.1,
    });
    const { structuredCv, filledSections } = sanitizeStructuredCvPayload(
      parsed,
      fileName.replace(/\.[^.]+$/, '') || 'CV importé'
    );

    return res.json({
      structuredCv,
      filledSections,
    });
  } catch (error: any) {
    console.error('CV fill agent error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 500;
    return res.status(status).json({
      error: safeAiErrorMessage(
        error,
        "Erreur de l'Agent Remplisseur JSON lors de la structuration du CV."
      ),
    });
  }
});

// Studio CV IA: Génère ou enrichit un CV complet au format JSON structuré Wemantche
app.post('/api/ai/fill-cv-json', requireSession, aiStandardRateLimit, async (req, res) => {
  try {
    const modeRaw = req.body?.mode;
    const mode: 'create' | 'enrich' | 'tailor' =
      modeRaw === 'enrich' || modeRaw === 'tailor' ? modeRaw : 'create';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const jobDescription =
      typeof req.body?.jobDescription === 'string'
        ? req.body.jobDescription.trim()
        : '';
    const currentCv =
      req.body?.currentCv && typeof req.body.currentCv === 'object'
        ? req.body.currentCv
        : null;

    if (mode === 'create' && prompt.length < 15) {
      return res.status(400).json({
        error: 'Décrivez votre parcours, vos expériences ou vos compétences (au moins 15 caractères).',
      });
    }
    if (mode === 'tailor' && jobDescription.length < 15 && prompt.length < 10) {
      return res.status(400).json({
        error: 'Collez l’offre d’emploi cible ou précisez vos consignes d’adaptation.',
      });
    }
    if (mode === 'enrich' && !currentCv && prompt.length < 10) {
      return res.status(400).json({
        error: 'Fournissez un CV existant ou des consignes pour l’enrichir.',
      });
    }

    const modeDirective =
      mode === 'create'
        ? "Construis le JSON complet du CV à partir des notes du candidat. Organise chaque information dans la bonne rubrique, rédige un résumé professionnel clair et des descriptions orientées résultats avec verbes d'action sans jamais inventer de diplômes, d'entreprises, de dates ou de chiffres fictifs."
        : mode === 'tailor'
          ? "Adapte le CV actuel (JSON) à l'offre d'emploi cible en mettant en valeur les expériences, réalisations et compétences déjà réelles du candidat qui correspondent le mieux à l'annonce, et en intégrant les consignes du candidat. N'invente aucun diplôme, employeur ou compétence non soutenue par le profil."
          : "Enrichis le CV actuel (JSON) en améliorant la clarté, l'impact des descriptions (verbes d'action) et la structuration des rubriques, tout en intégrant les ajouts fournis dans les consignes du candidat. Préserve tous les faits réels existants.";

    const parsed = await callGroqJson({
      req,
      systemInstruction:
        `Tu es l'architecte JSON du Studio CV IA de Wemantche. Tu remplis et perfectionnes des CV professionnels francophones au format JSON structuré.\n${modeDirective}\nRÈGLES :\n1. Ne jamais inventer d'employeurs, de diplômes, de certifications ni de coordonnées.\n2. Si une information n'est pas fournie et absente du CV actuel, laisse "" ou [].\n3. Pour skills.level (1 à 5), reste cohérent et réaliste (4 par défaut).\n4. Écris dans un français professionnel naturel et percutant.`,
      prompt: `Mode : ${mode}
Consignes / Notes du candidat :
${prompt || 'Aucune consigne supplémentaire.'}

${jobDescription ? `Offre d'emploi cible :\n${jobDescription.slice(0, 20000)}\n` : ''}
${currentCv ? `CV actuel (JSON) :\n${JSON.stringify(currentCv).slice(0, 40000)}` : ''}

Renvoie strictement ce schéma JSON :
{
  "structuredCv": {
    "docTitle": "",
    "personal": { "fullName": "", "title": "", "email": "", "phone": "", "location": "", "linkedin": "", "website": "", "summary": "" },
    "experiences": [{ "role": "", "company": "", "location": "", "period": "", "description": "" }],
    "education": [{ "degree": "", "school": "", "year": "", "details": "" }],
    "skills": [{ "name": "", "level": 4 }],
    "languages": [{ "name": "", "level": "" }],
    "certifications": [{ "title": "", "issuer": "", "year": "" }],
    "projects": [{ "title": "", "role": "", "period": "", "description": "" }],
    "internships": [{ "role": "", "company": "", "location": "", "period": "", "description": "" }],
    "volunteering": [{ "role": "", "company": "", "location": "", "period": "", "description": "" }],
    "publications": [],
    "achievements": [],
    "interests": [],
    "references": ""
  },
  "summary": "Court résumé en français (1-2 phrases)",
  "changesApplied": ["Amélioration 1", "Amélioration 2"]
}`,
      temperature: 0.3,
    });
    const { structuredCv, filledSections } = sanitizeStructuredCvPayload(
      parsed?.structuredCv || parsed,
      'CV IA'
    );
    const changesApplied = Array.isArray(parsed?.changesApplied)
      ? parsed.changesApplied
          .map((item: unknown) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean)
      : [];

    return res.json({
      structuredCv,
      filledSections,
      summary:
        typeof parsed?.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : 'JSON structuré mis à jour par l’IA.',
      changesApplied,
    });
  } catch (error: any) {
    console.error('Studio AI JSON error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 500;
    return res.status(status).json({
      error: safeAiErrorMessage(
        error,
        'Erreur lors de la génération du JSON structuré par l’IA.'
      ),
    });
  }
});

// Unified Studio AI Tool Registry, Direct Execution & Agentic Loop (all 87 MCP tools, 7 resources, 4 prompts)
app.get('/api/ai/tools', requireSession, (_req: AuthenticatedRequest, res) => {
  return res.json(listStudioAgentTools());
});

app.get('/api/ai/resources', requireSession, (_req: AuthenticatedRequest, res) => {
  const resources = listStudioAgentResources();
  return res.json({ resourcesCount: resources.length, resources });
});

app.post('/api/ai/resources/read', requireSession, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.session!.uid;
    const uri = typeof req.body?.uri === 'string' ? req.body.uri.trim() : '';
    if (!uri) {
      return res.status(400).json({ error: 'URI de ressource requis (ex. wemantche://cvs).' });
    }
    const store = createDbToolStore(userId, `studio-ai:${userId}`, resolvePublicBaseUrlFromReq(req));
    const content = await readStudioAgentResource(uri, store);
    if (!content) {
      return res.status(404).json({ error: `Ressource introuvable : ${uri}` });
    }
    return res.json({ ok: true, content });
  } catch (error: any) {
    console.error('Studio AI resource read error:', error);
    return res.status(500).json({
      error: 'Impossible de lire cette ressource pour le moment.',
    });
  }
});

app.get('/api/ai/prompts', requireSession, (_req: AuthenticatedRequest, res) => {
  const prompts = listStudioAgentPrompts();
  return res.json({ promptsCount: prompts.length, prompts });
});

app.post('/api/ai/prompts/get', requireSession, (req: AuthenticatedRequest, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const args =
    req.body?.arguments && typeof req.body.arguments === 'object' && !Array.isArray(req.body.arguments)
      ? (req.body.arguments as Record<string, unknown>)
      : {};
  if (!name) {
    return res.status(400).json({ error: 'Nom du prompt requis.' });
  }
  const prompt = getStudioAgentPrompt(name, args);
  if (!prompt) {
    return res.status(404).json({ error: `Prompt introuvable : ${name}` });
  }
  return res.json({ ok: true, name, ...prompt });
});

app.post('/api/ai/tools/execute', requireSession, aiToolRateLimit, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.session!.uid;
    const toolName = typeof req.body?.tool === 'string' ? req.body.tool.trim() : '';
    const args =
      req.body?.args && typeof req.body.args === 'object' && !Array.isArray(req.body.args)
        ? (req.body.args as Record<string, unknown>)
        : {};
    if (!toolName) {
      return res.status(400).json({ error: 'Nom d’outil requis.' });
    }
    const store = createDbToolStore(userId, `studio-ai:${userId}`, resolvePublicBaseUrlFromReq(req));
    const outcome = await executeStudioAgentTool({ userId, toolName, args, store });
    return res.json(outcome);
  } catch (error: any) {
    console.error('Studio AI tool execution error:', error);
    const status =
      error instanceof McpToolError
        ? error.code === -32004
          ? 404
          : error.code === -32003
            ? 403
            : error.code === -32601
              ? 404
              : 400
        : 500;
    return res.status(status).json({
      error: safeAiErrorMessage(error, 'Erreur interne lors de l’exécution de l’outil Wemantche.'),
    });
  }
});

app.post('/api/ai/studio-agent', requireSession, aiAgentRateLimit, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.session!.uid;
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    const context =
      req.body?.context && typeof req.body.context === 'object' ? req.body.context : undefined;
    if (!message) {
      return res.status(400).json({ error: 'Message requis pour lancer Studio AI.' });
    }
    const store = createDbToolStore(userId, `studio-ai:${userId}`, resolvePublicBaseUrlFromReq(req));
    const outcome = await runStudioAgentTurn({
      userId,
      message,
      history,
      context,
      store,
      callGroqJson: (groqParams) =>
        callGroqJson({
          req,
          systemInstruction: groqParams.systemInstruction,
          prompt: groqParams.prompt,
          temperature: groqParams.temperature,
          maxTokens: groqParams.maxTokens,
        }),
    });
    return res.json(outcome);
  } catch (error: any) {
    console.error('Studio AI agent error:', error);
    const status =
      error instanceof AiConfigError
        ? error.statusCode
        : error instanceof McpToolError
          ? 400
          : 500;
    return res.status(status).json({
      error: safeAiErrorMessage(error, 'Erreur interne du Studio AI lors du traitement de votre demande.'),
    });
  }
});

// ============================================================================
// PostgreSQL 16/17 + Drizzle ORM Auth & Workspace Routes
// ============================================================================

app.post('/api/auth/send-otp', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }
  if (!isSmtpConfigured()) {
    return res.status(503).json({
      error: 'Service e-mail SMTP non configuré sur le serveur.',
    });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Nom complet requis (2 caractères minimum).' });
    }

    await checkRegistrationAvailability(db, email, username);

    const code = generateNumericOtp();
    const codeHash = hashOtpCode(email, 'signup', code);

    await createEmailOtpRecord(db, {
      email,
      purpose: 'signup',
      codeHash,
      ttlMinutes: 10,
      cooldownSeconds: 45,
    });

    await sendOtpEmail({
      to: email,
      fullName,
      code,
      purpose: 'signup',
    });

    return res.json({
      ok: true,
      expiresInMinutes: 10,
      message: `Un code de confirmation à 6 chiffres a été envoyé à ${email}.`,
    });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(409).json({ error: error.message });
    }
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Send signup OTP error:', error);
    return res.status(502).json({
      error: 'Impossible d’envoyer l’e-mail de confirmation pour le moment. Vérifiez votre adresse et la configuration SMTP.',
    });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim() : '';
    const initialCv = undefined;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Nom complet requis (2 caractères minimum).' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    }
    if (!/^\d{6}$/.test(otpCode)) {
      return res.status(400).json({
        error: 'Veuillez saisir le code de confirmation à 6 chiffres reçu par e-mail.',
      });
    }

    await verifyAndConsumeEmailOtp(db, {
      email,
      purpose: 'signup',
      verifyCodeFn: (expectedHash) => verifyOtpHash(email, 'signup', otpCode, expectedHash),
    });

    const passwordHash = hashPassword(password);
    const { user, welcomeTransaction, initialCv: savedInitialCv } =
      await registerUserWithWelcomeCredits(db, {
        email,
        username,
        fullName,
        passwordHash,
        initialCv,
      });

    const token = signSessionToken({
      uid: user.id,
      email: user.email,
      role: user.role,
    });

    void sendWelcomeEmail({
      to: user.email,
      fullName: user.fullName,
      welcomeCredits: 50,
    }).catch((mailErr) => {
      console.error('Welcome email send error:', mailErr);
    });

    return res.status(201).json({
      token,
      user,
      welcomeTransaction,
      initialCv: savedInitialCv,
    });
  } catch (error) {
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (error instanceof ConflictError) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Register error:', error);
    return res.status(500).json({ error: 'Impossible de finaliser l’inscription.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }
  if (!isSmtpConfigured()) {
    return res.status(503).json({
      error: 'Service e-mail SMTP non configuré sur le serveur.',
    });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }

    const userRow = await findUserByEmail(db, email);
    if (userRow) {
      const code = generateNumericOtp();
      const codeHash = hashOtpCode(email, 'reset', code);

      await createEmailOtpRecord(db, {
        email,
        purpose: 'reset',
        codeHash,
        ttlMinutes: 10,
        cooldownSeconds: 45,
      });

      await sendOtpEmail({
        to: email,
        fullName: userRow.fullName,
        code,
        purpose: 'reset',
      });
    }

    return res.json({
      ok: true,
      message:
        'Si un compte correspond à cette adresse e-mail, un code de réinitialisation à 6 chiffres vient d’être envoyé.',
    });
  } catch (error) {
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Forgot password OTP error:', error);
    return res.status(502).json({
      error: 'Impossible d’envoyer l’e-mail de réinitialisation pour le moment.',
    });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    if (!/^\d{6}$/.test(otpCode)) {
      return res.status(400).json({ error: 'Le code de réinitialisation doit contenir 6 chiffres.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({
        error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
      });
    }

    await verifyAndConsumeEmailOtp(db, {
      email,
      purpose: 'reset',
      verifyCodeFn: (expectedHash) => verifyOtpHash(email, 'reset', otpCode, expectedHash),
    });

    const newPasswordHash = hashPassword(newPassword);
    const updatedUser = await resetUserPasswordByEmail(db, email, newPasswordHash);
    if (!updatedUser) {
      return res.status(404).json({ error: 'Compte introuvable.' });
    }

    void sendPasswordResetSuccessEmail({
      to: updatedUser.email,
      fullName: updatedUser.fullName,
    }).catch((mailErr) => {
      console.error('Password reset confirmation email error:', mailErr);
    });

    return res.json({
      ok: true,
      message: 'Votre mot de passe a été mis à jour. Vous pouvez maintenant vous connecter.',
    });
  } catch (error) {
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Reset password error:', error);
    return res.status(500).json({ error: 'Impossible de réinitialiser le mot de passe.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'E-mail et mot de passe requis.' });
    }

    const userRow = await findUserByEmail(db, email);
    if (!userRow || !verifyPassword(password, userRow.passwordHash)) {
      return res.status(401).json({ error: 'Identifiants incorrects.' });
    }

    const pool = getPool();
    if (pool) {
      const state = await isUserSuspendedSafeDb(pool, userRow.id);
      if (state.isSuspended) {
        return res.status(403).json({
          error: 'Ce compte a été suspendu par un administrateur. Contactez le support.',
        });
      }
      await touchUserLastLoginDb(pool, userRow.id);
    }

    const workspace = await getWorkspaceForUser(db, userRow.id);
    if (!workspace) {
      return res.status(404).json({ error: 'Compte introuvable.' });
    }

    const token = signSessionToken({
      uid: userRow.id,
      email: userRow.email,
      role: userRow.role,
    });

    return res.json({
      token,
      ...workspace,
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Erreur lors de la connexion.' });
  }
});

app.patch('/api/auth/profile', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (fullName.length < 2 || fullName.length > 120) {
      return res.status(400).json({ error: 'Le nom complet doit contenir entre 2 et 120 caractères.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180) {
      return res.status(400).json({ error: 'Veuillez saisir une adresse e-mail valide.' });
    }

    const updated = await updateUserProfileDb(db, req.session!.uid, { fullName, email });
    if (!updated) {
      return res.status(404).json({ error: 'Compte introuvable.' });
    }

    const refreshedToken = signSessionToken({
      uid: updated.id,
      email: updated.email,
      role: updated.role || 'utilisateur',
    });

    return res.json({ user: updated, token: refreshedToken });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Profile update error:', error);
    return res.status(500).json({ error: 'Impossible de mettre à jour le profil.' });
  }
});

app.get('/api/db/workspace', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const workspace = await getWorkspaceForUser(db, req.session!.uid);
    if (!workspace) {
      return res.status(404).json({ error: 'Espace introuvable.' });
    }
    return res.json(workspace);
  } catch (error) {
    console.error('Workspace load error:', error);
    return res.status(500).json({ error: 'Erreur lors du chargement de l’espace.' });
  }
});

app.put('/api/db/cvs/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const cvPayload = req.body?.cv;
    if (!cvPayload || typeof cvPayload !== 'object' || cvPayload.id !== req.params.id) {
      return res.status(400).json({ error: 'Document CV invalide.' });
    }
    const saved = await upsertCvDocument(db, req.session!.uid, cvPayload);
    return res.json({ cv: saved });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(403).json({ error: error.message });
    }
    console.error('Save CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde du CV.' });
  }
});

app.get('/api/db/cvs/search', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill : undefined;
    const results = await searchUserCvs(db, req.session!.uid, q, skill);
    return res.json({ results });
  } catch (error) {
    console.error('Search CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la recherche.' });
  }
});

app.delete('/api/db/cvs/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const deleted = await deleteCvDocument(db, req.session!.uid, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'CV introuvable.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la suppression du CV.' });
  }
});

app.put('/api/db/letters/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const letterPayload = req.body?.letter;
    if (!letterPayload || typeof letterPayload !== 'object' || letterPayload.id !== req.params.id) {
      return res.status(400).json({ error: 'Lettre de motivation invalide.' });
    }
    const saved = await upsertCoverLetterDb(db, req.session!.uid, letterPayload);
    return res.json({ letter: saved });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(403).json({ error: error.message });
    }
    console.error('Save cover letter error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde de la lettre.' });
  }
});

app.delete('/api/db/letters/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const deleted = await deleteCoverLetterDb(db, req.session!.uid, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Lettre introuvable.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete cover letter error:', error);
    return res.status(500).json({ error: 'Erreur lors de la suppression de la lettre.' });
  }
});

app.post('/api/db/credits/move', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const type = req.body?.type;
    let amount = Number(req.body?.amount);
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const rawActionKey = req.body?.actionKey;
    const validActionKey = isValidAiActionKey(rawActionKey) ? rawActionKey : null;

    if (type === 'credit.purchase') {
      return res.status(403).json({
        error: 'Les recharges de crédits doivent passer par le paiement sécurisé FedaPay.',
      });
    }
    if (!['credit.spend', 'credit.refund'].includes(type) || !label) {
      return res.status(400).json({ error: 'Paramètres de transaction invalides.' });
    }

    const studio = label.includes('Studio AI')
      ? 'Studio AI'
      : label.includes('Lettre')
        ? 'Studio Lettre'
        : label.includes('ATS')
          ? 'Analyseur ATS'
          : 'Studio simple';

    // When spending credits for a known AI action, enforce monthly AI subscription (0 cr. when active or admin)
    if (type === 'credit.spend' && validActionKey) {
      const pool = getPool();
      if (pool) {
        const userState = await isUserSuspendedSafeDb(pool, req.session!.uid);
        const isAdmin = userState.role === 'administrateur';
        const entitlements = isAdmin
          ? { hasAi: true, hasOnlineCv: true, aiExpiresAt: null, onlineCvExpiresAt: null }
          : await getUserActiveEntitlementsDb(pool, req.session!.uid);
        if (isAdmin || entitlements.hasAi) {
          const balRes = await pool.query(
            `SELECT COALESCE(SUM(amount), 0)::int AS total FROM credit_transactions WHERE user_id = $1`,
            [req.session!.uid]
          );
          const balanceAfter = Number(balRes.rows[0]?.total ?? 0);
          void logAiUsageDb(db, {
            userId: req.session!.uid,
            actionType: validActionKey,
            studio,
            creditsSpent: 0,
            label,
          }).catch(() => {});
          return res.json({
            free: true,
            viaSubscription: !isAdmin && entitlements.hasAi,
            transaction: null,
            balanceAfter,
          });
        }

        return res.status(402).json({
          code: 'AI_SUBSCRIPTION_REQUIRED',
          error:
            'Un Pass Sprint 30j ou Pass Recherche 90j actif est requis pour utiliser les outils IA. Activez votre Pass dans Mon espace → Pass & Achats.',
        });
      }
    }

    if (!Number.isInteger(amount) || amount === 0) {
      return res.status(400).json({ error: 'Paramètres de transaction invalides.' });
    }
    if (type === 'credit.spend' && amount > 0) {
      return res.status(400).json({ error: 'Une dépense doit avoir un montant négatif.' });
    }
    if (type === 'credit.refund' && amount < 0) {
      return res.status(400).json({ error: 'Un crédit doit avoir un montant positif.' });
    }

    const result = await recordCreditMovement(db, {
      userId: req.session!.uid,
      type,
      amount,
      label,
    });

    if (type === 'credit.spend') {
      void logAiUsageDb(db, {
        userId: req.session!.uid,
        actionType: validActionKey || 'ai_task',
        studio,
        creditsSpent: Math.abs(amount),
        label,
      }).catch(() => {});
    }

    if (type === 'credit.purchase') {
      void findUserById(db, req.session!.uid)
        .then((userRow) => {
          if (!userRow) return;
          return sendCreditPurchaseEmail({
            to: userRow.email,
            fullName: userRow.fullName,
            creditsAdded: amount,
            label,
            balanceAfter: result.balanceAfter,
          });
        })
        .catch((mailErr) => {
          console.error('Credit purchase email error:', mailErr);
        });
    }

    return res.json(result);
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Credit move error:', error);
    return res.status(500).json({ error: 'Erreur lors de la mise à jour des crédits.' });
  }
});

app.post('/api/db/applications', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const payload = req.body?.application;
    if (!payload?.company || !payload?.role || !payload?.cvId) {
      return res.status(400).json({ error: 'Informations de candidature incomplètes.' });
    }
    const created = await createJobApplication(db, req.session!.uid, payload);
    return res.status(201).json({ application: created });
  } catch (error) {
    console.error('Create application error:', error);
    return res.status(500).json({ error: 'Erreur lors de l’ajout de la candidature.' });
  }
});

app.patch('/api/db/applications/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const patch: Record<string, unknown> = {};

    if (body.status !== undefined) {
      if (!['todo', 'applied', 'interview', 'offer', 'rejected'].includes(body.status)) {
        return res.status(400).json({ error: 'Statut invalide.' });
      }
      patch.status = body.status;
    }
    if (body.company !== undefined) {
      const clean = typeof body.company === 'string' ? body.company.trim() : '';
      if (!clean) return res.status(400).json({ error: 'Le nom de l’entreprise est requis.' });
      patch.company = clean.slice(0, 140);
    }
    if (body.role !== undefined) {
      const clean = typeof body.role === 'string' ? body.role.trim() : '';
      if (!clean) return res.status(400).json({ error: 'L’intitulé du poste est requis.' });
      patch.role = clean.slice(0, 140);
    }
    if (body.location !== undefined) {
      patch.location = typeof body.location === 'string' ? body.location.trim().slice(0, 120) : '';
    }
    if (body.notes !== undefined) {
      patch.notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : '';
    }
    if (body.cvId !== undefined) {
      const clean = typeof body.cvId === 'string' ? body.cvId.trim() : '';
      if (clean) patch.cvId = clean.slice(0, 120);
    }
    if (body.appliedAt !== undefined) {
      const clean = typeof body.appliedAt === 'string' ? body.appliedAt.trim() : '';
      if (clean) patch.appliedAt = clean.slice(0, 32);
    }

    const updated =
      Object.keys(patch).length === 1 && typeof patch.status === 'string'
        ? await updateJobApplicationStatusDb(db, req.session!.uid, req.params.id, patch.status as any)
        : await updateJobApplicationDb(db, req.session!.uid, req.params.id, patch as any);
    if (!updated) {
      return res.status(404).json({ error: 'Candidature introuvable.' });
    }
    return res.json({ application: updated });
  } catch (error) {
    console.error('Update application error:', error);
    return res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

app.get('/api/db/cv-download-quotas', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }
  try {
    const quotas = await getUserCvDownloadQuotasDb(db, req.session!.uid);
    return res.json({ quotas });
  } catch (error) {
    console.error('Get download quotas error:', error);
    return res.status(500).json({ error: 'Impossible de charger les quotas PDF.' });
  }
});

app.post('/api/db/cv-download-quotas/consume', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }
  try {
    const templateId = typeof req.body?.templateId === 'string' ? req.body.templateId.trim() : '';
    if (!templateId || templateId.length > 80) {
      return res.status(400).json({ error: 'Identifiant de modèle invalide.' });
    }
    const isAdmin = req.session!.role === 'administrateur';
    const result = await consumeCvDownloadQuotaDb(db, req.session!.uid, templateId, isAdmin);
    if (!result.allowed) {
      return res.status(429).json({
        error:
          result.status.reason === 'total_limit'
            ? `Limite globale atteinte (${result.status.maxTotal}/${result.status.maxTotal} téléchargements utilisés).`
            : result.status.reason === 'model_limit'
              ? `Limite de ${result.status.maxModels} modèles différents atteinte. Utilisez vos modèles déjà entamés.`
              : `Limite atteinte pour ce modèle (${result.status.maxPerTemplate}/${result.status.maxPerTemplate} téléchargements utilisés).`,
        ...result,
      });
    }
    return res.json(result);
  } catch (error) {
    console.error('Consume download quota error:', error);
    return res.status(500).json({ error: 'Impossible de vérifier le quota de téléchargement PDF.' });
  }
});

app.post('/api/db/cv-download-quotas/reset', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }
  try {
    const targetUserId =
      typeof req.body?.userId === 'string' && req.body.userId.trim()
        ? req.body.userId.trim()
        : req.session!.uid;
    const templateId = typeof req.body?.templateId === 'string' ? req.body.templateId.trim() : '';
    if (!templateId) {
      return res.status(400).json({ error: 'Identifiant de modèle requis.' });
    }
    const quotas = await resetUserTemplateDownloadQuotaDb(db, targetUserId, templateId);
    return res.json({ quotas });
  } catch (error) {
    console.error('Reset download quota error:', error);
    return res.status(500).json({ error: 'Impossible de réinitialiser le quota PDF.' });
  }
});

app.delete('/api/db/applications/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const deleted = await deleteJobApplicationDb(db, req.session!.uid, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Candidature introuvable.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete application error:', error);
    return res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

app.put('/api/db/favorites', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const ids = Array.isArray(req.body?.favoriteTemplateIds)
      ? req.body.favoriteTemplateIds.filter((id: unknown) => typeof id === 'string')
      : [];
    await updateUserFavoritesDb(db, req.session!.uid, ids);
    return res.json({ ok: true });
  } catch (error) {
    console.error('Update favorites error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde des favoris.' });
  }
});

app.post('/api/db/ats-analyses', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const { cvId, atsScore, jobExcerpt, result } = req.body ?? {};
    if (!cvId || typeof atsScore !== 'number' || !result) {
      return res.status(400).json({ error: 'Données d’analyse ATS incomplètes.' });
    }
    const saved = await saveAtsAnalysisDb(db, {
      userId: req.session!.uid,
      cvId,
      atsScore,
      jobExcerpt: typeof jobExcerpt === 'string' ? jobExcerpt : '',
      result,
    });
    return res.status(201).json({ id: saved.id });
  } catch (error) {
    console.error('Save ATS analysis error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde de l’analyse ATS.' });
  }
});

app.get('/api/db/health', async (_req, res) => {
  const configured = isDatabaseConfigured();
  const smtp = isSmtpConfigured();
  if (!configured) {
    return res.status(503).json({ configured: false, connected: false, smtp });
  }
  const pool = getPool();
  if (!pool) {
    return res.status(503).json({ configured: false, connected: false, smtp });
  }
  try {
    await pool.query('SELECT 1');
    return res.json({ configured: true, connected: true, smtp });
  } catch (error) {
    console.error('Database health check failed:', error);
    return res.status(503).json({ configured: true, connected: false, smtp });
  }
});

// ============================================================================
// FedaPay Payments (checkout, server-verified credit grant, idempotent webhook)
// ============================================================================
const FEDAPAY_PACKS: Record<string, { id: string; credits: number; price: number; label: string }> = {
  p50: { id: 'p50', credits: 50, price: 500, label: 'Découverte' },
  p100: { id: 'p100', credits: 100, price: 1000, label: 'Essentiel' },
  p200: { id: 'p200', credits: 200, price: 2000, label: 'Candidature' },
  p500: { id: 'p500', credits: 500, price: 5000, label: 'Recherche' },
  p1000: { id: 'p1000', credits: 1000, price: 10000, label: 'Intensif' },
};

function getFedapayEnv(): 'live' | 'sandbox' {
  return (process.env.FEDAPAY_ENV || 'live').trim().toLowerCase() === 'sandbox'
    ? 'sandbox'
    : 'live';
}

function getFedapayBaseUrl(): string {
  return getFedapayEnv() === 'sandbox'
    ? 'https://sandbox-api.fedapay.com/v1'
    : 'https://api.fedapay.com/v1';
}

function getFedapaySecretKey(): string {
  return (process.env.FEDAPAY_SECRET_KEY || '').trim();
}

function unwrapFedapayTx(body: any): any {
  if (body && typeof body === 'object') {
    if (body['v1/transaction'] && typeof body['v1/transaction'] === 'object') {
      return body['v1/transaction'];
    }
    if (body.transaction && typeof body.transaction === 'object') {
      return body.transaction;
    }
  }
  return body || {};
}

function isValidFedapayUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'fedapay.com' || u.hostname.endsWith('.fedapay.com'))
    );
  } catch {
    return false;
  }
}

function resolveFedapayCallbackUrl(req: express.Request): string {
  const origin = typeof req.headers.origin === 'string'
    ? req.headers.origin.trim().replace(/\/+$/, '')
    : '';
  if (origin && allowedOrigins.has(origin)) {
    return `${origin}/?fedapay=return`;
  }
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    return `${appUrl}/?fedapay=return`;
  }
  return 'https://cv.wemantche.com/?fedapay=return';
}

function verifyFedapayWebhookSig(rawBody: string, header: string, secret: string): boolean {
  if (!secret || /^https?:\/\//i.test(secret)) {
    // Non-secret value (e.g. URL mistakenly set) — caller always re-fetches from FedaPay API.
    return true;
  }
  if (!header) return false;
  let timestamp = '';
  const candidates: string[] = [];
  for (const part of header.split(',')) {
    const [k, v] = part.trim().split('=', 2);
    if (k?.trim() === 't' && v) timestamp = v.trim();
    if (k?.trim() === 's' && v) candidates.push(v.trim());
  }
  if (!timestamp || candidates.length === 0) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  return candidates.some((sig) => {
    const candBuf = Buffer.from(sig, 'utf8');
    return candBuf.length === expectedBuf.length && crypto.timingSafeEqual(expectedBuf, candBuf);
  });
}

async function fedapayApiRequest(method: string, apiPath: string, payload?: unknown) {
  const secretKey = getFedapaySecretKey();
  if (!secretKey) {
    throw new AiConfigError(
      'Le paiement FedaPay n’est pas encore configuré sur le serveur (FEDAPAY_SECRET_KEY manquant).',
      503
    );
  }
  const res = await fetch(`${getFedapayBaseUrl()}${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      Accept: 'application/json',
      ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  const body = await res.json().catch(() => ({} as any));
  return { ok: res.ok, status: res.status, body };
}

async function creditVerifiedFedapayTx(
  db: NonNullable<ReturnType<typeof getDb>>,
  tx: any,
  expectedUserId?: string
) {
  const txIdStr = String(tx?.id ?? '').trim();
  if (!/^\d+$/.test(txIdStr)) {
    return { credited: false, status: 'invalid', error: 'Identifiant de transaction FedaPay invalide.' };
  }
  const status = String(tx?.status ?? '').trim().toLowerCase();
  if (status !== 'approved') {
    const metaRaw = tx?.custom_metadata && typeof tx.custom_metadata === 'object' ? tx.custom_metadata : {};
    const pUserId = typeof metaRaw.user_id === 'string' ? metaRaw.user_id.trim() : '';
    const pPackId = typeof metaRaw.pack_id === 'string' ? metaRaw.pack_id.trim() : '';
    const pPlanKey = parseSubscriptionPlanKeyFromPackId(pPackId);
    const pPack = FEDAPAY_PACKS[pPackId];
    if (pUserId && pPlanKey) {
      const pool = getPool();
      const subPlan = pool ? await getSubscriptionPlanByKeyDb(pool, pPlanKey) : null;
      if (subPlan) {
        void upsertFedapayPaymentDb(db, {
          userId: pUserId,
          fedapayTxId: txIdStr,
          packId: buildSubscriptionPackId(subPlan.planKey),
          credits: 0,
          amountXof: subPlan.priceXof,
          currency: 'XOF',
          status: status || 'pending',
          paymentMode: typeof tx?.mode === 'string' ? tx.mode.trim() : null,
          failureReason: ['declined', 'canceled', 'refunded'].includes(status)
            ? `Transaction ${status}`
            : null,
          rawMetadata: metaRaw,
        }).catch((err) => console.error('FedaPay subscription status log error:', err));
      }
    } else if (pUserId && pPack) {
      void upsertFedapayPaymentDb(db, {
        userId: pUserId,
        fedapayTxId: txIdStr,
        packId: pPack.id,
        credits: pPack.credits,
        amountXof: pPack.price,
        currency: 'XOF',
        status: status || 'pending',
        paymentMode: typeof tx?.mode === 'string' ? tx.mode.trim() : null,
        failureReason: ['declined', 'canceled', 'refunded'].includes(status)
          ? `Transaction ${status}`
          : null,
        rawMetadata: metaRaw,
      }).catch((err) => console.error('FedaPay status log error:', err));
    }
    return { credited: false, alreadyCredited: false, status: status || 'pending', transactionId: txIdStr };
  }

  const meta = tx?.custom_metadata && typeof tx.custom_metadata === 'object' ? tx.custom_metadata : {};
  const userId = typeof meta.user_id === 'string' ? meta.user_id.trim() : '';
  const packId = typeof meta.pack_id === 'string' ? meta.pack_id.trim() : '';
  if (!userId || !packId) {
    return { credited: false, status: 'invalid_metadata', error: 'Métadonnées FedaPay manquantes.' };
  }
  if (expectedUserId && expectedUserId !== userId) {
    return { credited: false, status: 'forbidden', error: 'Cette transaction ne correspond pas à votre compte.' };
  }

  const subPlanKey = parseSubscriptionPlanKeyFromPackId(packId);
  if (subPlanKey) {
    const pool = getPool();
    if (!pool) {
      return { credited: false, status: 'db_unavailable', error: 'Base PostgreSQL indisponible.' };
    }
    const plan = await getSubscriptionPlanByKeyDb(pool, subPlanKey);
    if (!plan) {
      return { credited: false, status: 'invalid_plan', error: 'Formule d’abonnement inconnue.' };
    }
    const paidAmount = Math.round(Number(tx?.amount ?? 0));
    if (paidAmount !== plan.priceXof) {
      return {
        credited: false,
        status: 'amount_mismatch',
        error: 'Le montant payé ne correspond pas à la formule d’abonnement.',
      };
    }
    const currencyIso = typeof tx?.currency?.iso === 'string' ? tx.currency.iso.trim().toUpperCase() : '';
    if (currencyIso && currencyIso !== 'XOF') {
      return { credited: false, status: 'currency_mismatch', error: 'Devise de paiement invalide.' };
    }
    const subOutcome = await activateOrExtendSubscriptionDb(pool, {
      userId,
      planKey: plan.planKey,
      priceXof: plan.priceXof,
      durationDays: plan.durationDays,
      fedapayTxId: txIdStr,
    });
    void upsertFedapayPaymentDb(db, {
      userId,
      fedapayTxId: txIdStr,
      packId: buildSubscriptionPackId(plan.planKey),
      credits: 0,
      amountXof: plan.priceXof,
      currency: currencyIso || 'XOF',
      status: 'approved',
      paymentMode: typeof tx?.mode === 'string' ? tx.mode.trim() : null,
      creditedTxId: `sub_${subOutcome.subscription.id}`,
      rawMetadata: meta,
      paidAt: new Date(),
    }).catch((err) => console.error('FedaPay approved subscription log error:', err));

    return {
      credited: true,
      kind: 'subscription',
      alreadyCredited: subOutcome.alreadyActivated,
      status: 'approved',
      transactionId: txIdStr,
      plan,
      subscription: subOutcome.subscription,
      entitlements: subOutcome.entitlements,
    };
  }

  const pack = FEDAPAY_PACKS[packId];
  if (!pack) {
    return { credited: false, status: 'invalid_pack', error: 'Pack de crédits inconnu.' };
  }
  const paidAmount = Math.round(Number(tx?.amount ?? 0));
  if (paidAmount !== pack.price) {
    return { credited: false, status: 'amount_mismatch', error: 'Le montant payé ne correspond pas au pack.' };
  }
  const currencyIso = typeof tx?.currency?.iso === 'string' ? tx.currency.iso.trim().toUpperCase() : '';
  if (currencyIso && currencyIso !== 'XOF') {
    return { credited: false, status: 'currency_mismatch', error: 'Devise de paiement invalide.' };
  }

  const label = `Pack ${pack.label} FedaPay (#${txIdStr} · ${pack.price.toLocaleString('fr-FR')} FCFA)`;
  const result = await recordCreditMovement(db, {
    userId,
    type: 'credit.purchase',
    amount: pack.credits,
    label,
    customId: `fedapay_${txIdStr}`,
  });

  void upsertFedapayPaymentDb(db, {
    userId,
    fedapayTxId: txIdStr,
    packId: pack.id,
    credits: pack.credits,
    amountXof: pack.price,
    currency: currencyIso || 'XOF',
    status: 'approved',
    paymentMode: typeof tx?.mode === 'string' ? tx.mode.trim() : null,
    creditedTxId: `fedapay_${txIdStr}`,
    rawMetadata: meta,
    paidAt: new Date(),
  }).catch((err) => console.error('FedaPay approved log error:', err));

  if (!result.alreadyCredited) {
    void findUserById(db, userId)
      .then((userRow) => {
        if (!userRow) return;
        return sendCreditPurchaseEmail({
          to: userRow.email,
          fullName: userRow.fullName,
          creditsAdded: pack.credits,
          label,
          balanceAfter: result.balanceAfter,
        });
      })
      .catch((mailErr) => console.error('FedaPay credit email error:', mailErr));
  }

  return {
    credited: true,
    alreadyCredited: Boolean(result.alreadyCredited),
    status: 'approved',
    transactionId: txIdStr,
    pack,
    transaction: result.transaction,
    balanceAfter: result.balanceAfter,
  };
}

app.get('/api/fedapay/status', (_req, res) => {
  res.json({
    configured: Boolean(getFedapaySecretKey()),
    env: getFedapayEnv(),
  });
});

app.post('/api/fedapay/checkout', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const pool = getPool();
  if (!db || !pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });

  const rawPlanKey = typeof req.body?.planKey === 'string' ? req.body.planKey.trim() : '';
  const rawPackId = typeof req.body?.packId === 'string' ? req.body.packId.trim() : '';
  const subPlanKey =
    (isValidSubscriptionPlanKey(rawPlanKey) ? rawPlanKey : null) ??
    parseSubscriptionPlanKeyFromPackId(rawPackId);

  try {
    const userRow = await findUserById(db, req.session!.uid);
    if (!userRow) return res.status(404).json({ error: 'Compte utilisateur introuvable.' });

    const nameParts = (userRow.fullName || 'Candidat Wemantche').trim().split(/\s+/);
    const firstname = nameParts[0] || 'Candidat';
    const lastname = nameParts.slice(1).join(' ') || 'Wemantche';

    if (subPlanKey) {
      const plan = await getSubscriptionPlanByKeyDb(pool, subPlanKey);
      if (!plan || !plan.isActive) {
        return res.status(400).json({ error: 'Cette formule d’abonnement est indisponible.' });
      }
      if (plan.priceXof <= 0) {
        return res.status(400).json({ error: 'Cette formule est gratuite et ne nécessite pas de paiement.' });
      }
      const subPackId = buildSubscriptionPackId(plan.planKey);
      const createRes = await fedapayApiRequest('POST', '/transactions', {
        description: `Abonnement Wemantche — ${plan.name} (${plan.durationDays} jours)`,
        amount: plan.priceXof,
        currency: { iso: 'XOF' },
        callback_url: resolveFedapayCallbackUrl(req),
        customer: { firstname, lastname, email: userRow.email },
        custom_metadata: {
          user_id: req.session!.uid,
          pack_id: subPackId,
          plan_key: plan.planKey,
          credits: 0,
        },
      });
      if (!createRes.ok) {
        return res.status(502).json({
          error: createRes.body?.message || 'Impossible d’initialiser la transaction FedaPay.',
        });
      }
      const tx = unwrapFedapayTx(createRes.body);
      const txIdStr = String(tx?.id ?? '').trim();
      if (!/^\d+$/.test(txIdStr)) {
        return res.status(502).json({ error: 'Réponse FedaPay incomplète.' });
      }
      const tokenRes = await fedapayApiRequest('POST', `/transactions/${encodeURIComponent(txIdStr)}/token`, {});
      const checkoutUrl = typeof tokenRes.body?.url === 'string' ? tokenRes.body.url.trim() : '';
      if (!tokenRes.ok || !isValidFedapayUrl(checkoutUrl)) {
        return res.status(502).json({ error: 'Impossible de générer le lien de paiement FedaPay.' });
      }
      void upsertFedapayPaymentDb(db, {
        userId: req.session!.uid,
        fedapayTxId: txIdStr,
        packId: subPackId,
        credits: 0,
        amountXof: plan.priceXof,
        currency: 'XOF',
        status: 'pending',
        checkoutUrl,
        rawMetadata: { user_id: req.session!.uid, pack_id: subPackId, plan_key: plan.planKey, credits: 0 },
      }).catch((err) => console.error('FedaPay pending subscription log error:', err));

      return res.json({ transactionId: txIdStr, checkoutUrl, plan });
    }

    const pack = FEDAPAY_PACKS[rawPackId];
    if (!pack) return res.status(400).json({ error: 'Pack de crédits ou formule invalide.' });

    const createRes = await fedapayApiRequest('POST', '/transactions', {
      description: `Recharge Wemantche CV Go — Pack ${pack.label} (${pack.credits} crédits)`,
      amount: pack.price,
      currency: { iso: 'XOF' },
      callback_url: resolveFedapayCallbackUrl(req),
      customer: {
        firstname,
        lastname,
        email: userRow.email,
      },
      custom_metadata: {
        user_id: req.session!.uid,
        pack_id: pack.id,
        credits: pack.credits,
      },
    });
    if (!createRes.ok) {
      return res.status(502).json({
        error: createRes.body?.message || 'Impossible d’initialiser la transaction FedaPay.',
      });
    }

    const tx = unwrapFedapayTx(createRes.body);
    const txIdStr = String(tx?.id ?? '').trim();
    if (!/^\d+$/.test(txIdStr)) {
      return res.status(502).json({ error: 'Réponse FedaPay incomplète.' });
    }

    const tokenRes = await fedapayApiRequest('POST', `/transactions/${encodeURIComponent(txIdStr)}/token`, {});
    const checkoutUrl = typeof tokenRes.body?.url === 'string' ? tokenRes.body.url.trim() : '';
    if (!tokenRes.ok || !isValidFedapayUrl(checkoutUrl)) {
      return res.status(502).json({ error: 'Impossible de générer le lien de paiement FedaPay.' });
    }

    void upsertFedapayPaymentDb(db, {
      userId: req.session!.uid,
      fedapayTxId: txIdStr,
      packId: pack.id,
      credits: pack.credits,
      amountXof: pack.price,
      currency: 'XOF',
      status: 'pending',
      checkoutUrl,
      rawMetadata: { user_id: req.session!.uid, pack_id: pack.id, credits: pack.credits },
    }).catch((err) => console.error('FedaPay pending log error:', err));

    return res.json({ transactionId: txIdStr, checkoutUrl, pack });
  } catch (error: any) {
    console.error('FedaPay checkout error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 502;
    return res.status(status).json({ error: error?.message || 'Erreur paiement FedaPay.' });
  }
});

app.post('/api/fedapay/verify', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });

  const txId = String(req.body?.transactionId ?? '').trim();
  if (!/^\d+$/.test(txId)) {
    return res.status(400).json({ error: 'Identifiant de transaction FedaPay invalide.' });
  }

  try {
    const fetchRes = await fedapayApiRequest('GET', `/transactions/${encodeURIComponent(txId)}`);
    if (!fetchRes.ok) {
      return res.status(502).json({ error: 'Impossible de vérifier cette transaction auprès de FedaPay.' });
    }
    const tx = unwrapFedapayTx(fetchRes.body);
    const outcome = await creditVerifiedFedapayTx(db, tx, req.session!.uid);
    if (outcome.status === 'forbidden') {
      return res.status(403).json({ error: outcome.error });
    }
    if ('error' in outcome && outcome.error) {
      return res.status(400).json({ error: outcome.error, status: outcome.status });
    }
    return res.json(outcome);
  } catch (error: any) {
    console.error('FedaPay verify error:', error);
    const status = error instanceof AiConfigError ? error.statusCode : 502;
    return res.status(status).json({ error: error?.message || 'Erreur vérification FedaPay.' });
  }
});

app.post('/api/fedapay/webhook', async (req: any, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });

  const rawBody = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body ?? {});
  const sigHeader = String(req.header('x-fedapay-signature') || '').trim();
  const webhookSecret = (process.env.FEDAPAY_WEBHOOK_SECRET || '').trim();
  if (!verifyFedapayWebhookSig(rawBody, sigHeader, webhookSecret)) {
    return res.status(401).json({ error: 'Signature webhook FedaPay invalide.' });
  }

  const txId = String(
    req.body?.entity?.id ?? req.body?.data?.id ?? req.body?.transaction?.id ?? ''
  ).trim();
  if (!/^\d+$/.test(txId)) {
    return res.json({ ok: true, ignored: true });
  }

  try {
    const fetchRes = await fedapayApiRequest('GET', `/transactions/${encodeURIComponent(txId)}`);
    if (!fetchRes.ok) {
      return res.status(502).json({ error: 'Vérification FedaPay impossible.' });
    }
    const tx = unwrapFedapayTx(fetchRes.body);
    const outcome = await creditVerifiedFedapayTx(db, tx);
    return res.json({ ok: true, result: outcome });
  } catch (error) {
    console.error('FedaPay webhook error:', error);
    return res.status(500).json({ error: 'Erreur interne webhook FedaPay.' });
  }
});

app.get('/api/fedapay/payments', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const payments = await listFedapayPaymentsDb(db, req.session!.uid);
    return res.json({ payments });
  } catch (error) {
    console.error('List FedaPay payments error:', error);
    return res.status(500).json({ error: 'Erreur lors du chargement des paiements.' });
  }
});

// ============================================================================
// Online CVs (Published Shareable CV Links & View Tracking)
// ============================================================================
function sanitizeOnlineSlug(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

app.get('/api/online-cvs', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const onlineCvsList = await listOnlineCvsDb(db, req.session!.uid);
    return res.json({ onlineCvs: onlineCvsList });
  } catch (error) {
    console.error('List online CVs error:', error);
    return res.status(500).json({ error: 'Erreur lors du chargement des CV en ligne.' });
  }
});

app.put('/api/online-cvs', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const cvId = typeof req.body?.cvId === 'string' ? req.body.cvId.trim() : '';
    const slug = sanitizeOnlineSlug(typeof req.body?.slug === 'string' ? req.body.slug : '');
    const isPublic = req.body?.isPublic !== undefined ? Boolean(req.body.isPublic) : true;
    const showContact = req.body?.showContact !== undefined ? Boolean(req.body.showContact) : true;
    const allowPdfDownload = req.body?.allowPdfDownload !== undefined ? Boolean(req.body.allowPdfDownload) : true;
    const isOpenToWork =
      req.body?.isOpenToWork !== undefined ? Boolean(req.body.isOpenToWork) : undefined;
    const availabilityStatus =
      req.body?.availabilityStatus !== undefined
        ? normalizeAvailabilityStatus(req.body.availabilityStatus)
        : undefined;
    const preferredWorkModes =
      req.body?.preferredWorkModes !== undefined
        ? normalizeWorkModes(req.body.preferredWorkModes)
        : undefined;
    const experienceYears =
      req.body?.experienceYears !== undefined
        ? normalizeExperienceYears(req.body.experienceYears)
        : undefined;
    const targetSector =
      req.body?.targetSector !== undefined
        ? sanitizeOptionalText(req.body.targetSector, 80)
        : undefined;
    const salaryExpectation =
      req.body?.salaryExpectation !== undefined
        ? sanitizeOptionalText(req.body.salaryExpectation, 80)
        : undefined;
    const commitMessage =
      typeof req.body?.commitMessage === 'string'
        ? sanitizeOptionalText(req.body.commitMessage, 160)
        : undefined;
    const snapshot = req.body?.snapshot && typeof req.body.snapshot === 'object' ? req.body.snapshot : null;

    if (!cvId || !snapshot) {
      return res.status(400).json({ error: 'Document CV et identifiant requis.' });
    }
    if (!/^[a-z0-9][a-z0-9-]{2,59}$/.test(slug)) {
      return res.status(400).json({
        error: 'Choisissez un lien personnalisé valide (3 à 60 caractères, lettres, chiffres ou tirets).',
      });
    }

    // Enforce active monthly online CV subscription to publish publicly (admin bypasses)
    if (isPublic) {
      const pool = getPool();
      if (pool) {
        const userState = await isUserSuspendedSafeDb(pool, req.session!.uid);
        if (userState.role !== 'administrateur') {
          const ent = await getUserActiveEntitlementsDb(pool, req.session!.uid);
          if (!ent.hasOnlineCv) {
            return res.status(402).json({
              code: 'ONLINE_CV_SUBSCRIPTION_REQUIRED',
              error:
                'Un Portfolio 30j ou Pass Recherche 90j actif est requis pour publier votre CV en ligne public. Activez-le dans Mon espace → Pass & Achats.',
            });
          }
        }
      }
    }

    const title =
      typeof snapshot.docTitle === 'string' && snapshot.docTitle.trim()
        ? snapshot.docTitle.trim()
        : 'CV en ligne';

    const saved = await upsertOnlineCvDb(db, {
      userId: req.session!.uid,
      cvId,
      slug,
      title,
      isPublic,
      showContact,
      allowPdfDownload,
      isOpenToWork,
      availabilityStatus,
      preferredWorkModes,
      experienceYears,
      targetSector,
      salaryExpectation,
      commitMessage,
      snapshot,
    });
    return res.json({ onlineCv: saved });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Upsert online CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la publication du CV en ligne.' });
  }
});

app.delete('/api/online-cvs/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const deleted = await deleteOnlineCvDb(db, req.session!.uid, req.params.id);
    if (!deleted) return res.status(404).json({ error: 'CV en ligne introuvable.' });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete online CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

app.get('/api/public/talents', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({
      error: 'Base PostgreSQL non configurée. L’annuaire talents nécessite la base de données.',
    });
  }
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
    const location = typeof req.query.location === 'string' ? req.query.location.slice(0, 80) : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill.slice(0, 60) : '';
    const sector = typeof req.query.sector === 'string' ? req.query.sector.slice(0, 80) : '';
    const availability =
      typeof req.query.availability === 'string' ? req.query.availability.slice(0, 30) : '';
    const workMode =
      typeof req.query.workMode === 'string' ? req.query.workMode.slice(0, 20) : '';
    const rawMinExp = Number(req.query.minExp);
    const minExp =
      Number.isFinite(rawMinExp) && rawMinExp > 0 ? Math.min(50, Math.floor(rawMinExp)) : undefined;
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'recent';
    const sort: 'recent' | 'experience' | 'views' =
      rawSort === 'experience' || rawSort === 'views' ? rawSort : 'recent';
    const rawLimit = Number(req.query.limit);
    const rawOffset = Number(req.query.offset);
    const limit = Number.isFinite(rawLimit) ? Math.min(48, Math.max(1, Math.floor(rawLimit))) : 18;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;

    const payload = await searchPublicTalentsDb(db, {
      q,
      location,
      skill,
      sector,
      availability,
      workMode,
      minExp,
      sort,
      limit,
      offset,
    });
    return res.json(payload);
  } catch (error) {
    console.error('Public talents directory error:', error);
    return res.status(500).json({ error: 'Erreur lors de la recherche de talents.' });
  }
});

app.get('/api/public/cv/:slug', async (req, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const slug = sanitizeOnlineSlug(req.params.slug || '');
    if (slug.length < 3) {
      return res.status(404).json({ error: 'CV en ligne introuvable.' });
    }
    const ua = String(req.headers['user-agent'] || '').toLowerCase();
    const deviceType = /mobile|android|iphone/.test(ua)
      ? 'mobile'
      : /tablet|ipad/.test(ua)
        ? 'tablet'
        : 'desktop';
    const referrer = typeof req.headers.referer === 'string' ? req.headers.referer : null;
    const explicitSource =
      typeof req.query.src === 'string'
        ? req.query.src
        : typeof req.query.utm_source === 'string'
          ? req.query.utm_source
          : typeof req.query.ref === 'string'
            ? req.query.ref
            : null;
    const payload = await getPublicOnlineCvAndTrackViewDb(db, slug, {
      referrer,
      deviceType,
      explicitSource,
    });
    if (!payload) {
      return res.status(404).json({ error: 'Ce CV en ligne est introuvable ou a été rendu privé.' });
    }
    return res.json(payload);
  } catch (error) {
    console.error('Public online CV error:', error);
    return res.status(500).json({ error: 'Erreur lors du chargement du CV en ligne.' });
  }
});

// Online CV Visual Revision History (Dashboard)
app.get('/api/online-cvs/:id/revisions', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const revisions = await listPortfolioRevisionsWithSnapshotsDb(db, req.session!.uid, req.params.id, 50);
    return res.json({ revisions });
  } catch (error) {
    console.error('List online CV revisions error:', error);
    return res.status(500).json({ error: 'Impossible de charger l’historique des versions.' });
  }
});

app.post('/api/online-cvs/:id/revisions/:revisionId/rollback', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const result = await rollbackPortfolioRevisionDb(
      db,
      req.session!.uid,
      req.params.revisionId,
      null,
      req.params.id
    );
    if (!result) {
      return res.status(404).json({ error: 'Version introuvable.' });
    }
    return res.json({
      ok: true,
      onlineCv: mapRowToOnlineCv(result.onlineCv),
      snapshot: result.onlineCv.snapshot,
      newRevisionId: result.newRevisionId,
      slugConflict: result.slugConflict,
      requestedSlug: result.requestedSlug,
    });
  } catch (error) {
    console.error('Rollback online CV revision error:', error);
    return res.status(500).json({ error: 'Impossible de restaurer cette version.' });
  }
});

// Online CV Detailed Analytics
app.get('/api/online-cvs/:id/analytics', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const rawDays = Number(req.query.days);
    const days = rawDays === 7 || rawDays === 90 ? rawDays : 30;
    const analytics = await getOnlineCvAnalyticsDb(db, req.session!.uid, req.params.id, days);
    if (!analytics) {
      return res.status(404).json({ error: 'CV en ligne introuvable.' });
    }
    return res.json({ analytics });
  } catch (error) {
    console.error('Online CV analytics error:', error);
    return res.status(500).json({ error: 'Impossible de charger les statistiques.' });
  }
});

// Online CV Contact Messages (Authenticated Inbox)
app.get('/api/online-cvs/:id/messages', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const unreadOnly = req.query.unreadOnly === 'true' || req.query.unreadOnly === '1';
    const data = await listOnlineCvMessagesDb(db, req.session!.uid, req.params.id, { unreadOnly, limit: 80 });
    return res.json(data);
  } catch (error) {
    console.error('List online CV messages error:', error);
    return res.status(500).json({ error: 'Impossible de charger les messages.' });
  }
});

app.patch('/api/online-cvs/:id/messages/:messageId', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const isRead = Boolean(req.body?.isRead);
    const ok = await updateOnlineCvMessageReadDb(db, req.session!.uid, req.params.messageId, isRead, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Message introuvable.' });
    return res.json({ ok: true, isRead });
  } catch (error) {
    console.error('Update online CV message error:', error);
    return res.status(500).json({ error: 'Impossible de mettre à jour le message.' });
  }
});

app.delete('/api/online-cvs/:id/messages/:messageId', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const ok = await deleteOnlineCvMessageDb(db, req.session!.uid, req.params.messageId, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Message introuvable.' });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete online CV message error:', error);
    return res.status(500).json({ error: 'Impossible de supprimer le message.' });
  }
});

// Public Event Tracking (PDF, Email, Phone, Project, Social clicks)
app.post('/api/public/cv/:slug/event', async (req, res) => {
  const db = getDb();
  if (!db) return res.status(204).end();
  try {
    const slug = sanitizeOnlineSlug(req.params.slug || '');
    const rawType = typeof req.body?.eventType === 'string' ? req.body.eventType.trim() : '';
    if (slug.length < 3 || !ALLOWED_ONLINE_CV_EVENT_TYPES.has(rawType as OnlineCvEventType)) {
      return res.status(400).json({ error: 'Événement invalide.' });
    }
    const ua = String(req.headers['user-agent'] || '').toLowerCase();
    const deviceType = /mobile|android|iphone/.test(ua)
      ? 'mobile'
      : /tablet|ipad/.test(ua)
        ? 'tablet'
        : 'desktop';
    const targetLabel = typeof req.body?.targetLabel === 'string' ? req.body.targetLabel : null;
    const explicitSource = typeof req.body?.source === 'string' ? req.body.source : null;
    const referrer = typeof req.headers.referer === 'string' ? req.headers.referer : null;
    await recordPublicOnlineCvEventDb(db, slug, {
      eventType: rawType as OnlineCvEventType,
      targetLabel,
      referrer,
      explicitSource,
      deviceType,
    });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Track online CV event error:', error);
    return res.status(204).end();
  }
});

// Public Contact Form (with honeypot, timing check, validation & IP-hash rate limit)
app.post('/api/public/cv/:slug/contact', async (req, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const slug = sanitizeOnlineSlug(req.params.slug || '');
    if (slug.length < 3) {
      return res.status(404).json({ error: 'CV en ligne introuvable.' });
    }

    // Anti-spam honeypot: bots filling hidden field receive a silent success
    const honeypot = typeof req.body?.website_hp === 'string' ? req.body.website_hp.trim() : '';
    if (honeypot !== '') {
      return res.status(200).json({ ok: true });
    }

    // Anti-spam timing check: reject submissions faster than 1.2s
    const startedAt = Number(req.body?.formStartedAt || 0);
    if (Number.isFinite(startedAt) && startedAt > 0 && Date.now() - startedAt < 1200) {
      return res.status(429).json({ error: 'Envoi trop rapide. Veuillez réessayer dans un instant.' });
    }

    const senderName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const senderEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const company = typeof req.body?.company === 'string' ? req.body.company.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const source = typeof req.body?.source === 'string' ? req.body.source.trim() : 'direct';

    if (senderName.length < 2 || senderName.length > 120) {
      return res.status(400).json({ error: 'Veuillez indiquer votre nom (2 à 120 caractères).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(senderEmail) || senderEmail.length > 180) {
      return res.status(400).json({ error: 'Veuillez indiquer une adresse e-mail valide.' });
    }
    if (message.length < 10 || message.length > 3000) {
      return res.status(400).json({ error: 'Votre message doit contenir entre 10 et 3000 caractères.' });
    }

    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.socket.remoteAddress) || 'unknown';
    const ipHash = crypto.createHash('sha256').update(`wmcv-contact:${clientIp}`).digest('hex');

    const created = await createPublicContactMessageDb(db, slug, {
      senderName,
      senderEmail,
      company: company || null,
      subject: subject || null,
      message,
      ipHash,
      source,
    });
    if (!created.ok) {
      return res.status(created.status).json({ error: created.error });
    }

    if (created.ownerEmail && isSmtpConfigured()) {
      void sendOnlineCvContactNotificationEmail({
        to: created.ownerEmail,
        ownerName: created.ownerName,
        portfolioTitle: created.portfolioTitle,
        senderName,
        senderEmail,
        company: company || null,
        subject: subject || null,
        message,
      }).catch((mailErr) => {
        console.warn('Contact notification email failed:', mailErr instanceof Error ? mailErr.message : mailErr);
      });
    }

    return res.status(201).json({ ok: true, id: created.messageId });
  } catch (error) {
    console.error('Public contact form error:', error);
    const code = getPgErrorCode(error);
    const message =
      code === '42P01'
        ? 'Le formulaire de contact n’est pas encore initialisé dans PostgreSQL (code SQL 42P01).'
        : code === '42703'
          ? 'La table des messages est obsolète dans PostgreSQL (colonne manquante, code SQL 42703).'
          : code === '42501'
            ? 'Droits PostgreSQL insuffisants pour enregistrer le message (code SQL 42501).'
            : code === '42883'
              ? 'Fonction PostgreSQL manquante (ex. gen_random_uuid, code SQL 42883).'
              : code
                ? `Impossible d’envoyer votre message pour le moment (code SQL ${code}).`
                : 'Impossible d’envoyer votre message pour le moment.';
    return res.status(500).json({ error: message });
  }
});

// -----------------------------------------------------------------------------
// Portfolio image upload (authenticated, magic-byte verified, max 2 MB)
// -----------------------------------------------------------------------------
app.post('/api/uploads/portfolio-image', requireSession, async (req: AuthenticatedRequest, res) => {
  try {
    const rawDataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
    const stored = await savePortfolioImageFromDataUrlOrBase64({ dataUrl: rawDataUrl });
    return res.status(201).json({
      url: stored.url,
      storage: stored.storage,
    });
  } catch (error) {
    if (error instanceof PortfolioImageUploadError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Portfolio image upload error:', error);
    return res.status(500).json({ error: 'Impossible d’enregistrer l’image sur le serveur.' });
  }
});

app.use(
  '/uploads',
  express.static(path.resolve(__dirname, 'uploads'), {
    index: false,
    dotfiles: 'deny',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  })
);

// ============================================================================
// Admin Console Routes (Strict server-side role + live DB suspension check)
// ============================================================================
function getNodeAdminPlatformStatus(): AdminPlatformStatus {
  const groqKey = (process.env.GROQ_API_KEY || process.env.GROQ_API || '').trim();
  const fedapayKey = (process.env.FEDAPAY_SECRET_KEY || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  return {
    databaseConnected: Boolean(getPool()),
    smtpConfigured: isSmtpConfigured(),
    fedapayConfigured: fedapayKey.length > 0,
    fedapayEnv: (process.env.FEDAPAY_ENV || 'live').trim() || 'live',
    groqConfigured: groqKey.length > 0,
    geminiConfigured: geminiKey.length > 0,
  };
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  requireSession(req, res, async () => {
    const pool = getPool();
    if (!pool) {
      res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
      return;
    }
    try {
      const state = await isUserSuspendedSafeDb(pool, req.session!.uid);
      if (!state.role) {
        res.status(401).json({ error: 'Compte introuvable.' });
        return;
      }
      if (state.isSuspended) {
        res.status(403).json({ error: 'Ce compte administrateur est suspendu.' });
        return;
      }
      if (state.role !== 'administrateur') {
        res.status(403).json({ error: 'Accès réservé aux administrateurs.' });
        return;
      }
      req.session!.role = 'administrateur';
      next();
    } catch (error) {
      console.error('Admin guard error:', error);
      res.status(500).json({ error: 'Vérification des droits administrateur impossible.' });
    }
  });
}

app.get('/api/admin/overview', requireAdmin, async (_req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const payload = await getAdminOverviewDb(pool, getNodeAdminPlatformStatus());
    return res.json(payload);
  } catch (error) {
    console.error('Admin overview error:', error);
    return res.status(500).json({ error: 'Impossible de charger les indicateurs administrateur.' });
  }
});

app.get('/api/admin/users', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const role = typeof req.query.role === 'string' ? req.query.role : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const usersList = await listAdminUsersDb(pool, { search, role, status, limit: 150 });
    return res.json({ users: usersList });
  } catch (error) {
    console.error('Admin list users error:', error);
    return res.status(500).json({ error: 'Impossible de charger les utilisateurs.' });
  }
});

app.get('/api/admin/users/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const detail = await getAdminUserDetailsDb(pool, req.params.id);
    if (!detail) return res.status(404).json({ error: 'Utilisateur introuvable.' });
    return res.json(detail);
  } catch (error) {
    console.error('Admin user detail error:', error);
    return res.status(500).json({ error: 'Impossible de charger le dossier utilisateur.' });
  }
});

app.post('/api/admin/users', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = isValidAdminRole(req.body?.role) ? req.body.role : 'utilisateur';
    const initialCredits = Number(req.body?.initialCredits ?? 50);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Nom complet requis (2 caractères minimum).' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Mot de passe requis (6 caractères minimum).' });
    }

    const created = await createAdminUserDb(pool, req.session!.uid, {
      email,
      fullName,
      passwordHash: hashPassword(password),
      role,
      initialCredits: Number.isFinite(initialCredits) ? initialCredits : 50,
    });
    return res.status(201).json({ user: created });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin create user error:', error);
    return res.status(500).json({ error: 'Impossible de créer le compte.' });
  }
});

app.patch('/api/admin/users/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const patch: Parameters<typeof updateAdminUserDb>[3] = {};
    if (typeof req.body?.fullName === 'string') patch.fullName = req.body.fullName;
    if (req.body?.role !== undefined) {
      if (!isValidAdminRole(req.body.role)) {
        return res.status(400).json({ error: 'Rôle invalide.' });
      }
      patch.role = req.body.role;
    }
    if (typeof req.body?.isSuspended === 'boolean') patch.isSuspended = req.body.isSuspended;
    if (typeof req.body?.emailVerified === 'boolean') patch.emailVerified = req.body.emailVerified;
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 6) {
        return res.status(400).json({ error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
      }
      patch.newPasswordHash = hashPassword(req.body.newPassword);
    }

    const updated = await updateAdminUserDb(pool, req.session!.uid, req.params.id, patch);
    if (!updated) return res.status(404).json({ error: 'Utilisateur introuvable.' });
    return res.json({ user: updated });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin update user error:', error);
    return res.status(500).json({ error: 'Impossible de mettre à jour le compte.' });
  }
});

app.post('/api/admin/users/:id/credits', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const label = typeof req.body?.label === 'string' ? req.body.label : 'Ajustement administrateur';
    const result = await adjustUserCreditsAdminDb(pool, req.session!.uid, req.params.id, req.body?.amount, label);
    return res.json(result);
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin adjust credits error:', error);
    return res.status(500).json({ error: 'Impossible d’ajuster les crédits.' });
  }
});

app.delete('/api/admin/users/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const ok = await deleteAdminUserDb(pool, req.session!.uid, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Utilisateur introuvable.' });
    return res.json({ ok: true });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin delete user error:', error);
    return res.status(500).json({ error: 'Impossible de supprimer le compte.' });
  }
});

app.get('/api/admin/online-cvs', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const rows = await listAdminOnlineCvsDb(pool, search, 150);
    return res.json({ onlineCvs: rows });
  } catch (error) {
    console.error('Admin online CVs error:', error);
    return res.status(500).json({ error: 'Impossible de charger les CV en ligne.' });
  }
});

app.patch('/api/admin/online-cvs/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const ok = await updateAdminOnlineCvDb(pool, req.session!.uid, req.params.id, {
      isPublic: typeof req.body?.isPublic === 'boolean' ? req.body.isPublic : undefined,
      showContact: typeof req.body?.showContact === 'boolean' ? req.body.showContact : undefined,
      allowPdfDownload:
        typeof req.body?.allowPdfDownload === 'boolean' ? req.body.allowPdfDownload : undefined,
    });
    if (!ok) return res.status(404).json({ error: 'CV en ligne introuvable.' });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Admin update online CV error:', error);
    return res.status(500).json({ error: 'Impossible de mettre à jour le CV en ligne.' });
  }
});

app.delete('/api/admin/online-cvs/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const ok = await deleteAdminOnlineCvDb(pool, req.session!.uid, req.params.id);
    if (!ok) return res.status(404).json({ error: 'CV en ligne introuvable.' });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Admin delete online CV error:', error);
    return res.status(500).json({ error: 'Impossible de supprimer ce CV en ligne.' });
  }
});

app.get('/api/admin/payments', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const payments = await listAdminPaymentsDb(pool, { status, search, limit: 150 });
    return res.json({ payments });
  } catch (error) {
    console.error('Admin payments error:', error);
    return res.status(500).json({ error: 'Impossible de charger les paiements.' });
  }
});

app.get('/api/admin/messages', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const unreadOnly = req.query.unreadOnly === 'true' || req.query.unreadOnly === '1';
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const messages = await listAdminMessagesDb(pool, { unreadOnly, search, limit: 150 });
    return res.json({ messages });
  } catch (error) {
    console.error('Admin messages error:', error);
    return res.status(500).json({ error: 'Impossible de charger les messages.' });
  }
});

app.patch('/api/admin/messages/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const isRead = Boolean(req.body?.isRead);
    const ok = await updateAdminMessageReadDb(pool, req.session!.uid, req.params.id, isRead);
    if (!ok) return res.status(404).json({ error: 'Message introuvable.' });
    return res.json({ ok: true, isRead });
  } catch (error) {
    console.error('Admin update message error:', error);
    return res.status(500).json({ error: 'Impossible de mettre à jour le message.' });
  }
});

app.delete('/api/admin/messages/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const ok = await deleteAdminMessageDb(pool, req.session!.uid, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Message introuvable.' });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Admin delete message error:', error);
    return res.status(500).json({ error: 'Impossible de supprimer le message.' });
  }
});

app.get('/api/admin/audit-logs', requireAdmin, async (_req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const [auditLogs, aiUsage] = await Promise.all([
      listAdminAuditLogsDb(pool, 120).catch(() => []),
      listAdminAiUsageDb(pool, 80).catch(() => []),
    ]);
    return res.json({
      auditLogs,
      aiUsage,
      platformStatus: getNodeAdminPlatformStatus(),
    });
  } catch (error) {
    console.error('Admin audit logs error:', error);
    return res.status(500).json({ error: 'Impossible de charger le journal d’audit.' });
  }
});

app.get('/api/admin/export', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const snapshot = await exportAdminSnapshotDb(pool, getNodeAdminPlatformStatus());
    await logAdminAuditDb(pool, {
      adminUserId: req.session!.uid,
      action: 'platform.export',
      targetType: 'snapshot',
      details: { usersCount: Array.isArray(snapshot.users) ? snapshot.users.length : 0 },
    });
    return res.json(snapshot);
  } catch (error) {
    console.error('Admin export error:', error);
    return res.status(500).json({ error: 'Impossible de générer l’export.' });
  }
});

// -----------------------------------------------------------------------------
// CV Template Fixed Pricing (public read, admin write, user atomic unlock)
// -----------------------------------------------------------------------------
app.get('/api/public/template-prices', async (_req, res) => {
  const pool = getPool();
  if (!pool) return res.json({ prices: {} });
  try {
    const prices = await getPublicTemplatePricesDb(pool);
    return res.json({ prices });
  } catch (error) {
    console.error('Public template prices error:', error);
    return res.json({ prices: {} });
  }
});

app.get('/api/db/unlocked-templates', requireSession, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.json({ unlockedTemplateIds: [] });
  try {
    const unlockedTemplateIds = await listUserUnlockedTemplatesDb(pool, req.session!.uid);
    return res.json({ unlockedTemplateIds });
  } catch (error) {
    console.error('Unlocked templates list error:', error);
    return res.json({ unlockedTemplateIds: [] });
  }
});

app.post('/api/templates/:templateId/unlock', requireSession, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const templateLabel =
      typeof req.body?.templateName === 'string' ? req.body.templateName.trim().slice(0, 80) : undefined;
    const result = await unlockTemplateForUserDb(pool, req.session!.uid, req.params.templateId, templateLabel);
    const db = getDb();
    if (db && !result.alreadyUnlocked) {
      await resetUserTemplateDownloadQuotaDb(db, req.session!.uid, req.params.templateId).catch((err) =>
        console.error('Reset quota after unlock error:', err)
      );
    }
    return res.json(result);
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Unlock template error:', error);
    return res.status(500).json({ error: 'Impossible de débloquer ce modèle CV.' });
  }
});

app.get('/api/admin/template-prices', requireAdmin, async (_req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const prices = await listAdminTemplatePricesDb(pool);
    return res.json({ prices });
  } catch (error) {
    console.error('Admin template prices error:', error);
    return res.status(500).json({ error: 'Impossible de charger les tarifs CV.' });
  }
});

app.put('/api/admin/template-prices', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const prices = await upsertAdminTemplatePricesDb(pool, req.session!.uid, rawItems);
    return res.json({ prices });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin bulk template price update error:', error);
    return res.status(500).json({ error: 'Impossible d’enregistrer les tarifs CV.' });
  }
});

app.put('/api/admin/template-prices/:templateId', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const prices = await upsertAdminTemplatePricesDb(pool, req.session!.uid, [
      { templateId: req.params.templateId, priceCredits: Number(req.body?.priceCredits) },
    ]);
    return res.json({ prices });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin template price update error:', error);
    return res.status(500).json({ error: 'Impossible d’enregistrer ce tarif CV.' });
  }
});

// -----------------------------------------------------------------------------
// AI Feature Credit Pricing (public read, admin write)
// -----------------------------------------------------------------------------
app.get('/api/public/ai-credit-costs', async (_req, res) => {
  const pool = getPool();
  if (!pool) {
    const { DEFAULT_AI_ACTION_COSTS } = await import('./src/utils/aiCreditPricing.ts');
    return res.json({ costs: DEFAULT_AI_ACTION_COSTS });
  }
  try {
    const costs = await getPublicAiActionCostsDb(pool);
    return res.json({ costs });
  } catch (error) {
    console.error('Public AI credit costs error:', error);
    const { DEFAULT_AI_ACTION_COSTS } = await import('./src/utils/aiCreditPricing.ts');
    return res.json({ costs: DEFAULT_AI_ACTION_COSTS });
  }
});

app.get('/api/admin/ai-credit-costs', requireAdmin, async (_req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const costs = await listAdminAiActionCostsDb(pool);
    return res.json({ costs });
  } catch (error) {
    console.error('Admin AI credit costs error:', error);
    return res.status(500).json({ error: 'Impossible de charger les tarifs IA.' });
  }
});

app.put('/api/admin/ai-credit-costs', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const costs = await upsertAdminAiActionCostsDb(pool, req.session!.uid, rawItems);
    return res.json({ costs });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin bulk AI credit costs update error:', error);
    return res.status(500).json({ error: 'Impossible d’enregistrer les tarifs IA.' });
  }
});

app.put('/api/admin/ai-credit-costs/:actionKey', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const costs = await upsertAdminAiActionCostsDb(pool, req.session!.uid, [
      { actionKey: req.params.actionKey, priceCredits: Number(req.body?.priceCredits) },
    ]);
    return res.json({ costs });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin AI credit cost update error:', error);
    return res.status(500).json({ error: 'Impossible d’enregistrer ce tarif IA.' });
  }
});

// ---------------------------------------------------------------------------
// Monthly Subscriptions (AI modifications & Online CV)
// ---------------------------------------------------------------------------
app.get('/api/public/subscriptions/plans', async (_req, res) => {
  const pool = getPool();
  if (!pool) {
    const { DEFAULT_SUBSCRIPTION_PLANS } = await import('./src/utils/subscriptions.ts');
    return res.json({ plans: DEFAULT_SUBSCRIPTION_PLANS });
  }
  try {
    const plans = await getPublicSubscriptionPlansDb(pool);
    return res.json({ plans });
  } catch (error) {
    console.error('Public subscription plans error:', error);
    const { DEFAULT_SUBSCRIPTION_PLANS } = await import('./src/utils/subscriptions.ts');
    return res.json({ plans: DEFAULT_SUBSCRIPTION_PLANS });
  }
});

app.get('/api/db/subscriptions', requireSession, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const subscriptions = await listUserSubscriptionsDb(pool, req.session!.uid);
    const entitlements = computeSubscriptionEntitlements(subscriptions);
    return res.json({ subscriptions, entitlements });
  } catch (error) {
    console.error('User subscriptions fetch error:', error);
    return res.status(500).json({ error: 'Impossible de charger vos abonnements.' });
  }
});

app.get('/api/admin/subscriptions/plans', requireAdmin, async (_req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const plans = await listAdminSubscriptionPlansDb(pool);
    return res.json({ plans });
  } catch (error) {
    console.error('Admin subscription plans error:', error);
    return res.status(500).json({ error: 'Impossible de charger les formules.' });
  }
});

app.post('/api/admin/subscriptions/plans', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const result = await createAdminSubscriptionPlanDb(pool, req.session!.uid, {
      planKey: req.body?.planKey,
      name: req.body?.name,
      description: req.body?.description,
      priceXof: req.body?.priceXof,
      durationDays: req.body?.durationDays,
      includesAi: req.body?.includesAi,
      includesOnlineCv: req.body?.includesOnlineCv,
      isActive: req.body?.isActive,
      features: req.body?.features,
      includedTemplateIds: req.body?.includedTemplateIds,
      badge: req.body?.badge,
      isHighlighted: req.body?.isHighlighted,
      sortOrder: req.body?.sortOrder,
    });
    return res.status(201).json(result);
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin create subscription plan error:', error);
    return res.status(500).json({ error: 'Impossible de créer cette formule.' });
  }
});

app.put('/api/admin/subscriptions/plans/:planKey', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const plans = await upsertAdminSubscriptionPlanDb(pool, req.session!.uid, req.params.planKey, {
      name: req.body?.name,
      description: req.body?.description,
      priceXof: req.body?.priceXof,
      durationDays: req.body?.durationDays,
      includesAi: req.body?.includesAi,
      includesOnlineCv: req.body?.includesOnlineCv,
      isActive: req.body?.isActive,
      features: req.body?.features,
      includedTemplateIds: req.body?.includedTemplateIds,
      badge: req.body?.badge,
      isHighlighted: req.body?.isHighlighted,
      sortOrder: req.body?.sortOrder,
    });
    return res.json({ plans });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin update subscription plan error:', error);
    return res.status(500).json({ error: 'Impossible de mettre à jour cette formule.' });
  }
});

app.delete('/api/admin/subscriptions/plans/:planKey', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const plans = await deleteAdminSubscriptionPlanDb(pool, req.session!.uid, req.params.planKey);
    return res.json({ plans });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin delete subscription plan error:', error);
    return res.status(500).json({ error: 'Impossible de supprimer cette formule.' });
  }
});

app.get('/api/admin/subscriptions/users', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const subscriptions = await listAdminUserSubscriptionsDb(pool, { q, status });
    return res.json({ subscriptions });
  } catch (error) {
    console.error('Admin user subscriptions list error:', error);
    return res.status(500).json({ error: 'Impossible de charger les abonnements utilisateurs.' });
  }
});

app.post('/api/admin/subscriptions/grant', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const planKey = typeof req.body?.planKey === 'string' ? req.body.planKey.trim() : '';
    const durationDays =
      req.body?.durationDays !== undefined ? Number(req.body.durationDays) : undefined;
    if (!userId || !planKey) {
      return res.status(400).json({ error: 'Utilisateur et formule requis.' });
    }
    const subscription = await grantOrExtendUserSubscriptionAdminDb(pool, req.session!.uid, {
      userId,
      planKey,
      durationDays,
    });
    return res.status(201).json({ subscription });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin grant subscription error:', error);
    return res.status(500).json({ error: 'Impossible d’accorder cet abonnement.' });
  }
});

app.post('/api/admin/subscriptions/:id/revoke', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const subscription = await revokeUserSubscriptionAdminDb(pool, req.session!.uid, req.params.id);
    return res.json({ subscription });
  } catch (error) {
    if (error instanceof AdminGuardError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Admin revoke subscription error:', error);
    return res.status(500).json({ error: 'Impossible de révoquer cet abonnement.' });
  }
});

// -----------------------------------------------------------------------------
// Analytics Ingestion (public, privacy-friendly) & Admin Analytics Report
// -----------------------------------------------------------------------------
app.post('/api/analytics/event', async (req, res) => {
  const pool = getPool();
  if (!pool) return res.json({ ok: true, recorded: 0 });
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawList = Array.isArray(body.events)
      ? body.events
      : body.eventType
        ? [body]
        : [];
    if (rawList.length === 0) return res.json({ ok: true, recorded: 0 });

    const authHeader = String(req.headers.authorization || '');
    let sessionUserId: string | null = null;
    if (authHeader.startsWith('Bearer ')) {
      const payload = verifySessionToken(authHeader.slice(7).trim());
      if (payload?.uid) sessionUserId = payload.uid;
    }

    const headerCountry =
      req.headers['cf-ipcountry'] ||
      req.headers['x-vercel-ip-country'] ||
      req.headers['x-country-code'] ||
      req.headers['geoip-country-code'] ||
      req.headers['cloudfront-viewer-country'];
    const headerRegion =
      req.headers['x-vercel-ip-country-region'] ||
      req.headers['cf-region'] ||
      req.headers['x-region'] ||
      '';
    const headerCity =
      req.headers['x-vercel-ip-city'] ||
      req.headers['cf-ipcity'] ||
      req.headers['x-city'] ||
      '';

    const ua = String(req.headers['user-agent'] || '');
    const acceptLang = String(req.headers['accept-language'] || '');
    const ownHost = String(req.headers.host || '');
    const normalizedHeaderCountry = normalizeCountryCode(
      Array.isArray(headerCountry) ? headerCountry[0] : headerCountry
    );
    const region = String(Array.isArray(headerRegion) ? headerRegion[0] : headerRegion).slice(0, 64);
    const city = String(Array.isArray(headerCity) ? headerCity[0] : headerCity).slice(0, 64);
    const deviceType = detectDeviceType(ua);
    const browser = detectBrowser(ua);
    const os = detectOs(ua);

    const events: RawAnalyticsEventInput[] = [];
    for (const item of rawList.slice(0, 50)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      if (!isValidAnalyticsEventType(e.eventType)) continue;
      const hintCountry = normalizeCountryCode(e.countryHint);
      const langCountry = extractCountryFromAcceptLanguage(acceptLang);
      const countryCode =
        normalizedHeaderCountry !== 'XX'
          ? normalizedHeaderCountry
          : hintCountry !== 'XX'
            ? hintCountry
            : langCountry;

      events.push({
        eventType: e.eventType,
        visitorId: typeof e.visitorId === 'string' ? e.visitorId : '',
        sessionId: typeof e.sessionId === 'string' ? e.sessionId : '',
        userId: sessionUserId,
        path: sanitizeAnalyticsPath(e.path),
        referrerHost: extractReferrerHost(e.referrer, ownHost),
        utmSource: typeof e.utmSource === 'string' ? e.utmSource : '',
        utmCampaign: typeof e.utmCampaign === 'string' ? e.utmCampaign : '',
        countryCode,
        region,
        city,
        deviceType,
        browser,
        os,
        templateId: typeof e.templateId === 'string' ? e.templateId : null,
        templateGroup: typeof e.templateGroup === 'string' ? e.templateGroup : null,
        meta:
          e.meta && typeof e.meta === 'object' && !Array.isArray(e.meta)
            ? (e.meta as Record<string, unknown>)
            : {},
      });
    }

    const recorded = await recordAnalyticsEventsDb(pool, events);
    return res.json({ ok: true, recorded });
  } catch (error) {
    console.warn('Analytics event ingest warning:', error instanceof Error ? error.message : error);
    return res.json({ ok: true, recorded: 0 });
  }
});

app.get('/api/admin/analytics', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const pool = getPool();
  if (!pool) return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  try {
    const analytics = await getAdminAnalyticsDb(pool, req.query.range);
    return res.json(analytics);
  } catch (error) {
    console.error('Admin analytics error:', error);
    return res.status(500).json({ error: 'Impossible de charger les analytiques administrateur.' });
  }
});

async function startServer() {
  const pool = getPool();
  if (pool) {
    await seedInitialAdminIfConfiguredDb(pool, hashPassword).catch((err) => {
      console.warn('Initial admin bootstrap skipped:', err instanceof Error ? err.message : err);
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wemantche CV Go SaaS running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
