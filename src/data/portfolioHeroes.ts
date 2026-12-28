import type { PortfolioHeroVariant } from '../types/wemantche';

export interface PortfolioHeroMeta {
  id: PortfolioHeroVariant;
  name: string;
  tagline: string;
  description: string;
  /** True for custom switchable hero layouts unlocked when using/buying a template */
  isCustomLayout: boolean;
}

export const DEFAULT_HERO_VARIANT: PortfolioHeroVariant = 'theme-default';

export const PORTFOLIO_HERO_VARIANTS: PortfolioHeroMeta[] = [
  {
    id: 'theme-default',
    name: 'Classique du thème',
    tagline: 'Original',
    description: 'Conserve la mise en page héro d’origine du modèle choisi.',
    isCustomLayout: false,
  },
  {
    id: 'centered-arch',
    name: 'Arche & Ruban',
    tagline: 'Portrait centré',
    description:
      'Portrait en arche centré entouré d’un ruban accent fluide, badge circulaire Discutons, nom monumental et bandeau de références.',
    isCustomLayout: true,
  },
  {
    id: 'editorial-glow',
    name: 'Éditorial Halo',
    tagline: 'Split lumineux',
    description:
      'Badge de disponibilité, titre épuré avec final en italique coloré et grand portrait fondu dans un halo accent doux.',
    isCustomLayout: true,
  },
  {
    id: 'geometric-circle',
    name: 'Cercle Géométrique',
    tagline: 'Moderne & net',
    description:
      'Présentation directe à gauche avec boutons pilules Contact et CV, portrait découpé sur cercle doux et formes géométriques.',
    isCustomLayout: true,
  },
  {
    id: 'glass-showcase',
    name: 'Vitrine Verre',
    tagline: 'Cartes flottantes',
    description:
      'Titre serif monumental, métrique clé, portrait sur carte dégradée avec badges en verre dépoli (stats & projet phare) et barre d’atouts.',
    isCustomLayout: true,
  },
];

const VALID_HERO_VARIANT_IDS = new Set<string>(PORTFOLIO_HERO_VARIANTS.map((h) => h.id));

export function resolveHeroVariant(raw?: string | null): PortfolioHeroVariant {
  if (typeof raw === 'string' && VALID_HERO_VARIANT_IDS.has(raw)) {
    return raw as PortfolioHeroVariant;
  }
  return DEFAULT_HERO_VARIANT;
}

export function getHeroVariantMeta(variant?: string | null): PortfolioHeroMeta {
  const resolved = resolveHeroVariant(variant);
  return PORTFOLIO_HERO_VARIANTS.find((h) => h.id === resolved) || PORTFOLIO_HERO_VARIANTS[0];
}
