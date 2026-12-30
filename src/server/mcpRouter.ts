import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import { getDb, getPool, type WemantcheDatabase } from '../db/index.ts';
import {
  getPublicTemplatePricesDb,
  getUserActiveEntitlementsDb,
  listUserUnlockedTemplatesDb,
} from '../db/adminQueries.ts';
import {
  ConflictError,
  applyPortfolioMutationWithRevisionDb,
  createJobApplication,
  createMcpTokenDb,
  createOnlineCvFromExistingCvDb,
  createOnlineCvWithDocumentDb,
  deleteCoverLetterDb,
  deleteCvDocument,
  deleteJobApplicationDb,
  deleteOnlineCvMessageDb,
  deleteUserOnlineCvByIdDb,
  ensureMcpTablesDb,
  findUserCvDocumentByIdDb,
  findUserOnlineCvByIdOrSlugDb,
  formatMcpDbErrorMessage,
  getOnlineCvAnalyticsDb,
  getPgErrorCode,
  isMissingMcpSchemaError,
  listMcpTokensDb,
  listOnlineCvMessagesDb,
  listPortfolioRevisionsDb,
  listUserCvDocumentsForMcpDb,
  listUserOnlineCvRowsDb,
  revokeMcpTokenDb,
  rollbackPortfolioRevisionDb,
  saveAtsAnalysisDb,
  updateOnlineCvMessageReadDb,
  upsertCoverLetterDb,
  upsertCvDocument,
  verifyMcpApiTokenDb,
} from '../db/queries.ts';
import { requireSession, type AuthenticatedRequest } from '../lib/auth.ts';
import type { CoverLetterDocument, JobApplication, McpTokenScope } from '../types/wemantche.ts';
import {
  MCP_SERVER_INSTRUCTIONS,
  MCP_TOOL_DEFINITIONS,
  McpToolError,
  executeMcpTool,
  type McpToolStore,
} from './mcpPortfolioService.ts';
import {
  MCP_ACCESS_BLOCKED_MESSAGE,
  MCP_PROMPTS,
  MCP_RESOURCES,
  getMcpPrompt,
  readMcpResource,
  type McpEntitlementsSummary,
} from './mcpSuiteTools.ts';
import {
  PortfolioImageUploadError,
  savePortfolioImageFromInput,
} from './portfolioImageStorage.ts';
import { CV_TEMPLATES } from '../data/cvTemplates.ts';
import { LETTER_LAYOUT_CONFIGS } from '../data/letterheads.ts';
import {
  computeRemainingDays,
  resolveSubscriptionTemplateIds,
} from '../utils/subscriptions.ts';

const CV_TEMPLATE_NAME_BY_ID = new Map(CV_TEMPLATES.map((t) => [t.id, t.name]));
const ALL_CV_TEMPLATE_IDS = CV_TEMPLATES.map((t) => t.id);

async function getUserMcpEntitlementsDb(userId: string): Promise<McpEntitlementsSummary> {
  const pool = getPool();
  if (!pool) {
    return {
      isAdmin: false,
      hasAi: false,
      hasOnlineCv: false,
      aiExpiresAt: null,
      onlineCvExpiresAt: null,
      unlockedTemplateIds: [],
      purchasedTemplates: [],
      passTemplateLimit: 0,
      passIncludedTemplateIds: [],
      accessibleTemplateIds: [],
      lockedTemplateIds: ALL_CV_TEMPLATE_IDS,
      cvTemplatesCatalog: {
        total: ALL_CV_TEMPLATE_IDS.length,
        accessibleCount: 0,
        purchasedCount: 0,
        passIncludedCount: 0,
        lockedCount: ALL_CV_TEMPLATE_IDS.length,
        availableLetterLayoutsCount: LETTER_LAYOUT_CONFIGS.length,
      },
      creditsBalance: 0,
      canUseMcp: false,
      canUseCvTools: false,
      canUsePortfolioTools: false,
      mcpAccess: {
        toolsTotal: MCP_TOOL_DEFINITIONS.length,
        canUseCvTools: false,
        cvToolsCount: 17,
        canUsePortfolioTools: false,
        portfolioToolsCount: 67,
        openToolsCount: 3,
      },
      activePlans: [],
      recentPastPlans: [],
      subscriptionsSummary: { activeCount: 0, expiredCount: 0, revokedCount: 0 },
    };
  }
  const roleRes = await pool.query(`SELECT role FROM users WHERE id = $1 LIMIT 1`, [userId]);
  const role = String(roleRes.rows[0]?.role || '');
  const isAdmin = role === 'administrateur';
  const [entitlements, unlockedRowsRes, balRes, subsRes] = await Promise.all([
    getUserActiveEntitlementsDb(pool, userId).catch(() => ({
      hasAi: false,
      hasOnlineCv: false,
      aiExpiresAt: null,
      onlineCvExpiresAt: null,
      activePlanKeys: [],
      passTemplateLimit: 0,
      passIncludedTemplateIds: [] as string[],
    })),
    pool
      .query(
        `SELECT template_id, price_credits, unlocked_at
         FROM user_unlocked_templates
         WHERE user_id = $1
         ORDER BY unlocked_at DESC`,
        [userId]
      )
      .catch(async () => {
        const ids = await listUserUnlockedTemplatesDb(pool, userId).catch(() => [] as string[]);
        return {
          rows: ids.map((id) => ({ template_id: id, price_credits: 100, unlocked_at: null })),
        };
      }),
    pool
      .query(`SELECT COALESCE(SUM(amount), 0)::int AS balance FROM credit_transactions WHERE user_id = $1`, [userId])
      .catch(() => ({ rows: [{ balance: 0 }] })),
    pool
      .query(
        `SELECT us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                sp.name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
         FROM user_subscriptions us
         LEFT JOIN subscription_plans sp ON sp.plan_key = us.plan_key
         WHERE us.user_id = $1
         ORDER BY us.expires_at DESC, us.created_at DESC
         LIMIT 25`,
        [userId]
      )
      .catch(() => ({
        rows: [] as Array<{
          plan_key: string;
          status: string;
          price_xof: number;
          starts_at: Date | string | null;
          expires_at: Date | string;
          name?: string;
          includes_ai?: boolean;
          includes_online_cv?: boolean;
          included_template_ids?: unknown;
        }>,
      })),
  ]);

  const nowMs = Date.now();
  const activePlans: McpEntitlementsSummary['activePlans'] = [];
  const recentPastPlans: NonNullable<McpEntitlementsSummary['recentPastPlans']> = [];
  let expiredCount = 0;
  let revokedCount = 0;

  for (const r of subsRes.rows) {
    const planKey = String(r.plan_key || '');
    const status = String(r.status || 'active');
    const startsAt =
      r.starts_at instanceof Date ? r.starts_at.toISOString() : r.starts_at ? String(r.starts_at) : null;
    const expiresAt = r.expires_at instanceof Date ? r.expires_at.toISOString() : String(r.expires_at);
    const expMs = new Date(expiresAt).getTime();
    const isRunning = status === 'active' && Number.isFinite(expMs) && expMs > nowMs;
    const rawIncluded = r.included_template_ids;
    let parsedIncluded: string[] | null = null;
    if (Array.isArray(rawIncluded)) {
      parsedIncluded = rawIncluded.filter((x): x is string => typeof x === 'string');
    } else if (typeof rawIncluded === 'string' && rawIncluded.trim()) {
      try {
        const decoded = JSON.parse(rawIncluded);
        if (Array.isArray(decoded)) {
          parsedIncluded = decoded.filter((x): x is string => typeof x === 'string');
        }
      } catch {
        parsedIncluded = null;
      }
    }
    const includedIds = resolveSubscriptionTemplateIds({
      planKey,
      includedTemplateIds: parsedIncluded,
    });

    if (isRunning) {
      activePlans.push({
        planKey,
        name: r.name ? String(r.name) : undefined,
        status: 'active',
        priceXof: Math.max(0, Math.floor(Number(r.price_xof) || 0)),
        startsAt,
        expiresAt,
        remainingDays: computeRemainingDays(expiresAt, nowMs),
        includesAi: Boolean(r.includes_ai),
        includesOnlineCv: Boolean(r.includes_online_cv),
        includedCvTemplatesCount: includedIds.length,
        includedCvTemplateIds: includedIds,
      });
    } else {
      if (status === 'revoked') revokedCount += 1;
      else expiredCount += 1;
      if (recentPastPlans.length < 10) {
        recentPastPlans.push({
          planKey,
          name: r.name ? String(r.name) : undefined,
          status: status === 'revoked' ? 'revoked' : 'expired',
          priceXof: Math.max(0, Math.floor(Number(r.price_xof) || 0)),
          startsAt,
          expiresAt,
        });
      }
    }
  }

  const purchasedTemplates = unlockedRowsRes.rows
    .map((row) => {
      const id = String(row.template_id || '').trim();
      if (!id) return null;
      return {
        id,
        name: CV_TEMPLATE_NAME_BY_ID.get(id) || id,
        priceCredits: Math.max(0, Math.floor(Number(row.price_credits) || 0)),
        unlockedAt:
          row.unlocked_at instanceof Date
            ? row.unlocked_at.toISOString()
            : row.unlocked_at
              ? String(row.unlocked_at)
              : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  const unlockedTemplateIds = purchasedTemplates.map((t) => t.id);

  const passIncludedTemplateIds = isAdmin
    ? [...ALL_CV_TEMPLATE_IDS]
    : Array.isArray(entitlements.passIncludedTemplateIds)
      ? entitlements.passIncludedTemplateIds
      : [];
  const accessibleSet = new Set<string>([...unlockedTemplateIds, ...passIncludedTemplateIds]);
  const accessibleTemplateIds = ALL_CV_TEMPLATE_IDS.filter((id) => accessibleSet.has(id));
  const lockedTemplateIds = isAdmin
    ? []
    : ALL_CV_TEMPLATE_IDS.filter((id) => !accessibleSet.has(id));

  const hasAi = isAdmin || Boolean(entitlements.hasAi);
  const hasOnlineCv = isAdmin || Boolean(entitlements.hasOnlineCv);
  const canUseCvTools = isAdmin || hasAi || unlockedTemplateIds.length > 0;
  const canUsePortfolioTools = isAdmin || hasOnlineCv;
  const canUseMcp = isAdmin || canUseCvTools || canUsePortfolioTools;

  return {
    isAdmin,
    hasAi,
    hasOnlineCv,
    aiExpiresAt: entitlements.aiExpiresAt ?? null,
    onlineCvExpiresAt: entitlements.onlineCvExpiresAt ?? null,
    unlockedTemplateIds,
    purchasedTemplates,
    passTemplateLimit: passIncludedTemplateIds.length,
    passIncludedTemplateIds,
    accessibleTemplateIds,
    lockedTemplateIds,
    cvTemplatesCatalog: {
      total: ALL_CV_TEMPLATE_IDS.length,
      accessibleCount: accessibleTemplateIds.length,
      purchasedCount: unlockedTemplateIds.length,
      passIncludedCount: passIncludedTemplateIds.length,
      lockedCount: lockedTemplateIds.length,
      availableLetterLayoutsCount: LETTER_LAYOUT_CONFIGS.length,
    },
    creditsBalance: Number(balRes.rows[0]?.balance ?? 0),
    canUseMcp,
    canUseCvTools,
    canUsePortfolioTools,
    mcpAccess: {
      toolsTotal: MCP_TOOL_DEFINITIONS.length,
      canUseCvTools,
      cvToolsCount: 17,
      canUsePortfolioTools,
      portfolioToolsCount: 67,
      openToolsCount: 3,
    },
    activePlans,
    recentPastPlans,
    subscriptionsSummary: {
      activeCount: activePlans.length,
      expiredCount,
      revokedCount,
    },
  };
}

async function hasUserMcpAccessDb(userId: string): Promise<boolean> {
  const ent = await getUserMcpEntitlementsDb(userId);
  return ent.canUseMcp;
}

async function runWithMcpSchemaRetry<T>(
  db: WemantcheDatabase,
  operation: () => Promise<T>
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isMissingMcpSchemaError(error)) {
      throw error;
    }
    await ensureMcpTablesDb(db);
    return operation();
  }
}

function sendMcpDbError(res: Response, error: unknown, fallback: string): void {
  const code = getPgErrorCode(error);
  const status = code === '42P01' || code === '42501' || code === '42883' ? 503 : 500;
  res.status(status).json({ error: formatMcpDbErrorMessage(error, fallback) });
}

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'];
const DEFAULT_PROTOCOL_VERSION = '2025-03-26';
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function extractMcpToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (candidate) return candidate;
  }
  const apiKeyHeader = req.headers['x-mcp-api-key'];
  if (typeof apiKeyHeader === 'string' && apiKeyHeader.trim()) {
    return apiKeyHeader.trim();
  }
  return null;
}

function resolvePublicMcpEndpoint(req: Request): string {
  const explicitBase = (process.env.MCP_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  if (explicitBase && /^https?:\/\//i.test(explicitBase)) {
    return `${explicitBase}/mcp`;
  }
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl) && !/MY_APP_URL/i.test(appUrl)) {
    return `${appUrl}/mcp`;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}/mcp`;
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string
) {
  return {
    jsonrpc: '2.0' as const,
    id,
    error: { code, message },
  };
}

function jsonRpcResult(id: string | number | null, result: Record<string, unknown>) {
  return {
    jsonrpc: '2.0' as const,
    id,
    result,
  };
}

export function createDbToolStore(userId: string, tokenId: string, publicBaseUrl?: string): McpToolStore {
  return {
    publicBaseUrl,
    async listPortfolios() {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return listUserOnlineCvRowsDb(db, userId);
    },
    async getPortfolio(identifier) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return findUserOnlineCvByIdOrSlugDb(db, userId, identifier);
    },
    async listCvs() {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return listUserCvDocumentsForMcpDb(db, userId);
    },
    async getCv(cvId) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return findUserCvDocumentByIdDb(db, userId, cvId);
    },
    async createOnlineCvFromCv(input) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return createOnlineCvFromExistingCvDb(db, {
        userId,
        cvId: input.cvId,
        slug: input.slug,
        title: input.title,
        isPublic: input.isPublic,
        showContact: input.showContact,
        allowPdfDownload: input.allowPdfDownload,
        snapshot: input.snapshot,
      });
    },
    async createPortfolio(input) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return createOnlineCvWithDocumentDb(db, {
        userId,
        slug: input.slug,
        title: input.title,
        isPublic: input.isPublic,
        showContact: input.showContact,
        allowPdfDownload: input.allowPdfDownload,
        snapshot: input.snapshot,
      });
    },
    async deletePortfolio(onlineCvId) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return deleteUserOnlineCvByIdDb(db, userId, onlineCvId);
    },
    async applyMutation(input) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return applyPortfolioMutationWithRevisionDb(db, {
        userId,
        onlineCvId: input.onlineCvId,
        tokenId,
        action: input.action,
        summary: input.summary,
        nextSnapshot: input.nextSnapshot,
        nextMeta: input.nextMeta,
      });
    },
    async uploadImage(input) {
      try {
        return await savePortfolioImageFromInput(input);
      } catch (err) {
        if (err instanceof PortfolioImageUploadError) {
          throw new McpToolError(err.message, -32602);
        }
        throw err;
      }
    },
    async listRevisions(onlineCvId, limit) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return listPortfolioRevisionsDb(db, userId, onlineCvId, limit);
    },
    async rollbackRevision(revisionId) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return rollbackPortfolioRevisionDb(db, userId, revisionId, tokenId);
    },
    async getAnalytics(onlineCvId, days) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return getOnlineCvAnalyticsDb(db, userId, onlineCvId, days);
    },
    async listMessages(onlineCvId, options) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return listOnlineCvMessagesDb(db, userId, onlineCvId, options);
    },
    async updateMessageRead(onlineCvId, messageId, isRead) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return updateOnlineCvMessageReadDb(db, userId, messageId, isRead, onlineCvId);
    },
    async deleteMessage(onlineCvId, messageId) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return deleteOnlineCvMessageDb(db, userId, messageId, onlineCvId);
    },
    async markAllMessagesRead(onlineCvId) {
      const pool = getPool();
      if (!pool) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      const res = await pool.query(
        `UPDATE online_cv_messages
         SET is_read = true
         WHERE user_id = $1 AND online_cv_id = $2 AND is_read = false`,
        [userId, onlineCvId]
      );
      return Number(res.rowCount || 0);
    },
    async checkTemplateAccess(templateId) {
      const pool = getPool();
      if (!pool) return { allowed: true, priceCredits: 0 };
      const prices = await getPublicTemplatePricesDb(pool);
      const priceCredits = Math.max(0, Math.floor(Number(prices[templateId] || 0)));
      if (priceCredits === 0) return { allowed: true, priceCredits: 0 };
      const ent = await getUserMcpEntitlementsDb(userId);
      if (ent.isAdmin) {
        return { allowed: true, priceCredits };
      }
      const allowed =
        ent.unlockedTemplateIds.includes(templateId) ||
        (ent.passIncludedTemplateIds?.includes(templateId) ?? false);
      return { allowed, priceCredits };
    },
    async getEntitlements() {
      return getUserMcpEntitlementsDb(userId);
    },
    async upsertCv(doc) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return upsertCvDocument(db, userId, doc);
    },
    async deleteCv(cvId) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return deleteCvDocument(db, userId, cvId);
    },
    async listCoverLetters() {
      const pool = getPool();
      if (!pool) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      const r = await pool.query(
        `SELECT * FROM cover_letters WHERE user_id = $1 ORDER BY updated_at DESC`,
        [userId]
      );
      return r.rows.map((row): CoverLetterDocument => ({
        id: String(row.id),
        docTitle: String(row.doc_title || ''),
        linkedCvId: String(row.linked_cv_id || ''),
        templateId: String(row.template_id || 'mathew-gold'),
        accentOverride: row.accent_override ? String(row.accent_override) : undefined,
        layoutStyle: row.layout_style,
        tone: row.tone,
        updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
        sender: row.sender || {},
        recipient: row.recipient || {},
        meta: row.meta || {},
        content: row.content || {},
      }));
    },
    async getCoverLetter(letterId) {
      const pool = getPool();
      if (!pool) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      const r = await pool.query(
        `SELECT * FROM cover_letters WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [letterId, userId]
      );
      const row = r.rows[0];
      if (!row) return null;
      return {
        id: String(row.id),
        docTitle: String(row.doc_title || ''),
        linkedCvId: String(row.linked_cv_id || ''),
        templateId: String(row.template_id || 'mathew-gold'),
        accentOverride: row.accent_override ? String(row.accent_override) : undefined,
        layoutStyle: row.layout_style,
        tone: row.tone,
        updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
        sender: row.sender || {},
        recipient: row.recipient || {},
        meta: row.meta || {},
        content: row.content || {},
      };
    },
    async upsertCoverLetter(letter) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return upsertCoverLetterDb(db, userId, letter);
    },
    async deleteCoverLetter(letterId) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return deleteCoverLetterDb(db, userId, letterId);
    },
    async listApplications() {
      const pool = getPool();
      if (!pool) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      const r = await pool.query(
        `SELECT * FROM job_applications WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
      );
      return r.rows.map((row): JobApplication => ({
        id: String(row.id),
        cvId: String(row.cv_id || ''),
        company: String(row.company || ''),
        role: String(row.role || ''),
        location: row.location ? String(row.location) : undefined,
        salary: row.salary ? String(row.salary) : undefined,
        status: row.status,
        appliedAt: String(row.applied_at || ''),
        jobUrl: row.job_url ? String(row.job_url) : undefined,
        notes: row.notes ? String(row.notes) : undefined,
      }));
    },
    async createApplication(payload) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return createJobApplication(db, userId, payload);
    },
    async updateApplication(appId, patch) {
      const pool = getPool();
      if (!pool) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      const sets: string[] = [];
      const values: unknown[] = [];
      const push = (col: string, val: unknown) => {
        values.push(val);
        sets.push(`${col} = $${values.length}`);
      };
      if (patch.company !== undefined) push('company', patch.company);
      if (patch.role !== undefined) push('role', patch.role);
      if (patch.cvId !== undefined) push('cv_id', patch.cvId);
      if (patch.location !== undefined) push('location', patch.location || null);
      if (patch.salary !== undefined) push('salary', patch.salary || null);
      if (patch.status !== undefined) push('status', patch.status);
      if (patch.appliedAt !== undefined) push('applied_at', patch.appliedAt);
      if (patch.jobUrl !== undefined) push('job_url', patch.jobUrl || null);
      if (patch.notes !== undefined) push('notes', patch.notes || null);
      if (sets.length === 0) {
        const cur = await pool.query(`SELECT * FROM job_applications WHERE id = $1 AND user_id = $2 LIMIT 1`, [appId, userId]);
        const row = cur.rows[0];
        if (!row) return null;
        return {
          id: String(row.id),
          cvId: String(row.cv_id || ''),
          company: String(row.company || ''),
          role: String(row.role || ''),
          location: row.location ? String(row.location) : undefined,
          salary: row.salary ? String(row.salary) : undefined,
          status: row.status,
          appliedAt: String(row.applied_at || ''),
          jobUrl: row.job_url ? String(row.job_url) : undefined,
          notes: row.notes ? String(row.notes) : undefined,
        };
      }
      values.push(appId, userId);
      const r = await pool.query(
        `UPDATE job_applications SET ${sets.join(', ')} WHERE id = $${values.length - 1} AND user_id = $${values.length} RETURNING *`,
        values
      );
      const row = r.rows[0];
      if (!row) return null;
      return {
        id: String(row.id),
        cvId: String(row.cv_id || ''),
        company: String(row.company || ''),
        role: String(row.role || ''),
        location: row.location ? String(row.location) : undefined,
        salary: row.salary ? String(row.salary) : undefined,
        status: row.status,
        appliedAt: String(row.applied_at || ''),
        jobUrl: row.job_url ? String(row.job_url) : undefined,
        notes: row.notes ? String(row.notes) : undefined,
      };
    },
    async deleteApplication(appId) {
      const db = getDb();
      if (!db) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      return deleteJobApplicationDb(db, userId, appId);
    },
    async saveAtsAnalysis(input) {
      const db = getDb();
      if (!db) return;
      await saveAtsAnalysisDb(db, {
        userId,
        cvId: input.cvId,
        atsScore: input.atsScore,
        jobExcerpt: input.jobExcerpt,
        result: input.result,
      });
    },
    async getRevisionDetail(revisionId) {
      const pool = getPool();
      if (!pool) throw new McpToolError('Base PostgreSQL non configurée.', -32000);
      const r = await pool.query(
        `SELECT pr.*, oc.slug AS portfolio_slug, oc.title AS portfolio_title
         FROM portfolio_revisions pr
         LEFT JOIN online_cvs oc ON oc.id = pr.online_cv_id
         WHERE pr.id::text = $1 AND pr.user_id = $2
         LIMIT 1`,
        [revisionId, userId]
      );
      const row = r.rows[0];
      if (!row) return null;
      return {
        id: String(row.id),
        onlineCvId: String(row.online_cv_id),
        portfolioSlug: String(row.portfolio_slug || ''),
        portfolioTitle: String(row.portfolio_title || ''),
        action: String(row.action || ''),
        summary: String(row.summary || ''),
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
        previousMeta: row.previous_meta || {},
        previousSnapshot: row.previous_snapshot,
      };
    },
  };
}

export function createMcpEndpointRouter(allowedOrigins: Set<string>) {
  const router = express.Router();

  router.use((req, res, next) => {
    const origin = typeof req.headers.origin === 'string'
      ? req.headers.origin.trim().replace(/\/+$/, '')
      : '';
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'POST,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,X-MCP-API-Key,Mcp-Session-Id,MCP-Protocol-Version,Accept'
      );
      res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id,MCP-Protocol-Version');
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  router.get('/', (_req, res) => {
    res.setHeader('Allow', 'POST, DELETE, OPTIONS');
    res.status(405).json(
      jsonRpcError(null, -32000, 'Méthode GET non supportée sur ce point MCP. Utilisez POST.')
    );
  });

  router.delete('/', (_req, res) => {
    res.status(204).end();
  });

  router.post('/', async (req, res) => {
    const ipKey = `ip:${String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim()}`;
    const rawToken = extractMcpToken(req);

    const publicBase = resolvePublicMcpEndpoint(req).replace(/\/mcp$/, '');
    const metaUrl = `${publicBase}/.well-known/oauth-protected-resource`;

    if (!rawToken) {
      const rl = checkRateLimit(ipKey);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json(jsonRpcError(null, -32005, 'Trop de requêtes. Réessayez plus tard.'));
        return;
      }
      res.setHeader(
        'WWW-Authenticate',
        `Bearer realm="Wemantche MCP", resource_metadata="${metaUrl}"`
      );
      res.status(401).json(
        jsonRpcError(
          null,
          -32001,
          'Clé d’accès MCP requise. Générez-la dans Paramètres > Connexion ChatGPT.'
        )
      );
      return;
    }

    const db = getDb();
    if (!db) {
      res.status(503).json(
        jsonRpcError(null, -32000, 'Base PostgreSQL non configurée sur le serveur API.')
      );
      return;
    }

    let auth: Awaited<ReturnType<typeof verifyMcpApiTokenDb>>;
    try {
      auth = await runWithMcpSchemaRetry(db, () => verifyMcpApiTokenDb(db, rawToken));
    } catch (error) {
      console.error('MCP token verification error:', error);
      res.status(500).json(
        jsonRpcError(null, -32603, formatMcpDbErrorMessage(error, 'Erreur interne de vérification.'))
      );
      return;
    }

    if (!auth) {
      const rl = checkRateLimit(ipKey);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json(jsonRpcError(null, -32005, 'Trop de requêtes. Réessayez plus tard.'));
        return;
      }
      res.setHeader(
        'WWW-Authenticate',
        `Bearer realm="Wemantche MCP", error="invalid_token", resource_metadata="${metaUrl}"`
      );
      res.status(401).json(
        jsonRpcError(null, -32001, 'Clé d’accès MCP invalide, expirée ou révoquée.')
      );
      return;
    }

    const tokenRl = checkRateLimit(`tok:${auth.tokenId}`);
    if (!tokenRl.allowed) {
      res.setHeader('Retry-After', String(tokenRl.retryAfterSec));
      res.status(429).json(jsonRpcError(null, -32005, 'Limite de requêtes atteinte pour cette clé.'));
      return;
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json(jsonRpcError(null, -32600, 'Requête JSON-RPC invalide.'));
      return;
    }

    const rpcId =
      typeof body.id === 'string' || typeof body.id === 'number' ? body.id : null;
    const method = typeof body.method === 'string' ? body.method : '';
    const params =
      body.params && typeof body.params === 'object' && !Array.isArray(body.params)
        ? (body.params as Record<string, unknown>)
        : {};

    if (body.jsonrpc !== '2.0' || !method) {
      res.status(400).json(jsonRpcError(rpcId, -32600, 'Format JSON-RPC 2.0 requis.'));
      return;
    }

    // Notifications (no id)
    if (rpcId === null && method.startsWith('notifications/')) {
      res.status(202).end();
      return;
    }

    const requestedProtocol =
      typeof req.headers['mcp-protocol-version'] === 'string'
        ? req.headers['mcp-protocol-version']
        : typeof params.protocolVersion === 'string'
          ? params.protocolVersion
          : DEFAULT_PROTOCOL_VERSION;
    const negotiatedProtocol = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedProtocol)
      ? requestedProtocol
      : DEFAULT_PROTOCOL_VERSION;
    res.setHeader('MCP-Protocol-Version', negotiatedProtocol);

    switch (method) {
      case 'initialize': {
        const sessionId =
          typeof req.headers['mcp-session-id'] === 'string' && req.headers['mcp-session-id'].trim()
            ? req.headers['mcp-session-id'].trim().slice(0, 120)
            : crypto.randomUUID();
        res.setHeader('Mcp-Session-Id', sessionId);
        res.json(
          jsonRpcResult(rpcId, {
            protocolVersion: negotiatedProtocol,
            capabilities: {
              tools: { listChanged: false },
              resources: { listChanged: false },
              prompts: { listChanged: false },
            },
            serverInfo: {
              name: 'wemantche-portfolio-mcp',
              version: '2.0.0',
            },
            instructions: MCP_SERVER_INSTRUCTIONS,
          })
        );
        return;
      }

      case 'ping': {
        res.json(jsonRpcResult(rpcId, {}));
        return;
      }

      case 'tools/list': {
        const ent = await getUserMcpEntitlementsDb(auth.userId);
        if (!ent.canUseMcp) {
          res.status(402).json(jsonRpcError(rpcId, -32003, MCP_ACCESS_BLOCKED_MESSAGE));
          return;
        }
        const canWrite =
          auth.scopes.includes('suite:write') ||
          auth.scopes.includes('portfolio:write');
        const visibleTools = MCP_TOOL_DEFINITIONS.filter(
          (t) =>
            t.requiredScope === 'portfolio:read' ||
            t.requiredScope === 'suite:read' ||
            canWrite
        ).map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
        }));
        res.json(jsonRpcResult(rpcId, { tools: visibleTools }));
        return;
      }

      case 'tools/call': {
        const toolName = typeof params.name === 'string' ? params.name.trim() : '';
        if (!toolName) {
          res.status(400).json(jsonRpcError(rpcId, -32602, 'Nom de l’outil (params.name) requis.'));
          return;
        }
        try {
          const allowed = await hasUserMcpAccessDb(auth.userId);
          if (!allowed) {
            res.status(402).json(
              jsonRpcResult(rpcId, {
                content: [{ type: 'text', text: MCP_ACCESS_BLOCKED_MESSAGE }],
                isError: true,
              })
            );
            return;
          }
          const store = createDbToolStore(auth.userId, auth.tokenId, publicBase);
          const resultPayload = await executeMcpTool(
            toolName,
            params.arguments,
            { userId: auth.userId, tokenId: auth.tokenId, scopes: auth.scopes },
            store
          );
          res.json(
            jsonRpcResult(rpcId, {
              content: [{ type: 'text', text: JSON.stringify(resultPayload, null, 2) }],
              structuredContent: resultPayload,
              isError: false,
            })
          );
        } catch (error) {
          if (error instanceof McpToolError || error instanceof ConflictError) {
            res.json(
              jsonRpcResult(rpcId, {
                content: [{ type: 'text', text: error.message }],
                isError: true,
              })
            );
            return;
          }
          console.error(`MCP tool execution error (${toolName}):`, error);
          res.status(500).json(jsonRpcError(rpcId, -32603, 'Erreur lors de l’exécution de l’outil.'));
        }
        return;
      }

      case 'resources/list': {
        const ent = await getUserMcpEntitlementsDb(auth.userId);
        if (!ent.canUseMcp) {
          res.status(402).json(jsonRpcError(rpcId, -32003, MCP_ACCESS_BLOCKED_MESSAGE));
          return;
        }
        res.json(jsonRpcResult(rpcId, { resources: MCP_RESOURCES }));
        return;
      }

      case 'resources/read': {
        const ent = await getUserMcpEntitlementsDb(auth.userId);
        if (!ent.canUseMcp) {
          res.status(402).json(jsonRpcError(rpcId, -32003, MCP_ACCESS_BLOCKED_MESSAGE));
          return;
        }
        const uri = typeof params.uri === 'string' ? params.uri.trim() : '';
        if (!uri) {
          res.status(400).json(jsonRpcError(rpcId, -32602, 'Paramètre uri requis.'));
          return;
        }
        const store = createDbToolStore(auth.userId, auth.tokenId, publicBase);
        const content = await readMcpResource(uri, store);
        if (!content) {
          res.status(404).json(jsonRpcError(rpcId, -32002, `Ressource introuvable : ${uri}`));
          return;
        }
        res.json(jsonRpcResult(rpcId, { contents: [content] }));
        return;
      }

      case 'prompts/list': {
        const ent = await getUserMcpEntitlementsDb(auth.userId);
        if (!ent.canUseMcp) {
          res.status(402).json(jsonRpcError(rpcId, -32003, MCP_ACCESS_BLOCKED_MESSAGE));
          return;
        }
        res.json(jsonRpcResult(rpcId, { prompts: MCP_PROMPTS }));
        return;
      }

      case 'prompts/get': {
        const ent = await getUserMcpEntitlementsDb(auth.userId);
        if (!ent.canUseMcp) {
          res.status(402).json(jsonRpcError(rpcId, -32003, MCP_ACCESS_BLOCKED_MESSAGE));
          return;
        }
        const promptName = typeof params.name === 'string' ? params.name.trim() : '';
        const promptArgs =
          params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
            ? (params.arguments as Record<string, unknown>)
            : {};
        const prompt = getMcpPrompt(promptName, promptArgs);
        if (!prompt) {
          res.status(404).json(jsonRpcError(rpcId, -32002, `Prompt introuvable : ${promptName}`));
          return;
        }
        res.json(jsonRpcResult(rpcId, prompt));
        return;
      }

      default: {
        res.status(404).json(jsonRpcError(rpcId, -32601, `Méthode MCP inconnue : ${method}`));
      }
    }
  });

  return router;
}

export function createMcpAdminRouter() {
  const router = express.Router();

  router.get('/info', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const dbReady = Boolean(getDb());
    res.json({
      endpointUrl: resolvePublicMcpEndpoint(req),
      dbConfigured: dbReady,
      toolsCount: MCP_TOOL_DEFINITIONS.length,
    });
  });

  router.get('/tokens', requireSession, async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (!db) {
      res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
      return;
    }
    try {
      const tokens = await runWithMcpSchemaRetry(db, () => listMcpTokensDb(db, req.session!.uid));
      res.json({ tokens });
    } catch (error) {
      console.error('List MCP tokens error:', error);
      sendMcpDbError(res, error, 'Impossible de charger vos clés d’accès ChatGPT.');
    }
  });

  router.post('/tokens', requireSession, async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (!db) {
      res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
      return;
    }
    try {
      const allowed = await hasUserMcpAccessDb(req.session!.uid);
      if (!allowed) {
        res.status(402).json({
          error: MCP_ACCESS_BLOCKED_MESSAGE,
          code: 'mcp_subscription_required',
        });
        return;
      }
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      if (!name || name.length > 80) {
        res.status(400).json({ error: 'Donnez un nom court à cette clé (1 à 80 caractères).' });
        return;
      }
      const mode = req.body?.mode === 'read' ? 'read' : 'read_write';
      const scopes: McpTokenScope[] =
        mode === 'read'
          ? ['suite:read', 'portfolio:read']
          : ['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write'];

      let expiresAt: Date | null = null;
      if (req.body?.expiresInDays !== undefined && req.body?.expiresInDays !== null && req.body?.expiresInDays !== '') {
        const days = Number(req.body.expiresInDays);
        if (!Number.isFinite(days) || days < 1 || days > 365) {
          res.status(400).json({ error: 'Durée de validité invalide (1 à 365 jours).' });
          return;
        }
        expiresAt = new Date(Date.now() + Math.floor(days) * 86_400_000);
      }

      const { token, rawToken } = await runWithMcpSchemaRetry(db, () =>
        createMcpTokenDb(db, {
          userId: req.session!.uid,
          name,
          scopes,
          expiresAt,
        })
      );

      res.status(201).json({
        token,
        rawToken,
        endpointUrl: resolvePublicMcpEndpoint(req),
      });
    } catch (error) {
      console.error('Create MCP token error:', error);
      sendMcpDbError(res, error, 'Impossible de créer la clé d’accès ChatGPT.');
    }
  });

  router.delete('/tokens/:id', requireSession, async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (!db) {
      res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
      return;
    }
    const tokenId = req.params.id;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tokenId)) {
      res.status(400).json({ error: 'Identifiant de clé invalide.' });
      return;
    }
    try {
      const revoked = await runWithMcpSchemaRetry(db, () =>
        revokeMcpTokenDb(db, req.session!.uid, tokenId)
      );
      if (!revoked) {
        res.status(404).json({ error: 'Clé introuvable ou déjà révoquée.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Revoke MCP token error:', error);
      sendMcpDbError(res, error, 'Impossible de révoquer cette clé.');
    }
  });

  router.get('/revisions', requireSession, async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (!db) {
      res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
      return;
    }
    try {
      const revisions = await runWithMcpSchemaRetry(db, () =>
        listPortfolioRevisionsDb(db, req.session!.uid, undefined, 25)
      );
      res.json({ revisions });
    } catch (error) {
      console.error('List portfolio revisions error:', error);
      sendMcpDbError(res, error, 'Impossible de charger l’historique des modifications.');
    }
  });

  router.post(
    '/revisions/:id/rollback',
    requireSession,
    async (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      if (!db) {
        res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
        return;
      }
      try {
        const result = await runWithMcpSchemaRetry(db, () =>
          rollbackPortfolioRevisionDb(db, req.session!.uid, req.params.id)
        );
        if (!result) {
          res.status(404).json({ error: 'Révision introuvable dans votre espace.' });
          return;
        }
        res.json({
          restored: true,
          slug: result.onlineCv.slug,
          updatedAt: result.onlineCv.updatedAt.toISOString(),
          slugConflict: result.slugConflict,
          requestedSlug: result.requestedSlug,
          ...(result.slugConflict
            ? {
                warning: `L’ancien lien « ${result.requestedSlug} » est déjà utilisé par un autre portfolio : le lien actuel « ${result.onlineCv.slug} » a été conservé.`,
              }
            : {}),
        });
      } catch (error) {
        console.error('Rollback portfolio revision error:', error);
        sendMcpDbError(res, error, 'Impossible de restaurer cette version.');
      }
    }
  );

  return router;
}
