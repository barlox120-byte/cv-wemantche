export const SUBSCRIPTION_PLAN_KEYS = [
  'ai_monthly',
  'online_cv_monthly',
  'pro_bundle_monthly',
] as const;

export type SubscriptionPlanKey = (typeof SUBSCRIPTION_PLAN_KEYS)[number];

export type SubscriptionStatus = 'active' | 'expired' | 'revoked';

export const SUBSCRIPTION_PACK_PREFIX = 'sub:';
export const MAX_SUBSCRIPTION_PRICE_XOF = 10_000_000;
export const MIN_SUBSCRIPTION_DURATION_DAYS = 1;
export const MAX_SUBSCRIPTION_DURATION_DAYS = 365;

export interface SubscriptionPlan {
  planKey: SubscriptionPlanKey;
  name: string;
  description: string;
  priceXof: number;
  durationDays: number;
  includesAi: boolean;
  includesOnlineCv: boolean;
  isActive: boolean;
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
  fedapayTxId?: string | null;
  grantedBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/**
 * Modèles de CV inclus dans chaque Pass (les 5 du Pass Sprint 30j sont un sous-ensemble
 * des 13 du Pass Recherche 90j). Les achats à l'unité s'ajoutent à vie par-dessus.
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
      '5 modèles de CV & 12 en-têtes de lettres + jusqu’à 4 PDF/modèle (16 au total) + outils IA + connecteur MCP (3 compte + 17 suite CV/lettres/candidatures/ATS = 20 outils) pendant 30 jours. Paiement unique, sans prélèvement automatique.',
    priceXof: 3000,
    durationDays: 30,
    includesAi: true,
    includesOnlineCv: false,
    isActive: true,
    updatedAt: null,
  },
  {
    planKey: 'online_cv_monthly',
    name: 'Portfolio 30j',
    description:
      'Publication et mise à jour de votre CV en ligne public (lien personnalisé, formulaire recruteur, statistiques) + connecteur MCP CV en ligne (3 compte + 67 portfolio = 70 outils : ChatGPT, Claude, Gemini) pendant 30 jours. Paiement unique.',
    priceXof: 1000,
    durationDays: 30,
    includesAi: false,
    includesOnlineCv: true,
    isActive: true,
    updatedAt: null,
  },
  {
    planKey: 'pro_bundle_monthly',
    name: 'Pass Recherche 90j',
    description:
      'Tout inclus pendant 90 jours : 13 modèles de CV & 12 en-têtes de lettres, jusqu’à 4 PDF/modèle (16 au total), IA complète, CV en ligne public hébergé et connecteur MCP complet (3 + 17 + 67 = 87 outils : ChatGPT, Claude, Gemini). Paiement unique, sans engagement.',
    priceXof: 6000,
    durationDays: 90,
    includesAi: true,
    includesOnlineCv: true,
    isActive: true,
    updatedAt: null,
  },
];

const VALID_PLAN_KEYS = new Set<string>(SUBSCRIPTION_PLAN_KEYS);

export function isValidSubscriptionPlanKey(value: unknown): value is SubscriptionPlanKey {
  return typeof value === 'string' && VALID_PLAN_KEYS.has(value);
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

export function mergeSubscriptionPlans(
  rawPlans: Array<Partial<SubscriptionPlan> & { planKey?: string }> | null | undefined
): SubscriptionPlan[] {
  const byKey = new Map<SubscriptionPlanKey, SubscriptionPlan>();
  for (const def of DEFAULT_SUBSCRIPTION_PLANS) {
    byKey.set(def.planKey, { ...def });
  }
  if (Array.isArray(rawPlans)) {
    for (const item of rawPlans) {
      if (!item || !isValidSubscriptionPlanKey(item.planKey)) continue;
      const base = byKey.get(item.planKey)!;
      const priceRaw = Number(item.priceXof);
      const durationRaw = Number(item.durationDays);
      byKey.set(item.planKey, {
        planKey: item.planKey,
        name:
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim().slice(0, 80)
            : base.name,
        description:
          typeof item.description === 'string'
            ? item.description.trim().slice(0, 320)
            : base.description,
        priceXof:
          Number.isFinite(priceRaw) && priceRaw >= 0
            ? Math.min(MAX_SUBSCRIPTION_PRICE_XOF, Math.floor(priceRaw))
            : base.priceXof,
        durationDays:
          Number.isFinite(durationRaw) && durationRaw >= MIN_SUBSCRIPTION_DURATION_DAYS
            ? Math.min(MAX_SUBSCRIPTION_DURATION_DAYS, Math.floor(durationRaw))
            : base.durationDays,
        includesAi:
          typeof item.includesAi === 'boolean' ? item.includesAi : base.includesAi,
        includesOnlineCv:
          typeof item.includesOnlineCv === 'boolean'
            ? item.includesOnlineCv
            : base.includesOnlineCv,
        isActive: typeof item.isActive === 'boolean' ? item.isActive : base.isActive,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : base.updatedAt,
      });
    }
  }
  return SUBSCRIPTION_PLAN_KEYS.map((k) => byKey.get(k)!);
}

export function isSubscriptionRecordActive(
  sub: Pick<UserSubscriptionRecord, 'status' | 'expiresAt'>,
  nowMs: number = Date.now()
): boolean {
  if (sub.status !== 'active') return false;
  const exp = new Date(sub.expiresAt).getTime();
  return Number.isFinite(exp) && exp > nowMs;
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
      for (const tplId of getPassIncludedTemplateIds(sub.planKey)) {
        includedSet.add(tplId);
      }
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

const PLAN_DISPLAY_PRIORITY: Record<SubscriptionPlanKey, number> = {
  pro_bundle_monthly: 3,
  ai_monthly: 2,
  online_cv_monthly: 1,
};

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
      const prioDiff =
        (PLAN_DISPLAY_PRIORITY[b.planKey] || 0) - (PLAN_DISPLAY_PRIORITY[a.planKey] || 0);
      if (prioDiff !== 0) return prioDiff;
      return new Date(b.expiresAt).getTime() - new Date(a.expiresAt).getTime();
    })
    .map((sub) => {
      const matchedPlan = planByKey.get(sub.planKey) ?? getDefaultSubscriptionPlan(sub.planKey);
      const name = (matchedPlan?.name || sub.planName || sub.planKey).trim();
      return {
        id: sub.id,
        planKey: sub.planKey,
        name,
        expiresAt: sub.expiresAt,
        remainingDays: computeRemainingDays(sub.expiresAt, nowMs),
        expiryDateLabel: formatExpiryDateFr(sub.expiresAt),
        includesAi: sub.includesAi,
        includesOnlineCv: sub.includesOnlineCv,
        templateCount: getPassTemplateLimit(sub.planKey),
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

export function validateSubscriptionPlanInput(input: {
  name?: unknown;
  description?: unknown;
  priceXof?: unknown;
  durationDays?: unknown;
  isActive?: unknown;
}):
  | {
      ok: true;
      value: {
        name?: string;
        description?: string;
        priceXof: number;
        durationDays: number;
        isActive: boolean;
      };
    }
  | { ok: false; error: string } {
  const price = Number(input.priceXof);
  if (!Number.isInteger(price) || price < 0 || price > MAX_SUBSCRIPTION_PRICE_XOF) {
    return {
      ok: false,
      error: `Le prix mensuel doit être un entier entre 0 et ${MAX_SUBSCRIPTION_PRICE_XOF.toLocaleString('fr-FR')} FCFA.`,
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

  const out: {
    name?: string;
    description?: string;
    priceXof: number;
    durationDays: number;
    isActive: boolean;
  } = {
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
    out.description = input.description.trim().slice(0, 320);
  }

  return { ok: true, value: out };
}
