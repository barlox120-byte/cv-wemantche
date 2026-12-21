import {
  CVDocument,
  PortfolioColorMode,
  PortfolioData,
  PortfolioDensity,
  PortfolioFontPairing,
  PortfolioGridStyle,
  PortfolioRadiusStyle,
  PortfolioSection,
  PortfolioSectionType,
  PortfolioStyleConfig,
  PortfolioThemeId,
} from '../types/wemantche';

export const PORTFOLIO_SCHEMA_VERSION = 2;

export interface PortfolioPalettePreset {
  id: string;
  name: string;
  description: string;
  accent: string;
  lightBg: string;
  lightSurface: string;
  lightText: string;
  lightMuted: string;
  lightBorder: string;
  darkBg: string;
  darkSurface: string;
  darkText: string;
  darkMuted: string;
  darkBorder: string;
}

export const PORTFOLIO_PALETTES: PortfolioPalettePreset[] = [
  {
    id: 'solaire',
    name: 'Solaire & Encre',
    description: 'Jaune vif sur carbone ou papier blanc',
    accent: '#F5C400',
    lightBg: '#FFFFFF',
    lightSurface: '#F5F5F4',
    lightText: '#111110',
    lightMuted: '#57534E',
    lightBorder: '#E7E5E4',
    darkBg: '#0D0E0D',
    darkSurface: '#181917',
    darkText: '#F5F5F4',
    darkMuted: '#A8A29E',
    darkBorder: 'rgba(255,255,255,0.10)',
  },
  {
    id: 'ambre',
    name: 'Crème & Ambre',
    description: 'Chaleureux, éditorial et lumineux',
    accent: '#D97706',
    lightBg: '#FAF7F2',
    lightSurface: '#FFFFFF',
    lightText: '#1C1917',
    lightMuted: '#625A52',
    lightBorder: '#E6DFD5',
    darkBg: '#14110E',
    darkSurface: '#1F1B16',
    darkText: '#FAF7F2',
    darkMuted: '#B7AEA3',
    darkBorder: 'rgba(250,247,242,0.11)',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Éditorial',
    description: 'Bleu franc et neutralité suisse',
    accent: '#2563EB',
    lightBg: '#F8FAFC',
    lightSurface: '#FFFFFF',
    lightText: '#0F172A',
    lightMuted: '#475569',
    lightBorder: '#E2E8F0',
    darkBg: '#0A0F1A',
    darkSurface: '#121A2A',
    darkText: '#F1F5F9',
    darkMuted: '#94A3B8',
    darkBorder: 'rgba(241,245,249,0.11)',
  },
  {
    id: 'emeraude',
    name: 'Émeraude Studio',
    description: 'Vert profond, posé et contemporain',
    accent: '#059669',
    lightBg: '#F7FAF9',
    lightSurface: '#FFFFFF',
    lightText: '#0C1713',
    lightMuted: '#4A5D55',
    lightBorder: '#DCE7E2',
    darkBg: '#09110E',
    darkSurface: '#111E19',
    darkText: '#ECFDF5',
    darkMuted: '#94AEA3',
    darkBorder: 'rgba(236,253,245,0.10)',
  },
  {
    id: 'carmin',
    name: 'Carmin Galerie',
    description: 'Rouge éditorial et contraste net',
    accent: '#DC2626',
    lightBg: '#FAFAFA',
    lightSurface: '#FFFFFF',
    lightText: '#141414',
    lightMuted: '#525252',
    lightBorder: '#E5E5E5',
    darkBg: '#0F0D0D',
    darkSurface: '#1B1717',
    darkText: '#FAFAFA',
    darkMuted: '#A3A3A3',
    darkBorder: 'rgba(255,255,255,0.10)',
  },
  {
    id: 'monochrome',
    name: 'Encre & Papier',
    description: 'Noir et blanc intemporel',
    accent: '#18181B',
    lightBg: '#FAF9F6',
    lightSurface: '#FFFFFF',
    lightText: '#111111',
    lightMuted: '#52525B',
    lightBorder: '#E4E2DC',
    darkBg: '#09090B',
    darkSurface: '#141417',
    darkText: '#F4F4F5',
    darkMuted: '#A1A1AA',
    darkBorder: 'rgba(244,244,245,0.11)',
  },
];

export const PORTFOLIO_FONT_PAIRINGS: Record<
  PortfolioFontPairing,
  { label: string; description: string; display: string; body: string }
> = {
  'modern-sans': {
    label: 'Moderne Sans',
    description: 'Plus Jakarta Sans + DM Sans',
    display: "'Plus Jakarta Sans', system-ui, sans-serif",
    body: "'DM Sans', system-ui, sans-serif",
  },
  'editorial-serif': {
    label: 'Éditorial Serif',
    description: 'Playfair Display + Lora',
    display: "'Playfair Display', Georgia, serif",
    body: "'Lora', Georgia, serif",
  },
  'tech-mono': {
    label: 'Technique Mono',
    description: 'Plus Jakarta Sans + JetBrains Mono',
    display: "'Plus Jakarta Sans', system-ui, sans-serif",
    body: "'DM Sans', system-ui, sans-serif",
  },
  'bold-display': {
    label: 'Prestige Cinzel',
    description: 'Cinzel + DM Sans',
    display: "'Cinzel', Georgia, serif",
    body: "'DM Sans', system-ui, sans-serif",
  },
};

export interface PortfolioDesignPreset {
  id: string;
  label: string;
  description: string;
  themeId: PortfolioThemeId;
  style: PortfolioStyleConfig;
}

export const PORTFOLIO_DESIGN_PRESETS: PortfolioDesignPreset[] = [
  {
    id: 'studio-carbone',
    label: 'Studio Carbone',
    description: 'Sombre, contrasté et accent solaire',
    themeId: 'agency-yellow',
    style: {
      paletteId: 'solaire',
      colorMode: 'dark',
      fontPairing: 'modern-sans',
      radius: 'rounded',
      density: 'normal',
      gridColumns: 3,
      projectLayout: 'bento',
    },
  },
  {
    id: 'monographie-chaude',
    label: 'Monographie Chaude',
    description: 'Papier crème, serif éditorial et ambre',
    themeId: 'designer-amber',
    style: {
      paletteId: 'ambre',
      colorMode: 'light',
      fontPairing: 'editorial-serif',
      radius: 'soft',
      density: 'airy',
      gridColumns: 2,
      projectLayout: 'grid',
    },
  },
  {
    id: 'minimal-papier',
    label: 'Minimal Papier',
    description: 'Noir et blanc épuré, angles nets',
    themeId: 'dev-minimal',
    style: {
      paletteId: 'monochrome',
      colorMode: 'light',
      fontPairing: 'tech-mono',
      radius: 'sharp',
      density: 'normal',
      gridColumns: 3,
      projectLayout: 'grid',
    },
  },
  {
    id: 'cobalt-claire',
    label: 'Cobalt Moderne',
    description: 'Toile claire, accent bleu et grille fluide',
    themeId: 'uiux-sunny',
    style: {
      paletteId: 'cobalt',
      colorMode: 'light',
      fontPairing: 'modern-sans',
      radius: 'rounded',
      density: 'normal',
      gridColumns: 3,
      projectLayout: 'bento',
    },
  },
];

export const PORTFOLIO_SECTION_CATALOG: Record<
  PortfolioSectionType,
  { label: string; description: string; defaultTitle: string; defaultSubtitle: string }
> = {
  about: {
    label: 'À propos',
    description: 'Présentation synthétique et vision du parcours',
    defaultTitle: 'À propos',
    defaultSubtitle: 'Mon approche et mes domaines de prédilection',
  },
  stats: {
    label: 'Chiffres clés',
    description: 'Indicateurs quantitatifs d’impact (années, projets, portée)',
    defaultTitle: 'Repères clés',
    defaultSubtitle: 'Quelques résultats mesurables au fil des missions',
  },
  services: {
    label: 'Services & Offres',
    description: 'Prestations détaillées avec mots-clés et spécialités',
    defaultTitle: 'Services',
    defaultSubtitle: 'Ce que je peux construire ou structurer avec vous',
  },
  projects: {
    label: 'Projets & Études de cas',
    description: 'Galerie interactive filtrable avec aperçu plein écran',
    defaultTitle: 'Projets sélectionnés',
    defaultSubtitle: 'Une sélection de réalisations concrètes',
  },
  experience: {
    label: 'Expériences',
    description: 'Frise chronologique des postes et réalisations',
    defaultTitle: 'Parcours professionnel',
    defaultSubtitle: 'Postes occupés et responsabilités récentes',
  },
  skills: {
    label: 'Compétences',
    description: 'Maîtrises techniques et transversales avec niveaux',
    defaultTitle: 'Compétences',
    defaultSubtitle: 'Outils, méthodes et savoir-faire',
  },
  education: {
    label: 'Formations',
    description: 'Diplômes, écoles et parcours académique',
    defaultTitle: 'Formations',
    defaultSubtitle: 'Diplômes et apprentissages structurants',
  },
  team: {
    label: 'Équipe & Références',
    description: 'Collaborateurs, mentors ou personnes de référence',
    defaultTitle: 'Collaborateurs & Références',
    defaultSubtitle: 'Les profils qui accompagnent ou recommandent ce travail',
  },
  testimonials: {
    label: 'Témoignages',
    description: 'Retours clients, managers ou partenaires',
    defaultTitle: 'Témoignages',
    defaultSubtitle: 'Retours d’expérience issus de collaborations réelles',
  },
  faq: {
    label: 'Questions fréquentes',
    description: 'Accordéon de réponses sur vos méthodes et disponibilités',
    defaultTitle: 'Questions fréquentes',
    defaultSubtitle: 'Réponses rapides avant de démarrer un échange',
  },
  awards: {
    label: 'Distinctions & Certifications',
    description: 'Prix, certifications, publications ou reconnaissances',
    defaultTitle: 'Distinctions',
    defaultSubtitle: 'Certifications, prix et étapes marquantes',
  },
  pricing: {
    label: 'Forfaits & Tarifs',
    description: 'Offres structurées avec prix et livrables inclus',
    defaultTitle: 'Modalités d’intervention',
    defaultSubtitle: 'Formats de collaboration adaptables selon votre besoin',
  },
  custom: {
    label: 'Bloc personnalisé (JSON)',
    description: 'Section libre avec texte, liste, bouton et items structurés',
    defaultTitle: 'Nouvelle section',
    defaultSubtitle: 'Contenu entièrement personnalisable en formulaire ou en JSON',
  },
};

export function getDefaultStyleForTheme(themeId: PortfolioThemeId): PortfolioStyleConfig {
  switch (themeId) {
    case 'designer-amber':
      return {
        paletteId: 'ambre',
        colorMode: 'light',
        fontPairing: 'editorial-serif',
        radius: 'soft',
        density: 'normal',
        gridColumns: 3,
        projectLayout: 'grid',
      };
    case 'dev-minimal':
      return {
        paletteId: 'monochrome',
        colorMode: 'light',
        fontPairing: 'tech-mono',
        radius: 'sharp',
        density: 'normal',
        gridColumns: 3,
        projectLayout: 'grid',
      };
    case 'uiux-sunny':
      return {
        paletteId: 'cobalt',
        colorMode: 'light',
        fontPairing: 'modern-sans',
        radius: 'rounded',
        density: 'normal',
        gridColumns: 3,
        projectLayout: 'bento',
      };
    case 'agency-yellow':
    default:
      return {
        paletteId: 'solaire',
        colorMode: 'dark',
        fontPairing: 'modern-sans',
        radius: 'rounded',
        density: 'normal',
        gridColumns: 3,
        projectLayout: 'grid',
      };
  }
}

export function normalizeHexColor(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return (
      '#' +
      trimmed[1] +
      trimmed[1] +
      trimmed[2] +
      trimmed[2] +
      trimmed[3] +
      trimmed[3]
    ).toUpperCase();
  }
  return null;
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function getContrastingTextColor(bgHex: string): string {
  const normalized = normalizeHexColor(bgHex) || '#111827';
  return getRelativeLuminance(normalized) > 0.42 ? '#111110' : '#FFFFFF';
}

function hexToRgba(hex: string, alpha: number): string {
  const normalized = normalizeHexColor(hex) || '#2563EB';
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function normalizeStyleConfig(
  themeId: PortfolioThemeId,
  raw?: Partial<PortfolioStyleConfig> | null
): PortfolioStyleConfig {
  const base = getDefaultStyleForTheme(themeId);
  if (!raw || typeof raw !== 'object') return base;
  const paletteExists = PORTFOLIO_PALETTES.some((p) => p.id === raw.paletteId);
  const validModes: PortfolioColorMode[] = ['auto', 'light', 'dark'];
  const validFonts: PortfolioFontPairing[] = ['modern-sans', 'editorial-serif', 'tech-mono', 'bold-display'];
  const validRadii: PortfolioRadiusStyle[] = ['sharp', 'soft', 'rounded'];
  const validDensities: PortfolioDensity[] = ['compact', 'normal', 'airy'];
  const validLayouts: PortfolioGridStyle[] = ['grid', 'bento', 'list'];

  return {
    paletteId: paletteExists && raw.paletteId ? raw.paletteId : base.paletteId,
    accentColor: normalizeHexColor(raw.accentColor) || undefined,
    colorMode: validModes.includes(raw.colorMode as PortfolioColorMode)
      ? (raw.colorMode as PortfolioColorMode)
      : base.colorMode,
    fontPairing: validFonts.includes(raw.fontPairing as PortfolioFontPairing)
      ? (raw.fontPairing as PortfolioFontPairing)
      : base.fontPairing,
    radius: validRadii.includes(raw.radius as PortfolioRadiusStyle)
      ? (raw.radius as PortfolioRadiusStyle)
      : base.radius,
    density: validDensities.includes(raw.density as PortfolioDensity)
      ? (raw.density as PortfolioDensity)
      : base.density,
    gridColumns: raw.gridColumns === 2 ? 2 : 3,
    projectLayout: validLayouts.includes(raw.projectLayout as PortfolioGridStyle)
      ? (raw.projectLayout as PortfolioGridStyle)
      : base.projectLayout,
  };
}

export interface ResolvedPortfolioThemeTokens {
  isDark: boolean;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentFg: string;
  accentSoft: string;
  fontDisplay: string;
  fontBody: string;
  radiusPx: string;
  radiusSmPx: string;
  sectionPaddingY: string;
  gridColumns: 2 | 3;
  projectLayout: PortfolioGridStyle;
  cssVars: Record<string, string>;
}

export function resolveThemeTokens(
  themeId: PortfolioThemeId,
  styleInput?: Partial<PortfolioStyleConfig> | null
): ResolvedPortfolioThemeTokens {
  const style = normalizeStyleConfig(themeId, styleInput);
  const palette = PORTFOLIO_PALETTES.find((p) => p.id === style.paletteId) || PORTFOLIO_PALETTES[0];
  const fonts = PORTFOLIO_FONT_PAIRINGS[style.fontPairing] || PORTFOLIO_FONT_PAIRINGS['modern-sans'];

  const isDark =
    style.colorMode === 'dark'
      ? true
      : style.colorMode === 'light'
        ? false
        : themeId === 'agency-yellow';

  const bg = isDark ? palette.darkBg : palette.lightBg;
  const surface = isDark ? palette.darkSurface : palette.lightSurface;
  const text = isDark ? palette.darkText : palette.lightText;
  const muted = isDark ? palette.darkMuted : palette.lightMuted;
  const border = isDark ? palette.darkBorder : palette.lightBorder;

  // In dark monochrome mode, keep the accent bright enough to stay legible.
  const defaultAccent =
    isDark && palette.id === 'monochrome' ? '#F4F4F5' : palette.accent;
  const accent = style.accentColor || defaultAccent;
  const accentFg = getContrastingTextColor(accent);
  const accentSoft = hexToRgba(accent, isDark ? 0.16 : 0.12);

  const radiusPx = style.radius === 'sharp' ? '4px' : style.radius === 'rounded' ? '20px' : '12px';
  const radiusSmPx = style.radius === 'sharp' ? '2px' : style.radius === 'rounded' ? '12px' : '8px';
  const sectionPaddingY =
    style.density === 'compact' ? '2.5rem' : style.density === 'airy' ? '5rem' : '3.75rem';

  const cssVars: Record<string, string> = {
    '--pf-bg': bg,
    '--pf-surface': surface,
    '--pf-text': text,
    '--pf-muted': muted,
    '--pf-border': border,
    '--pf-accent': accent,
    '--pf-accent-fg': accentFg,
    '--pf-accent-soft': accentSoft,
    '--pf-font-display': fonts.display,
    '--pf-font-body': fonts.body,
    '--pf-radius': radiusPx,
    '--pf-radius-sm': radiusSmPx,
    '--pf-section-py': sectionPaddingY,
  };

  return {
    isDark,
    bg,
    surface,
    text,
    muted,
    border,
    accent,
    accentFg,
    accentSoft,
    fontDisplay: fonts.display,
    fontBody: fonts.body,
    radiusPx,
    radiusSmPx,
    sectionPaddingY,
    gridColumns: style.gridColumns,
    projectLayout: style.projectLayout,
    cssVars,
  };
}

function makeSectionId(type: PortfolioSectionType): string {
  return `sec-${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createDefaultSectionData(
  type: PortfolioSectionType,
  data?: PortfolioData,
  cv?: CVDocument
): Record<string, unknown> {
  switch (type) {
    case 'about':
      return {
        body: cv?.personal?.summary || data?.subheadline || '',
        highlights: (cv?.skills || []).slice(0, 4).map((s) => s.name),
      };
    case 'stats':
      return {
        items: data?.stats || [
          { id: 'stat-1', value: '5+', label: 'Années d’expérience' },
          { id: 'stat-2', value: '20+', label: 'Projets livrés' },
        ],
      };
    case 'services':
      return { items: data?.services || [] };
    case 'projects':
      return {
        items: (cv?.projects || []).map((p) => {
          const meta = data?.projectMeta?.[p.id];
          return {
            id: p.id,
            title: p.title,
            role: p.role || '',
            period: p.period || '',
            description: p.description,
            category: meta?.category || 'Projet',
            tags: meta?.tags || [],
            linkUrl: meta?.linkUrl || '',
            imageId: meta?.imageId || '',
          };
        }),
      };
    case 'experience':
      return {
        items: (cv?.experiences || []).map((e) => ({
          id: e.id,
          role: e.role,
          company: e.company,
          location: e.location || '',
          period: e.period,
          description: e.description,
        })),
      };
    case 'skills':
      return {
        items: (cv?.skills || []).map((s) => ({
          id: s.id,
          name: s.name,
          level: s.level,
        })),
      };
    case 'education':
      return {
        items: (cv?.education || []).map((ed) => ({
          id: ed.id,
          degree: ed.degree,
          school: ed.school,
          year: ed.year,
          details: ed.details || '',
        })),
      };
    case 'team':
      return { items: data?.experts || [] };
    case 'testimonials':
      return { items: data?.testimonials || [] };
    case 'faq':
      return {
        items: [
          {
            id: `faq-${Date.now().toString(36)}-1`,
            question: 'Quels types de missions acceptez-vous ?',
            answer: 'Missions de conception, développement ou conseil sur mesure, en remote ou en présentiel.',
          },
          {
            id: `faq-${Date.now().toString(36)}-2`,
            question: 'Quel est votre délai habituel pour démarrer ?',
            answer: 'Généralement sous 1 à 2 semaines après cadrage du besoin et validation du planning.',
          },
        ],
      };
    case 'awards':
      return {
        items: (cv?.certifications || []).length > 0
          ? (cv?.certifications || []).map((c) => ({
              id: c.id,
              title: c.title,
              issuer: c.issuer,
              year: c.year,
              description: '',
            }))
          : [
              {
                id: `awd-${Date.now().toString(36)}-1`,
                title: 'Certification ou distinction',
                issuer: 'Organisation',
                year: String(new Date().getFullYear()),
                description: 'Précisez le contexte et l’impact de cette reconnaissance.',
              },
            ],
      };
    case 'pricing':
      return {
        items: [
          {
            id: `prc-${Date.now().toString(36)}-1`,
            name: 'Audit & Cadrage',
            price: 'Sur devis',
            period: 'mission courte',
            description: 'Diagnostic clair, priorités et feuille de route opérationnelle.',
            features: ['Entretien de cadrage', 'Analyse détaillée', 'Recommandations priorisées'],
            highlighted: false,
            ctaLabel: 'Discuter du besoin',
          },
          {
            id: `prc-${Date.now().toString(36)}-2`,
            name: 'Accompagnement complet',
            price: 'Sur devis',
            period: 'au forfait',
            description: 'Conception et livraison de bout en bout avec suivi régulier.',
            features: ['Livrables complets', 'Points d’avancement hebdomadaires', 'Support après livraison'],
            highlighted: true,
            ctaLabel: 'Démarrer ensemble',
          },
        ],
      };
    case 'custom':
    default:
      return {
        body: 'Présentez ici une offre spécifique, une méthodologie, une conférence ou tout autre bloc libre.',
        bullets: ['Point fort numéro 1', 'Point fort numéro 2'],
        ctaLabel: '',
        ctaUrl: '',
        items: [],
      };
  }
}

export function createPortfolioSection(
  type: PortfolioSectionType,
  order: number,
  options?: {
    id?: string;
    title?: string;
    subtitle?: string;
    enabled?: boolean;
    layout?: PortfolioSection['layout'];
    data?: Record<string, unknown>;
    portfolioData?: PortfolioData;
    cv?: CVDocument;
  }
): PortfolioSection {
  const meta = PORTFOLIO_SECTION_CATALOG[type];
  return {
    id: options?.id || makeSectionId(type),
    type,
    enabled: options?.enabled ?? true,
    order,
    title: options?.title || meta.defaultTitle,
    subtitle: options?.subtitle ?? meta.defaultSubtitle,
    layout: options?.layout || 'default',
    data: options?.data ?? createDefaultSectionData(type, options?.portfolioData, options?.cv),
  };
}

export function buildDefaultSectionsFromPortfolio(
  cv: CVDocument,
  data: PortfolioData
): PortfolioSection[] {
  const defs: Array<{ type: PortfolioSectionType; enabled: boolean }> = [
    { type: 'stats', enabled: (data.stats || []).length > 0 },
    { type: 'about', enabled: true },
    { type: 'services', enabled: (data.services || []).length > 0 },
    { type: 'projects', enabled: true },
    { type: 'skills', enabled: (cv.skills || []).length > 0 },
    { type: 'experience', enabled: (cv.experiences || []).length > 0 },
    { type: 'education', enabled: (cv.education || []).length > 0 },
    { type: 'team', enabled: (data.experts || []).length > 0 },
    { type: 'testimonials', enabled: (data.testimonials || []).length > 0 },
  ];

  return defs.map((def, idx) =>
    createPortfolioSection(def.type, idx, {
      id: `sec-core-${def.type}`,
      enabled: def.enabled,
      portfolioData: data,
      cv,
    })
  );
}

export function normalizeSections(
  rawSections: unknown,
  cv: CVDocument,
  data: PortfolioData
): PortfolioSection[] {
  if (!Array.isArray(rawSections) || rawSections.length === 0) {
    return buildDefaultSectionsFromPortfolio(cv, data);
  }
  const validTypes = new Set<string>(Object.keys(PORTFOLIO_SECTION_CATALOG));
  const cleaned: PortfolioSection[] = [];
  rawSections.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const type = typeof obj.type === 'string' && validTypes.has(obj.type)
      ? (obj.type as PortfolioSectionType)
      : 'custom';
    const meta = PORTFOLIO_SECTION_CATALOG[type];
    cleaned.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : makeSectionId(type),
      type,
      enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
      order: typeof obj.order === 'number' && Number.isFinite(obj.order) ? obj.order : idx,
      title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : meta.defaultTitle,
      subtitle: typeof obj.subtitle === 'string' ? obj.subtitle : '',
      layout:
        obj.layout === 'cards' ||
        obj.layout === 'split' ||
        obj.layout === 'list' ||
        obj.layout === 'bento'
          ? obj.layout
          : 'default',
      data:
        obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
          ? (obj.data as Record<string, unknown>)
          : {},
    });
  });

  if (cleaned.length === 0) {
    return buildDefaultSectionsFromPortfolio(cv, data);
  }

  return cleaned
    .sort((a, b) => a.order - b.order)
    .map((sec, idx) => ({ ...sec, order: idx }));
}

function reindexSections(sections: PortfolioSection[]): PortfolioSection[] {
  return sections.map((sec, idx) => ({ ...sec, order: idx }));
}

export function addSectionToList(
  sections: PortfolioSection[],
  type: PortfolioSectionType,
  portfolioData?: PortfolioData,
  cv?: CVDocument
): { next: PortfolioSection[]; added: PortfolioSection } {
  const added = createPortfolioSection(type, sections.length, { portfolioData, cv });
  return { next: reindexSections([...sections, added]), added };
}

export function duplicateSectionInList(
  sections: PortfolioSection[],
  sectionId: string
): { next: PortfolioSection[]; added: PortfolioSection | null } {
  const idx = sections.findIndex((s) => s.id === sectionId);
  if (idx < 0) return { next: sections, added: null };
  const source = sections[idx];
  const copy: PortfolioSection = {
    ...JSON.parse(JSON.stringify(source)),
    id: makeSectionId(source.type),
    title: `${source.title} (copie)`,
  };
  const next = [...sections.slice(0, idx + 1), copy, ...sections.slice(idx + 1)];
  return { next: reindexSections(next), added: copy };
}

export function removeSectionFromList(
  sections: PortfolioSection[],
  sectionId: string
): PortfolioSection[] {
  return reindexSections(sections.filter((s) => s.id !== sectionId));
}

export function moveSectionInList(
  sections: PortfolioSection[],
  sectionId: string,
  direction: 'up' | 'down'
): PortfolioSection[] {
  const idx = sections.findIndex((s) => s.id === sectionId);
  if (idx < 0) return sections;
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= sections.length) return sections;
  const next = [...sections];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return reindexSections(next);
}

export function toggleSectionEnabledInList(
  sections: PortfolioSection[],
  sectionId: string
): PortfolioSection[] {
  return sections.map((s) => (s.id === sectionId ? { ...s, enabled: !s.enabled } : s));
}

export function updateSectionInList(
  sections: PortfolioSection[],
  sectionId: string,
  patch: Partial<PortfolioSection>
): PortfolioSection[] {
  return sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s));
}

export function syncLegacyFromSections(
  data: PortfolioData,
  sections: PortfolioSection[]
): PortfolioData {
  const next: PortfolioData = { ...data, sections: reindexSections(sections) };
  const statsSec = sections.find((s) => s.type === 'stats');
  if (statsSec && Array.isArray(statsSec.data.items)) {
    next.stats = (statsSec.data.items as PortfolioData['stats']).slice(0, 6);
  }
  const servicesSec = sections.find((s) => s.type === 'services');
  if (servicesSec && Array.isArray(servicesSec.data.items)) {
    next.services = (servicesSec.data.items as PortfolioData['services']).slice(0, 8);
  }
  const teamSec = sections.find((s) => s.type === 'team');
  if (teamSec && Array.isArray(teamSec.data.items)) {
    next.experts = (teamSec.data.items as PortfolioData['experts']).slice(0, 8);
  }
  const tstSec = sections.find((s) => s.type === 'testimonials');
  if (tstSec && Array.isArray(tstSec.data.items)) {
    next.testimonials = (tstSec.data.items as PortfolioData['testimonials']).slice(0, 8);
  }
  return next;
}

export function validateSectionDataJson(
  rawJson: string
): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        error: 'Les données de section doivent être un objet JSON (ex: { "items": [] }).',
      };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? `JSON invalide : ${err.message}` : 'Syntaxe JSON invalide.',
    };
  }
}

export function exportPortfolioJson(data: PortfolioData): string {
  const payload = {
    schemaVersion: PORTFOLIO_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    portfolio: {
      ...data,
      schemaVersion: PORTFOLIO_SCHEMA_VERSION,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedPortfolioJson(
  rawJson: string,
  fallbackCv: CVDocument
): { ok: true; data: PortfolioData } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Le fichier JSON doit contenir un objet valide.' };
    }
    const obj = parsed as Record<string, unknown>;
    const candidate =
      obj.portfolio && typeof obj.portfolio === 'object' && !Array.isArray(obj.portfolio)
        ? (obj.portfolio as Record<string, unknown>)
        : obj;

    if (!candidate.headline && !candidate.sections && !candidate.services && !candidate.style) {
      return {
        ok: false,
        error: 'Structure non reconnue : aucune clé de portfolio trouvée (headline, sections, services ou style).',
      };
    }

    const themeRaw = typeof candidate.themeId === 'string' ? candidate.themeId : fallbackCv.portfolioTheme;
    const themeId: PortfolioThemeId =
      themeRaw === 'agency-yellow' ||
      themeRaw === 'designer-amber' ||
      themeRaw === 'dev-minimal' ||
      themeRaw === 'uiux-sunny' ||
      themeRaw === 'classic-a4'
        ? themeRaw
        : 'agency-yellow';

    const merged = candidate as unknown as PortfolioData;
    const normalizedSections = normalizeSections(merged.sections, fallbackCv, merged);
    return {
      ok: true,
      data: {
        ...merged,
        schemaVersion: PORTFOLIO_SCHEMA_VERSION,
        themeId,
        style: normalizeStyleConfig(themeId, merged.style),
        sections: normalizedSections,
        galleryImages: Array.isArray(merged.galleryImages) ? merged.galleryImages.slice(0, 8) : [],
        valuesTicker: Array.isArray(merged.valuesTicker) ? merged.valuesTicker : [],
        stats: Array.isArray(merged.stats) ? merged.stats : [],
        services: Array.isArray(merged.services) ? merged.services : [],
        experts: Array.isArray(merged.experts) ? merged.experts : [],
        testimonials: Array.isArray(merged.testimonials) ? merged.testimonials : [],
        projectMeta: merged.projectMeta && typeof merged.projectMeta === 'object' ? merged.projectMeta : {},
        socialLinks: merged.socialLinks && typeof merged.socialLinks === 'object' ? merged.socialLinks : {},
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? `JSON invalide : ${err.message}` : 'Syntaxe JSON invalide.',
    };
  }
}

export function getCustomSections(sections: PortfolioSection[]): PortfolioSection[] {
  const builtIn = new Set<PortfolioSectionType>([
    'stats',
    'about',
    'services',
    'projects',
    'skills',
    'experience',
    'education',
    'team',
    'testimonials',
  ]);
  return sections.filter((s) => s.enabled && !builtIn.has(s.type));
}
