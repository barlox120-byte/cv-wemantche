import { PORTFOLIO_TEMPLATES, PortfolioTemplateMeta, resolvePortfolioTheme } from '../data/portfolioTemplates';
import type { CVDocument, CVTemplate, OnlineCVRecord, PortfolioThemeId } from '../types/wemantche';
import { getEffectiveTemplatePriceCredits } from './templatePricing';

/**
 * Dans l'espace « CV en ligne », chaque modèle web ne peut être utilisé
 * qu'une seule fois (1 modèle = 1 CV en ligne maximum par utilisateur).
 */
export const MAX_ONLINE_CVS_PER_THEME = 1;

/**
 * Modèle de CV en ligne inclus d'office avec un Pass Portfolio actif.
 */
export const PASS_INCLUDED_ONLINE_THEME_IDS: PortfolioThemeId[] = ['agency-yellow'];

/**
 * Identifiant stocké dans `cv_template_prices` / `unlocked_templates`
 * pour éviter toute collision avec les identifiants des modèles CV A4.
 */
export function getOnlineThemeUnlockId(themeId: PortfolioThemeId): string {
  return `online-${themeId}`;
}

export function getOnlineThemePriceCredits(
  themeId: PortfolioThemeId,
  templatePrices: Record<string, number>
): number {
  return getEffectiveTemplatePriceCredits(getOnlineThemeUnlockId(themeId), templatePrices);
}

export function isOnlineThemeUnlockedForUser(params: {
  themeId: PortfolioThemeId;
  priceCredits: number;
  unlockedIds: string[];
  isAdmin: boolean;
  hasActiveOnlineCvPass: boolean;
}): boolean {
  if (params.isAdmin) return true;
  if (params.priceCredits <= 0) return true;
  if (params.unlockedIds.includes(getOnlineThemeUnlockId(params.themeId))) return true;
  if (
    params.hasActiveOnlineCvPass &&
    PASS_INCLUDED_ONLINE_THEME_IDS.includes(params.themeId)
  ) {
    return true;
  }
  return false;
}

/**
 * Calcule quels CV occupent déjà chaque modèle de CV en ligne.
 * Ne compte que les CV explicitement associés à un thème (`doc.portfolioTheme`)
 * ou déjà enregistrés/publiés en ligne (`onlineByCvId`), afin qu'un CV papier
 * vierge ne bloque pas artificiellement le thème par défaut.
 */
export function getOnlineThemeUsageMap(
  cvList: CVDocument[],
  onlineByCvId: Map<string, OnlineCVRecord>,
  excludeCvId?: string
): Map<PortfolioThemeId, CVDocument[]> {
  const usage = new Map<PortfolioThemeId, CVDocument[]>();
  for (const tpl of PORTFOLIO_TEMPLATES) {
    usage.set(tpl.id, []);
  }
  for (const doc of cvList) {
    if (excludeCvId && doc.id === excludeCvId) continue;
    const isOnlineTracked = onlineByCvId.has(doc.id) || Boolean(doc.portfolioTheme);
    if (!isOnlineTracked) continue;
    const themeId = resolvePortfolioTheme(doc);
    const list = usage.get(themeId) || [];
    list.push(doc);
    usage.set(themeId, list);
  }
  return usage;
}

export function canUseOnlineTheme(params: {
  themeId: PortfolioThemeId;
  cvList: CVDocument[];
  onlineByCvId: Map<string, OnlineCVRecord>;
  isAdmin: boolean;
  excludeCvId?: string;
}): { ok: boolean; usedBy: CVDocument[] } {
  const usage = getOnlineThemeUsageMap(params.cvList, params.onlineByCvId, params.excludeCvId);
  const usedBy = usage.get(params.themeId) || [];
  if (params.isAdmin) {
    return { ok: true, usedBy };
  }
  return {
    ok: usedBy.length < MAX_ONLINE_CVS_PER_THEME,
    usedBy,
  };
}

/**
 * Adapte un thème CV en ligne au format attendu par `UnlockTemplateModal`.
 */
export function toUnlockableOnlineTemplate(
  meta: PortfolioTemplateMeta,
  priceCredits: number
): CVTemplate {
  const unlockId = getOnlineThemeUnlockId(meta.id);
  return {
    id: unlockId,
    name: meta.name,
    family: meta.audience,
    category: 'CV en ligne',
    group: meta.isDark ? 'contraste' : 'marine',
    inspiration: meta.id,
    style: meta.tagline,
    color: { name: meta.name, hex: meta.defaultAccent },
    photo: true,
    ats: 95,
    premium: priceCredits > 0,
    active: true,
    creditCost: priceCredits,
    layout: 'executive-single',
    headerPos: 'executive',
    heading: 'rule',
    entry: 'stacked',
    skills: 'tags',
    frame: 'circle',
    aside: [],
    vars: {
      accent: meta.defaultAccent,
      accent2: meta.surfaceBg,
      side: meta.surfaceBg,
      sideFg: meta.inkColor,
      page: meta.canvasBg,
      font: 'jakarta',
      radius: '12px',
      rule: '#E1EAF8',
    },
    supportedSections: [],
    desc: meta.description,
  };
}
