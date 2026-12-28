import { CREDIT_VALUE_XOF, MAX_ADMIN_CREDIT_ADJUSTMENT } from './adminCredits';

export const DEFAULT_TEMPLATE_PRICE_XOF = 1000;
export const DEFAULT_TEMPLATE_PRICE_CREDITS = Math.floor(
  DEFAULT_TEMPLATE_PRICE_XOF / CREDIT_VALUE_XOF
);

export type TemplatePriceMap = Record<string, number>;

export interface TemplatePriceEntry {
  templateId: string;
  priceCredits: number;
  updatedAt: string | null;
}

export function getTemplatePriceCredits(
  templateId: string,
  priceMap: TemplatePriceMap | null | undefined
): number {
  if (!priceMap || !templateId) return 0;
  const raw = priceMap[templateId];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0;
  return Math.floor(raw);
}

export function getEffectiveTemplatePriceCredits(
  templateId: string,
  priceMap: TemplatePriceMap | null | undefined
): number {
  const explicit = getTemplatePriceCredits(templateId, priceMap);
  return explicit > 0 ? explicit : DEFAULT_TEMPLATE_PRICE_CREDITS;
}

export function formatTemplatePriceLabel(priceCredits: number): string {
  const safe = Number.isFinite(priceCredits) && priceCredits > 0 ? Math.floor(priceCredits) : 0;
  if (safe === 0) return 'Gratuit';
  const xof = safe * CREDIT_VALUE_XOF;
  return `${xof.toLocaleString('fr-FR')} FCFA (${safe} cr)`;
}

export function formatTemplatePriceShort(priceCredits: number): string {
  const safe = Number.isFinite(priceCredits) && priceCredits > 0 ? Math.floor(priceCredits) : 0;
  if (safe === 0) return 'Gratuit';
  return `${(safe * CREDIT_VALUE_XOF).toLocaleString('fr-FR')} FCFA`;
}

export function formatTemplatePriceCredits(priceCredits: number): string {
  const safe = Number.isFinite(priceCredits) && priceCredits > 0 ? Math.floor(priceCredits) : 0;
  if (safe === 0) return 'Gratuit';
  return `${safe.toLocaleString('fr-FR')} crédit${safe > 1 ? 's' : ''}`;
}

export function isTemplateUnlockedForUser(input: {
  templateId: string;
  priceCredits: number;
  unlockedIds: string[];
  isAdmin?: boolean;
  hasActivePass?: boolean;
  passIncludedTemplateIds?: string[];
}): boolean {
  if (input.isAdmin) return true;
  if (input.priceCredits <= 0) return true;
  if (input.unlockedIds.includes(input.templateId)) return true;
  if (Array.isArray(input.passIncludedTemplateIds)) {
    return input.passIncludedTemplateIds.includes(input.templateId);
  }
  return Boolean(input.hasActivePass);
}

export function validateTemplatePriceInput(input: {
  unit: 'credits' | 'xof';
  rawValue: string | number;
}): { ok: true; priceCredits: number } | { ok: false; error: string } {
  const cleaned =
    typeof input.rawValue === 'number'
      ? input.rawValue
      : Number(String(input.rawValue).replace(/\s+/g, '').replace(',', '.'));

  if (!Number.isFinite(cleaned) || cleaned < 0) {
    return { ok: false, error: 'Le tarif doit être supérieur ou égal à 0.' };
  }
  if (cleaned === 0) {
    return { ok: true, priceCredits: 0 };
  }

  let credits: number;
  if (input.unit === 'xof') {
    if (cleaned < CREDIT_VALUE_XOF) {
      return {
        ok: false,
        error: `Saisissez 0 (gratuit) ou au moins ${CREDIT_VALUE_XOF} FCFA (1 crédit).`,
      };
    }
    credits = Math.floor(Math.round(cleaned) / CREDIT_VALUE_XOF);
  } else {
    if (!Number.isInteger(cleaned)) {
      return { ok: false, error: 'Le prix en crédits doit être un nombre entier.' };
    }
    credits = cleaned;
  }

  if (credits > MAX_ADMIN_CREDIT_ADJUSTMENT) {
    return {
      ok: false,
      error: `Le tarif maximal est de ${MAX_ADMIN_CREDIT_ADJUSTMENT.toLocaleString('fr-FR')} crédits.`,
    };
  }

  return { ok: true, priceCredits: credits };
}

export function recommendCreditPackForShortfall<T extends { credits: number; price: number }>(
  missingCredits: number,
  packs: T[]
): T | null {
  if (!Array.isArray(packs) || packs.length === 0) return null;
  const sorted = [...packs].sort((a, b) => a.credits - b.credits);
  const needed = Math.max(1, Math.ceil(Number.isFinite(missingCredits) ? missingCredits : 0));
  return sorted.find((p) => p.credits >= needed) ?? sorted[sorted.length - 1];
}

