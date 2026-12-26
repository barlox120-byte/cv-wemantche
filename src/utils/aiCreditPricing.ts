import { CREDIT_VALUE_XOF, MAX_ADMIN_CREDIT_ADJUSTMENT } from './adminCredits.ts';

export const AI_ACTION_KEYS = [
  'ai_bullet_enhance',
  'ai_studio_refine',
  'ai_cv_import',
  'ai_cover_letter',
  'ai_ats_analysis',
  'ai_interview_prep',
  'ai_studio_generate',
] as const;

export type AiActionKey = (typeof AI_ACTION_KEYS)[number];

export type AiActionCostMap = Record<AiActionKey, number>;

export type AiActionPriceMetaMap = Partial<
  Record<AiActionKey, { priceCredits: number; updatedAt: string | null }>
>;

export interface AiActionDefinition {
  id: AiActionKey;
  label: string;
  studio: string;
  description: string;
  defaultCredits: number;
}

export const AI_ACTION_DEFINITIONS: AiActionDefinition[] = [
  {
    id: 'ai_bullet_enhance',
    label: 'Reformulation IA (résumé ou expérience)',
    studio: 'Studio simple',
    description: 'Amélioration d’un résumé, d’une expérience ou d’une mission dans le CV.',
    defaultCredits: 2,
  },
  {
    id: 'ai_studio_refine',
    label: 'Retouche ciblée du CV',
    studio: 'Studio AI',
    description: 'Modification ciblée d’un CV existant à partir d’une consigne.',
    defaultCredits: 4,
  },
  {
    id: 'ai_cv_import',
    label: 'Import & classement d’un ancien CV',
    studio: 'Studio simple',
    description: 'Extraction et structuration automatique d’un CV PDF, Word ou texte.',
    defaultCredits: 5,
  },
  {
    id: 'ai_cover_letter',
    label: 'Rédaction lettre de motivation IA',
    studio: 'Studio Lettre',
    description: 'Génération d’une lettre personnalisée depuis le CV et l’offre visée.',
    defaultCredits: 5,
  },
  {
    id: 'ai_ats_analysis',
    label: 'Analyse ATS CV + Lettre vs offre',
    studio: 'Analyseur ATS',
    description: 'Audit complet de compatibilité ATS entre le CV, la lettre et l’annonce.',
    defaultCredits: 5,
  },
  {
    id: 'ai_interview_prep',
    label: 'Préparation d’entretien (5 questions)',
    studio: 'Studio simple',
    description: 'Questions probables et pistes de réponses générées selon le poste.',
    defaultCredits: 5,
  },
  {
    id: 'ai_studio_generate',
    label: 'Génération / refonte complète de CV',
    studio: 'Studio AI',
    description: 'Création ou réécriture complète d’un CV (et génération JSON IA).',
    defaultCredits: 10,
  },
];

export const DEFAULT_AI_ACTION_COSTS: AiActionCostMap = {
  ai_bullet_enhance: 2,
  ai_studio_refine: 4,
  ai_cv_import: 5,
  ai_cover_letter: 5,
  ai_ats_analysis: 5,
  ai_interview_prep: 5,
  ai_studio_generate: 10,
};

const VALID_KEY_SET = new Set<string>(AI_ACTION_KEYS);

export function isValidAiActionKey(value: unknown): value is AiActionKey {
  return typeof value === 'string' && VALID_KEY_SET.has(value);
}

export function mergeAiActionCosts(
  rawMap: Record<string, unknown> | null | undefined
): AiActionCostMap {
  const merged: AiActionCostMap = { ...DEFAULT_AI_ACTION_COSTS };
  if (!rawMap || typeof rawMap !== 'object') return merged;
  for (const key of AI_ACTION_KEYS) {
    const val = rawMap[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      merged[key] = Math.min(MAX_ADMIN_CREDIT_ADJUSTMENT, Math.floor(val));
    }
  }
  return merged;
}

export function getAiActionCostCredits(
  actionKey: AiActionKey,
  costMap: Partial<AiActionCostMap> | null | undefined
): number {
  const fallback = DEFAULT_AI_ACTION_COSTS[actionKey] ?? 0;
  if (!costMap) return fallback;
  const raw = costMap[actionKey];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    return fallback;
  }
  return Math.min(MAX_ADMIN_CREDIT_ADJUSTMENT, Math.floor(raw));
}

export function formatAiActionCostLabel(priceCredits: number): string {
  const safe = Number.isFinite(priceCredits) && priceCredits > 0 ? Math.floor(priceCredits) : 0;
  if (safe === 0) return 'Gratuit';
  const xof = safe * CREDIT_VALUE_XOF;
  return `${safe} cr. (${xof.toLocaleString('fr-FR')} FCFA)`;
}

export function formatAiActionCostShort(priceCredits: number): string {
  const safe = Number.isFinite(priceCredits) && priceCredits > 0 ? Math.floor(priceCredits) : 0;
  if (safe === 0) return 'Gratuit';
  return `${safe} cr.`;
}

export function formatAiActionDelta(priceCredits: number): string {
  const safe = Number.isFinite(priceCredits) && priceCredits > 0 ? Math.floor(priceCredits) : 0;
  if (safe === 0) return 'gratuit';
  return `-${safe} cr.`;
}

export function validateAiCostInput(params: {
  unit: 'credits' | 'xof';
  rawValue: string;
}): { ok: true; priceCredits: number } | { ok: false; error: string } {
  const trimmed = String(params.rawValue ?? '').trim().replace(',', '.');
  if (!trimmed) {
    return { ok: false, error: 'Saisissez un montant valide.' };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: 'Le coût doit être supérieur ou égal à 0.' };
  }
  if (params.unit === 'xof') {
    if (num > 0 && num % CREDIT_VALUE_XOF !== 0) {
      return {
        ok: false,
        error: `Saisissez un multiple de ${CREDIT_VALUE_XOF} FCFA.`,
      };
    }
    const credits = Math.floor(num / CREDIT_VALUE_XOF);
    if (credits > MAX_ADMIN_CREDIT_ADJUSTMENT) {
      return { ok: false, error: 'Montant trop élevé.' };
    }
    return { ok: true, priceCredits: credits };
  }
  if (!Number.isInteger(num)) {
    return { ok: false, error: 'Saisissez un nombre entier de crédits.' };
  }
  if (num > MAX_ADMIN_CREDIT_ADJUSTMENT) {
    return { ok: false, error: 'Nombre de crédits trop élevé.' };
  }
  return { ok: true, priceCredits: num };
}
