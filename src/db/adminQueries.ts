import crypto from 'crypto';
import { sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import type { WemantcheDatabase } from './index.ts';
import type {
  AdminActivityPoint,
  AdminAiUsageRow,
  AdminAuditLogRow,
  AdminMessageRow,
  AdminOnlineCvRow,
  AdminOverviewPayload,
  AdminPaymentRow,
  AdminPlatformStatus,
  AdminUserDetailPayload,
  AdminUserRow,
} from '../types/wemantche.ts';
import {
  AI_ACTION_KEYS,
  DEFAULT_AI_ACTION_COSTS,
  isValidAiActionKey,
  mergeAiActionCosts,
  type AiActionCostMap,
  type AiActionKey,
} from '../utils/aiCreditPricing.ts';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  computeSubscriptionEntitlements,
  isCoreSubscriptionPlanKey,
  isValidSubscriptionPlanKey,
  mergeSubscriptionPlans,
  resolveSubscriptionTemplateIds,
  sanitizeSubscriptionFeatures,
  sanitizeTemplateIds,
  slugifyPlanKey,
  validateSubscriptionPlanInput,
  type SubscriptionEntitlements,
  type SubscriptionPlan,
  type SubscriptionPlanKey,
  type SubscriptionStatus,
  type UserSubscriptionRecord,
} from '../utils/subscriptions.ts';

export class AdminGuardError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'AdminGuardError';
    this.statusCode = statusCode;
  }
}

const SECRET_FIELD_NAMES = new Set([
  'passwordhash',
  'password_hash',
  'tokenhash',
  'token_hash',
  'codehash',
  'code_hash',
  'iphash',
  'ip_hash',
  'password',
  'secret',
]);

export function isValidAdminRole(role: unknown): role is 'utilisateur' | 'administrateur' {
  return role === 'utilisateur' || role === 'administrateur';
}

export function validateAdminSelfAction(params: {
  actorId: string;
  targetUserId: string;
  nextRole?: 'utilisateur' | 'administrateur';
  nextSuspended?: boolean;
  isDelete?: boolean;
}): { ok: true } | { ok: false; error: string } {
  const sameUser = params.actorId.trim() !== '' && params.actorId.trim() === params.targetUserId.trim();
  if (!sameUser) {
    return { ok: true };
  }
  if (params.isDelete) {
    return {
      ok: false,
      error: 'Vous ne pouvez pas supprimer votre propre compte administrateur.',
    };
  }
  if (params.nextSuspended === true) {
    return {
      ok: false,
      error: 'Vous ne pouvez pas suspendre votre propre compte administrateur.',
    };
  }
  if (params.nextRole === 'utilisateur') {
    return {
      ok: false,
      error: 'Vous ne pouvez pas retirer vos propres droits administrateur.',
    };
  }
  return { ok: true };
}

export function parseCreditAdjustment(
  rawAmount: unknown
): { ok: true; amount: number } | { ok: false; error: string } {
  const num = typeof rawAmount === 'number' ? rawAmount : Number(rawAmount);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num === 0) {
    return { ok: false, error: 'Le montant de crédits doit être un entier non nul.' };
  }
  if (Math.abs(num) > 100000) {
    return { ok: false, error: 'L’ajustement doit être compris entre -100 000 et +100 000 crédits.' };
  }
  return { ok: true, amount: num };
}

export function sanitizeForExport<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeForExport(item)) as unknown as T;
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (SECRET_FIELD_NAMES.has(key.toLowerCase())) {
        continue;
      }
      out[key] = sanitizeForExport(value);
    }
    return out as T;
  }
  return input;
}

export function buildAdminActivitySeries(
  days: number,
  userDates: string[],
  cvDates: string[],
  payments: Array<{ date: string; amountXof: number }>,
  now: Date = new Date()
): AdminActivityPoint[] {
  const count = Math.max(1, Math.min(90, Math.floor(days)));
  const buckets = new Map<string, AdminActivityPoint>();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { date: key, users: 0, cvs: 0, revenueXof: 0 });
  }
  for (const raw of userDates) {
    const key = String(raw || '').slice(0, 10);
    const bucket = buckets.get(key);
    if (bucket) bucket.users += 1;
  }
  for (const raw of cvDates) {
    const key = String(raw || '').slice(0, 10);
    const bucket = buckets.get(key);
    if (bucket) bucket.cvs += 1;
  }
  for (const p of payments) {
    const key = String(p.date || '').slice(0, 10);
    const bucket = buckets.get(key);
    if (bucket) bucket.revenueXof += Number(p.amountXof) || 0;
  }
  return Array.from(buckets.values());
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    return value;
  }
  return new Date().toISOString();
}

function toIsoOrNull(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
  }
  return null;
}

let adminSchemaReady = false;

export async function ensureAdminSchemaDb(pool: Pool): Promise<void> {
  if (adminSchemaReady) return;
  try {
    try {
      await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT false`);
      await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ`);
    } catch (err) {
      console.warn('Admin users ALTER skipped:', err instanceof Error ? err.message : err);
    }
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id UUID PRIMARY KEY,
        admin_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT,
        details JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await pool.query(
      `CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx ON admin_audit_logs (created_at DESC)`
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS admin_audit_logs_admin_idx ON admin_audit_logs (admin_user_id, created_at DESC)`
    );
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cv_template_prices (
        template_id TEXT PRIMARY KEY,
        price_credits INTEGER NOT NULL DEFAULT 0 CHECK (price_credits >= 0 AND price_credits <= 100000),
        updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_unlocked_templates (
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        template_id TEXT NOT NULL,
        price_credits INTEGER NOT NULL DEFAULT 0,
        transaction_id TEXT,
        unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, template_id)
      )
    `);
    await pool.query(
      `CREATE INDEX IF NOT EXISTS user_unlocked_templates_user_idx ON user_unlocked_templates (user_id, unlocked_at DESC)`
    );
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_action_prices (
        action_key TEXT PRIMARY KEY,
        price_credits INTEGER NOT NULL DEFAULT 0 CHECK (price_credits >= 0 AND price_credits <= 100000),
        updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    for (const actionKey of AI_ACTION_KEYS) {
      await pool.query(
        `INSERT INTO ai_action_prices (action_key, price_credits)
         VALUES ($1, $2)
         ON CONFLICT (action_key) DO NOTHING`,
        [actionKey, DEFAULT_AI_ACTION_COSTS[actionKey]]
      );
    }
    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscription_plans (
        plan_key TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price_xof INTEGER NOT NULL DEFAULT 0 CHECK (price_xof >= 0 AND price_xof <= 10000000),
        duration_days INTEGER NOT NULL DEFAULT 30 CHECK (duration_days >= 1 AND duration_days <= 365),
        includes_ai BOOLEAN NOT NULL DEFAULT false,
        includes_online_cv BOOLEAN NOT NULL DEFAULT false,
        is_active BOOLEAN NOT NULL DEFAULT true,
        features JSONB,
        included_template_ids JSONB,
        badge TEXT NOT NULL DEFAULT '',
        is_highlighted BOOLEAN NOT NULL DEFAULT false,
        sort_order INTEGER NOT NULL DEFAULT 100,
        updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await pool.query(`ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS features JSONB`);
    await pool.query(`ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS included_template_ids JSONB`);
    await pool.query(`ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT ''`);
    await pool.query(`ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS is_highlighted BOOLEAN NOT NULL DEFAULT false`);
    await pool.query(`ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        plan_key TEXT NOT NULL REFERENCES subscription_plans(plan_key),
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
        price_xof INTEGER NOT NULL DEFAULT 0 CHECK (price_xof >= 0 AND price_xof <= 10000000),
        starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL,
        fedapay_tx_id TEXT,
        granted_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await pool.query(
      `CREATE INDEX IF NOT EXISTS user_subscriptions_user_idx ON user_subscriptions (user_id, expires_at DESC)`
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS user_subscriptions_status_expires_idx ON user_subscriptions (status, expires_at DESC)`
    );
    await pool.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS user_subscriptions_fedapay_tx_unique_idx ON user_subscriptions (fedapay_tx_id) WHERE fedapay_tx_id IS NOT NULL`
    );
    for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
      await pool.query(
        `INSERT INTO subscription_plans (
           plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
           features, included_template_ids, badge, is_highlighted, sort_order
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, $13)
         ON CONFLICT (plan_key) DO UPDATE SET
           features = COALESCE(subscription_plans.features, EXCLUDED.features),
           included_template_ids = COALESCE(subscription_plans.included_template_ids, EXCLUDED.included_template_ids),
           badge = CASE WHEN subscription_plans.badge = '' THEN EXCLUDED.badge ELSE subscription_plans.badge END,
           sort_order = CASE WHEN subscription_plans.sort_order = 100 THEN EXCLUDED.sort_order ELSE subscription_plans.sort_order END`,
        [
          plan.planKey,
          plan.name,
          plan.description,
          plan.priceXof,
          plan.durationDays,
          plan.includesAi,
          plan.includesOnlineCv,
          plan.isActive,
          JSON.stringify(plan.features),
          JSON.stringify(plan.includedTemplateIds),
          plan.badge,
          plan.isHighlighted,
          plan.sortOrder,
        ]
      );
    }
    adminSchemaReady = true;
  } catch (err) {
    // Do not hard-crash if app DB role lacks DDL privilege after migration was already applied by owner
    console.warn('Admin schema bootstrap skipped:', err instanceof Error ? err.message : err);
  }
}

export async function isUserSuspendedSafeDb(pool: Pool, userId: string): Promise<{
  role: 'utilisateur' | 'administrateur' | null;
  isSuspended: boolean;
}> {
  try {
    const res = await pool.query(
      `SELECT role, COALESCE(is_suspended, false) AS is_suspended FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    );
    const row = res.rows[0];
    if (!row) return { role: null, isSuspended: false };
    return {
      role: row.role === 'administrateur' ? 'administrateur' : 'utilisateur',
      isSuspended: Boolean(row.is_suspended),
    };
  } catch {
    // Fallback if is_suspended column hasn't been added yet
    const res = await pool.query(`SELECT role FROM users WHERE id = $1 LIMIT 1`, [userId]);
    const row = res.rows[0];
    if (!row) return { role: null, isSuspended: false };
    return {
      role: row.role === 'administrateur' ? 'administrateur' : 'utilisateur',
      isSuspended: false,
    };
  }
}

export async function touchUserLastLoginDb(pool: Pool, userId: string): Promise<void> {
  try {
    await pool.query(`UPDATE users SET last_login_at = now() WHERE id = $1`, [userId]);
  } catch {
    // Best-effort tracking if migration hasn't run yet
  }
}

export async function logAdminAuditDb(
  pool: Pool,
  params: {
    adminUserId: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    const safeDetails = sanitizeForExport(params.details ?? {});
    await pool.query(
      `INSERT INTO admin_audit_logs (id, admin_user_id, action, target_type, target_id, details, created_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, now())`,
      [
        crypto.randomUUID(),
        params.adminUserId,
        params.action,
        params.targetType,
        params.targetId ?? null,
        JSON.stringify(safeDetails),
      ]
    );
  } catch (err) {
    console.warn('Admin audit log write failed:', err instanceof Error ? err.message : err);
  }
}

export async function seedInitialAdminIfConfiguredDb(
  pool: Pool,
  hashPasswordFn: (password: string) => string
): Promise<void> {
  const email = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD || '';
  if (!email || !password || password.length < 6) return;

  await ensureAdminSchemaDb(pool);
  const passwordHash = hashPasswordFn(password);
  const existing = await pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [email]);
  if (existing.rows[0]?.id) {
    await pool.query(
      `UPDATE users
       SET role = 'administrateur', email_verified = true, is_suspended = false, password_hash = $2, updated_at = now()
       WHERE id = $1`,
      [existing.rows[0].id, passwordHash]
    );
    return;
  }

  const newId = crypto.randomUUID();
  await pool.query(
    `INSERT INTO users (id, email, username, full_name, password_hash, email_verified, role, is_suspended, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, true, 'administrateur', false, now(), now())`,
    [newId, email, email.split('@')[0].slice(0, 32), 'Administrateur Wemantche', passwordHash]
  );
  await pool.query(
    `INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after, created_at)
     VALUES ($1, $2, 'credit.signup', 500, 'Dotation initiale compte administrateur', 500, now())`,
    [`tx-admin-${crypto.randomUUID().slice(0, 12)}`, newId]
  );
}

function mapAdminUserRow(row: any): AdminUserRow {
  return {
    id: String(row.id),
    email: String(row.email),
    username: row.username ? String(row.username) : null,
    fullName: String(row.full_name || ''),
    role: row.role === 'administrateur' ? 'administrateur' : 'utilisateur',
    emailVerified: Boolean(row.email_verified),
    isSuspended: Boolean(row.is_suspended),
    lastLoginAt: toIsoOrNull(row.last_login_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    creditsBalance: Number(row.credits_balance || 0),
    cvsCount: Number(row.cvs_count || 0),
    lettersCount: Number(row.letters_count || 0),
    onlineCvsCount: Number(row.online_cvs_count || 0),
    applicationsCount: Number(row.applications_count || 0),
    totalSpentXof: Number(row.total_spent_xof || 0),
  };
}

const ADMIN_USER_SELECT_SQL = `
  SELECT
    u.id,
    u.email,
    u.username,
    u.full_name,
    u.role,
    u.email_verified,
    COALESCE(u.is_suspended, false) AS is_suspended,
    u.last_login_at,
    u.created_at,
    u.updated_at,
    COALESCE((
      SELECT ct.balance_after
      FROM credit_transactions ct
      WHERE ct.user_id = u.id
      ORDER BY ct.created_at DESC, ct.id DESC
      LIMIT 1
    ), 0) AS credits_balance,
    (SELECT COUNT(*)::int FROM cv_documents c WHERE c.user_id = u.id) AS cvs_count,
    (SELECT COUNT(*)::int FROM cover_letters l WHERE l.user_id = u.id) AS letters_count,
    (SELECT COUNT(*)::int FROM online_cvs o WHERE o.user_id = u.id) AS online_cvs_count,
    (SELECT COUNT(*)::int FROM job_applications a WHERE a.user_id = u.id) AS applications_count,
    COALESCE((
      SELECT SUM(fp.amount_xof)::int
      FROM fedapay_payments fp
      WHERE fp.user_id = u.id AND fp.status = 'approved'
    ), 0) AS total_spent_xof
  FROM users u
`;

export async function getAdminOverviewDb(
  pool: Pool,
  platformStatus: AdminPlatformStatus
): Promise<AdminOverviewPayload> {
  await ensureAdminSchemaDb(pool);

  const [
    userStatsRes,
    cvStatsRes,
    letterStatsRes,
    onlineStatsRes,
    appStatsRes,
    msgStatsRes,
    payStatsRes,
    creditsRes,
    aiStatsRes,
    recentUsersRes,
    recentPaymentsRes,
    recentAuditRes,
    userActivityRes,
    cvActivityRes,
    payActivityRes,
  ] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int AS total_users,
        COUNT(*) FILTER (WHERE role = 'administrateur')::int AS admin_users,
        COUNT(*) FILTER (WHERE COALESCE(is_suspended, false) = true)::int AS suspended_users,
        COUNT(*) FILTER (WHERE email_verified = true)::int AS verified_users
      FROM users
    `),
    pool.query(`SELECT COUNT(*)::int AS cnt FROM cv_documents`),
    pool.query(`SELECT COUNT(*)::int AS cnt FROM cover_letters`),
    pool.query(`
      SELECT
        COUNT(*)::int AS total_online,
        COUNT(*) FILTER (WHERE is_public = true)::int AS public_online,
        COALESCE(SUM(views_count), 0)::int AS total_views
      FROM online_cvs
    `),
    pool.query(`SELECT COUNT(*)::int AS cnt FROM job_applications`),
    pool.query(`
      SELECT
        COUNT(*)::int AS total_messages,
        COUNT(*) FILTER (WHERE is_read = false)::int AS unread_messages
      FROM online_cv_messages
    `).catch(() => ({ rows: [{ total_messages: 0, unread_messages: 0 }] })),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_cnt,
        COALESCE(SUM(amount_xof) FILTER (WHERE status = 'approved'), 0)::int AS revenue_xof,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_cnt
      FROM fedapay_payments
    `).catch(() => ({ rows: [{ approved_cnt: 0, revenue_xof: 0, pending_cnt: 0 }] })),
    pool.query(`
      SELECT COALESCE(SUM(latest.balance_after), 0)::int AS total_credits
      FROM (
        SELECT DISTINCT ON (user_id) balance_after
        FROM credit_transactions
        ORDER BY user_id, created_at DESC, id DESC
      ) latest
    `).catch(() => ({ rows: [{ total_credits: 0 }] })),
    pool.query(`SELECT COUNT(*)::int AS cnt FROM ai_usage_logs`).catch(() => ({ rows: [{ cnt: 0 }] })),
    pool.query(`${ADMIN_USER_SELECT_SQL} ORDER BY u.created_at DESC LIMIT 6`),
    listAdminPaymentsDb(pool, { limit: 6 }).catch(() => [] as AdminPaymentRow[]),
    listAdminAuditLogsDb(pool, 8).catch(() => [] as AdminAuditLogRow[]),
    pool.query(`SELECT created_at FROM users WHERE created_at >= now() - interval '7 days'`),
    pool.query(`SELECT created_at FROM cv_documents WHERE created_at >= now() - interval '7 days'`),
    pool
      .query(
        `SELECT created_at, amount_xof FROM fedapay_payments WHERE status = 'approved' AND created_at >= now() - interval '7 days'`
      )
      .catch(() => ({ rows: [] })),
  ]);

  const uRow = userStatsRes.rows[0] || {};
  const oRow = onlineStatsRes.rows[0] || {};
  const mRow = msgStatsRes.rows[0] || {};
  const pRow = payStatsRes.rows[0] || {};

  const activityByDay = buildAdminActivitySeries(
    7,
    userActivityRes.rows.map((r: any) => toIso(r.created_at)),
    cvActivityRes.rows.map((r: any) => toIso(r.created_at)),
    payActivityRes.rows.map((r: any) => ({
      date: toIso(r.created_at),
      amountXof: Number(r.amount_xof || 0),
    }))
  );

  return {
    stats: {
      totalUsers: Number(uRow.total_users || 0),
      adminUsers: Number(uRow.admin_users || 0),
      suspendedUsers: Number(uRow.suspended_users || 0),
      verifiedUsers: Number(uRow.verified_users || 0),
      totalCvs: Number(cvStatsRes.rows[0]?.cnt || 0),
      totalCoverLetters: Number(letterStatsRes.rows[0]?.cnt || 0),
      totalOnlineCvs: Number(oRow.total_online || 0),
      publicOnlineCvs: Number(oRow.public_online || 0),
      totalOnlineViews: Number(oRow.total_views || 0),
      totalApplications: Number(appStatsRes.rows[0]?.cnt || 0),
      totalMessages: Number(mRow.total_messages || 0),
      unreadMessages: Number(mRow.unread_messages || 0),
      totalPaymentsApproved: Number(pRow.approved_cnt || 0),
      totalRevenueXof: Number(pRow.revenue_xof || 0),
      totalPaymentsPending: Number(pRow.pending_cnt || 0),
      totalCreditsInCirculation: Number(creditsRes.rows[0]?.total_credits || 0),
      totalAiActions: Number(aiStatsRes.rows[0]?.cnt || 0),
    },
    activityByDay,
    recentUsers: recentUsersRes.rows.map(mapAdminUserRow),
    recentPayments: recentPaymentsRes,
    recentAuditLogs: recentAuditRes,
    platformStatus,
  };
}

export async function listAdminUsersDb(
  pool: Pool,
  options: { search?: string; role?: string; status?: string; limit?: number } = {}
): Promise<AdminUserRow[]> {
  await ensureAdminSchemaDb(pool);
  const where: string[] = [];
  const params: unknown[] = [];

  if (options.search && options.search.trim()) {
    params.push(`%${options.search.trim().toLowerCase()}%`);
    const idx = params.length;
    where.push(
      `(LOWER(u.email) LIKE $${idx} OR LOWER(u.full_name) LIKE $${idx} OR LOWER(COALESCE(u.username, '')) LIKE $${idx})`
    );
  }
  if (options.role === 'utilisateur' || options.role === 'administrateur') {
    params.push(options.role);
    where.push(`u.role = $${params.length}`);
  }
  if (options.status === 'suspended') {
    where.push(`COALESCE(u.is_suspended, false) = true`);
  } else if (options.status === 'active') {
    where.push(`COALESCE(u.is_suspended, false) = false`);
  }

  const limit = Math.max(1, Math.min(250, Math.floor(options.limit || 100)));
  params.push(limit);

  const query = `
    ${ADMIN_USER_SELECT_SQL}
    ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY u.created_at DESC
    LIMIT $${params.length}
  `;
  const res = await pool.query(query, params);
  return res.rows.map(mapAdminUserRow);
}

export async function getAdminUserDetailsDb(
  pool: Pool,
  userId: string
): Promise<AdminUserDetailPayload | null> {
  await ensureAdminSchemaDb(pool);
  const userRes = await pool.query(`${ADMIN_USER_SELECT_SQL} WHERE u.id = $1 LIMIT 1`, [userId]);
  if (!userRes.rows[0]) return null;

  const [cvsRes, lettersRes, onlineRes, txRes, payRes, appsRes, aiRes] = await Promise.all([
    pool.query(
      `SELECT id, doc_title, template_id, updated_at FROM cv_documents WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
      [userId]
    ),
    pool.query(
      `SELECT id, doc_title, layout_style, updated_at FROM cover_letters WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
      [userId]
    ),
    pool.query(
      `SELECT id, slug, title, is_public, show_contact, allow_pdf_download, views_count, updated_at
       FROM online_cvs WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
      [userId]
    ),
    pool.query(
      `SELECT id, type, amount, label, balance_after, created_at
       FROM credit_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId]
    ),
    pool
      .query(
        `SELECT fp.*, u.full_name AS user_name, u.email AS user_email
         FROM fedapay_payments fp
         JOIN users u ON u.id = fp.user_id
         WHERE fp.user_id = $1 ORDER BY fp.created_at DESC LIMIT 50`,
        [userId]
      )
      .catch(() => ({ rows: [] })),
    pool.query(
      `SELECT id, company, role, location, salary, cv_id, status, applied_at, job_url, notes
       FROM job_applications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId]
    ),
    pool
      .query(
        `SELECT id, action_type, studio, credits_spent, label, created_at
         FROM ai_usage_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40`,
        [userId]
      )
      .catch(() => ({ rows: [] })),
  ]);

  return {
    user: mapAdminUserRow(userRes.rows[0]),
    cvs: cvsRes.rows.map((r: any) => ({
      id: String(r.id),
      docTitle: String(r.doc_title),
      templateId: String(r.template_id),
      updatedAt: toIso(r.updated_at),
    })),
    letters: lettersRes.rows.map((r: any) => ({
      id: String(r.id),
      docTitle: String(r.doc_title),
      layoutStyle: String(r.layout_style),
      updatedAt: toIso(r.updated_at),
    })),
    onlineCvs: onlineRes.rows.map((r: any) => ({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      isPublic: Boolean(r.is_public),
      showContact: Boolean(r.show_contact),
      allowPdfDownload: Boolean(r.allow_pdf_download),
      viewsCount: Number(r.views_count || 0),
      updatedAt: toIso(r.updated_at),
    })),
    transactions: txRes.rows.map((r: any) => ({
      id: String(r.id),
      type: r.type,
      amount: Number(r.amount),
      label: String(r.label),
      balanceAfter: Number(r.balance_after),
      createdAt: toIso(r.created_at),
    })),
    payments: payRes.rows.map(mapAdminPaymentRow),
    applications: appsRes.rows.map((r: any) => ({
      id: String(r.id),
      company: String(r.company),
      role: String(r.role),
      location: r.location ?? undefined,
      salary: r.salary ?? undefined,
      cvId: String(r.cv_id),
      status: r.status,
      appliedAt: String(r.applied_at),
      jobUrl: r.job_url ?? undefined,
      notes: r.notes ?? undefined,
    })),
    aiUsage: aiRes.rows.map((r: any) => ({
      id: String(r.id),
      actionType: String(r.action_type),
      studio: String(r.studio),
      creditsSpent: Number(r.credits_spent || 0),
      label: String(r.label),
      createdAt: toIso(r.created_at),
    })),
  };
}

export async function createAdminUserDb(
  pool: Pool,
  actorId: string,
  params: {
    email: string;
    fullName: string;
    passwordHash: string;
    role: 'utilisateur' | 'administrateur';
    initialCredits: number;
  }
): Promise<AdminUserRow> {
  await ensureAdminSchemaDb(pool);
  const email = params.email.trim().toLowerCase();
  const existing = await pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [email]);
  if (existing.rows[0]) {
    throw new AdminGuardError('Un compte existe déjà avec cette adresse e-mail.', 409);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const newId = crypto.randomUUID();
    const baseUsername = email.split('@')[0].replace(/[^a-z0-9_.-]/gi, '').slice(0, 24) || 'user';
    const username = `${baseUsername}-${crypto.randomBytes(2).toString('hex')}`;
    await client.query(
      `INSERT INTO users (id, email, username, full_name, password_hash, email_verified, role, is_suspended, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, true, $6, false, now(), now())`,
      [newId, email, username, params.fullName.trim(), params.passwordHash, params.role]
    );
    const credits = Math.max(0, Math.min(100000, Math.floor(params.initialCredits || 0)));
    if (credits > 0) {
      await client.query(
        `INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after, created_at)
         VALUES ($1, $2, 'credit.signup', $3, 'Crédits initiaux (création admin)', $3, now())`,
        [`tx-adm-${crypto.randomUUID().slice(0, 12)}`, newId, credits]
      );
    }
    await client.query('COMMIT');

    await logAdminAuditDb(pool, {
      adminUserId: actorId,
      action: 'user.create',
      targetType: 'user',
      targetId: newId,
      details: { email, role: params.role, initialCredits: credits },
    });

    const loaded = await pool.query(`${ADMIN_USER_SELECT_SQL} WHERE u.id = $1 LIMIT 1`, [newId]);
    return mapAdminUserRow(loaded.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function updateAdminUserDb(
  pool: Pool,
  actorId: string,
  targetUserId: string,
  patch: {
    fullName?: string;
    role?: 'utilisateur' | 'administrateur';
    isSuspended?: boolean;
    emailVerified?: boolean;
    newPasswordHash?: string;
  }
): Promise<AdminUserRow | null> {
  await ensureAdminSchemaDb(pool);
  const check = validateAdminSelfAction({
    actorId,
    targetUserId,
    nextRole: patch.role,
    nextSuspended: patch.isSuspended,
  });
  if (!check.ok) {
    throw new AdminGuardError(check.error, 400);
  }

  const sets: string[] = [];
  const params: unknown[] = [targetUserId];
  const auditDetails: Record<string, unknown> = {};

  if (typeof patch.fullName === 'string' && patch.fullName.trim().length >= 2) {
    params.push(patch.fullName.trim());
    sets.push(`full_name = $${params.length}`);
    auditDetails.fullName = patch.fullName.trim();
  }
  if (patch.role && isValidAdminRole(patch.role)) {
    params.push(patch.role);
    sets.push(`role = $${params.length}`);
    auditDetails.role = patch.role;
  }
  if (typeof patch.isSuspended === 'boolean') {
    params.push(patch.isSuspended);
    sets.push(`is_suspended = $${params.length}`);
    auditDetails.isSuspended = patch.isSuspended;
  }
  if (typeof patch.emailVerified === 'boolean') {
    params.push(patch.emailVerified);
    sets.push(`email_verified = $${params.length}`);
    auditDetails.emailVerified = patch.emailVerified;
  }
  if (typeof patch.newPasswordHash === 'string' && patch.newPasswordHash.length > 10) {
    params.push(patch.newPasswordHash);
    sets.push(`password_hash = $${params.length}`);
    auditDetails.passwordReset = true;
  }

  if (sets.length === 0) {
    const existing = await pool.query(`${ADMIN_USER_SELECT_SQL} WHERE u.id = $1 LIMIT 1`, [targetUserId]);
    return existing.rows[0] ? mapAdminUserRow(existing.rows[0]) : null;
  }

  sets.push(`updated_at = now()`);
  const updateRes = await pool.query(
    `UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING id`,
    params
  );
  if (!updateRes.rows[0]) return null;

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: patch.newPasswordHash ? 'user.reset_password' : 'user.update',
    targetType: 'user',
    targetId: targetUserId,
    details: auditDetails,
  });

  const loaded = await pool.query(`${ADMIN_USER_SELECT_SQL} WHERE u.id = $1 LIMIT 1`, [targetUserId]);
  return loaded.rows[0] ? mapAdminUserRow(loaded.rows[0]) : null;
}

export async function adjustUserCreditsAdminDb(
  pool: Pool,
  actorId: string,
  targetUserId: string,
  rawAmount: unknown,
  label: string
): Promise<{ user: AdminUserRow; balanceAfter: number; transactionId: string }> {
  await ensureAdminSchemaDb(pool);
  const parsed = parseCreditAdjustment(rawAmount);
  if (!parsed.ok) {
    throw new AdminGuardError(parsed.error, 400);
  }
  const cleanLabel = label.trim().slice(0, 140) || 'Ajustement administrateur';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const userExists = await client.query(`SELECT id, email FROM users WHERE id = $1 FOR UPDATE`, [targetUserId]);
    if (!userExists.rows[0]) {
      throw new AdminGuardError('Utilisateur introuvable.', 404);
    }
    const balRes = await client.query(
      `SELECT balance_after FROM credit_transactions WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1`,
      [targetUserId]
    );
    const currentBalance = Number(balRes.rows[0]?.balance_after || 0);
    const nextBalance = Math.max(0, currentBalance + parsed.amount);
    const actualDelta = nextBalance - currentBalance;
    const txId = `tx-adm-${crypto.randomUUID().slice(0, 14)}`;
    const txType = actualDelta >= 0 ? 'credit.refund' : 'credit.spend';

    await client.query(
      `INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, now())`,
      [txId, targetUserId, txType, actualDelta, cleanLabel, nextBalance]
    );
    await client.query('COMMIT');

    await logAdminAuditDb(pool, {
      adminUserId: actorId,
      action: 'user.credits_adjust',
      targetType: 'user',
      targetId: targetUserId,
      details: { amount: actualDelta, requestedAmount: parsed.amount, balanceAfter: nextBalance, label: cleanLabel },
    });

    const loaded = await pool.query(`${ADMIN_USER_SELECT_SQL} WHERE u.id = $1 LIMIT 1`, [targetUserId]);
    return {
      user: mapAdminUserRow(loaded.rows[0]),
      balanceAfter: nextBalance,
      transactionId: txId,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteAdminUserDb(
  pool: Pool,
  actorId: string,
  targetUserId: string
): Promise<boolean> {
  await ensureAdminSchemaDb(pool);
  const check = validateAdminSelfAction({ actorId, targetUserId, isDelete: true });
  if (!check.ok) {
    throw new AdminGuardError(check.error, 400);
  }
  const res = await pool.query(`DELETE FROM users WHERE id = $1 RETURNING email`, [targetUserId]);
  if (!res.rows[0]) return false;

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'user.delete',
    targetType: 'user',
    targetId: targetUserId,
    details: { email: String(res.rows[0].email || '') },
  });
  return true;
}

export async function listAdminOnlineCvsDb(
  pool: Pool,
  search?: string,
  limit = 100
): Promise<AdminOnlineCvRow[]> {
  await ensureAdminSchemaDb(pool);
  const params: unknown[] = [];
  let where = '';
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    where = `WHERE LOWER(o.slug) LIKE $1 OR LOWER(o.title) LIKE $1 OR LOWER(u.email) LIKE $1 OR LOWER(u.full_name) LIKE $1`;
  }
  params.push(Math.max(1, Math.min(250, Math.floor(limit))));
  const res = await pool.query(
    `SELECT
       o.id, o.cv_id, o.user_id, u.full_name AS owner_name, u.email AS owner_email,
       o.slug, o.title, o.is_public, o.show_contact, o.allow_pdf_download,
       o.views_count, o.last_viewed_at, o.published_at, o.updated_at,
       COALESCE((SELECT COUNT(*)::int FROM online_cv_messages m WHERE m.online_cv_id = o.id), 0) AS messages_count
     FROM online_cvs o
     JOIN users u ON u.id = o.user_id
     ${where}
     ORDER BY o.updated_at DESC
     LIMIT $${params.length}`,
    params
  );
  return res.rows.map((r: any) => ({
    id: String(r.id),
    cvId: String(r.cv_id),
    userId: String(r.user_id),
    ownerName: String(r.owner_name || ''),
    ownerEmail: String(r.owner_email || ''),
    slug: String(r.slug),
    title: String(r.title),
    isPublic: Boolean(r.is_public),
    showContact: Boolean(r.show_contact),
    allowPdfDownload: Boolean(r.allow_pdf_download),
    viewsCount: Number(r.views_count || 0),
    messagesCount: Number(r.messages_count || 0),
    lastViewedAt: toIsoOrNull(r.last_viewed_at),
    publishedAt: toIso(r.published_at),
    updatedAt: toIso(r.updated_at),
  }));
}

export async function updateAdminOnlineCvDb(
  pool: Pool,
  actorId: string,
  onlineCvId: string,
  patch: { isPublic?: boolean; showContact?: boolean; allowPdfDownload?: boolean }
): Promise<boolean> {
  await ensureAdminSchemaDb(pool);
  const sets: string[] = [];
  const params: unknown[] = [onlineCvId];
  const details: Record<string, unknown> = {};
  if (typeof patch.isPublic === 'boolean') {
    params.push(patch.isPublic);
    sets.push(`is_public = $${params.length}`);
    details.isPublic = patch.isPublic;
  }
  if (typeof patch.showContact === 'boolean') {
    params.push(patch.showContact);
    sets.push(`show_contact = $${params.length}`);
    details.showContact = patch.showContact;
  }
  if (typeof patch.allowPdfDownload === 'boolean') {
    params.push(patch.allowPdfDownload);
    sets.push(`allow_pdf_download = $${params.length}`);
    details.allowPdfDownload = patch.allowPdfDownload;
  }
  if (sets.length === 0) return true;
  sets.push(`updated_at = now()`);
  const res = await pool.query(
    `UPDATE online_cvs SET ${sets.join(', ')} WHERE id = $1 RETURNING slug`,
    params
  );
  if (!res.rows[0]) return false;
  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'online_cv.update',
    targetType: 'online_cv',
    targetId: onlineCvId,
    details: { slug: String(res.rows[0].slug), ...details },
  });
  return true;
}

export async function deleteAdminOnlineCvDb(
  pool: Pool,
  actorId: string,
  onlineCvId: string
): Promise<boolean> {
  await ensureAdminSchemaDb(pool);
  const res = await pool.query(`DELETE FROM online_cvs WHERE id = $1 RETURNING slug`, [onlineCvId]);
  if (!res.rows[0]) return false;
  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'online_cv.delete',
    targetType: 'online_cv',
    targetId: onlineCvId,
    details: { slug: String(res.rows[0].slug) },
  });
  return true;
}

function mapAdminPaymentRow(r: any): AdminPaymentRow {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    userName: String(r.user_name || ''),
    userEmail: String(r.user_email || ''),
    fedapayTxId: String(r.fedapay_tx_id),
    packId: String(r.pack_id),
    credits: Number(r.credits || 0),
    amountXof: Number(r.amount_xof || 0),
    currency: String(r.currency || 'XOF'),
    status: String(r.status || 'pending'),
    paymentMode: r.payment_mode ? String(r.payment_mode) : null,
    creditedTxId: r.credited_tx_id ? String(r.credited_tx_id) : null,
    failureReason: r.failure_reason ? String(r.failure_reason) : null,
    paidAt: toIsoOrNull(r.paid_at),
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

export async function listAdminPaymentsDb(
  pool: Pool,
  options: { status?: string; search?: string; limit?: number } = {}
): Promise<AdminPaymentRow[]> {
  await ensureAdminSchemaDb(pool);
  const where: string[] = [];
  const params: unknown[] = [];
  if (options.status && options.status !== 'all') {
    params.push(options.status);
    where.push(`fp.status = $${params.length}`);
  }
  if (options.search && options.search.trim()) {
    params.push(`%${options.search.trim().toLowerCase()}%`);
    const idx = params.length;
    where.push(
      `(LOWER(fp.fedapay_tx_id) LIKE $${idx} OR LOWER(u.email) LIKE $${idx} OR LOWER(u.full_name) LIKE $${idx} OR LOWER(fp.pack_id) LIKE $${idx})`
    );
  }
  params.push(Math.max(1, Math.min(250, Math.floor(options.limit || 120))));
  const res = await pool.query(
    `SELECT fp.*, u.full_name AS user_name, u.email AS user_email
     FROM fedapay_payments fp
     JOIN users u ON u.id = fp.user_id
     ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY fp.created_at DESC
     LIMIT $${params.length}`,
    params
  );
  return res.rows.map(mapAdminPaymentRow);
}

export async function listAdminMessagesDb(
  pool: Pool,
  options: { unreadOnly?: boolean; search?: string; limit?: number } = {}
): Promise<AdminMessageRow[]> {
  await ensureAdminSchemaDb(pool);
  const where: string[] = [];
  const params: unknown[] = [];
  if (options.unreadOnly) {
    where.push(`m.is_read = false`);
  }
  if (options.search && options.search.trim()) {
    params.push(`%${options.search.trim().toLowerCase()}%`);
    const idx = params.length;
    where.push(
      `(LOWER(m.sender_name) LIKE $${idx} OR LOWER(m.sender_email) LIKE $${idx} OR LOWER(COALESCE(m.company,'')) LIKE $${idx} OR LOWER(o.slug) LIKE $${idx} OR LOWER(m.message) LIKE $${idx})`
    );
  }
  params.push(Math.max(1, Math.min(250, Math.floor(options.limit || 120))));
  const res = await pool.query(
    `SELECT
       m.id, m.online_cv_id, o.slug AS online_cv_slug,
       m.user_id AS owner_id, u.full_name AS owner_name, u.email AS owner_email,
       m.sender_name, m.sender_email, m.company, m.subject, m.message,
       m.is_read, m.source, m.created_at
     FROM online_cv_messages m
     JOIN online_cvs o ON o.id = m.online_cv_id
     JOIN users u ON u.id = m.user_id
     ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY m.created_at DESC
     LIMIT $${params.length}`,
    params
  );
  return res.rows.map((r: any) => ({
    id: String(r.id),
    onlineCvId: String(r.online_cv_id),
    onlineCvSlug: String(r.online_cv_slug),
    ownerId: String(r.owner_id),
    ownerName: String(r.owner_name || ''),
    ownerEmail: String(r.owner_email || ''),
    senderName: String(r.sender_name),
    senderEmail: String(r.sender_email),
    company: r.company ? String(r.company) : null,
    subject: r.subject ? String(r.subject) : null,
    message: String(r.message),
    isRead: Boolean(r.is_read),
    source: String(r.source || 'web'),
    createdAt: toIso(r.created_at),
  }));
}

export async function updateAdminMessageReadDb(
  pool: Pool,
  actorId: string,
  messageId: string,
  isRead: boolean
): Promise<boolean> {
  const res = await pool.query(
    `UPDATE online_cv_messages SET is_read = $2 WHERE id = $1 RETURNING id`,
    [messageId, isRead]
  );
  if (!res.rows[0]) return false;
  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: isRead ? 'message.mark_read' : 'message.mark_unread',
    targetType: 'message',
    targetId: messageId,
  });
  return true;
}

export async function deleteAdminMessageDb(
  pool: Pool,
  actorId: string,
  messageId: string
): Promise<boolean> {
  const res = await pool.query(`DELETE FROM online_cv_messages WHERE id = $1 RETURNING sender_email`, [
    messageId,
  ]);
  if (!res.rows[0]) return false;
  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'message.delete',
    targetType: 'message',
    targetId: messageId,
    details: { senderEmail: String(res.rows[0].sender_email || '') },
  });
  return true;
}

export async function listAdminAuditLogsDb(pool: Pool, limit = 100): Promise<AdminAuditLogRow[]> {
  await ensureAdminSchemaDb(pool);
  const res = await pool.query(
    `SELECT
       a.id, a.admin_user_id, a.action, a.target_type, a.target_id, a.details, a.created_at,
       COALESCE(u.full_name, 'Système') AS admin_name,
       COALESCE(u.email, '') AS admin_email
     FROM admin_audit_logs a
     LEFT JOIN users u ON u.id = a.admin_user_id
     ORDER BY a.created_at DESC
     LIMIT $1`,
    [Math.max(1, Math.min(300, Math.floor(limit)))]
  );
  return res.rows.map((r: any) => ({
    id: String(r.id),
    adminUserId: r.admin_user_id ? String(r.admin_user_id) : null,
    adminName: String(r.admin_name || 'Système'),
    adminEmail: String(r.admin_email || ''),
    action: String(r.action),
    targetType: String(r.target_type),
    targetId: r.target_id ? String(r.target_id) : null,
    details: (r.details && typeof r.details === 'object' ? sanitizeForExport(r.details) : {}) as Record<
      string,
      unknown
    >,
    createdAt: toIso(r.created_at),
  }));
}

export async function listAdminAiUsageDb(pool: Pool, limit = 80): Promise<AdminAiUsageRow[]> {
  const res = await pool.query(
    `SELECT l.id, l.user_id, u.full_name AS user_name, u.email AS user_email,
            l.action_type, l.studio, l.credits_spent, l.label, l.cv_id, l.created_at
     FROM ai_usage_logs l
     JOIN users u ON u.id = l.user_id
     ORDER BY l.created_at DESC
     LIMIT $1`,
    [Math.max(1, Math.min(200, Math.floor(limit)))]
  );
  return res.rows.map((r: any) => ({
    id: String(r.id),
    userId: String(r.user_id),
    userName: String(r.user_name || ''),
    userEmail: String(r.user_email || ''),
    actionType: String(r.action_type),
    studio: String(r.studio || 'Studio'),
    creditsSpent: Number(r.credits_spent || 0),
    label: String(r.label || ''),
    cvId: r.cv_id ? String(r.cv_id) : null,
    createdAt: toIso(r.created_at),
  }));
}

export async function exportAdminSnapshotDb(
  pool: Pool,
  platformStatus: AdminPlatformStatus
): Promise<Record<string, unknown>> {
  const [overview, users, onlineCvs, payments, messages, auditLogs, aiUsage] = await Promise.all([
    getAdminOverviewDb(pool, platformStatus),
    listAdminUsersDb(pool, { limit: 500 }),
    listAdminOnlineCvsDb(pool, undefined, 500).catch(() => []),
    listAdminPaymentsDb(pool, { limit: 500 }).catch(() => []),
    listAdminMessagesDb(pool, { limit: 500 }).catch(() => []),
    listAdminAuditLogsDb(pool, 300).catch(() => []),
    listAdminAiUsageDb(pool, 200).catch(() => []),
  ]);

  return sanitizeForExport({
    exportedAt: new Date().toISOString(),
    overview: overview.stats,
    platformStatus,
    users,
    onlineCvs,
    payments,
    messages,
    auditLogs,
    aiUsage,
  });
}

export async function getPublicTemplatePricesDb(pool: Pool): Promise<Record<string, number>> {
  await ensureAdminSchemaDb(pool);
  try {
    const res = await pool.query(`SELECT template_id, price_credits FROM cv_template_prices`);
    const out: Record<string, number> = {};
    for (const row of res.rows) {
      const id = String(row.template_id || '').trim();
      const val = Math.max(0, Math.floor(Number(row.price_credits) || 0));
      if (id) out[id] = val;
    }
    return out;
  } catch {
    return {};
  }
}

export async function listAdminTemplatePricesDb(
  pool: Pool
): Promise<Record<string, { priceCredits: number; updatedAt: string | null }>> {
  await ensureAdminSchemaDb(pool);
  const res = await pool.query(`SELECT template_id, price_credits, updated_at FROM cv_template_prices`);
  const out: Record<string, { priceCredits: number; updatedAt: string | null }> = {};
  for (const row of res.rows) {
    const id = String(row.template_id || '').trim();
    if (!id) continue;
    out[id] = {
      priceCredits: Math.max(0, Math.floor(Number(row.price_credits) || 0)),
      updatedAt: toIsoOrNull(row.updated_at),
    };
  }
  return out;
}

export async function upsertAdminTemplatePricesDb(
  pool: Pool,
  actorId: string,
  items: Array<{ templateId: string; priceCredits: number }>
): Promise<Record<string, { priceCredits: number; updatedAt: string | null }>> {
  await ensureAdminSchemaDb(pool);
  const validItems = items
    .map((item) => ({
      templateId: String(item.templateId || '').trim().slice(0, 80),
      priceCredits: Number(item.priceCredits),
    }))
    .filter((item) => item.templateId.length > 0 && /^[a-z0-9-]+$/i.test(item.templateId));

  if (validItems.length === 0) {
    throw new AdminGuardError('Aucun modèle valide fourni.', 400);
  }
  for (const item of validItems) {
    if (!Number.isInteger(item.priceCredits) || item.priceCredits < 0 || item.priceCredits > 100000) {
      throw new AdminGuardError(
        `Tarif invalide pour "${item.templateId}" (entier entre 0 et 100 000 crédits).`,
        400
      );
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const item of validItems) {
      await client.query(
        `INSERT INTO cv_template_prices (template_id, price_credits, updated_by, updated_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (template_id) DO UPDATE SET
           price_credits = EXCLUDED.price_credits,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()`,
        [item.templateId, item.priceCredits, actorId]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: validItems.length === 1 ? 'template.price_update' : 'template.prices_bulk_update',
    targetType: 'template_price',
    targetId: validItems.length === 1 ? validItems[0].templateId : `bulk:${validItems.length}`,
    details:
      validItems.length === 1
        ? { templateId: validItems[0].templateId, priceCredits: validItems[0].priceCredits }
        : { count: validItems.length, items: validItems.slice(0, 30) },
  });

  return listAdminTemplatePricesDb(pool);
}

export async function listUserUnlockedTemplatesDb(pool: Pool, userId: string): Promise<string[]> {
  await ensureAdminSchemaDb(pool);
  try {
    const res = await pool.query(
      `SELECT template_id FROM user_unlocked_templates WHERE user_id = $1 ORDER BY unlocked_at DESC`,
      [userId]
    );
    return res.rows.map((r) => String(r.template_id));
  } catch {
    return [];
  }
}

export async function unlockTemplateForUserDb(
  pool: Pool,
  userId: string,
  templateId: string,
  templateLabel?: string
): Promise<{
  alreadyUnlocked: boolean;
  priceCredits: number;
  balanceAfter: number;
  transactionId: string | null;
  unlockedTemplateIds: string[];
}> {
  await ensureAdminSchemaDb(pool);
  const cleanId = String(templateId || '').trim().slice(0, 80);
  if (!cleanId || !/^[a-z0-9-]+$/i.test(cleanId)) {
    throw new AdminGuardError('Identifiant de modèle invalide.', 400);
  }

  let priceCredits = 100;
  try {
    const priceRes = await pool.query(
      `SELECT price_credits FROM cv_template_prices WHERE template_id = $1 LIMIT 1`,
      [cleanId]
    );
    const rawPrice = Math.floor(Number(priceRes.rows[0]?.price_credits || 0));
    if (rawPrice > 0) priceCredits = rawPrice;
  } catch (err) {
    console.warn('Template price lookup fallback (100 credits):', err instanceof Error ? err.message : err);
  }

  let includedByActivePass = false;
  try {
    const passRes = await pool.query(
      `SELECT us.plan_key, sp.included_template_ids
       FROM user_subscriptions us
       LEFT JOIN subscription_plans sp ON sp.plan_key = us.plan_key
       WHERE us.user_id = $1
         AND us.status = 'active'
         AND us.expires_at > now()`,
      [userId]
    );
    for (const row of passRes.rows) {
      const pk = String(row.plan_key || '');
      const rawTpls = parseJsonArraySafe(row.included_template_ids);
      const ids = resolveSubscriptionTemplateIds({
        planKey: pk,
        includedTemplateIds: rawTpls,
      });
      if (ids.includes(cleanId)) {
        includedByActivePass = true;
        break;
      }
    }
  } catch (err) {
    console.warn('Template unlock pass check skipped:', err instanceof Error ? err.message : err);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const userRes = await client.query(`SELECT id, role FROM users WHERE id = $1 FOR UPDATE`, [userId]);
    const userRow = userRes.rows[0];
    if (!userRow) {
      throw new AdminGuardError('Utilisateur introuvable.', 404);
    }

    const balRes = await client.query(
      `SELECT COALESCE(SUM(amount), 0)::int AS total FROM credit_transactions WHERE user_id = $1`,
      [userId]
    );
    const currentBalance = Number(balRes.rows[0]?.total || 0);

    let alreadyOwned = false;
    await client.query('SAVEPOINT sp_tpl_check');
    try {
      const existingRes = await client.query(
        `SELECT template_id FROM user_unlocked_templates WHERE user_id = $1 AND template_id = $2 LIMIT 1`,
        [userId, cleanId]
      );
      alreadyOwned = Boolean(existingRes.rows[0]);
      await client.query('RELEASE SAVEPOINT sp_tpl_check');
    } catch (checkErr: any) {
      await client.query('ROLLBACK TO SAVEPOINT sp_tpl_check');
      await client.query('RELEASE SAVEPOINT sp_tpl_check');
      const code = String(checkErr?.code || '');
      if (code !== '42P01' && code !== '42501') {
        throw checkErr;
      }
      console.warn(`user_unlocked_templates check skipped (${code}):`, checkErr?.message || checkErr);
    }

    const isAdmin = userRow.role === 'administrateur';
    if (alreadyOwned || isAdmin || includedByActivePass) {
      await client.query('COMMIT');
      const unlockedTemplateIds = await listUserUnlockedTemplatesDb(pool, userId);
      return {
        alreadyUnlocked: true,
        priceCredits,
        balanceAfter: currentBalance,
        transactionId: null,
        unlockedTemplateIds,
      };
    }

    if (currentBalance < priceCredits) {
      throw new AdminGuardError(
        `Solde insuffisant : ${priceCredits} crédit${priceCredits > 1 ? 's' : ''} requis, solde actuel ${currentBalance} crédit${currentBalance > 1 ? 's' : ''}.`,
        402
      );
    }

    const nextBalance = currentBalance - priceCredits;
    const txId = `tx-tpl-${crypto.randomUUID().slice(0, 14)}`;
    const txLabel = `Déblocage modèle CV : ${templateLabel || cleanId} (${priceCredits} crédit${priceCredits > 1 ? 's' : ''})`.slice(0, 140);

    await client.query(
      `INSERT INTO credit_transactions (id, user_id, type, amount, label, balance_after, created_at)
       VALUES ($1, $2, 'credit.spend', $3, $4, $5, now())`,
      [txId, userId, -priceCredits, txLabel, nextBalance]
    );
    try {
      await client.query(
        `INSERT INTO user_unlocked_templates (user_id, template_id, price_credits, transaction_id, unlocked_at)
         VALUES ($1, $2, $3, $4, now())
         ON CONFLICT (user_id, template_id) DO NOTHING`,
        [userId, cleanId, priceCredits, txId]
      );
    } catch (insErr: any) {
      const code = String(insErr?.code || '');
      if (code === '42P01' || code === '42501') {
        throw new AdminGuardError(
          'Table de déblocage des modèles absente ou sans droits. Exécutez database/migrations/cv_template_prices.sql sur PostgreSQL.',
          503
        );
      }
      throw insErr;
    }
    await client.query('COMMIT');

    const unlockedTemplateIds = await listUserUnlockedTemplatesDb(pool, userId);
    return {
      alreadyUnlocked: false,
      priceCredits,
      balanceAfter: nextBalance,
      transactionId: txId,
      unlockedTemplateIds,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getPublicAiActionCostsDb(pool: Pool): Promise<AiActionCostMap> {
  await ensureAdminSchemaDb(pool);
  try {
    const res = await pool.query(`SELECT action_key, price_credits FROM ai_action_prices`);
    const raw: Record<string, number> = {};
    for (const row of res.rows) {
      const key = String(row.action_key || '').trim();
      if (isValidAiActionKey(key)) {
        raw[key] = Math.max(0, Math.floor(Number(row.price_credits) || 0));
      }
    }
    return mergeAiActionCosts(raw);
  } catch {
    return { ...DEFAULT_AI_ACTION_COSTS };
  }
}

export async function listAdminAiActionCostsDb(
  pool: Pool
): Promise<Record<AiActionKey, { priceCredits: number; updatedAt: string | null }>> {
  await ensureAdminSchemaDb(pool);
  const out = {} as Record<AiActionKey, { priceCredits: number; updatedAt: string | null }>;
  for (const key of AI_ACTION_KEYS) {
    out[key] = { priceCredits: DEFAULT_AI_ACTION_COSTS[key], updatedAt: null };
  }
  try {
    const res = await pool.query(`SELECT action_key, price_credits, updated_at FROM ai_action_prices`);
    for (const row of res.rows) {
      const key = String(row.action_key || '').trim();
      if (!isValidAiActionKey(key)) continue;
      out[key] = {
        priceCredits: Math.max(0, Math.floor(Number(row.price_credits) || 0)),
        updatedAt: toIsoOrNull(row.updated_at),
      };
    }
  } catch {
    // Fallback cleanly to defaults if table is not created yet
  }
  return out;
}

export async function upsertAdminAiActionCostsDb(
  pool: Pool,
  actorId: string,
  items: Array<{ actionKey: string; priceCredits: number }>
): Promise<Record<AiActionKey, { priceCredits: number; updatedAt: string | null }>> {
  await ensureAdminSchemaDb(pool);
  const validItems: Array<{ actionKey: AiActionKey; priceCredits: number }> = [];
  for (const item of items) {
    const rawKey = String(item?.actionKey || '').trim();
    if (!isValidAiActionKey(rawKey)) continue;
    const price = Number(item?.priceCredits);
    if (!Number.isInteger(price) || price < 0 || price > 100000) {
      throw new AdminGuardError(
        `Tarif invalide pour "${rawKey}" (entier entre 0 et 100 000 crédits).`,
        400
      );
    }
    validItems.push({ actionKey: rawKey, priceCredits: price });
  }

  if (validItems.length === 0) {
    throw new AdminGuardError('Aucune fonctionnalité IA valide fournie.', 400);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const item of validItems) {
      await client.query(
        `INSERT INTO ai_action_prices (action_key, price_credits, updated_by, updated_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (action_key) DO UPDATE SET
           price_credits = EXCLUDED.price_credits,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()`,
        [item.actionKey, item.priceCredits, actorId]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: validItems.length === 1 ? 'ai_cost.update' : 'ai_cost.bulk_update',
    targetType: 'ai_action_price',
    targetId: validItems.length === 1 ? validItems[0].actionKey : `bulk:${validItems.length}`,
    details:
      validItems.length === 1
        ? { actionKey: validItems[0].actionKey, priceCredits: validItems[0].priceCredits }
        : { count: validItems.length, items: validItems },
  });

  return listAdminAiActionCostsDb(pool);
}

export interface AdminUserSubscriptionRow extends UserSubscriptionRecord {
  userEmail: string;
  userName: string;
}

function parseJsonArraySafe(raw: unknown): string[] | null {
  if (raw === null || raw === undefined) return null;
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string');
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : null;
    } catch {
      return null;
    }
  }
  return null;
}

function mapSubscriptionPlanRow(row: Record<string, any>): SubscriptionPlan {
  const rawFeatures = parseJsonArraySafe(row.features);
  const rawTemplates = parseJsonArraySafe(row.included_template_ids);
  const planKey = String(row.plan_key || '') as SubscriptionPlanKey;
  const fallback = DEFAULT_SUBSCRIPTION_PLANS.find((d) => d.planKey === planKey);
  return {
    planKey,
    name: String(row.name || ''),
    description: String(row.description || ''),
    priceXof: Math.max(0, Math.floor(Number(row.price_xof) || 0)),
    durationDays: Math.max(1, Math.floor(Number(row.duration_days) || 30)),
    includesAi: Boolean(row.includes_ai),
    includesOnlineCv: Boolean(row.includes_online_cv),
    isActive: row.is_active !== false,
    features:
      rawFeatures !== null
        ? sanitizeSubscriptionFeatures(rawFeatures)
        : fallback
          ? [...fallback.features]
          : [],
    includedTemplateIds:
      rawTemplates !== null
        ? sanitizeTemplateIds(rawTemplates)
        : fallback
          ? [...fallback.includedTemplateIds]
          : [],
    badge: typeof row.badge === 'string' ? row.badge.trim().slice(0, 40) : (fallback?.badge ?? ''),
    isHighlighted:
      row.is_highlighted !== undefined && row.is_highlighted !== null
        ? Boolean(row.is_highlighted)
        : (fallback?.isHighlighted ?? false),
    sortOrder:
      row.sort_order !== undefined && row.sort_order !== null && Number.isFinite(Number(row.sort_order))
        ? Math.max(0, Math.min(9999, Math.floor(Number(row.sort_order))))
        : (fallback?.sortOrder ?? 100),
    updatedAt: toIsoOrNull(row.updated_at),
  };
}

function mapUserSubscriptionRow(row: Record<string, any>): UserSubscriptionRecord {
  const statusRaw = String(row.status || 'active');
  const status: SubscriptionStatus =
    statusRaw === 'revoked' ? 'revoked' : statusRaw === 'expired' ? 'expired' : 'active';
  const rawTemplates = parseJsonArraySafe(row.included_template_ids);
  return {
    id: String(row.id),
    userId: String(row.user_id),
    planKey: String(row.plan_key) as SubscriptionPlanKey,
    planName: typeof row.plan_name === 'string' ? row.plan_name : undefined,
    status,
    priceXof: Math.max(0, Math.floor(Number(row.price_xof) || 0)),
    startsAt: toIsoOrNull(row.starts_at) || new Date().toISOString(),
    expiresAt: toIsoOrNull(row.expires_at) || new Date().toISOString(),
    includesAi: Boolean(row.includes_ai),
    includesOnlineCv: Boolean(row.includes_online_cv),
    includedTemplateIds: rawTemplates !== null ? sanitizeTemplateIds(rawTemplates) : null,
    fedapayTxId: row.fedapay_tx_id ? String(row.fedapay_tx_id) : null,
    grantedBy: row.granted_by ? String(row.granted_by) : null,
    createdAt: toIsoOrNull(row.created_at),
    updatedAt: toIsoOrNull(row.updated_at),
  };
}

export async function getPublicSubscriptionPlansDb(pool: Pool): Promise<SubscriptionPlan[]> {
  await ensureAdminSchemaDb(pool);
  try {
    const res = await pool.query(
      `SELECT plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
              features, included_template_ids, badge, is_highlighted, sort_order, updated_at
       FROM subscription_plans
       ORDER BY sort_order ASC, name ASC`
    );
    const rows = res.rows
      .filter((r) => isValidSubscriptionPlanKey(String(r.plan_key || '')))
      .map(mapSubscriptionPlanRow);
    return mergeSubscriptionPlans(rows);
  } catch {
    return DEFAULT_SUBSCRIPTION_PLANS.map((p) => ({
      ...p,
      features: [...p.features],
      includedTemplateIds: [...p.includedTemplateIds],
    }));
  }
}

export async function listAdminSubscriptionPlansDb(pool: Pool): Promise<SubscriptionPlan[]> {
  return getPublicSubscriptionPlansDb(pool);
}

export async function getSubscriptionPlanByKeyDb(
  pool: Pool,
  planKey: SubscriptionPlanKey
): Promise<SubscriptionPlan | null> {
  const plans = await getPublicSubscriptionPlansDb(pool);
  return plans.find((p) => p.planKey === planKey) ?? null;
}

export async function listUserSubscriptionsDb(
  pool: Pool,
  userId: string
): Promise<UserSubscriptionRecord[]> {
  await ensureAdminSchemaDb(pool);
  try {
    const res = await pool.query(
      `SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
              us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
              sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
       FROM user_subscriptions us
       JOIN subscription_plans sp ON sp.plan_key = us.plan_key
       WHERE us.user_id = $1
       ORDER BY us.expires_at DESC, us.created_at DESC
       LIMIT 50`,
      [userId]
    );
    return res.rows.map(mapUserSubscriptionRow);
  } catch {
    return [];
  }
}

export async function getUserActiveEntitlementsDb(
  pool: Pool,
  userId: string
): Promise<SubscriptionEntitlements> {
  const subs = await listUserSubscriptionsDb(pool, userId);
  return computeSubscriptionEntitlements(subs);
}

export async function activateOrExtendSubscriptionDb(
  pool: Pool,
  params: {
    userId: string;
    planKey: SubscriptionPlanKey;
    priceXof: number;
    durationDays: number;
    fedapayTxId?: string | null;
    grantedBy?: string | null;
  }
): Promise<{
  alreadyActivated: boolean;
  subscription: UserSubscriptionRecord;
  entitlements: SubscriptionEntitlements;
}> {
  await ensureAdminSchemaDb(pool);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (params.fedapayTxId) {
      const existingTx = await client.query(
        `SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
                us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
                sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
         FROM user_subscriptions us
         JOIN subscription_plans sp ON sp.plan_key = us.plan_key
         WHERE us.fedapay_tx_id = $1
         LIMIT 1`,
        [params.fedapayTxId]
      );
      if (existingTx.rows[0]) {
        await client.query('COMMIT');
        const ent = await getUserActiveEntitlementsDb(pool, params.userId);
        return {
          alreadyActivated: true,
          subscription: mapUserSubscriptionRow(existingTx.rows[0]),
          entitlements: ent,
        };
      }
    }

    // Extend from the latest active expiry of the same plan key if still running
    const latestRes = await client.query(
      `SELECT expires_at
       FROM user_subscriptions
       WHERE user_id = $1 AND plan_key = $2 AND status = 'active' AND expires_at > now()
       ORDER BY expires_at DESC
       LIMIT 1`,
      [params.userId, params.planKey]
    );
    const nowMs = Date.now();
    const existingExpMs = latestRes.rows[0]?.expires_at
      ? new Date(latestRes.rows[0].expires_at).getTime()
      : 0;
    const baseMs = Math.max(nowMs, Number.isFinite(existingExpMs) ? existingExpMs : 0);
    const startsAt = new Date(baseMs);
    const safeDays = Math.max(1, Math.min(365, Math.floor(params.durationDays)));
    const expiresAt = new Date(baseMs + safeDays * 24 * 60 * 60 * 1000);
    const id = crypto.randomUUID();

    await client.query(
      `INSERT INTO user_subscriptions (
         id, user_id, plan_key, status, price_xof, starts_at, expires_at, fedapay_tx_id, granted_by, created_at, updated_at
       )
       VALUES ($1, $2, $3, 'active', $4, $5, $6, $7, $8, now(), now())`,
      [
        id,
        params.userId,
        params.planKey,
        Math.max(0, Math.floor(params.priceXof)),
        startsAt.toISOString(),
        expiresAt.toISOString(),
        params.fedapayTxId ?? null,
        params.grantedBy ?? null,
      ]
    );

    const insertedRes = await client.query(
      `SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
              us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
              sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids
       FROM user_subscriptions us
       JOIN subscription_plans sp ON sp.plan_key = us.plan_key
       WHERE us.id = $1
       LIMIT 1`,
      [id]
    );

    await client.query('COMMIT');
    const ent = await getUserActiveEntitlementsDb(pool, params.userId);
    return {
      alreadyActivated: false,
      subscription: mapUserSubscriptionRow(insertedRes.rows[0]),
      entitlements: ent,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function createAdminSubscriptionPlanDb(
  pool: Pool,
  actorId: string,
  input: {
    planKey?: unknown;
    name?: unknown;
    description?: unknown;
    priceXof?: unknown;
    durationDays?: unknown;
    includesAi?: unknown;
    includesOnlineCv?: unknown;
    isActive?: unknown;
    features?: unknown;
    includedTemplateIds?: unknown;
    badge?: unknown;
    isHighlighted?: unknown;
    sortOrder?: unknown;
  }
): Promise<{ plan: SubscriptionPlan; plans: SubscriptionPlan[] }> {
  const rawName = typeof input.name === 'string' ? input.name.trim() : '';
  if (rawName.length < 2 || rawName.length > 80) {
    throw new AdminGuardError('Le nom de la formule doit contenir entre 2 et 80 caractères.', 400);
  }
  const rawKey =
    typeof input.planKey === 'string' && input.planKey.trim()
      ? input.planKey.trim().toLowerCase()
      : slugifyPlanKey(rawName);
  if (!isValidSubscriptionPlanKey(rawKey)) {
    throw new AdminGuardError(
      'Identifiant de formule invalide (lettres minuscules, chiffres et underscore uniquement, 2 à 48 caractères).',
      400
    );
  }
  const validation = validateSubscriptionPlanInput({ ...input, name: rawName });
  if (!validation.ok) {
    throw new AdminGuardError(validation.error, 400);
  }
  await ensureAdminSchemaDb(pool);

  const dup = await pool.query(`SELECT 1 FROM subscription_plans WHERE plan_key = $1 LIMIT 1`, [
    rawKey,
  ]);
  if (dup.rows[0]) {
    throw new AdminGuardError(`Une formule avec l’identifiant « ${rawKey} » existe déjà.`, 409);
  }

  const nextFeatures = validation.value.features ?? [];
  const nextTemplates = validation.value.includedTemplateIds ?? [];
  const nextAi = validation.value.includesAi ?? false;
  const nextOnline = validation.value.includesOnlineCv ?? false;
  const nextBadge = validation.value.badge ?? '';
  const nextHighlighted = validation.value.isHighlighted ?? false;
  const nextSort = validation.value.sortOrder ?? 100;

  await pool.query(
    `INSERT INTO subscription_plans (
       plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
       features, included_template_ids, badge, is_highlighted, sort_order, updated_by, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, $13, $14, now())`,
    [
      rawKey,
      validation.value.name ?? rawName,
      validation.value.description ?? '',
      validation.value.priceXof,
      validation.value.durationDays,
      nextAi,
      nextOnline,
      validation.value.isActive,
      JSON.stringify(nextFeatures),
      JSON.stringify(nextTemplates),
      nextBadge,
      nextHighlighted,
      nextSort,
      actorId,
    ]
  );

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'subscription_plan.create',
    targetType: 'subscription_plan',
    targetId: rawKey,
    details: {
      planKey: rawKey,
      name: validation.value.name ?? rawName,
      priceXof: validation.value.priceXof,
      durationDays: validation.value.durationDays,
      includesAi: nextAi,
      includesOnlineCv: nextOnline,
      featuresCount: nextFeatures.length,
      templatesCount: nextTemplates.length,
      isActive: validation.value.isActive,
    },
  });

  const plans = await listAdminSubscriptionPlansDb(pool);
  const created = plans.find((p) => p.planKey === rawKey) ?? plans[plans.length - 1];
  return { plan: created, plans };
}

export async function upsertAdminSubscriptionPlanDb(
  pool: Pool,
  actorId: string,
  planKey: string,
  input: {
    name?: unknown;
    description?: unknown;
    priceXof?: unknown;
    durationDays?: unknown;
    includesAi?: unknown;
    includesOnlineCv?: unknown;
    isActive?: unknown;
    features?: unknown;
    includedTemplateIds?: unknown;
    badge?: unknown;
    isHighlighted?: unknown;
    sortOrder?: unknown;
  }
): Promise<SubscriptionPlan[]> {
  if (!isValidSubscriptionPlanKey(planKey)) {
    throw new AdminGuardError('Formule d’abonnement inconnue.', 400);
  }
  const validation = validateSubscriptionPlanInput(input);
  if (!validation.ok) {
    throw new AdminGuardError(validation.error, 400);
  }
  await ensureAdminSchemaDb(pool);
  const existing = await getSubscriptionPlanByKeyDb(pool, planKey);
  if (!existing) {
    throw new AdminGuardError('Formule introuvable.', 404);
  }

  const nextName = validation.value.name ?? existing.name;
  const nextDescription =
    validation.value.description !== undefined
      ? validation.value.description
      : existing.description;
  const nextAi =
    validation.value.includesAi !== undefined ? validation.value.includesAi : existing.includesAi;
  const nextOnline =
    validation.value.includesOnlineCv !== undefined
      ? validation.value.includesOnlineCv
      : existing.includesOnlineCv;
  const nextFeatures =
    validation.value.features !== undefined ? validation.value.features : existing.features;
  const nextTemplates =
    validation.value.includedTemplateIds !== undefined
      ? validation.value.includedTemplateIds
      : existing.includedTemplateIds;
  const nextBadge =
    validation.value.badge !== undefined ? validation.value.badge : existing.badge;
  const nextHighlighted =
    validation.value.isHighlighted !== undefined
      ? validation.value.isHighlighted
      : existing.isHighlighted;
  const nextSort =
    validation.value.sortOrder !== undefined ? validation.value.sortOrder : existing.sortOrder;

  await pool.query(
    `INSERT INTO subscription_plans (
       plan_key, name, description, price_xof, duration_days, includes_ai, includes_online_cv, is_active,
       features, included_template_ids, badge, is_highlighted, sort_order, updated_by, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, $13, $14, now())
     ON CONFLICT (plan_key) DO UPDATE SET
       name = EXCLUDED.name,
       description = EXCLUDED.description,
       price_xof = EXCLUDED.price_xof,
       duration_days = EXCLUDED.duration_days,
       includes_ai = EXCLUDED.includes_ai,
       includes_online_cv = EXCLUDED.includes_online_cv,
       is_active = EXCLUDED.is_active,
       features = EXCLUDED.features,
       included_template_ids = EXCLUDED.included_template_ids,
       badge = EXCLUDED.badge,
       is_highlighted = EXCLUDED.is_highlighted,
       sort_order = EXCLUDED.sort_order,
       updated_by = EXCLUDED.updated_by,
       updated_at = now()`,
    [
      planKey,
      nextName,
      nextDescription,
      validation.value.priceXof,
      validation.value.durationDays,
      nextAi,
      nextOnline,
      validation.value.isActive,
      JSON.stringify(nextFeatures),
      JSON.stringify(nextTemplates),
      nextBadge,
      nextHighlighted,
      nextSort,
      actorId,
    ]
  );

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'subscription_plan.update',
    targetType: 'subscription_plan',
    targetId: planKey,
    details: {
      planKey,
      name: nextName,
      priceXof: validation.value.priceXof,
      durationDays: validation.value.durationDays,
      includesAi: nextAi,
      includesOnlineCv: nextOnline,
      featuresCount: nextFeatures.length,
      templatesCount: nextTemplates.length,
      isActive: validation.value.isActive,
      isHighlighted: nextHighlighted,
      sortOrder: nextSort,
    },
  });

  return listAdminSubscriptionPlansDb(pool);
}

export async function deleteAdminSubscriptionPlanDb(
  pool: Pool,
  actorId: string,
  planKey: string
): Promise<SubscriptionPlan[]> {
  if (!isValidSubscriptionPlanKey(planKey)) {
    throw new AdminGuardError('Identifiant de formule invalide.', 400);
  }
  if (isCoreSubscriptionPlanKey(planKey)) {
    throw new AdminGuardError(
      'Les 3 formules principales ne peuvent pas être supprimées : désactivez-les plutôt.',
      400
    );
  }
  await ensureAdminSchemaDb(pool);
  const existing = await pool.query(`SELECT plan_key, name FROM subscription_plans WHERE plan_key = $1 LIMIT 1`, [
    planKey,
  ]);
  if (!existing.rows[0]) {
    throw new AdminGuardError('Formule introuvable.', 404);
  }
  const usage = await pool.query(
    `SELECT COUNT(*)::int AS cnt FROM user_subscriptions WHERE plan_key = $1`,
    [planKey]
  );
  const usageCount = Number(usage.rows[0]?.cnt || 0);
  if (usageCount > 0) {
    throw new AdminGuardError(
      `Impossible de supprimer cette formule car ${usageCount} abonnement(s) utilisateur y sont rattachés. Désactivez-la plutôt.`,
      409
    );
  }

  await pool.query(`DELETE FROM subscription_plans WHERE plan_key = $1`, [planKey]);
  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'subscription_plan.delete',
    targetType: 'subscription_plan',
    targetId: planKey,
    details: { planKey, name: String(existing.rows[0].name || '') },
  });

  return listAdminSubscriptionPlansDb(pool);
}

export async function listAdminUserSubscriptionsDb(
  pool: Pool,
  opts: { q?: string; status?: string; limit?: number } = {}
): Promise<AdminUserSubscriptionRow[]> {
  await ensureAdminSchemaDb(pool);
  const limit = Math.max(1, Math.min(200, Math.floor(opts.limit ?? 100)));
  const where: string[] = [];
  const params: unknown[] = [];

  if (opts.q && opts.q.trim()) {
    params.push(`%${opts.q.trim().toLowerCase()}%`);
    const idx = params.length;
    where.push(
      `(LOWER(u.email) LIKE $${idx} OR LOWER(u.full_name) LIKE $${idx} OR LOWER(us.plan_key) LIKE $${idx})`
    );
  }
  if (opts.status === 'active') {
    where.push(`us.status = 'active' AND us.expires_at > now()`);
  } else if (opts.status === 'expired') {
    where.push(`(us.status = 'expired' OR (us.status = 'active' AND us.expires_at <= now()))`);
  } else if (opts.status === 'revoked') {
    where.push(`us.status = 'revoked'`);
  }

  params.push(limit);
  const limitIdx = params.length;
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  try {
    const res = await pool.query(
      `SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
              us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
              sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv, sp.included_template_ids,
              u.email AS user_email, u.full_name AS user_name
       FROM user_subscriptions us
       JOIN subscription_plans sp ON sp.plan_key = us.plan_key
       JOIN users u ON u.id = us.user_id
       ${whereSql}
       ORDER BY us.created_at DESC
       LIMIT $${limitIdx}`,
      params
    );
    return res.rows.map((r) => ({
      ...mapUserSubscriptionRow(r),
      userEmail: String(r.user_email || ''),
      userName: String(r.user_name || ''),
    }));
  } catch {
    return [];
  }
}

export async function grantOrExtendUserSubscriptionAdminDb(
  pool: Pool,
  actorId: string,
  params: { userId: string; planKey: string; durationDays?: number }
): Promise<UserSubscriptionRecord> {
  if (!isValidSubscriptionPlanKey(params.planKey)) {
    throw new AdminGuardError('Formule d’abonnement invalide.', 400);
  }
  await ensureAdminSchemaDb(pool);
  const plan = await getSubscriptionPlanByKeyDb(pool, params.planKey);
  if (!plan) {
    throw new AdminGuardError('Formule introuvable.', 404);
  }

  const userRes = await pool.query(`SELECT id, email FROM users WHERE id = $1 LIMIT 1`, [
    params.userId,
  ]);
  if (!userRes.rows[0]) {
    throw new AdminGuardError('Utilisateur introuvable.', 404);
  }

  const rawDays = params.durationDays !== undefined ? Number(params.durationDays) : plan.durationDays;
  if (!Number.isInteger(rawDays) || rawDays < 1 || rawDays > 365) {
    throw new AdminGuardError('La durée doit être comprise entre 1 et 365 jours.', 400);
  }

  const outcome = await activateOrExtendSubscriptionDb(pool, {
    userId: params.userId,
    planKey: params.planKey,
    priceXof: 0,
    durationDays: rawDays,
    grantedBy: actorId,
  });

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'subscription.grant',
    targetType: 'user_subscription',
    targetId: outcome.subscription.id,
    details: {
      userId: params.userId,
      userEmail: String(userRes.rows[0].email || ''),
      planKey: params.planKey,
      durationDays: rawDays,
      expiresAt: outcome.subscription.expiresAt,
    },
  });

  return outcome.subscription;
}

export async function revokeUserSubscriptionAdminDb(
  pool: Pool,
  actorId: string,
  subscriptionId: string
): Promise<UserSubscriptionRecord> {
  await ensureAdminSchemaDb(pool);
  const res = await pool.query(
    `UPDATE user_subscriptions
     SET status = 'revoked', updated_at = now()
     WHERE id = $1
     RETURNING id, user_id, plan_key`,
    [subscriptionId]
  );
  if (!res.rows[0]) {
    throw new AdminGuardError('Abonnement introuvable.', 404);
  }

  const fetchRes = await pool.query(
    `SELECT us.id, us.user_id, us.plan_key, us.status, us.price_xof, us.starts_at, us.expires_at,
            us.fedapay_tx_id, us.granted_by, us.created_at, us.updated_at,
            sp.name AS plan_name, sp.includes_ai, sp.includes_online_cv
     FROM user_subscriptions us
     JOIN subscription_plans sp ON sp.plan_key = us.plan_key
     WHERE us.id = $1
     LIMIT 1`,
    [subscriptionId]
  );

  await logAdminAuditDb(pool, {
    adminUserId: actorId,
    action: 'subscription.revoke',
    targetType: 'user_subscription',
    targetId: subscriptionId,
    details: {
      userId: String(res.rows[0].user_id),
      planKey: String(res.rows[0].plan_key),
    },
  });

  return mapUserSubscriptionRow(fetchRes.rows[0]);
}

// Keep unused Drizzle type import avoided cleanly
export type _AdminDbRef = WemantcheDatabase;
export const _adminSqlRef = sql;
