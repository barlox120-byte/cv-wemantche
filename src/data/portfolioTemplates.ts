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

export const DEFAULT_PORTFOLIO_THEME: PortfolioThemeId = 'agency-yellow';

const LEGACY_THEME_MAP: Record<string, PortfolioThemeId> = {
  'editorial-navy': 'agency-yellow',
  'bento-modern': 'uiux-sunny',
  'obsidian-studio': 'agency-yellow',
  'warm-minimal': 'dev-minimal',
};

export const PORTFOLIO_TEMPLATES: PortfolioTemplateMeta[] = [
  {
    id: 'agency-yellow',
    name: 'Agence Noire & Jaune',
    tagline: 'Audacieux & complet',
    description:
      'En-tête éditorial 3 zones, héro split avec portrait, bande de chiffres clés tabulaires, services interactifs numérotés, projets bento/grille/liste, équipe et témoignages.',
    audience: 'Agences, consultants, directeurs créatifs, freelances',
    isDark: true,
    defaultAccent: '#F6D91A',
    canvasBg: '#0D0E0D',
    surfaceBg: '#181A18',
    inkColor: '#F8FAFC',
  },
  {
    id: 'designer-amber',
    name: 'Designer Crème & Ambre',
    tagline: 'Éditorial & chaleureux',
    description:
      'Monographie chaleureuse sur fond crème, typographie soignée, bandeau éditorial, accordéon services numéroté, galerie projets et section À propos avec signature.',
    audience: 'Product designers, UI/UX, créatifs, indépendants',
    isDark: false,
    defaultAccent: '#F59E0B',
    canvasBg: '#FBF8F1',
    surfaceBg: '#FFFFFF',
    inkColor: '#16120E',
  },
  {
    id: 'dev-minimal',
    name: 'Développeur Minimaliste',
    tagline: 'Épuré & technique',
    description:
      'Style éditorial papier clair, barre 3 zones, compétences structurées, projets bento/grille/liste, frise d’expérience et contact direct.',
    audience: 'Développeurs, ingénieurs, data, DevOps',
    isDark: false,
    defaultAccent: '#111827',
    canvasBg: '#FAF9F6',
    surfaceBg: '#FFFFFF',
    inkColor: '#111827',
  },
  {
    id: 'uiux-sunny',
    name: 'UI/UX Bleu & Soleil',
    tagline: 'Frais & visuel',
    description:
      'Mise en page lumineuse et structurée, portrait encadré, jauges de compétences sobres, grille de services et galerie projets filtrable par catégorie.',
    audience: 'Designers UI/UX, intégrateurs web, communicants',
    isDark: false,
    defaultAccent: '#1D8BF1',
    canvasBg: '#FFFFFF',
    surfaceBg: '#F1F5F9',
    inkColor: '#0F172A',
  },
  {
    id: 'classic-a4',
    name: 'Feuille A4 Classique',
    tagline: 'Format CV officiel',
    description:
      'Affiche directement votre mise en page A4 telle que conçue dans le Studio CV.',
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
  docOrTheme?: CVDocument | PortfolioThemeId | string | null
): PortfolioThemeId {
  const raw =
    typeof docOrTheme === 'string'
      ? docOrTheme
      : docOrTheme && typeof docOrTheme === 'object'
        ? docOrTheme.portfolioTheme
        : undefined;

  if (typeof raw === 'string') {
    if (VALID_THEME_IDS.has(raw)) {
      return raw as PortfolioThemeId;
    }
    if (raw in LEGACY_THEME_MAP) {
      return LEGACY_THEME_MAP[raw];
    }
  }
  return DEFAULT_PORTFOLIO_THEME;
}

export function getPortfolioTemplateMeta(
  themeId?: PortfolioThemeId | string | null
): PortfolioTemplateMeta {
  const resolved = resolvePortfolioTheme(themeId);
  return PORTFOLIO_TEMPLATES.find((t) => t.id === resolved) || PORTFOLIO_TEMPLATES[0];
}
