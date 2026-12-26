import { PortfolioThemeId } from '../types/wemantche';
import { getPortfolioTemplateMeta } from './portfolioTemplates';

export type GutenbergPatternId =
  | 'hero'
  | 'about'
  | 'skills'
  | 'experiences'
  | 'projects'
  | 'contact';

export interface GutenbergPatternCatalogItem {
  id: GutenbergPatternId;
  slug: string;
  anchor: string;
  title: string;
  shortLabel: string;
  description: string;
  categories: string[];
  templateLock: 'contentOnly';
  lock: {
    move: true;
    remove: true;
  };
}

export const GUTENBERG_PATTERN_CATALOG: GutenbergPatternCatalogItem[] = [
  {
    id: 'hero',
    slug: 'wemantche-portfolio/header-hero',
    anchor: 'en-tete',
    title: 'En-tête (Héro)',
    shortLabel: 'En-tête',
    description: 'Disponibilité, titre principal, accroche, bouton d’action et portrait.',
    categories: ['wemantche-portfolio'],
    templateLock: 'contentOnly',
    lock: { move: true, remove: true },
  },
  {
    id: 'about',
    slug: 'wemantche-portfolio/about',
    anchor: 'a-propos',
    title: 'À propos',
    shortLabel: 'À propos',
    description: 'Présentation synthétique, citation éditoriale et photo de profil.',
    categories: ['wemantche-portfolio'],
    templateLock: 'contentOnly',
    lock: { move: true, remove: true },
  },
  {
    id: 'skills',
    slug: 'wemantche-portfolio/skills',
    anchor: 'competences',
    title: 'Compétences',
    shortLabel: 'Compétences',
    description: 'Liste structurée de compétences et technologies clés.',
    categories: ['wemantche-portfolio'],
    templateLock: 'contentOnly',
    lock: { move: true, remove: true },
  },
  {
    id: 'experiences',
    slug: 'wemantche-portfolio/experiences',
    anchor: 'experiences',
    title: 'Expériences',
    shortLabel: 'Expériences',
    description: 'Parcours chronologique : poste, entreprise, période et missions.',
    categories: ['wemantche-portfolio'],
    templateLock: 'contentOnly',
    lock: { move: true, remove: true },
  },
  {
    id: 'projects',
    slug: 'wemantche-portfolio/projects',
    anchor: 'projets',
    title: 'Projets',
    shortLabel: 'Projets',
    description: 'Sélection de réalisations avec visuel, catégorie, description et lien.',
    categories: ['wemantche-portfolio'],
    templateLock: 'contentOnly',
    lock: { move: true, remove: true },
  },
  {
    id: 'contact',
    slug: 'wemantche-portfolio/contact',
    anchor: 'contact',
    title: 'Contact',
    shortLabel: 'Contact',
    description: 'Coordonnées directes, ville, bouton d’e-mail et réseaux sociaux.',
    categories: ['wemantche-portfolio'],
    templateLock: 'contentOnly',
    lock: { move: true, remove: true },
  },
];

export interface WordPressThemeJsonV3 {
  $schema: string;
  version: 3;
  settings: {
    appearanceTools: boolean;
    useRootPaddingAwareAlignments: boolean;
    layout: {
      contentSize: string;
      wideSize: string;
    };
    color: {
      custom: boolean;
      customDuotone: boolean;
      customGradient: boolean;
      defaultPalette: boolean;
      defaultGradients: boolean;
      palette: Array<{ slug: string; name: string; color: string }>;
    };
    typography: {
      customFontSize: boolean;
      dropCap: boolean;
      fontStyle: boolean;
      fontWeight: boolean;
      letterSpacing: boolean;
      textDecoration: boolean;
      textTransform: boolean;
      fluid: boolean;
      fontFamilies: Array<{ slug: string; name: string; fontFamily: string }>;
      fontSizes: Array<{
        slug: string;
        name: string;
        size: string;
        fluid?: { min: string; max: string };
      }>;
    };
    spacing: {
      customSpacingSize: boolean;
      defaultSpacingSizes: boolean;
      units: string[];
      spacingSizes: Array<{ slug: string; name: string; size: string }>;
    };
    border: {
      color: boolean;
      radius: boolean;
      style: boolean;
      width: boolean;
    };
    blocks: Record<string, Record<string, unknown>>;
  };
  styles: {
    color: { background: string; text: string };
    typography: { fontFamily: string; fontSize: string; lineHeight: string };
    spacing: { blockGap: string };
    elements: Record<string, Record<string, unknown>>;
  };
  templateParts: Array<{ name: string; title: string; area: string }>;
  customTemplates: Array<{ name: string; title: string; postTypes: string[] }>;
}

/**
 * Génère un fichier WordPress theme.json (version 3) synchronisé avec le thème
 * actif du portfolio. Les options de mise en page libres sont désactivées pour
 * préserver la cohérence visuelle (contentOnly).
 */
export function buildThemeJsonForPortfolioTheme(
  themeId: PortfolioThemeId,
  accentOverride?: string
): WordPressThemeJsonV3 {
  const meta = getPortfolioTemplateMeta(themeId);
  const accent = accentOverride?.trim() || meta.defaultAccent;
  const muted = meta.isDark ? '#A1A1AA' : '#5B7083';
  const border = meta.isDark ? '#2A2D2A' : '#DCE7F0';

  return {
    $schema: 'https://schemas.wp.org/trunk/theme.json',
    version: 3,
    settings: {
      appearanceTools: false,
      useRootPaddingAwareAlignments: true,
      layout: {
        contentSize: '760px',
        wideSize: '1160px',
      },
      color: {
        custom: false,
        customDuotone: false,
        customGradient: false,
        defaultPalette: false,
        defaultGradients: false,
        palette: [
          { slug: 'canvas', name: 'Fond', color: meta.canvasBg },
          { slug: 'surface', name: 'Surface', color: meta.surfaceBg },
          { slug: 'ink', name: 'Texte principal', color: meta.inkColor },
          { slug: 'muted', name: 'Texte secondaire', color: muted },
          { slug: 'accent', name: 'Accent principal', color: accent },
          { slug: 'border', name: 'Bordure', color: border },
        ],
      },
      typography: {
        customFontSize: false,
        dropCap: false,
        fontStyle: false,
        fontWeight: false,
        letterSpacing: false,
        textDecoration: false,
        textTransform: false,
        fluid: true,
        fontFamilies: [
          {
            slug: 'display',
            name: 'Titres',
            fontFamily:
              themeId === 'designer-amber'
                ? '"Fraunces", "Instrument Serif", Georgia, serif'
                : '"Space Grotesk", "DM Sans", system-ui, sans-serif',
          },
          {
            slug: 'body',
            name: 'Corps',
            fontFamily: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
          },
          {
            slug: 'mono',
            name: 'Monospace',
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
          },
        ],
        fontSizes: [
          { slug: 'xs', name: 'XS', size: '0.75rem' },
          { slug: 'sm', name: 'SM', size: '0.875rem' },
          { slug: 'base', name: 'Base', size: '1rem' },
          {
            slug: 'lg',
            name: 'LG',
            size: '1.25rem',
            fluid: { min: '1.125rem', max: '1.375rem' },
          },
          {
            slug: 'xl',
            name: 'XL',
            size: '2rem',
            fluid: { min: '1.5rem', max: '2.25rem' },
          },
          {
            slug: '2xl',
            name: '2XL',
            size: '3rem',
            fluid: { min: '2rem', max: '3.5rem' },
          },
        ],
      },
      spacing: {
        customSpacingSize: false,
        defaultSpacingSizes: false,
        units: ['px', 'rem'],
        spacingSizes: [
          { slug: '1', name: '4px', size: '0.25rem' },
          { slug: '2', name: '8px', size: '0.5rem' },
          { slug: '3', name: '16px', size: '1rem' },
          { slug: '4', name: '24px', size: '1.5rem' },
          { slug: '5', name: '40px', size: '2.5rem' },
          { slug: '6', name: '64px', size: '4rem' },
          { slug: '7', name: '96px', size: '6rem' },
        ],
      },
      border: {
        color: false,
        radius: false,
        style: false,
        width: false,
      },
      blocks: {
        'core/group': { layout: { allowEditing: false } },
        'core/columns': { layout: { allowEditing: false } },
        'core/image': { lightbox: { allowEditing: false } },
      },
    },
    styles: {
      color: {
        background: 'var(--wp--preset--color--canvas)',
        text: 'var(--wp--preset--color--ink)',
      },
      typography: {
        fontFamily: 'var(--wp--preset--font-family--body)',
        fontSize: 'var(--wp--preset--font-size--base)',
        lineHeight: '1.65',
      },
      spacing: {
        blockGap: 'var(--wp--preset--spacing--4)',
      },
      elements: {
        heading: {
          typography: {
            fontFamily: 'var(--wp--preset--font-family--display)',
            lineHeight: '1.12',
            fontWeight: '700',
          },
          color: { text: 'var(--wp--preset--color--ink)' },
        },
        link: {
          color: { text: 'var(--wp--preset--color--accent)' },
        },
        button: {
          color: {
            background: 'var(--wp--preset--color--accent)',
            text: meta.isDark ? '#0D0E0D' : '#FFFFFF',
          },
          border: { radius: '8px' },
          spacing: {
            padding: {
              top: '0.75rem',
              bottom: '0.75rem',
              left: '1.4rem',
              right: '1.4rem',
            },
          },
          typography: { fontWeight: '600', fontSize: 'var(--wp--preset--font-size--sm)' },
        },
      },
    },
    templateParts: [
      { name: 'header', title: 'En-tête', area: 'header' },
      { name: 'footer', title: 'Pied de page', area: 'footer' },
    ],
    customTemplates: [
      {
        name: 'front-page',
        title: 'Portfolio / CV complet',
        postTypes: ['page'],
      },
    ],
  };
}

export const WEMANTCHE_BLOCK_THEME_JSON: WordPressThemeJsonV3 =
  buildThemeJsonForPortfolioTheme('classic-a4');
