export const CORE_SUBSCRIPTION_PLAN_KEYS = [
  'ai_monthly',
  'online_cv_monthly',
  'pro_bundle_monthly',
] as const;

export const SUBSCRIPTION_PLAN_KEYS = CORE_SUBSCRIPTION_PLAN_KEYS;

export type CoreSubscriptionPlanKey = (typeof CORE_SUBSCRIPTION_PLAN_KEYS)[number];
export type SubscriptionPlanKey = string;

export type SubscriptionStatus = 'active' | 'expired' | 'revoked';

export const SUBSCRIPTION_PACK_PREFIX = 'sub:';
export const MAX_SUBSCRIPTION_PRICE_XOF = 10_000_000;
export const MIN_SUBSCRIPTION_DURATION_DAYS = 1;
export const MAX_SUBSCRIPTION_DURATION_DAYS = 365;
export const MAX_SUBSCRIPTION_FEATURES = 20;
export const MAX_SUBSCRIPTION_FEATURE_LENGTH = 160;
export const MAX_SUBSCRIPTION_TEMPLATES = 100;
export const SUBSCRIPTION_PLAN_KEY_REGEX = /^[a-z][a-z0-9_]{1,47}$/;

export interface SubscriptionPlan {
  planKey: SubscriptionPlanKey;
  name: string;
  description: string;
  priceXof: number;
  durationDays: number;
  includesAi: boolean;
  includesOnlineCv: boolean;
  isActive: boolean;
  /** Ordered offer/condition bullets shown to users. */
  features: string[];
  /** Explicit CV template IDs unlocked while this Pass is active. */
  includedTemplateIds: string[];
  /** Optional short label/badge (e.g. "Recommandé", "Nouveau"). */
  badge: string;
  /** Visually emphasize this plan card. */
  isHighlighted: boolean;
  /** Display sort order (ascending). */
  sortOrder: number;
  updatedAt?: string | null;
}

export interface UserSubscriptionRecord {
  id: string;
  userId: string;
  planKey: SubscriptionPlanKey;
  planName?: string;
  status: SubscriptionStatus;
  priceXof: number;
  startsAt: string;
  expiresAt: string;
  includesAi: boolean;
  includesOnlineCv: boolean;
  /** Included template IDs resolved from subscription_plans. NULL/undefined falls back to core defaults. */
  includedTemplateIds?: string[] | null;
  fedapayTxId?: string | null;
  grantedBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/**
 * Modèles de CV inclus par défaut dans chaque Pass historique (les 5 du Pass Sprint 30j sont un sous-ensemble
 * des 13 du Pass Recherche 90j). L’admin peut modifier librement la liste sur chaque formule.
 */
export const PASS_SPRINT_TEMPLATE_IDS = [
  'mathew-gold',
  'jonathan-navy',
  'jon-waves',
  'hanif-amber',
  'crimson-tabs',
] as const;

export const PASS_RESEARCH_TEMPLATE_IDS = [
  'mathew-gold',
  'jonathan-navy',
  'jon-waves',
  'hanif-amber',
  'crimson-tabs',
  'sam-monochrome',
  'helene-grid',
  'cobalt-studio',
  'lime-bento',
  'confetti-bento',
  'periwinkle-dark',
  'amber-cream',
  'ethan-atelier',
] as const;

export const PASS_SPRINT_TEMPLATE_COUNT = PASS_SPRINT_TEMPLATE_IDS.length;
export const PASS_RESEARCH_TEMPLATE_COUNT = PASS_RESEARCH_TEMPLATE_IDS.length;

export function getPassIncludedTemplateIds(planKey: SubscriptionPlanKey): string[] {
  if (planKey === 'pro_bundle_monthly') {
    return [...PASS_RESEARCH_TEMPLATE_IDS];
  }
  if (planKey === 'ai_monthly') {
    return [...PASS_SPRINT_TEMPLATE_IDS];
  }
  return [];
}

export function getPassTemplateLimit(planKey: SubscriptionPlanKey): number {
  return getPassIncludedTemplateIds(planKey).length;
}

export interface SubscriptionEntitlements {
  hasAi: boolean;
  hasOnlineCv: boolean;
  aiExpiresAt: string | null;
  onlineCvExpiresAt: string | null;
  activePlanKeys: SubscriptionPlanKey[];
  passTemplateLimit: number;
  passIncludedTemplateIds: string[];
}

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    planKey: 'ai_monthly',
    name: 'Pass Sprint 30j',
    description:
      '5 modèles de CV & 12 en-têtes de lettres + jusqu’à 4 PDF/modèle (16 au total) + outils IA (rédaction, import, ATS, entretien) pendant 30 jours. Paiement unique, sans prélèvement automatique.',
    priceXof: 3000,
    durationDays: 30,
    includesAi: true,
    includesOnlineCv: false,
    isActive: true,
    features: [
      '5 modèles de CV & 12 en-têtes de lettres',
      'Exports PDF A4 sans filigrane (4/modèle, 16 au total)',
      'Rédaction & import IA inclus (PDF, Word)',
      'Analyseur ATS ciblé par offre d’emploi',
      'Coach de simulation d’entretien IA',
    ],
    includedTemplateIds: [...PASS_SPRINT_TEMPLATE_IDS],
    badge: 'Accès intensif',
    isHighlighted: false,
    sortOrder: 10,
    updatedAt: null,
  },
  {
    planKey: 'online_cv_monthly',
    name: 'Portfolio 30j',
    description:
      'Publication et mise à jour de votre CV en ligne public (lien personnalisé, formulaire recruteur, statistiques) pendant 30 jours. Paiement unique.',
    priceXof: 1000,
    durationDays: 30,
    includesAi: false,
    includesOnlineCv: true,
    isActive: true,
    features: [
      'CV en ligne public hébergé 24/7',
      'Lien personnalisé partageable',
      'Formulaire de contact recruteur intégré',
      'Statistiques de vues et clics en temps réel',
    ],
    includedTemplateIds: [],
    badge: 'Web & Portfolio',
    isHighlighted: false,
    sortOrder: 30,
    updatedAt: null,
  },
  {
    planKey: 'pro_bundle_monthly',
    name: 'Pass Recherche 90j',
    description:
      'Tout inclus pendant 90 jours : 13 modèles de CV & 12 en-têtes de lettres, jusqu’à 4 PDF/modèle (16 au total), IA complète et CV en ligne public hébergé. Paiement unique, sans engagement.',
    priceXof: 6000,
    durationDays: 90,
    includesAi: true,
    includesOnlineCv: true,
    isActive: true,
    features: [
      '13 modèles de CV & 12 en-têtes de lettres',
      'Exports PDF A4 sans filigrane (4/modèle, 16 au total)',
      'Suite IA incluse (ATS, lettres & entretien)',
      'CV en ligne public hébergé 24/7',
      'Lien personnalisé, contact recruteur & stats',
    ],
    includedTemplateIds: [...PASS_RESEARCH_TEMPLATE_IDS],
    badge: 'Recommandé · Tout inclus',
    isHighlighted: true,
    sortOrder: 20,
    updatedAt: null,
  },
];

const CORE_PLAN_KEYS_SET = new Set<string>(CORE_SUBSCRIPTION_PLAN_KEYS);

export function isCoreSubscriptionPlanKey(value: unknown): value is CoreSubscriptionPlanKey {
  return typeof value === 'string' && CORE_PLAN_KEYS_SET.has(value);
}

export function isValidSubscriptionPlanKey(value: unknown): value is SubscriptionPlanKey {
  return typeof value === 'string' && SUBSCRIPTION_PLAN_KEY_REGEX.test(value.trim());
}

/**
 * Generates a safe snake_case plan key slug from a human-readable plan title.
 */
export function slugifyPlanKey(name: string): string {
  const ascii = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  if (!ascii) return 'pass_perso';
  return /^[a-z]/.test(ascii) ? ascii : `pass_${ascii}`;
}

export function sanitizeSubscriptionFeatures(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.replace(/\s+/g, ' ').trim().slice(0, MAX_SUBSCRIPTION_FEATURE_LENGTH);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= MAX_SUBSCRIPTION_FEATURES) break;
  }
  return out;
}

export function sanitizeTemplateIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(cleaned)) continue;
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= MAX_SUBSCRIPTION_TEMPLATES) break;
  }
  return out;
}

export function buildSubscriptionPackId(planKey: SubscriptionPlanKey): string {
  return `${SUBSCRIPTION_PACK_PREFIX}${planKey}`;
}

export function parseSubscriptionPlanKeyFromPackId(packId: string): SubscriptionPlanKey | null {
  const clean = typeof packId === 'string' ? packId.trim() : '';
  if (!clean.startsWith(SUBSCRIPTION_PACK_PREFIX)) return null;
  const candidate = clean.slice(SUBSCRIPTION_PACK_PREFIX.length);
  return isValidSubscriptionPlanKey(candidate) ? candidate : null;
}

export function getDefaultSubscriptionPlan(planKey: SubscriptionPlanKey): SubscriptionPlan {
  return (
    DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.planKey === planKey) ?? DEFAULT_SUBSCRIPTION_PLANS[0]
  );
}

function normalizePlan(
  item: Partial<SubscriptionPlan> & { planKey: string },
  fallback?: SubscriptionPlan
): SubscriptionPlan {
  const priceRaw = Number(item.priceXof);
  const durationRaw = Number(item.durationDays);
  const sortRaw = Number(item.sortOrder);
  const baseFeatures = fallback ? fallback.features : [];
  const baseTemplates = fallback ? fallback.includedTemplateIds : [];

  const hasExplicitFeatures = Array.isArray(item.features);
  const hasExplicitTemplates = Array.isArray(item.includedTemplateIds);

  return {
    planKey: item.planKey.trim(),
    name:
      typeof item.name === 'string' && item.name.trim()
        ? item.name.trim().slice(0, 80)
        : (fallback?.name ?? item.planKey),
    description:
      typeof item.description === 'string'
        ? item.description.trim().slice(0, 500)
        : (fallback?.description ?? ''),
    priceXof:
      Number.isFinite(priceRaw) && priceRaw >= 0
        ? Math.min(MAX_SUBSCRIPTION_PRICE_XOF, Math.floor(priceRaw))
        : (fallback?.priceXof ?? 0),
    durationDays:
      Number.isFinite(durationRaw) && durationRaw >= MIN_SUBSCRIPTION_DURATION_DAYS
        ? Math.min(MAX_SUBSCRIPTION_DURATION_DAYS, Math.floor(durationRaw))
        : (fallback?.durationDays ?? 30),
    includesAi:
      typeof item.includesAi === 'boolean' ? item.includesAi : (fallback?.includesAi ?? false),
    includesOnlineCv:
      typeof item.includesOnlineCv === 'boolean'
        ? item.includesOnlineCv
        : (fallback?.includesOnlineCv ?? false),
    isActive: typeof item.isActive === 'boolean' ? item.isActive : (fallback?.isActive ?? true),
    features: hasExplicitFeatures ? sanitizeSubscriptionFeatures(item.features) : [...baseFeatures],
    includedTemplateIds: hasExplicitTemplates
      ? sanitizeTemplateIds(item.includedTemplateIds)
      : [...baseTemplates],
    badge:
      typeof item.badge === 'string'
        ? item.badge.trim().slice(0, 40)
        : (fallback?.badge ?? ''),
    isHighlighted:
      typeof item.isHighlighted === 'boolean'
        ? item.isHighlighted
        : (fallback?.isHighlighted ?? false),
    sortOrder:
      Number.isFinite(sortRaw) ? Math.max(0, Math.min(9999, Math.floor(sortRaw))) : (fallback?.sortOrder ?? 100),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : (fallback?.updatedAt ?? null),
  };
}

export function mergeSubscriptionPlans(
  rawPlans: Array<Partial<SubscriptionPlan> & { planKey?: string }> | null | undefined
): SubscriptionPlan[] {
  const byKey = new Map<SubscriptionPlanKey, SubscriptionPlan>();
  for (const def of DEFAULT_SUBSCRIPTION_PLANS) {
    byKey.set(def.planKey, {
      ...def,
      features: [...def.features],
      includedTemplateIds: [...def.includedTemplateIds],
    });
  }
  if (Array.isArray(rawPlans)) {
    for (const item of rawPlans) {
      if (!item || !isValidSubscriptionPlanKey(item.planKey)) continue;
      const cleanKey = item.planKey.trim();
      const base = byKey.get(cleanKey);
      byKey.set(cleanKey, normalizePlan({ ...item, planKey: cleanKey }, base));
    }
  }
  return Array.from(byKey.values()).sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, 'fr');
  });
}

export function isSubscriptionRecordActive(
  sub: Pick<UserSubscriptionRecord, 'status' | 'expiresAt'>,
  nowMs: number = Date.now()
): boolean {
  if (sub.status !== 'active') return false;
  const exp = new Date(sub.expiresAt).getTime();
  return Number.isFinite(exp) && exp > nowMs;
}

export function resolveSubscriptionTemplateIds(
  sub: Pick<UserSubscriptionRecord, 'planKey' | 'includedTemplateIds'>
): string[] {
  if (Array.isArray(sub.includedTemplateIds)) {
    return sanitizeTemplateIds(sub.includedTemplateIds);
  }
  return getPassIncludedTemplateIds(sub.planKey);
}

export function computeSubscriptionEntitlements(
  subscriptions: UserSubscriptionRecord[],
  nowMs: number = Date.now()
): SubscriptionEntitlements {
  let aiExpiryMs = 0;
  let onlineExpiryMs = 0;
  const activePlanKeySet = new Set<SubscriptionPlanKey>();
  const includedSet = new Set<string>();

  for (const sub of subscriptions) {
    if (!isSubscriptionRecordActive(sub, nowMs)) continue;
    const exp = new Date(sub.expiresAt).getTime();
    if (isValidSubscriptionPlanKey(sub.planKey)) {
      activePlanKeySet.add(sub.planKey);
    }
    for (const tplId of resolveSubscriptionTemplateIds(sub)) {
      includedSet.add(tplId);
    }
    if (sub.includesAi && exp > aiExpiryMs) {
      aiExpiryMs = exp;
    }
    if (sub.includesOnlineCv && exp > onlineExpiryMs) {
      onlineExpiryMs = exp;
    }
  }

  const passIncludedTemplateIds = Array.from(includedSet);
  return {
    hasAi: aiExpiryMs > nowMs,
    hasOnlineCv: onlineExpiryMs > nowMs,
    aiExpiresAt: aiExpiryMs > nowMs ? new Date(aiExpiryMs).toISOString() : null,
    onlineCvExpiresAt: onlineExpiryMs > nowMs ? new Date(onlineExpiryMs).toISOString() : null,
    activePlanKeys: Array.from(activePlanKeySet),
    passTemplateLimit: passIncludedTemplateIds.length,
    passIncludedTemplateIds,
  };
}

export function hasActiveAiSubscription(
  subscriptions: UserSubscriptionRecord[],
  nowMs: number = Date.now()
): boolean {
  return computeSubscriptionEntitlements(subscriptions, nowMs).hasAi;
}

export function hasActiveOnlineCvSubscription(
  subscriptions: UserSubscriptionRecord[],
  nowMs: number = Date.now()
): boolean {
  return computeSubscriptionEntitlements(subscriptions, nowMs).hasOnlineCv;
}

export function formatSubscriptionPeriodLabel(durationDays: number = 30): string {
  if (durationDays === 1) return 'jour';
  if (durationDays === 365) return 'an';
  return `${durationDays} jours`;
}

export function formatSubscriptionPriceLabel(priceXof: number, durationDays: number = 30): string {
  const safePrice = Number.isFinite(priceXof) && priceXof > 0 ? Math.floor(priceXof) : 0;
  const period = formatSubscriptionPeriodLabel(durationDays);
  if (safePrice === 0) return `Gratuit / ${period}`;
  return `${safePrice.toLocaleString('fr-FR')} FCFA / ${period}`;
}

export function formatExpiryDateFr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function computeRemainingDays(
  iso: string | null | undefined,
  nowMs: number = Date.now()
): number {
  if (!iso) return 0;
  const exp = new Date(iso).getTime();
  if (!Number.isFinite(exp) || exp <= nowMs) return 0;
  return Math.max(1, Math.ceil((exp - nowMs) / (1000 * 60 * 60 * 24)));
}

export interface ActiveSubscriptionItem {
  id: string;
  planKey: SubscriptionPlanKey;
  name: string;
  expiresAt: string;
  remainingDays: number;
  expiryDateLabel: string;
  includesAi: boolean;
  includesOnlineCv: boolean;
  templateCount: number;
}

export interface ActiveSubscriptionsSummary {
  hasAny: boolean;
  primary: ActiveSubscriptionItem | null;
  items: ActiveSubscriptionItem[];
  totalCount: number;
  entitlements: SubscriptionEntitlements;
  perks: string[];
}

export function summarizeActiveSubscriptions(
  subscriptions: UserSubscriptionRecord[],
  plans: SubscriptionPlan[] = DEFAULT_SUBSCRIPTION_PLANS,
  nowMs: number = Date.now()
): ActiveSubscriptionsSummary {
  const entitlements = computeSubscriptionEntitlements(subscriptions, nowMs);
  const planByKey = new Map<SubscriptionPlanKey, SubscriptionPlan>();
  for (const plan of plans) {
    planByKey.set(plan.planKey, plan);
  }

  // Deduplicate active records by planKey keeping the furthest expiry date
  const bestByPlanKey = new Map<SubscriptionPlanKey, UserSubscriptionRecord>();
  for (const sub of subscriptions) {
    if (!isSubscriptionRecordActive(sub, nowMs)) continue;
    if (!isValidSubscriptionPlanKey(sub.planKey)) continue;
    const current = bestByPlanKey.get(sub.planKey);
    if (
      !current ||
      new Date(sub.expiresAt).getTime() > new Date(current.expiresAt).getTime()
    ) {
      bestByPlanKey.set(sub.planKey, sub);
    }
  }

  const items: ActiveSubscriptionItem[] = Array.from(bestByPlanKey.values())
    .sort((a, b) => {
      const score = (sub: UserSubscriptionRecord) => {
        const tplCount = resolveSubscriptionTemplateIds(sub).length;
        return (sub.includesAi ? 200 : 0) + (sub.includesOnlineCv ? 100 : 0) + tplCount;
      };
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return new Date(b.expiresAt).getTime() - new Date(a.expiresAt).getTime();
    })
    .map((sub) => {
      const matchedPlan = planByKey.get(sub.planKey);
      const name = (matchedPlan?.name || sub.planName || sub.planKey).trim();
      const tplCount = Array.isArray(sub.includedTemplateIds)
        ? resolveSubscriptionTemplateIds(sub).length
        : matchedPlan
          ? matchedPlan.includedTemplateIds.length
          : getPassTemplateLimit(sub.planKey);
      return {
        id: sub.id,
        planKey: sub.planKey,
        name,
        expiresAt: sub.expiresAt,
        remainingDays: computeRemainingDays(sub.expiresAt, nowMs),
        expiryDateLabel: formatExpiryDateFr(sub.expiresAt),
        includesAi: sub.includesAi,
        includesOnlineCv: sub.includesOnlineCv,
        templateCount: tplCount,
      };
    });

  const perks: string[] = [];
  if (entitlements.passTemplateLimit > 0) {
    perks.push(`${entitlements.passTemplateLimit} modèles CV`);
    perks.push('12 en-têtes lettres');
  }
  if (entitlements.hasAi) {
    perks.push('Outils IA & PDF (4/modèle, 16 max.)');
  }
  if (entitlements.hasOnlineCv) {
    perks.push('CV en ligne public');
  }

  return {
    hasAny: items.length > 0,
    primary: items[0] ?? null,
    items,
    totalCount: items.length,
    entitlements,
    perks,
  };
}

export interface SubscriptionPlanValidatedInput {
  name?: string;
  description?: string;
  priceXof: number;
  durationDays: number;
  includesAi?: boolean;
  includesOnlineCv?: boolean;
  isActive: boolean;
  features?: string[];
  includedTemplateIds?: string[];
  badge?: string;
  isHighlighted?: boolean;
  sortOrder?: number;
}

export function validateSubscriptionPlanInput(input: {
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
}):
  | { ok: true; value: SubscriptionPlanValidatedInput }
  | { ok: false; error: string } {
  const price = Number(input.priceXof);
  if (!Number.isInteger(price) || price < 0 || price > MAX_SUBSCRIPTION_PRICE_XOF) {
    return {
      ok: false,
      error: `Le prix doit être un entier entre 0 et ${MAX_SUBSCRIPTION_PRICE_XOF.toLocaleString('fr-FR')} FCFA.`,
    };
  }
  const duration = Number(input.durationDays ?? 30);
  if (
    !Number.isInteger(duration) ||
    duration < MIN_SUBSCRIPTION_DURATION_DAYS ||
    duration > MAX_SUBSCRIPTION_DURATION_DAYS
  ) {
    return {
      ok: false,
      error: `La durée doit être un entier entre ${MIN_SUBSCRIPTION_DURATION_DAYS} et ${MAX_SUBSCRIPTION_DURATION_DAYS} jours.`,
    };
  }

  const out: SubscriptionPlanValidatedInput = {
    priceXof: price,
    durationDays: duration,
    isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
  };

  if (typeof input.name === 'string') {
    const trimmed = input.name.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      return { ok: false, error: 'Le nom de la formule doit contenir entre 2 et 80 caractères.' };
    }
    out.name = trimmed;
  }
  if (typeof input.description === 'string') {
    out.description = input.description.trim().slice(0, 500);
  }
  if (typeof input.includesAi === 'boolean') {
    out.includesAi = input.includesAi;
  }
  if (typeof input.includesOnlineCv === 'boolean') {
    out.includesOnlineCv = input.includesOnlineCv;
  }
  if (Array.isArray(input.features)) {
    out.features = sanitizeSubscriptionFeatures(input.features);
  }
  if (Array.isArray(input.includedTemplateIds)) {
    out.includedTemplateIds = sanitizeTemplateIds(input.includedTemplateIds);
  }
  if (typeof input.badge === 'string') {
    out.badge = input.badge.trim().slice(0, 40);
  }
  if (typeof input.isHighlighted === 'boolean') {
    out.isHighlighted = input.isHighlighted;
  }
  if (input.sortOrder !== undefined) {
    const sortNum = Number(input.sortOrder);
    if (!Number.isInteger(sortNum) || sortNum < 0 || sortNum > 9999) {
      return { ok: false, error: 'L’ordre d’affichage doit être un entier entre 0 et 9999.' };
    }
    out.sortOrder = sortNum;
  }

  return { ok: true, value: out };
}
