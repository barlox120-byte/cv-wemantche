import { CVDocument, PortfolioThemeId } from '../types/wemantche';

export interface PortfolioTemplateMeta {
  id: PortfolioThemeId;
  name: string;
  tagline: string;
  description: string;
  audience: string;
  isDark: boolean;
  defaultAccent: string;
  canvasBg: string;
  surfaceBg: string;
  inkColor: string;
}

export const DEFAULT_PORTFOLIO_THEME: PortfolioThemeId = 'editorial-navy';

export const PORTFOLIO_TEMPLATES: PortfolioTemplateMeta[] = [
  {
    id: 'editorial-navy',
    name: 'Éditorial Exécutif',
    tagline: 'Élégant & structuré',
    description: 'Mise en page éditoriale lumineuse avec typographie serif, frise de carrière et cartes projets.',
    audience: 'Managers, finance, conseil, cadres',
    isDark: false,
    defaultAccent: '#0057B8',
    canvasBg: '#F6F8FB',
    surfaceBg: '#FFFFFF',
    inkColor: '#0B1F33',
  },
  {
    id: 'bento-modern',
    name: 'Bento Moderne',
    tagline: 'Dynamique & modulaire',
    description: 'Grille modulaire contemporaine avec chiffres clés, matrice de compétences et projets en vedette.',
    audience: 'Produit, marketing, tech, freelances',
    isDark: false,
    defaultAccent: '#0F62FE',
    canvasBg: '#EEF2F7',
    surfaceBg: '#FFFFFF',
    inkColor: '#0B172A',
  },
  {
    id: 'obsidian-studio',
    name: 'Obsidian Studio',
    tagline: 'Sombre & créatif',
    description: 'Portfolio nocturne haut contraste au style studio numérique avec accents nets et grille de projets.',
    audience: 'Développeurs, designers, data, créatifs',
    isDark: true,
    defaultAccent: '#38BDF8',
    canvasBg: '#080C14',
    surfaceBg: '#101724',
    inkColor: '#F1F5F9',
  },
  {
    id: 'warm-minimal',
    name: 'Minimaliste Chaleureux',
    tagline: 'Épuré & intemporel',
    description: 'Fond papier ivoire apaisant, rythme de lecture en colonne centrale et séparateurs fins.',
    audience: 'Juristes, enseignants, dirigeants, chercheurs',
    isDark: false,
    defaultAccent: '#9A3412',
    canvasBg: '#FAF7F2',
    surfaceBg: '#FFFFFF',
    inkColor: '#1F1B16',
  },
  {
    id: 'classic-a4',
    name: 'Feuille A4 Classique',
    tagline: 'Format CV officiel',
    description: 'Affiche directement votre mise en page A4 telle que conçue dans le Studio CV.',
    audience: 'Candidatures formelles & RH',
    isDark: false,
    defaultAccent: '#0057B8',
    canvasBg: '#EFF4FA',
    surfaceBg: '#FFFFFF',
    inkColor: '#0B1F33',
  },
];

const VALID_THEME_IDS = new Set<string>(PORTFOLIO_TEMPLATES.map((t) => t.id));

export function resolvePortfolioTheme(
  docOrTheme?: CVDocument | PortfolioThemeId | null
): PortfolioThemeId {
  if (typeof docOrTheme === 'string' && VALID_THEME_IDS.has(docOrTheme)) {
    return docOrTheme as PortfolioThemeId;
  }
  if (docOrTheme && typeof docOrTheme === 'object') {
    const candidate = docOrTheme.portfolioTheme;
    if (typeof candidate === 'string' && VALID_THEME_IDS.has(candidate)) {
      return candidate as PortfolioThemeId;
    }
  }
  return DEFAULT_PORTFOLIO_THEME;
}

export function getPortfolioTemplateMeta(themeId?: PortfolioThemeId | string | null): PortfolioTemplateMeta {
  const resolved = resolvePortfolioTheme(
    typeof themeId === 'string' ? (themeId as PortfolioThemeId) : undefined
  );
  return PORTFOLIO_TEMPLATES.find((t) => t.id === resolved) || PORTFOLIO_TEMPLATES[0];
}
