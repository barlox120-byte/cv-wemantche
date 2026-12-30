import crypto from 'crypto';
import type { Pool } from 'pg';
import { CV_GALLERY_GROUPS, CV_TEMPLATES } from '../data/cvTemplates.ts';
import {
  buildDeterministicInsights,
  computeCtr,
  computeDeltaPct,
  computeMovingAverage,
  computeRatePct,
  detectAnomalies,
  forecastSeries,
  getCountryInfo,
  isValidAnalyticsEventType,
  normalizeCountryCode,
  resolveRangeDays,
  sanitizeAnalyticsPath,
  type AdminAnalyticsPayload,
  type AnalyticsEventType,
} from '../utils/adminAnalytics.ts';

const TEMPLATE_BY_ID = new Map(CV_TEMPLATES.map((t) => [t.id, t]));
const GROUP_LABEL_BY_ID = new Map(CV_GALLERY_GROUPS.map((g) => [g.id, g.label]));

const DAY_LABELS_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const DEVICE_LABELS_FR: Record<string, string> = {
  mobile: 'Mobile',
  tablet: 'Tablette',
  desktop: 'Ordinateur',
};

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureSiteAnalyticsSchemaDb(pool: Pool): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS site_analytics_events (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            event_type TEXT NOT NULL,
            visitor_id TEXT NOT NULL,
            session_id TEXT NOT NULL,
            user_id UUID REFERENCES users(id) ON DELETE SET NULL,
            path TEXT NOT NULL DEFAULT '/',
            referrer_host TEXT NOT NULL DEFAULT 'direct',
            utm_source TEXT NOT NULL DEFAULT '',
            utm_campaign TEXT NOT NULL DEFAULT '',
            country_code TEXT NOT NULL DEFAULT 'XX',
            region TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL DEFAULT '',
            device_type TEXT NOT NULL DEFAULT 'desktop',
            browser TEXT NOT NULL DEFAULT 'Autre',
            os TEXT NOT NULL DEFAULT 'Autre',
            template_id TEXT,
            template_group TEXT,
            meta JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          )
        `);
        await pool.query(
          `CREATE INDEX IF NOT EXISTS site_analytics_created_idx ON site_analytics_events (created_at DESC)`
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS site_analytics_type_created_idx ON site_analytics_events (event_type, created_at DESC)`
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS site_analytics_country_created_idx ON site_analytics_events (country_code, created_at DESC)`
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS site_analytics_template_idx ON site_analytics_events (template_id, event_type, created_at DESC) WHERE template_id IS NOT NULL`
        );
        await pool.query(
          `CREATE INDEX IF NOT EXISTS site_analytics_visitor_idx ON site_analytics_events (visitor_id, created_at DESC)`
        );
      } catch (err) {
        console.warn('Site analytics schema bootstrap skipped:', err instanceof Error ? err.message : err);
      }
    })();
  }
  return schemaReadyPromise;
}

export interface RawAnalyticsEventInput {
  eventType: AnalyticsEventType;
  visitorId: string;
  sessionId: string;
  userId?: string | null;
  path?: string;
  referrerHost?: string;
  utmSource?: string;
  utmCampaign?: string;
  countryCode?: string;
  region?: string;
  city?: string;
  deviceType?: 'mobile' | 'tablet' | 'desktop';
  browser?: string;
  os?: string;
  templateId?: string | null;
  templateGroup?: string | null;
  meta?: Record<string, unknown>;
}

function sanitizeShortToken(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, maxLen);
}

export async function recordAnalyticsEventsDb(
  pool: Pool,
  events: RawAnalyticsEventInput[]
): Promise<number> {
  if (!Array.isArray(events) || events.length === 0) return 0;
  await ensureSiteAnalyticsSchemaDb(pool);

  const valid = events.slice(0, 50).filter((e) => isValidAnalyticsEventType(e.eventType));
  if (valid.length === 0) return 0;

  const placeholders: string[] = [];
  const params: unknown[] = [];

  for (let i = 0; i < valid.length; i++) {
    const e = valid[i]!;
    const base = i * 17;
    const tplId = e.templateId ? sanitizeShortToken(e.templateId, 64) || null : null;
    const tplMeta = tplId ? TEMPLATE_BY_ID.get(tplId) : undefined;
    const tplGroup = e.templateGroup
      ? sanitizeShortToken(e.templateGroup, 32) || null
      : (tplMeta?.group ?? null);
    const visitorId = sanitizeShortToken(e.visitorId, 80) || crypto.randomUUID();
    const sessionId = sanitizeShortToken(e.sessionId, 80) || visitorId;
    const userId =
      typeof e.userId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.userId)
        ? e.userId
        : null;
    const safeMeta =
      e.meta && typeof e.meta === 'object' && !Array.isArray(e.meta)
        ? JSON.stringify(e.meta).slice(0, 1024)
        : '{}';

    placeholders.push(
      `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10}, $${base + 11}, $${base + 12}, $${base + 13}, $${base + 14}, $${base + 15}, $${base + 16}, $${base + 17}::jsonb)`
    );
    params.push(
      e.eventType,
      visitorId,
      sessionId,
      userId,
      sanitizeAnalyticsPath(e.path),
      sanitizeShortToken(e.referrerHost, 80) || 'direct',
      sanitizeShortToken(e.utmSource, 60),
      sanitizeShortToken(e.utmCampaign, 80),
      normalizeCountryCode(e.countryCode),
      sanitizeShortToken(e.region, 64),
      sanitizeShortToken(e.city, 64),
      e.deviceType === 'mobile' || e.deviceType === 'tablet' ? e.deviceType : 'desktop',
      sanitizeShortToken(e.browser, 40) || 'Autre',
      sanitizeShortToken(e.os, 40) || 'Autre',
      tplId,
      tplGroup,
      safeMeta
    );
  }

  try {
    const res = await pool.query(
      `INSERT INTO site_analytics_events (
        event_type, visitor_id, session_id, user_id, path, referrer_host,
        utm_source, utm_campaign, country_code, region, city,
        device_type, browser, os, template_id, template_group, meta
      ) VALUES ${placeholders.join(', ')}`,
      params
    );
    return res.rowCount ?? valid.length;
  } catch (err) {
    console.warn('Record analytics events warning:', err instanceof Error ? err.message : err);
    return 0;
  }
}

function buildDateBuckets(days: number): string[] {
  const safeDays = Math.max(1, Math.min(365, Math.floor(days)));
  const out: string[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400_000);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export async function getAdminAnalyticsDb(
  pool: Pool,
  rangeRaw: unknown
): Promise<AdminAnalyticsPayload> {
  await ensureSiteAnalyticsSchemaDb(pool);
  const { key: range, days } = resolveRangeDays(rangeRaw);
  const effectiveDays = days ?? 90;
  const now = new Date();
  const periodStart = days
    ? new Date(now.getTime() - days * 86400_000)
    : new Date(now.getTime() - 365 * 86400_000);
  const prevStart = days
    ? new Date(periodStart.getTime() - days * 86400_000)
    : new Date(periodStart.getTime() - 365 * 86400_000);

  const whereEventPeriod = days ? `created_at >= $1` : `TRUE`;
  const eventParams = days ? [periodStart] : [];
  const prevRangeParams = days ? [prevStart, periodStart] : [];

  const [
    eventTotalsRes,
    prevEventTotalsRes,
    dailyEventsRes,
    countriesRes,
    citiesRes,
    templatesRes,
    devicesRes,
    browsersRes,
    osRes,
    referrersRes,
    utmRes,
    topPagesRes,
    heatmapRes,
    recentEventsRes,
    signupsPeriodRes,
    prevSignupsRes,
    cvsPeriodRes,
    prevCvsRes,
    cvsByTemplateRes,
    paymentsPeriodRes,
    prevPaymentsRes,
    dailySignupsRes,
    dailyCvsRes,
    dailyPaymentsRes,
    dailyAiRes,
    aiBreakdownRes,
    planBreakdownRes,
    unlockedTemplatesRes,
    activeSubsRes,
  ] = await Promise.all([
    pool
      .query(
        `SELECT
           COUNT(*)::int AS total_events,
           COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
           COUNT(DISTINCT visitor_id)::int AS unique_visitors,
           COUNT(DISTINCT session_id)::int AS sessions,
           COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS tpl_impressions,
           COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS tpl_clicks,
           COUNT(*) FILTER (WHERE event_type = 'template_preview')::int AS tpl_previews,
           COUNT(*) FILTER (WHERE event_type = 'template_favorite')::int AS tpl_favorites,
           COUNT(*) FILTER (WHERE event_type = 'template_select')::int AS tpl_selects,
           COUNT(*) FILTER (WHERE event_type = 'template_export')::int AS tpl_exports,
           COUNT(*) FILTER (WHERE event_type = 'checkout_start')::int AS checkout_starts,
           COUNT(DISTINCT country_code) FILTER (WHERE country_code <> 'XX')::int AS countries_cnt
         FROM site_analytics_events
         WHERE ${whereEventPeriod}`,
        eventParams
      )
      .catch(() => ({ rows: [{}] })),
    days
      ? pool
          .query(
            `SELECT
               COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
               COUNT(DISTINCT visitor_id)::int AS unique_visitors,
               COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS tpl_impressions,
               COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS tpl_clicks
             FROM site_analytics_events
             WHERE created_at >= $1 AND created_at < $2`,
            prevRangeParams
          )
          .catch(() => ({ rows: [{}] }))
      : Promise.resolve({ rows: [{}] }),
    pool
      .query(
        `SELECT
           to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
           COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
           COUNT(DISTINCT visitor_id)::int AS unique_visitors,
           COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS tpl_impressions,
           COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS tpl_clicks
         FROM site_analytics_events
         WHERE created_at >= $1
         GROUP BY 1
         ORDER BY 1 ASC`,
        [new Date(now.getTime() - effectiveDays * 86400_000)]
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           country_code,
           COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
           COUNT(DISTINCT visitor_id)::int AS unique_visitors,
           COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks,
           COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS impressions,
           COUNT(*) FILTER (WHERE event_type = 'signup_complete')::int AS signups
         FROM site_analytics_events
         WHERE ${whereEventPeriod}
         GROUP BY country_code
         ORDER BY views DESC, unique_visitors DESC
         LIMIT 40`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT city, region, country_code, COUNT(*)::int AS views
         FROM site_analytics_events
         WHERE ${whereEventPeriod} AND city <> ''
         GROUP BY city, region, country_code
         ORDER BY views DESC
         LIMIT 15`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           template_id,
           COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS impressions,
           COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks,
           COUNT(*) FILTER (WHERE event_type = 'template_preview')::int AS previews,
           COUNT(*) FILTER (WHERE event_type = 'template_favorite')::int AS favorites,
           COUNT(*) FILTER (WHERE event_type = 'template_select')::int AS selects,
           COUNT(*) FILTER (WHERE event_type = 'template_export')::int AS exports
         FROM site_analytics_events
         WHERE ${whereEventPeriod} AND template_id IS NOT NULL
         GROUP BY template_id`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           device_type,
           COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
           COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks,
           COUNT(*) FILTER (WHERE event_type = 'template_impression')::int AS impressions
         FROM site_analytics_events
         WHERE ${whereEventPeriod}
         GROUP BY device_type
         ORDER BY views DESC`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT browser, COUNT(*)::int AS cnt
         FROM site_analytics_events
         WHERE ${whereEventPeriod}
         GROUP BY browser
         ORDER BY cnt DESC
         LIMIT 8`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT os, COUNT(*)::int AS cnt
         FROM site_analytics_events
         WHERE ${whereEventPeriod}
         GROUP BY os
         ORDER BY cnt DESC
         LIMIT 8`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           referrer_host,
           COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
           COUNT(DISTINCT visitor_id)::int AS visitors
         FROM site_analytics_events
         WHERE ${whereEventPeriod}
         GROUP BY referrer_host
         ORDER BY views DESC, visitors DESC
         LIMIT 12`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           COALESCE(NULLIF(utm_source, ''), 'direct') AS source,
           utm_campaign AS campaign,
           COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
           COUNT(*) FILTER (WHERE event_type = 'template_click')::int AS clicks
         FROM site_analytics_events
         WHERE ${whereEventPeriod} AND (utm_source <> '' OR utm_campaign <> '')
         GROUP BY 1, 2
         ORDER BY views DESC
         LIMIT 12`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           path,
           COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
           COUNT(DISTINCT visitor_id)::int AS visitors
         FROM site_analytics_events
         WHERE ${whereEventPeriod} AND event_type = 'page_view'
         GROUP BY path
         ORDER BY views DESC
         LIMIT 15`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           EXTRACT(DOW FROM created_at AT TIME ZONE 'UTC')::int AS dow,
           EXTRACT(HOUR FROM created_at AT TIME ZONE 'UTC')::int AS hr,
           COUNT(*)::int AS cnt
         FROM site_analytics_events
         WHERE ${whereEventPeriod}
         GROUP BY 1, 2`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT id, event_type, path, country_code, device_type, template_id, referrer_host, created_at
         FROM site_analytics_events
         ORDER BY created_at DESC
         LIMIT 25`
      )
      .catch(() => ({ rows: [] })),
    // Core PostgreSQL historical tables
    pool
      .query(
        `SELECT COUNT(*)::int AS cnt FROM users WHERE ${days ? 'created_at >= $1' : 'TRUE'}`,
        eventParams
      )
      .catch(() => ({ rows: [{ cnt: 0 }] })),
    days
      ? pool
          .query(`SELECT COUNT(*)::int AS cnt FROM users WHERE created_at >= $1 AND created_at < $2`, prevRangeParams)
          .catch(() => ({ rows: [{ cnt: 0 }] }))
      : Promise.resolve({ rows: [{ cnt: 0 }] }),
    pool
      .query(
        `SELECT COUNT(*)::int AS cnt FROM cv_documents WHERE ${days ? 'created_at >= $1' : 'TRUE'}`,
        eventParams
      )
      .catch(() => ({ rows: [{ cnt: 0 }] })),
    days
      ? pool
          .query(`SELECT COUNT(*)::int AS cnt FROM cv_documents WHERE created_at >= $1 AND created_at < $2`, prevRangeParams)
          .catch(() => ({ rows: [{ cnt: 0 }] }))
      : Promise.resolve({ rows: [{ cnt: 0 }] }),
    pool
      .query(
        `SELECT template_id, COUNT(*)::int AS cnt
         FROM cv_documents
         WHERE ${days ? 'created_at >= $1' : 'TRUE'}
         GROUP BY template_id`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_cnt,
           COALESCE(SUM(amount_xof) FILTER (WHERE status = 'approved'), 0)::int AS revenue_xof,
           COUNT(DISTINCT user_id) FILTER (WHERE status = 'approved')::int AS paying_users
         FROM fedapay_payments
         WHERE ${days ? 'created_at >= $1' : 'TRUE'}`,
        eventParams
      )
      .catch(() => ({ rows: [{ approved_cnt: 0, revenue_xof: 0, paying_users: 0 }] })),
    days
      ? pool
          .query(
            `SELECT COALESCE(SUM(amount_xof) FILTER (WHERE status = 'approved'), 0)::int AS revenue_xof
             FROM fedapay_payments
             WHERE created_at >= $1 AND created_at < $2`,
            prevRangeParams
          )
          .catch(() => ({ rows: [{ revenue_xof: 0 }] }))
      : Promise.resolve({ rows: [{ revenue_xof: 0 }] }),
    pool
      .query(
        `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
         FROM users WHERE created_at >= $1 GROUP BY 1 ORDER BY 1 ASC`,
        [new Date(now.getTime() - effectiveDays * 86400_000)]
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
         FROM cv_documents WHERE created_at >= $1 GROUP BY 1 ORDER BY 1 ASC`,
        [new Date(now.getTime() - effectiveDays * 86400_000)]
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
           COALESCE(SUM(amount_xof), 0)::int AS revenue_xof,
           COUNT(*)::int AS cnt
         FROM fedapay_payments
         WHERE status = 'approved' AND created_at >= $1
         GROUP BY 1 ORDER BY 1 ASC`,
        [new Date(now.getTime() - effectiveDays * 86400_000)]
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS cnt
         FROM ai_usage_logs WHERE created_at >= $1 GROUP BY 1 ORDER BY 1 ASC`,
        [new Date(now.getTime() - effectiveDays * 86400_000)]
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT action_type, COUNT(*)::int AS cnt, COALESCE(SUM(credits_spent), 0)::int AS credits
         FROM ai_usage_logs
         WHERE ${days ? 'created_at >= $1' : 'TRUE'}
         GROUP BY action_type
         ORDER BY cnt DESC
         LIMIT 12`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           sp.plan_key,
           sp.name AS plan_name,
           sp.duration_days,
           COUNT(us.id) FILTER (WHERE us.status = 'active' AND us.expires_at > now())::int AS active_cnt,
           COALESCE(SUM(us.price_xof) FILTER (WHERE ${days ? 'us.created_at >= $1' : 'TRUE'}), 0)::int AS revenue_xof
         FROM subscription_plans sp
         LEFT JOIN user_subscriptions us ON us.plan_key = sp.plan_key
         GROUP BY sp.plan_key, sp.name, sp.duration_days
         ORDER BY revenue_xof DESC, active_cnt DESC`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT template_id, COUNT(*)::int AS cnt
         FROM user_unlocked_templates
         WHERE ${days ? 'unlocked_at >= $1' : 'TRUE'}
         GROUP BY template_id`,
        eventParams
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT
           COUNT(*)::int AS active_cnt,
           COALESCE(SUM(ROUND(sp.price_xof::numeric * 30.0 / GREATEST(1, sp.duration_days))), 0)::int AS mrr_xof
         FROM user_subscriptions us
         JOIN subscription_plans sp ON sp.plan_key = us.plan_key
         WHERE us.status = 'active' AND us.expires_at > now()`
      )
      .catch(() => ({ rows: [{ active_cnt: 0, mrr_xof: 0 }] })),
  ]);

  const evTotals = eventTotalsRes.rows[0] as Record<string, unknown> || {};
  const prevEv = prevEventTotalsRes.rows[0] as Record<string, unknown> || {};

  const eventsTotal = Number(evTotals.total_events || 0);
  const pageViews = Number(evTotals.page_views || 0);
  const uniqueVisitors = Number(evTotals.unique_visitors || 0);
  const sessions = Number(evTotals.sessions || 0);
  const tplImpressions = Number(evTotals.tpl_impressions || 0);
  const tplClicks = Number(evTotals.tpl_clicks || 0);
  const tplPreviews = Number(evTotals.tpl_previews || 0);
  const tplFavorites = Number(evTotals.tpl_favorites || 0);
  const tplSelects = Number(evTotals.tpl_selects || 0);
  const tplExports = Number(evTotals.tpl_exports || 0);
  const globalCtr = computeCtr(tplClicks, tplImpressions);

  const prevViews = Number(prevEv.page_views || 0);
  const prevVisitors = Number(prevEv.unique_visitors || 0);
  const prevCtr = computeCtr(Number(prevEv.tpl_clicks || 0), Number(prevEv.tpl_impressions || 0));

  const signupsPeriod = Number((signupsPeriodRes.rows[0] as Record<string, unknown>)?.cnt || 0);
  const prevSignups = Number((prevSignupsRes.rows[0] as Record<string, unknown>)?.cnt || 0);
  const cvsPeriod = Number((cvsPeriodRes.rows[0] as Record<string, unknown>)?.cnt || 0);
  const prevCvs = Number((prevCvsRes.rows[0] as Record<string, unknown>)?.cnt || 0);
  const payRow = (paymentsPeriodRes.rows[0] as Record<string, unknown>) || {};
  const revenuePeriodXof = Number(payRow.revenue_xof || 0);
  const paymentsApprovedPeriod = Number(payRow.approved_cnt || 0);
  const payingUsers = Number(payRow.paying_users || 0);
  const prevRevenue = Number((prevPaymentsRes.rows[0] as Record<string, unknown>)?.revenue_xof || 0);
  const activeSubsRow = (activeSubsRes.rows[0] as Record<string, unknown>) || {};

  // Daily series merged cleanly
  const buckets = buildDateBuckets(effectiveDays);
  const evByDay = new Map<string, Record<string, unknown>>();
  for (const r of dailyEventsRes.rows) evByDay.set(String(r.day), r);
  const signupsByDay = new Map<string, number>();
  for (const r of dailySignupsRes.rows) signupsByDay.set(String(r.day), Number(r.cnt || 0));
  const cvsByDay = new Map<string, number>();
  for (const r of dailyCvsRes.rows) cvsByDay.set(String(r.day), Number(r.cnt || 0));
  const payByDay = new Map<string, { revenue: number; cnt: number }>();
  for (const r of dailyPaymentsRes.rows) {
    payByDay.set(String(r.day), { revenue: Number(r.revenue_xof || 0), cnt: Number(r.cnt || 0) });
  }
  const aiByDay = new Map<string, number>();
  for (const r of dailyAiRes.rows) aiByDay.set(String(r.day), Number(r.cnt || 0));

  const rawViewsSeries = buckets.map((d) => Number(evByDay.get(d)?.page_views || 0));
  const rawRevSeries = buckets.map((d) => payByDay.get(d)?.revenue || 0);
  const trafficMa7 = computeMovingAverage(rawViewsSeries, 7);
  const revenueMa7 = computeMovingAverage(rawRevSeries, 7);

  const dailySeries = buckets.map((date, idx) => {
    const ev = evByDay.get(date);
    const imp = Number(ev?.tpl_impressions || 0);
    const clk = Number(ev?.tpl_clicks || 0);
    const pay = payByDay.get(date);
    return {
      date,
      pageViews: rawViewsSeries[idx]!,
      uniqueVisitors: Number(ev?.unique_visitors || 0),
      templateImpressions: imp,
      templateClicks: clk,
      ctr: computeCtr(clk, imp),
      signups: signupsByDay.get(date) || 0,
      cvsCreated: cvsByDay.get(date) || 0,
      revenueXof: rawRevSeries[idx]!,
      paymentsCount: pay?.cnt || 0,
      aiActions: aiByDay.get(date) || 0,
      trafficMa7: trafficMa7[idx]!,
      revenueMa7: revenueMa7[idx]!,
    };
  });

  // Forecasts (if site_analytics_events has traffic use it; otherwise forecast CVs/signups/revenue)
  const trafficHistory = dailySeries.map((d) => ({ date: d.date, value: d.pageViews }));
  const signupsHistory = dailySeries.map((d) => ({ date: d.date, value: d.signups }));
  const revenueHistory = dailySeries.map((d) => ({ date: d.date, value: d.revenueXof }));
  const cvsHistory = dailySeries.map((d) => ({ date: d.date, value: d.cvsCreated }));

  const traffic14d = forecastSeries(trafficHistory, 14);
  const traffic30d = forecastSeries(trafficHistory, 30);
  const signups14d = forecastSeries(signupsHistory, 14);
  const revenue14d = forecastSeries(revenueHistory, 14);
  const revenue30d = forecastSeries(revenueHistory, 30);
  const cvs14d = forecastSeries(cvsHistory, 14);

  // Countries & continents
  const totalViewsForShare = Math.max(
    1,
    countriesRes.rows.reduce((sum: number, r: any) => sum + Number(r.views || 0), 0)
  );
  const continentMap = new Map<string, number>();
  const countries = countriesRes.rows.map((r: any) => {
    const info = getCountryInfo(String(r.country_code || 'XX'));
    const views = Number(r.views || 0);
    continentMap.set(info.continent, (continentMap.get(info.continent) || 0) + views);
    return {
      code: info.code,
      name: info.name,
      flag: info.flag,
      continent: info.continent,
      views,
      uniqueVisitors: Number(r.unique_visitors || 0),
      clicks: Number(r.clicks || 0),
      signups: Number(r.signups || 0),
      sharePct: computeRatePct(views, totalViewsForShare),
      ctr: computeCtr(Number(r.clicks || 0), Number(r.impressions || 0)),
    };
  });
  const continents = Array.from(continentMap.entries())
    .map(([continent, views]) => ({
      continent,
      views,
      sharePct: computeRatePct(views, totalViewsForShare),
    }))
    .sort((a, b) => b.views - a.views);

  const cities = citiesRes.rows.map((r: any) => ({
    city: String(r.city || ''),
    region: String(r.region || ''),
    countryCode: normalizeCountryCode(r.country_code),
    views: Number(r.views || 0),
  }));

  // Templates & CTR merged with real DB CVs and unlocks
  const evTplMap = new Map<string, Record<string, unknown>>();
  for (const r of templatesRes.rows) evTplMap.set(String(r.template_id), r);
  const cvTplMap = new Map<string, number>();
  for (const r of cvsByTemplateRes.rows) cvTplMap.set(String(r.template_id), Number(r.cnt || 0));
  const unlockTplMap = new Map<string, number>();
  for (const r of unlockedTemplatesRes.rows) {
    unlockTplMap.set(String(r.template_id), Number(r.cnt || 0));
  }

  const groupAgg = new Map<
    string,
    { impressions: number; clicks: number; cvsInDb: number }
  >();
  const templates = CV_TEMPLATES.map((tpl) => {
    const ev = evTplMap.get(tpl.id);
    const impressions = Number(ev?.impressions || 0);
    const clicks = Number(ev?.clicks || 0);
    const previews = Number(ev?.previews || 0);
    const favorites = Number(ev?.favorites || 0);
    const selects = Number(ev?.selects || 0);
    const exports = Number(ev?.exports || 0);
    const unlocks = unlockTplMap.get(tpl.id) || 0;
    const cvsInDb = cvTplMap.get(tpl.id) || 0;
    const grp = groupAgg.get(tpl.group) || { impressions: 0, clicks: 0, cvsInDb: 0 };
    grp.impressions += impressions;
    grp.clicks += clicks;
    grp.cvsInDb += cvsInDb;
    groupAgg.set(tpl.group, grp);

    return {
      templateId: tpl.id,
      name: tpl.name,
      group: tpl.group,
      impressions,
      clicks,
      previews,
      favorites,
      selects,
      unlocks,
      exports,
      cvsInDb,
      ctr: computeCtr(clicks, impressions),
      conversionRate: computeRatePct(selects + unlocks, Math.max(clicks, impressions, 0)),
    };
  }).sort((a, b) => {
    if (b.clicks !== a.clicks) return b.clicks - a.clicks;
    if (b.cvsInDb !== a.cvsInDb) return b.cvsInDb - a.cvsInDb;
    return b.impressions - a.impressions;
  });

  const templateGroups = Array.from(groupAgg.entries()).map(([group, val]) => ({
    group,
    label: GROUP_LABEL_BY_ID.get(group as any) || group,
    impressions: val.impressions,
    clicks: val.clicks,
    cvsInDb: val.cvsInDb,
    ctr: computeCtr(val.clicks, val.impressions),
  }));

  // Devices, Browsers, OS, Referrers, Pages
  const totalDeviceViews = Math.max(
    1,
    devicesRes.rows.reduce((s: number, r: any) => s + Number(r.views || 0), 0)
  );
  const devices = devicesRes.rows.map((r: any) => {
    const dev = String(r.device_type || 'desktop');
    const views = Number(r.views || 0);
    const clicks = Number(r.clicks || 0);
    const impressions = Number(r.impressions || 0);
    return {
      device: dev,
      label: DEVICE_LABELS_FR[dev] || dev,
      views,
      clicks,
      impressions,
      ctr: computeCtr(clicks, impressions),
      sharePct: computeRatePct(views, totalDeviceViews),
    };
  });

  const totalBrowserCnt = Math.max(
    1,
    browsersRes.rows.reduce((s: number, r: any) => s + Number(r.cnt || 0), 0)
  );
  const browsers = browsersRes.rows.map((r: any) => ({
    name: String(r.browser || 'Autre'),
    count: Number(r.cnt || 0),
    sharePct: computeRatePct(Number(r.cnt || 0), totalBrowserCnt),
  }));

  const totalOsCnt = Math.max(
    1,
    osRes.rows.reduce((s: number, r: any) => s + Number(r.cnt || 0), 0)
  );
  const operatingSystems = osRes.rows.map((r: any) => ({
    name: String(r.os || 'Autre'),
    count: Number(r.cnt || 0),
    sharePct: computeRatePct(Number(r.cnt || 0), totalOsCnt),
  }));

  const totalRefViews = Math.max(
    1,
    referrersRes.rows.reduce((s: number, r: any) => s + Number(r.views || 0), 0)
  );
  const referrers = referrersRes.rows.map((r: any) => ({
    source: String(r.referrer_host || 'direct'),
    views: Number(r.views || 0),
    visitors: Number(r.visitors || 0),
    sharePct: computeRatePct(Number(r.views || 0), totalRefViews),
  }));

  const utmCampaigns = utmRes.rows.map((r: any) => ({
    source: String(r.source || 'direct'),
    campaign: String(r.campaign || '—'),
    views: Number(r.views || 0),
    clicks: Number(r.clicks || 0),
  }));

  const totalPageViewsTop = Math.max(1, pageViews);
  const topPages = topPagesRes.rows.map((r: any) => ({
    path: String(r.path || '/'),
    views: Number(r.views || 0),
    visitors: Number(r.visitors || 0),
    sharePct: computeRatePct(Number(r.views || 0), totalPageViewsTop),
  }));

  // 7x24 Heatmap
  const heatmapGrid: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  let peakSlot: { dayLabel: string; hour: number; count: number } | null = null;
  for (const r of heatmapRes.rows) {
    const dow = Math.max(0, Math.min(6, Number(r.dow || 0)));
    const hr = Math.max(0, Math.min(23, Number(r.hr || 0)));
    const cnt = Number(r.cnt || 0);
    heatmapGrid[dow]![hr] = cnt;
    if (!peakSlot || cnt > peakSlot.count) {
      peakSlot = { dayLabel: DAY_LABELS_FR[dow] || 'Lun', hour: hr, count: cnt };
    }
  }
  const heatmap = heatmapGrid.map((hours, dayOfWeek) => ({
    dayOfWeek,
    dayLabel: DAY_LABELS_FR[dayOfWeek] || '',
    hours,
  }));

  // Funnel
  const rawFunnelSteps = [
    { step: 'visit', label: 'Visiteurs / Sessions', count: Math.max(uniqueVisitors, signupsPeriod) },
    { step: 'tpl_view', label: 'Impressions modèles', count: tplImpressions },
    { step: 'tpl_click', label: 'Clics modèles', count: tplClicks },
    { step: 'tpl_preview', label: 'Aperçus ouverts', count: tplPreviews },
    { step: 'signup', label: 'Comptes inscrits', count: signupsPeriod },
    { step: 'cv_created', label: 'CV créés en base', count: cvsPeriod },
    { step: 'paid', label: 'Paiements validés', count: paymentsApprovedPeriod },
  ];
  const funnelStart = Math.max(1, rawFunnelSteps[0]?.count || 1);
  const funnel = rawFunnelSteps.map((s, idx) => {
    const prevCount = idx === 0 ? s.count : rawFunnelSteps[idx - 1]!.count;
    return {
      ...s,
      rateFromPrev: idx === 0 ? 100 : computeRatePct(s.count, Math.max(1, prevCount)),
      rateFromStart: computeRatePct(s.count, funnelStart),
    };
  });

  // Anomalies
  const trafficAnomalies = detectAnomalies(trafficHistory, 2.0);
  const revenueAnomalies = detectAnomalies(revenueHistory, 2.0);

  // Insights
  const topCountry = countries.find((c) => c.code !== 'XX' && c.views > 0) || countries[0] || null;
  const topCtrTemplate =
    [...templates]
      .filter((t) => t.impressions >= 3 && t.ctr > 0)
      .sort((a, b) => b.ctr - a.ctr)[0] || null;
  const underexposedTemplate =
    [...templates]
      .filter((t) => t.impressions >= 5 && t.ctr < 5)
      .sort((a, b) => b.impressions - a.impressions)[0] || null;
  const topDevice = devices[0]
    ? { device: devices[0].label, sharePct: devices[0].sharePct }
    : null;

  const insights = buildDeterministicInsights({
    topCountry,
    topCtrTemplate,
    underexposedTemplate,
    peakSlot,
    trafficForecast: traffic14d,
    revenueForecast: revenue14d,
    topDevice,
    anomaliesCount: trafficAnomalies.length + revenueAnomalies.length,
  });

  const aiActions = aiBreakdownRes.rows.map((r: any) => ({
    actionKey: String(r.action_type || 'inconnu'),
    count: Number(r.cnt || 0),
    credits: Number(r.credits || 0),
  }));

  const planBreakdown = planBreakdownRes.rows.map((r: any) => ({
    planKey: String(r.plan_key || ''),
    planName: String(r.plan_name || r.plan_key || ''),
    activeCount: Number(r.active_cnt || 0),
    revenueXof: Number(r.revenue_xof || 0),
  }));

  const recentEvents = recentEventsRes.rows.map((r: any) => ({
    id: String(r.id),
    eventType: String(r.event_type),
    path: String(r.path || '/'),
    countryCode: normalizeCountryCode(r.country_code),
    deviceType: String(r.device_type || 'desktop'),
    templateId: r.template_id ? String(r.template_id) : null,
    referrerHost: String(r.referrer_host || 'direct'),
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  return {
    range,
    generatedAt: now.toISOString(),
    trackingActive: eventsTotal > 0,
    kpis: {
      pageViews,
      pageViewsDelta: days ? computeDeltaPct(pageViews, prevViews) : null,
      uniqueVisitors,
      uniqueVisitorsDelta: days ? computeDeltaPct(uniqueVisitors, prevVisitors) : null,
      sessions,
      eventsTotal,
      templateImpressions: tplImpressions,
      templateClicks: tplClicks,
      templatePreviews: tplPreviews,
      templateFavorites: tplFavorites,
      templateExports: tplExports,
      globalCtr,
      globalCtrDelta: days ? computeDeltaPct(globalCtr, prevCtr) : null,
      avgActionsPerSession:
        sessions > 0 ? Math.round((eventsTotal / sessions) * 100) / 100 : 0,
      pagesPerSession:
        sessions > 0 ? Math.round((pageViews / sessions) * 100) / 100 : 0,
      signupsPeriod,
      signupsDelta: days ? computeDeltaPct(signupsPeriod, prevSignups) : null,
      cvsPeriod,
      cvsDelta: days ? computeDeltaPct(cvsPeriod, prevCvs) : null,
      revenuePeriodXof,
      revenueDelta: days ? computeDeltaPct(revenuePeriodXof, prevRevenue) : null,
      paymentsApprovedPeriod,
      visitorToSignupRate: computeRatePct(signupsPeriod, uniqueVisitors),
      signupToPaidRate: computeRatePct(payingUsers, signupsPeriod),
      arpuXof: payingUsers > 0 ? Math.round(revenuePeriodXof / payingUsers) : 0,
      activeSubscriptions: Number(activeSubsRow.active_cnt || 0),
      estimatedMrrXof: Number(activeSubsRow.mrr_xof || 0),
      countriesCount: Number(evTotals.countries_cnt || 0),
    },
    dailySeries,
    forecasts: {
      traffic14d,
      traffic30d,
      signups14d,
      revenue14d,
      revenue30d,
      cvs14d,
    },
    countries,
    continents,
    cities,
    templates,
    templateGroups,
    devices,
    browsers,
    operatingSystems,
    referrers,
    utmCampaigns,
    topPages,
    funnel,
    heatmap,
    aiActions,
    planBreakdown,
    anomalies: {
      traffic: trafficAnomalies,
      revenue: revenueAnomalies,
    },
    insights,
    recentEvents,
  };
}
