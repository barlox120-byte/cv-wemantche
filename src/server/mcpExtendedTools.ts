import crypto from 'crypto';
import type {
  CVDocument,
  CVSkill,
  PortfolioColorMode,
  PortfolioData,
  PortfolioDensity,
  PortfolioFontPairing,
  PortfolioGridStyle,
  PortfolioRadiusStyle,
  PortfolioSection,
  PortfolioSectionAnimation,
  PortfolioSectionLayout,
  PortfolioSectionVisualStyle,
  PortfolioSocialLinks,
} from '../types/wemantche.ts';
import { CV_TEMPLATES } from '../data/cvTemplates.ts';
import { normalizeNavbarConfig } from '../utils/portfolioNavbar.ts';
import {
  PORTFOLIO_AMBIENT_EFFECTS,
  PORTFOLIO_ANIMATION_TYPES,
  PORTFOLIO_BACKGROUND_EFFECTS,
  PORTFOLIO_EASINGS,
  PORTFOLIO_FONT_PAIRINGS,
  PORTFOLIO_HOVER_EFFECTS,
  PORTFOLIO_PALETTES,
  PORTFOLIO_SECTION_LAYOUTS,
  normalizeHexColor,
  normalizeStyleConfig,
  syncLegacyFromSections,
} from '../utils/portfolioSchema.ts';
import type {
  McpAuthContext,
  McpPortfolioRow,
  McpToolDefinition,
  McpToolStore,
} from './mcpPortfolioService.ts';

const VALID_PALETTES = PORTFOLIO_PALETTES.map((p) => p.id);
const VALID_COLOR_MODES: PortfolioColorMode[] = ['auto', 'light', 'dark'];
const VALID_FONTS = Object.keys(PORTFOLIO_FONT_PAIRINGS) as PortfolioFontPairing[];
const VALID_RADII: PortfolioRadiusStyle[] = ['sharp', 'soft', 'rounded'];
const VALID_DENSITIES: PortfolioDensity[] = ['compact', 'normal', 'airy'];
const VALID_PROJECT_LAYOUTS: PortfolioGridStyle[] = ['grid', 'bento', 'list'];
const VALID_CV_TEMPLATE_IDS = CV_TEMPLATES.map((t) => t.id);

const STRING_LIST_KEYS = [
  'publications',
  'achievements',
  'interests',
  'valuesTicker',
] as const;
type StringListKey = (typeof STRING_LIST_KEYS)[number];

const REORDERABLE_COLLECTIONS = [
  'projects',
  'experiences',
  'internships',
  'volunteering',
  'education',
  'skills',
  'services',
  'stats',
  'experts',
  'testimonials',
  'languages',
  'certifications',
] as const;
type ReorderableCollection = (typeof REORDERABLE_COLLECTIONS)[number];

const CV_COLLECTIONS = new Set<ReorderableCollection>([
  'projects',
  'experiences',
  'internships',
  'volunteering',
  'education',
  'skills',
  'languages',
  'certifications',
]);

export interface McpExtendedHelpers {
  createError: (message: string, code?: number) => Error;
  ensureScope: (scopes: McpAuthContext['scopes'], required: 'portfolio:read' | 'portfolio:write') => void;
  requirePortfolioId: (args: Record<string, unknown>) => string;
  clampString: (raw: unknown, maxLen: number) => string | undefined;
  clampStringList: (raw: unknown, maxItems: number, maxLen: number) => string[];
  sanitizeSlug: (raw: string) => string;
  sanitizeSafeHttpUrl: (raw: unknown) => string | undefined;
  sanitizeSafeHex: (raw: unknown) => string | undefined;
  sanitizeSectionAnimation: (raw: unknown) => PortfolioSectionAnimation | undefined;
  sanitizeSectionVisualStyle: (raw: unknown) => PortfolioSectionVisualStyle | undefined;
  getPortfolioContextFromRow: (row: McpPortfolioRow) => {
    snapshot: CVDocument;
    themeId: NonNullable<CVDocument['portfolioTheme']>;
    portfolio: PortfolioData;
    sections: PortfolioSection[];
  };
  formatPortfolioSummary: (row: McpPortfolioRow, publicBaseUrl?: string) => Record<string, unknown>;
}

export const MCP_EXTENDED_TOOL_DEFINITIONS: McpToolDefinition[] = [
  // 1. Identité, Contact & SEO (5)
  {
    name: 'update_portfolio_contact_links',
    description:
      'Met à jour uniquement les coordonnées de contact (e-mail, téléphone, localisation, LinkedIn, site web) sans écraser la bio ni le titre.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        email: { type: 'string', maxLength: 160 },
        phone: { type: 'string', maxLength: 60 },
        location: { type: 'string', maxLength: 140 },
        linkedin: { type: 'string', maxLength: 300 },
        website: { type: 'string', maxLength: 300 },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_summary',
    description: 'Met à jour uniquement le résumé ou la biographie professionnelle affichée sur le CV en ligne.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        summary: { type: 'string', maxLength: 2000 },
      },
      required: ['portfolioId', 'summary'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_social_links',
    description:
      'Fusionne ou remplace les liens des réseaux sociaux du Héro (linkedin, github, twitter, instagram, website, behance) avec validation d’URL.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        replaceAll: { type: 'boolean', description: 'Si true, remplace tous les liens existants.' },
        linkedin: { type: 'string', maxLength: 400 },
        github: { type: 'string', maxLength: 400 },
        twitter: { type: 'string', maxLength: 400 },
        instagram: { type: 'string', maxLength: 400 },
        website: { type: 'string', maxLength: 400 },
        behance: { type: 'string', maxLength: 400 },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_values_ticker',
    description:
      'Ajoute, retire ou remplace les mots-clés du bandeau défilant (valuesTicker) du portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        mode: { type: 'string', enum: ['replace', 'add', 'remove'] },
        items: { type: 'array', items: { type: 'string', maxLength: 60 }, maxItems: 24 },
      },
      required: ['portfolioId', 'items'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_slug_and_title',
    description:
      'Renomme le titre affiché et/ou le lien personnalisé (slug) d’un CV en ligne avec normalisation automatique.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        title: { type: 'string', maxLength: 140 },
        slug: { type: 'string', minLength: 3, maxLength: 60 },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },

  // 2. Design, Typographie & Style global (5)
  {
    name: 'set_portfolio_palette',
    description:
      'Applique une palette officielle (solaire, ambre, cobalt, emeraude, carmin, monochrome) et réinitialise optionnellement la couleur d’accent personnalisée.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        paletteId: { type: 'string', enum: VALID_PALETTES },
        clearCustomAccent: { type: 'boolean' },
      },
      required: ['portfolioId', 'paletteId'],
      additionalProperties: false,
    },
  },
  {
    name: 'set_portfolio_accent_color',
    description:
      'Modifie uniquement la couleur d’accent hexadécimale (#RRGGBB) du portfolio (chaîne vide pour revenir à la palette).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        accentColor: { type: 'string', maxLength: 12 },
      },
      required: ['portfolioId', 'accentColor'],
      additionalProperties: false,
    },
  },
  {
    name: 'set_portfolio_typography',
    description: 'Modifie la paire de polices (fontPairing) et/ou la densité verticale (density) du portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        fontPairing: { type: 'string', enum: VALID_FONTS },
        density: { type: 'string', enum: VALID_DENSITIES },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'set_portfolio_color_mode',
    description: 'Bascule le mode d’apparence du portfolio entre auto, light (clair) et dark (sombre).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        colorMode: { type: 'string', enum: VALID_COLOR_MODES },
      },
      required: ['portfolioId', 'colorMode'],
      additionalProperties: false,
    },
  },
  {
    name: 'set_portfolio_layout_style',
    description:
      'Modifie les arrondis (radius), le nombre de colonnes des projets (2 ou 3) et la disposition (grid, bento, list).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        radius: { type: 'string', enum: VALID_RADII },
        gridColumns: { type: 'number', enum: [2, 3] },
        projectLayout: { type: 'string', enum: VALID_PROJECT_LAYOUTS },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },

  // 3. Animations & Barre de navigation (5)
  {
    name: 'apply_section_animation',
    description:
      'Applique une configuration d’animation précise (entrée, survol, ambiance, durée, délai, easing) à une section ou à toutes les sections.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string', description: 'Omis si applyToAll=true.' },
        applyToAll: { type: 'boolean' },
        animation: {
          type: 'object',
          properties: {
            entrance: { type: 'string', enum: PORTFOLIO_ANIMATION_TYPES },
            hover: { type: 'string', enum: PORTFOLIO_HOVER_EFFECTS },
            ambient: { type: 'string', enum: PORTFOLIO_AMBIENT_EFFECTS },
            easing: { type: 'string', enum: PORTFOLIO_EASINGS },
            durationMs: { type: 'number', minimum: 150, maximum: 2000 },
            delayMs: { type: 'number', minimum: 0, maximum: 1500 },
            staggerMs: { type: 'number', minimum: 0, maximum: 300 },
            once: { type: 'boolean' },
            speed: { type: 'string', enum: ['slow', 'normal', 'fast'] },
          },
          additionalProperties: false,
        },
      },
      required: ['portfolioId', 'animation'],
      additionalProperties: false,
    },
  },
  {
    name: 'reset_portfolio_animations',
    description:
      'Désactive toutes les animations globales et par section du portfolio pour un rendu statique instantané.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'rename_navbar_item',
    description: 'Renomme le libellé d’un lien de section dans la barre de navigation du CV en ligne.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        label: { type: 'string', minLength: 1, maxLength: 32 },
      },
      required: ['portfolioId', 'sectionId', 'label'],
      additionalProperties: false,
    },
  },
  {
    name: 'toggle_navbar_item_visibility',
    description: 'Affiche ou masque une ancre de section dans la barre de navigation du CV en ligne.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        hidden: { type: 'boolean' },
      },
      required: ['portfolioId', 'sectionId'],
      additionalProperties: false,
    },
  },
  {
    name: 'reorder_navbar_items',
    description: 'Réordonne les liens de sections dans la barre de navigation selon orderedSectionIds.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        orderedSectionIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
      },
      required: ['portfolioId', 'orderedSectionIds'],
      additionalProperties: false,
    },
  },

  // 4. Édition rapide de sections (5)
  {
    name: 'update_section_title_subtitle',
    description: 'Modifie rapidement le titre et/ou le sous-titre d’une section existante.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        title: { type: 'string', maxLength: 120 },
        subtitle: { type: 'string', maxLength: 260 },
      },
      required: ['portfolioId', 'sectionId'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_section_visual_style',
    description:
      'Met à jour le style visuel d’une section (fond, dégradé, couleurs, alignement, espacement, largeur, arrondis, colonnes, séparateur, eyebrow, badgeText).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        merge: { type: 'boolean', description: 'True par défaut : fusionne avec le style existant.' },
        visualStyle: {
          type: 'object',
          properties: {
            background: { type: 'string', enum: PORTFOLIO_BACKGROUND_EFFECTS },
            accentColor: { type: 'string' },
            backgroundColor: { type: 'string' },
            textColor: { type: 'string' },
            gradientFrom: { type: 'string' },
            gradientTo: { type: 'string' },
            gradientAngle: { type: 'number', minimum: 0, maximum: 360 },
            alignment: { type: 'string', enum: ['left', 'center', 'right'] },
            paddingY: { type: 'string', enum: ['compact', 'normal', 'spacious', 'hero'] },
            maxWidth: { type: 'string', enum: ['narrow', 'normal', 'wide', 'full'] },
            radius: { type: 'string', enum: ['none', 'sm', 'md', 'lg', 'pill'] },
            columns: { type: 'number', enum: [1, 2, 3, 4] },
            divider: { type: 'string', enum: ['none', 'line', 'gradient-line', 'double'] },
            eyebrow: { type: 'string', maxLength: 80 },
            badgeText: { type: 'string', maxLength: 50 },
          },
          additionalProperties: false,
        },
      },
      required: ['portfolioId', 'sectionId', 'visualStyle'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_section_layout',
    description: 'Change uniquement la disposition (layout) d’une section existante.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        layout: { type: 'string', enum: PORTFOLIO_SECTION_LAYOUTS },
      },
      required: ['portfolioId', 'sectionId', 'layout'],
      additionalProperties: false,
    },
  },
  {
    name: 'move_section_to_position',
    description: 'Déplace une section vers une position exacte (index 0 = tout en haut).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        position: { type: 'number', minimum: 0 },
      },
      required: ['portfolioId', 'sectionId', 'position'],
      additionalProperties: false,
    },
  },
  {
    name: 'enable_only_sections',
    description:
      'Active uniquement les sections listées dans sectionIds et masque toutes les autres sections du portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
      },
      required: ['portfolioId', 'sectionIds'],
      additionalProperties: false,
    },
  },

  // 5. Gestion fine du contenu & collections (6)
  {
    name: 'reorder_collection_items',
    description:
      'Réordonne les éléments d’une collection (projects, experiences, skills, services, stats, experts, testimonials, education, etc.) selon orderedIds.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        collection: { type: 'string', enum: [...REORDERABLE_COLLECTIONS] },
        orderedIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
      },
      required: ['portfolioId', 'collection', 'orderedIds'],
      additionalProperties: false,
    },
  },
  {
    name: 'add_string_list_entry',
    description:
      'Ajoute une entrée dans une liste texte du portfolio (publications, achievements, interests ou valuesTicker).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        listName: { type: 'string', enum: [...STRING_LIST_KEYS] },
        value: { type: 'string', minLength: 1, maxLength: 300 },
        insertAt: { type: 'number', minimum: 0 },
      },
      required: ['portfolioId', 'listName', 'value'],
      additionalProperties: false,
    },
  },
  {
    name: 'remove_string_list_entry',
    description:
      'Retire une entrée d’une liste texte (publications, achievements, interests, valuesTicker) par index ou texte exact.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        listName: { type: 'string', enum: [...STRING_LIST_KEYS] },
        index: { type: 'number', minimum: 0 },
        value: { type: 'string', maxLength: 300 },
      },
      required: ['portfolioId', 'listName'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_references',
    description: 'Met à jour le texte libre de la rubrique Références du portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        references: { type: 'string', maxLength: 1000 },
      },
      required: ['portfolioId', 'references'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_project_metadata',
    description:
      'Met à jour uniquement les métadonnées d’un projet (category, linkUrl, tags, imageId) sans modifier son titre ni sa description CV.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        projectId: { type: 'string' },
        category: { type: 'string', maxLength: 80 },
        linkUrl: { type: 'string', maxLength: 500 },
        tags: { type: 'array', items: { type: 'string', maxLength: 40 }, maxItems: 10 },
        imageId: { type: 'string', maxLength: 80 },
      },
      required: ['portfolioId', 'projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'bulk_upsert_skills',
    description:
      'Ajoute ou met à jour plusieurs compétences en une seule révision atomique (fusion insensible à la casse par nom).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        skills: {
          type: 'array',
          minItems: 1,
          maxItems: 40,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', minLength: 1, maxLength: 80 },
              level: { type: 'number', minimum: 1, maximum: 5 },
            },
            required: ['name'],
            additionalProperties: false,
          },
        },
      },
      required: ['portfolioId', 'skills'],
      additionalProperties: false,
    },
  },

  // 6. Maintenance, médias, modèle CV & messages (4)
  {
    name: 'set_portfolio_image_label',
    description: 'Renomme la légende (label) d’une image existante dans la galerie du portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        imageId: { type: 'string' },
        label: { type: 'string', minLength: 1, maxLength: 100 },
      },
      required: ['portfolioId', 'imageId', 'label'],
      additionalProperties: false,
    },
  },
  {
    name: 'clear_portfolio_gallery',
    description:
      'Supprime toutes les images de la galerie et nettoie les références imageId orphelines. Requiert confirmClear: true.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        confirmClear: { type: 'boolean' },
      },
      required: ['portfolioId', 'confirmClear'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_cv_document_template',
    description:
      'Change le modèle A4 (templateId) et/ou la couleur d’accent du CV associé au snapshot (vérifie les modèles payants débloqués).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        templateId: { type: 'string', enum: VALID_CV_TEMPLATE_IDS },
        accentOverride: { type: 'string', maxLength: 12 },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'mark_all_messages_read',
    description: 'Marque tous les messages recruteurs non lus d’un CV en ligne comme lus en une seule opération.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
];

function reorderByIds<T extends { id: string }>(items: T[], orderedIds: string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const result: T[] = [];
  const used = new Set<string>();
  for (const id of orderedIds) {
    if (used.has(id)) continue;
    const found = byId.get(id);
    if (found) {
      result.push(found);
      used.add(id);
    }
  }
  for (const item of items) {
    if (!used.has(item.id)) {
      result.push(item);
    }
  }
  return result;
}

export async function executeExtendedMcpTool(
  toolName: string,
  args: Record<string, unknown>,
  auth: McpAuthContext,
  store: McpToolStore,
  h: McpExtendedHelpers
): Promise<Record<string, unknown> | null> {
  switch (toolName) {
    case 'update_portfolio_contact_links': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const personal = { ...ctx.snapshot.personal };
      if (args.email !== undefined) personal.email = h.clampString(args.email, 160) ?? '';
      if (args.phone !== undefined) personal.phone = h.clampString(args.phone, 60) ?? '';
      if (args.location !== undefined) personal.location = h.clampString(args.location, 140) ?? '';
      if (args.linkedin !== undefined) {
        personal.linkedin = h.sanitizeSafeHttpUrl(args.linkedin) ?? '';
      }
      if (args.website !== undefined) {
        personal.website = h.sanitizeSafeHttpUrl(args.website) ?? '';
      }
      ctx.snapshot.personal = personal;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_contact_links',
        summary: 'Coordonnées de contact mises à jour',
        nextSnapshot: ctx.snapshot,
      });
      return {
        updated: true,
        revisionId: saved.revisionId,
        contact: {
          email: personal.email,
          phone: personal.phone,
          location: personal.location,
          linkedin: personal.linkedin || '',
          website: personal.website || '',
        },
      };
    }

    case 'update_portfolio_summary': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const summary = h.clampString(args.summary, 2000) ?? '';
      ctx.snapshot.personal = { ...ctx.snapshot.personal, summary };
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_summary',
        summary: 'Résumé professionnel mis à jour',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, summary };
    }

    case 'update_portfolio_social_links': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const nextSocial: PortfolioSocialLinks =
        args.replaceAll === true ? {} : { ...(ctx.portfolio.socialLinks || {}) };
      const keys: Array<keyof PortfolioSocialLinks> = [
        'linkedin',
        'github',
        'twitter',
        'instagram',
        'website',
        'behance',
      ];
      for (const k of keys) {
        if (args[k] !== undefined) {
          const clean = h.sanitizeSafeHttpUrl(args[k]);
          if (clean) nextSocial[k] = clean;
          else delete nextSocial[k];
        }
      }
      ctx.portfolio.socialLinks = nextSocial;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_social_links',
        summary: 'Liens sociaux mis à jour',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, socialLinks: nextSocial };
    }

    case 'update_portfolio_values_ticker': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const mode =
        args.mode === 'add' || args.mode === 'remove' ? args.mode : 'replace';
      const incoming = h.clampStringList(args.items, 24, 60);
      const current = Array.isArray(ctx.portfolio.valuesTicker)
        ? [...ctx.portfolio.valuesTicker]
        : [];
      let next: string[];
      if (mode === 'add') {
        const lowerSet = new Set(current.map((s) => s.toLowerCase()));
        next = [...current];
        for (const item of incoming) {
          if (!lowerSet.has(item.toLowerCase())) {
            next.push(item);
            lowerSet.add(item.toLowerCase());
          }
        }
        next = next.slice(0, 24);
      } else if (mode === 'remove') {
        const dropSet = new Set(incoming.map((s) => s.toLowerCase()));
        next = current.filter((s) => !dropSet.has(s.toLowerCase()));
      } else {
        next = incoming;
      }
      ctx.portfolio.valuesTicker = next;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_values_ticker',
        summary: `Bandeau valeurs mis à jour (${mode})`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, valuesTicker: next };
    }

    case 'update_portfolio_slug_and_title': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const nextMeta: { slug?: string; title?: string } = {};
      if (typeof args.title === 'string') {
        const cleanTitle = h.clampString(args.title, 140);
        if (!cleanTitle) throw h.createError('Le titre ne peut pas être vide.');
        nextMeta.title = cleanTitle;
        ctx.snapshot.docTitle = cleanTitle;
      }
      if (typeof args.slug === 'string') {
        const cleanSlug = h.sanitizeSlug(args.slug);
        if (cleanSlug.length < 3) {
          throw h.createError('Le slug doit contenir au moins 3 caractères alphanumériques.');
        }
        nextMeta.slug = cleanSlug;
      }
      if (!nextMeta.slug && !nextMeta.title) {
        throw h.createError('Fournissez au moins title ou slug.');
      }
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_slug_and_title',
        summary: `Identifiant mis à jour (${nextMeta.slug || row.slug})`,
        nextSnapshot: ctx.snapshot,
        nextMeta,
      });
      return {
        updated: true,
        revisionId: saved.revisionId,
        portfolio: h.formatPortfolioSummary(saved.onlineCv, store.publicBaseUrl),
      };
    }

    case 'set_portfolio_palette': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const paletteId = String(args.paletteId || '');
      if (!VALID_PALETTES.includes(paletteId as PortfolioData['style'] extends infer S ? (S extends { paletteId?: infer P } ? P : never) : never)) {
        throw h.createError('Palette invalide.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const nextStyle = normalizeStyleConfig(ctx.themeId, {
        ...ctx.portfolio.style,
        paletteId: paletteId as NonNullable<PortfolioData['style']>['paletteId'],
        ...(args.clearCustomAccent === true ? { accentColor: undefined } : {}),
      });
      ctx.portfolio.style = nextStyle;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'set_palette',
        summary: `Palette définie : ${paletteId}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, style: nextStyle };
    }

    case 'set_portfolio_accent_color': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const rawColor = typeof args.accentColor === 'string' ? args.accentColor.trim() : '';
      let cleanHex: string | undefined;
      if (rawColor !== '') {
        const parsed = normalizeHexColor(rawColor);
        if (!parsed) {
          throw h.createError('Couleur hexadécimale invalide (format attendu : #RRGGBB).');
        }
        cleanHex = parsed;
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const nextStyle = normalizeStyleConfig(ctx.themeId, {
        ...ctx.portfolio.style,
        accentColor: cleanHex,
      });
      ctx.portfolio.style = nextStyle;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'set_accent_color',
        summary: cleanHex ? `Couleur d’accent : ${cleanHex}` : 'Couleur d’accent réinitialisée',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, accentColor: cleanHex ?? null, style: nextStyle };
    }

    case 'set_portfolio_typography': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const patch: Partial<NonNullable<PortfolioData['style']>> = {};
      if (args.fontPairing !== undefined) {
        if (!VALID_FONTS.includes(args.fontPairing as PortfolioFontPairing)) {
          throw h.createError('Paire de polices invalide.');
        }
        patch.fontPairing = args.fontPairing as PortfolioFontPairing;
      }
      if (args.density !== undefined) {
        if (!VALID_DENSITIES.includes(args.density as PortfolioDensity)) {
          throw h.createError('Densité invalide.');
        }
        patch.density = args.density as PortfolioDensity;
      }
      if (Object.keys(patch).length === 0) {
        throw h.createError('Fournissez fontPairing et/ou density.');
      }
      const nextStyle = normalizeStyleConfig(ctx.themeId, { ...ctx.portfolio.style, ...patch });
      ctx.portfolio.style = nextStyle;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'set_typography',
        summary: 'Typographie et densité mises à jour',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, style: nextStyle };
    }

    case 'set_portfolio_color_mode': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const mode = String(args.colorMode || '');
      if (!VALID_COLOR_MODES.includes(mode as PortfolioColorMode)) {
        throw h.createError('Mode de couleur invalide (auto, light ou dark).');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const nextStyle = normalizeStyleConfig(ctx.themeId, {
        ...ctx.portfolio.style,
        colorMode: mode as PortfolioColorMode,
      });
      ctx.portfolio.style = nextStyle;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'set_color_mode',
        summary: `Mode couleur : ${mode}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, colorMode: mode, style: nextStyle };
    }

    case 'set_portfolio_layout_style': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const patch: Partial<NonNullable<PortfolioData['style']>> = {};
      if (args.radius !== undefined) {
        if (!VALID_RADII.includes(args.radius as PortfolioRadiusStyle)) {
          throw h.createError('Arrondis invalides (sharp, soft ou rounded).');
        }
        patch.radius = args.radius as PortfolioRadiusStyle;
      }
      if (args.gridColumns !== undefined) {
        if (args.gridColumns !== 2 && args.gridColumns !== 3) {
          throw h.createError('gridColumns doit être 2 ou 3.');
        }
        patch.gridColumns = args.gridColumns;
      }
      if (args.projectLayout !== undefined) {
        if (!VALID_PROJECT_LAYOUTS.includes(args.projectLayout as PortfolioGridStyle)) {
          throw h.createError('Disposition projets invalide (grid, bento ou list).');
        }
        patch.projectLayout = args.projectLayout as PortfolioGridStyle;
      }
      if (Object.keys(patch).length === 0) {
        throw h.createError('Fournissez au moins radius, gridColumns ou projectLayout.');
      }
      const nextStyle = normalizeStyleConfig(ctx.themeId, { ...ctx.portfolio.style, ...patch });
      ctx.portfolio.style = nextStyle;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'set_layout_style',
        summary: 'Style de grille et arrondis mis à jour',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, style: nextStyle };
    }

    case 'apply_section_animation': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const anim = h.sanitizeSectionAnimation(args.animation);
      if (!anim) throw h.createError('Configuration d’animation invalide ou vide.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const applyAll = args.applyToAll === true;
      const sectionId = h.clampString(args.sectionId, 120);
      if (!applyAll && !sectionId) {
        throw h.createError('Fournissez sectionId ou applyToAll=true.');
      }
      let touched = 0;
      const nextSections = ctx.sections.map((sec) => {
        if (applyAll || sec.id === sectionId) {
          touched += 1;
          return { ...sec, animation: { ...(sec.animation || {}), ...anim } };
        }
        return sec;
      });
      if (touched === 0) throw h.createError('Section introuvable.', -32004);
      ctx.portfolio.sections = nextSections;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'apply_section_animation',
        summary: applyAll
          ? `Animation appliquée aux ${touched} sections`
          : `Animation appliquée à la section ${sectionId}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, updatedSectionsCount: touched, animation: anim };
    }

    case 'reset_portfolio_animations': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      ctx.portfolio.motion = {
        preset: 'none',
        defaultEntrance: 'none',
        defaultHover: 'none',
        scrollProgressBar: false,
        ambientBackground: 'none',
      };
      ctx.portfolio.sections = ctx.sections.map((sec) => ({
        ...sec,
        animation: { entrance: 'none', hover: 'none', ambient: 'none' },
      }));
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'reset_animations',
        summary: 'Toutes les animations désactivées',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, motion: ctx.portfolio.motion };
    }

    case 'rename_navbar_item': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const sectionId = h.clampString(args.sectionId, 120);
      const label = h.clampString(args.label, 32);
      if (!sectionId || !label) throw h.createError('Les paramètres sectionId et label sont requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      if (!ctx.sections.some((s) => s.id === sectionId)) {
        throw h.createError('Section introuvable dans ce portfolio.', -32004);
      }
      const currentNav = normalizeNavbarConfig(ctx.portfolio.navbar, ctx.sections);
      const nextItems = currentNav.items.map((item) =>
        item.sectionId === sectionId ? { ...item, label } : item
      );
      ctx.portfolio.navbar = normalizeNavbarConfig({ ...currentNav, items: nextItems }, ctx.sections);
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'rename_navbar_item',
        summary: `Lien de menu renommé : ${label}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, navbar: ctx.portfolio.navbar };
    }

    case 'toggle_navbar_item_visibility': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const sectionId = h.clampString(args.sectionId, 120);
      if (!sectionId) throw h.createError('Le paramètre sectionId est requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      if (!ctx.sections.some((s) => s.id === sectionId)) {
        throw h.createError('Section introuvable dans ce portfolio.', -32004);
      }
      const currentNav = normalizeNavbarConfig(ctx.portfolio.navbar, ctx.sections);
      let nextHidden = false;
      const nextItems = currentNav.items.map((item) => {
        if (item.sectionId !== sectionId) return item;
        nextHidden = typeof args.hidden === 'boolean' ? args.hidden : !item.hidden;
        return { ...item, hidden: nextHidden };
      });
      ctx.portfolio.navbar = normalizeNavbarConfig({ ...currentNav, items: nextItems }, ctx.sections);
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'toggle_navbar_item_visibility',
        summary: nextHidden ? 'Lien masqué dans le menu' : 'Lien affiché dans le menu',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, sectionId, hidden: nextHidden, navbar: ctx.portfolio.navbar };
    }

    case 'reorder_navbar_items': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const orderedIds = Array.isArray(args.orderedSectionIds)
        ? args.orderedSectionIds.filter((x): x is string => typeof x === 'string')
        : [];
      if (orderedIds.length === 0) throw h.createError('Fournissez orderedSectionIds.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const currentNav = normalizeNavbarConfig(ctx.portfolio.navbar, ctx.sections);
      const bySec = new Map(currentNav.items.map((item) => [item.sectionId, item]));
      const nextItems: typeof currentNav.items = [];
      const seen = new Set<string>();
      for (const sid of orderedIds) {
        if (seen.has(sid)) continue;
        const found = bySec.get(sid);
        if (found) {
          nextItems.push(found);
          seen.add(sid);
        }
      }
      for (const item of currentNav.items) {
        if (!seen.has(item.sectionId)) nextItems.push(item);
      }
      ctx.portfolio.navbar = normalizeNavbarConfig({ ...currentNav, items: nextItems }, ctx.sections);
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'reorder_navbar_items',
        summary: 'Liens du menu réordonnés',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, navbar: ctx.portfolio.navbar };
    }

    case 'update_section_title_subtitle': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const sectionId = h.clampString(args.sectionId, 120);
      if (!sectionId) throw h.createError('sectionId requis.');
      if (args.title === undefined && args.subtitle === undefined) {
        throw h.createError('Fournissez title et/ou subtitle.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      let updatedSec: PortfolioSection | null = null;
      const nextSections = ctx.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        updatedSec = {
          ...sec,
          ...(args.title !== undefined ? { title: h.clampString(args.title, 120) ?? sec.title } : {}),
          ...(args.subtitle !== undefined ? { subtitle: h.clampString(args.subtitle, 260) ?? '' } : {}),
        };
        return updatedSec;
      });
      if (!updatedSec) throw h.createError('Section introuvable.', -32004);
      ctx.portfolio.sections = nextSections;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_section_title_subtitle',
        summary: 'Titre/sous-titre de section mis à jour',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, section: updatedSec };
    }

    case 'update_section_visual_style': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const sectionId = h.clampString(args.sectionId, 120);
      if (!sectionId) throw h.createError('sectionId requis.');
      const stylePatch = h.sanitizeSectionVisualStyle(args.visualStyle);
      if (!stylePatch) throw h.createError('Style visuel invalide ou vide.');
      const merge = args.merge !== false;
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      let updatedSec: PortfolioSection | null = null;
      const nextSections = ctx.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        updatedSec = {
          ...sec,
          visualStyle: merge ? { ...(sec.visualStyle || {}), ...stylePatch } : stylePatch,
        };
        return updatedSec;
      });
      if (!updatedSec) throw h.createError('Section introuvable.', -32004);
      ctx.portfolio.sections = nextSections;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_section_visual_style',
        summary: 'Style visuel de section mis à jour',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, section: updatedSec };
    }

    case 'update_section_layout': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const sectionId = h.clampString(args.sectionId, 120);
      const layout = String(args.layout || '');
      if (!sectionId || !(PORTFOLIO_SECTION_LAYOUTS as string[]).includes(layout)) {
        throw h.createError('sectionId et layout valide requis.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      let updatedSec: PortfolioSection | null = null;
      const nextSections = ctx.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        updatedSec = { ...sec, layout: layout as PortfolioSectionLayout };
        return updatedSec;
      });
      if (!updatedSec) throw h.createError('Section introuvable.', -32004);
      ctx.portfolio.sections = nextSections;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_section_layout',
        summary: `Disposition de section : ${layout}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, section: updatedSec };
    }

    case 'move_section_to_position': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const sectionId = h.clampString(args.sectionId, 120);
      const rawPos = Number(args.position);
      if (!sectionId || !Number.isFinite(rawPos)) {
        throw h.createError('sectionId et position numérique requis.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const idx = ctx.sections.findIndex((s) => s.id === sectionId);
      if (idx < 0) throw h.createError('Section introuvable.', -32004);
      const copy = [...ctx.sections];
      const [moved] = copy.splice(idx, 1);
      const targetIdx = Math.max(0, Math.min(copy.length, Math.floor(rawPos)));
      copy.splice(targetIdx, 0, moved);
      const nextSections = copy.map((sec, i) => ({ ...sec, order: i }));
      ctx.portfolio.sections = nextSections;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'move_section_to_position',
        summary: `Section déplacée à la position ${targetIdx}`,
        nextSnapshot: ctx.snapshot,
      });
      return {
        updated: true,
        revisionId: saved.revisionId,
        sectionId,
        position: targetIdx,
        order: nextSections.map((s) => ({ id: s.id, title: s.title, order: s.order })),
      };
    }

    case 'enable_only_sections': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const allowList = new Set(
        Array.isArray(args.sectionIds)
          ? args.sectionIds.filter((x): x is string => typeof x === 'string')
          : []
      );
      if (allowList.size === 0) throw h.createError('Fournissez au moins un identifiant dans sectionIds.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const nextSections = ctx.sections.map((sec) => ({
        ...sec,
        enabled: allowList.has(sec.id),
      }));
      ctx.portfolio.sections = nextSections;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'enable_only_sections',
        summary: `${nextSections.filter((s) => s.enabled).length} section(s) affichée(s)`,
        nextSnapshot: ctx.snapshot,
      });
      return {
        updated: true,
        revisionId: saved.revisionId,
        enabledIds: nextSections.filter((s) => s.enabled).map((s) => s.id),
        hiddenIds: nextSections.filter((s) => !s.enabled).map((s) => s.id),
      };
    }

    case 'reorder_collection_items': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const collection = String(args.collection || '') as ReorderableCollection;
      if (!REORDERABLE_COLLECTIONS.includes(collection)) {
        throw h.createError('Collection invalide.');
      }
      const orderedIds = Array.isArray(args.orderedIds)
        ? args.orderedIds.filter((x): x is string => typeof x === 'string')
        : [];
      if (orderedIds.length === 0) throw h.createError('Fournissez orderedIds.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      let nextIds: string[];
      if (CV_COLLECTIONS.has(collection)) {
        const list = (ctx.snapshot[collection as keyof CVDocument] as Array<{ id: string }>) || [];
        const reordered = reorderByIds(list, orderedIds);
        (ctx.snapshot as unknown as Record<string, unknown>)[collection] = reordered;
        nextIds = reordered.map((x) => x.id);
      } else {
        const list = (ctx.portfolio[collection as keyof PortfolioData] as Array<{ id: string }>) || [];
        const reordered = reorderByIds(list, orderedIds);
        (ctx.portfolio as unknown as Record<string, unknown>)[collection] = reordered;
        nextIds = reordered.map((x) => x.id);
      }
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'reorder_collection_items',
        summary: `Éléments réordonnés : ${collection}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, collection, orderedIds: nextIds };
    }

    case 'add_string_list_entry': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const listName = String(args.listName || '') as StringListKey;
      const value = h.clampString(args.value, 300);
      if (!STRING_LIST_KEYS.includes(listName) || !value) {
        throw h.createError('listName valide et value non vide requis.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const current =
        listName === 'valuesTicker'
          ? [...(ctx.portfolio.valuesTicker || [])]
          : [...((ctx.snapshot[listName] as string[]) || [])];
      if (typeof args.insertAt === 'number' && Number.isFinite(args.insertAt)) {
        const pos = Math.max(0, Math.min(current.length, Math.floor(args.insertAt)));
        current.splice(pos, 0, value);
      } else {
        current.push(value);
      }
      const limited = current.slice(0, 40);
      if (listName === 'valuesTicker') {
        ctx.portfolio.valuesTicker = limited;
      } else {
        ctx.snapshot[listName] = limited;
      }
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'add_string_list_entry',
        summary: `Ajout dans ${listName}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, listName, items: limited };
    }

    case 'remove_string_list_entry': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const listName = String(args.listName || '') as StringListKey;
      if (!STRING_LIST_KEYS.includes(listName)) {
        throw h.createError('listName invalide.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const current =
        listName === 'valuesTicker'
          ? [...(ctx.portfolio.valuesTicker || [])]
          : [...((ctx.snapshot[listName] as string[]) || [])];
      if (typeof args.index === 'number' && Number.isFinite(args.index)) {
        const idx = Math.floor(args.index);
        if (idx < 0 || idx >= current.length) {
          throw h.createError('Index hors limites.');
        }
        current.splice(idx, 1);
      } else if (typeof args.value === 'string' && args.value.trim()) {
        const target = args.value.trim().toLowerCase();
        const idx = current.findIndex((s) => s.trim().toLowerCase() === target);
        if (idx < 0) throw h.createError('Entrée introuvable dans cette liste.', -32004);
        current.splice(idx, 1);
      } else {
        throw h.createError('Fournissez index ou value.');
      }
      if (listName === 'valuesTicker') {
        ctx.portfolio.valuesTicker = current;
      } else {
        ctx.snapshot[listName] = current;
      }
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'remove_string_list_entry',
        summary: `Retrait dans ${listName}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, listName, items: current };
    }

    case 'update_portfolio_references': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const references = h.clampString(args.references, 1000) ?? '';
      ctx.snapshot.references = references;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_references',
        summary: 'Rubrique Références mise à jour',
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, references };
    }

    case 'update_project_metadata': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const projectId = h.clampString(args.projectId, 120);
      if (!projectId) throw h.createError('projectId requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      if (!ctx.snapshot.projects.some((p) => p.id === projectId)) {
        throw h.createError('Projet introuvable dans ce portfolio.', -32004);
      }
      const existingMeta = ctx.portfolio.projectMeta?.[projectId] || {
        projectId,
        category: 'Projet',
      };
      const nextMeta = { ...existingMeta, projectId };
      if (args.category !== undefined) nextMeta.category = h.clampString(args.category, 80) || 'Projet';
      if (args.linkUrl !== undefined) {
        const cleanUrl = h.sanitizeSafeHttpUrl(args.linkUrl);
        if (cleanUrl) nextMeta.linkUrl = cleanUrl;
        else delete nextMeta.linkUrl;
      }
      if (args.tags !== undefined) {
        nextMeta.tags = h.clampStringList(args.tags, 10, 40);
      }
      if (args.imageId !== undefined) {
        const cleanImg = h.clampString(args.imageId, 80);
        if (cleanImg) nextMeta.imageId = cleanImg;
        else delete nextMeta.imageId;
      }
      ctx.portfolio.projectMeta = {
        ...(ctx.portfolio.projectMeta || {}),
        [projectId]: nextMeta,
      };
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_project_metadata',
        summary: `Métadonnées projet mises à jour (${projectId})`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, projectMeta: nextMeta };
    }

    case 'bulk_upsert_skills': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const rawSkills = Array.isArray(args.skills) ? args.skills : [];
      if (rawSkills.length === 0) throw h.createError('Fournissez au moins une compétence.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const nextSkills: CVSkill[] = [...ctx.snapshot.skills];
      let added = 0;
      let updatedCount = 0;
      for (const entry of rawSkills.slice(0, 40)) {
        if (!entry || typeof entry !== 'object') continue;
        const o = entry as Record<string, unknown>;
        const name = h.clampString(o.name, 80);
        if (!name) continue;
        const level =
          typeof o.level === 'number' && Number.isFinite(o.level)
            ? Math.max(1, Math.min(5, Math.round(o.level)))
            : 4;
        const existingIdx = nextSkills.findIndex(
          (s) => s.name.trim().toLowerCase() === name.toLowerCase()
        );
        if (existingIdx >= 0) {
          nextSkills[existingIdx] = { ...nextSkills[existingIdx], name, level };
          updatedCount += 1;
        } else if (nextSkills.length < 60) {
          nextSkills.push({
            id: `skl-${crypto.randomBytes(4).toString('hex')}`,
            name,
            level,
          });
          added += 1;
        }
      }
      ctx.snapshot.skills = nextSkills;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'bulk_upsert_skills',
        summary: `Compétences mises à jour (+${added}, ~${updatedCount})`,
        nextSnapshot: ctx.snapshot,
      });
      return {
        updated: true,
        revisionId: saved.revisionId,
        added,
        updatedCount,
        totalSkills: nextSkills.length,
        skills: nextSkills,
      };
    }

    case 'set_portfolio_image_label': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const imageId = h.clampString(args.imageId, 80);
      const label = h.clampString(args.label, 100);
      if (!imageId || !label) throw h.createError('imageId et label requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const images = [...(ctx.portfolio.galleryImages || [])];
      const idx = images.findIndex((img) => img.id === imageId);
      if (idx < 0) throw h.createError('Image introuvable dans la galerie.', -32004);
      images[idx] = { ...images[idx], label };
      ctx.portfolio.galleryImages = images;
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'set_image_label',
        summary: `Légende d’image renommée : ${label}`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, image: images[idx] };
    }

    case 'clear_portfolio_gallery': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      if (args.confirmClear !== true) {
        throw h.createError('Confirmation requise : passez confirmClear=true pour vider la galerie.');
      }
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      const removedCount = (ctx.portfolio.galleryImages || []).length;
      ctx.portfolio.galleryImages = [];
      if (ctx.portfolio.projectMeta) {
        const cleanedMeta: typeof ctx.portfolio.projectMeta = {};
        for (const [pid, meta] of Object.entries(ctx.portfolio.projectMeta)) {
          const copy = { ...meta };
          delete copy.imageId;
          cleanedMeta[pid] = copy;
        }
        ctx.portfolio.projectMeta = cleanedMeta;
      }
      ctx.portfolio.experts = (ctx.portfolio.experts || []).map((e) => {
        const copy = { ...e };
        delete copy.imageId;
        return copy;
      });
      ctx.portfolio.testimonials = (ctx.portfolio.testimonials || []).map((t) => {
        const copy = { ...t };
        delete copy.imageId;
        return copy;
      });
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'clear_gallery',
        summary: `Galerie vidée (${removedCount} image(s) retirée(s))`,
        nextSnapshot: ctx.snapshot,
      });
      return { updated: true, revisionId: saved.revisionId, removedCount };
    }

    case 'update_cv_document_template': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      if (args.templateId === undefined && args.accentOverride === undefined) {
        throw h.createError('Fournissez templateId et/ou accentOverride.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      const ctx = h.getPortfolioContextFromRow(row);
      if (args.templateId !== undefined) {
        const tplId = String(args.templateId || '');
        if (!VALID_CV_TEMPLATE_IDS.includes(tplId)) {
          throw h.createError('Modèle CV invalide.');
        }
        if (store.checkTemplateAccess) {
          const access = await store.checkTemplateAccess(tplId);
          if (!access.allowed) {
            throw h.createError(
              `Ce modèle CV coûte ${access.priceCredits} crédit${access.priceCredits > 1 ? 's' : ''}. Débloquez-le depuis la galerie ou le Studio CV avant de l’appliquer.`,
              -32003
            );
          }
        }
        ctx.snapshot.templateId = tplId;
      }
      if (args.accentOverride !== undefined) {
        const rawHex = typeof args.accentOverride === 'string' ? args.accentOverride.trim() : '';
        if (rawHex === '') {
          delete ctx.snapshot.accentOverride;
        } else {
          const cleanHex = normalizeHexColor(rawHex);
          if (!cleanHex) {
            throw h.createError('Couleur accentOverride invalide (format attendu : #RRGGBB).');
          }
          ctx.snapshot.accentOverride = cleanHex;
        }
      }
      ctx.portfolio.sections = ctx.sections;
      syncLegacyFromSections(ctx.portfolio, ctx.sections);
      ctx.snapshot.portfolioData = ctx.portfolio;
      const saved = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_cv_template',
        summary: `Modèle A4 mis à jour (${ctx.snapshot.templateId})`,
        nextSnapshot: ctx.snapshot,
      });
      return {
        updated: true,
        revisionId: saved.revisionId,
        templateId: ctx.snapshot.templateId,
        accentOverride: ctx.snapshot.accentOverride ?? null,
      };
    }

    case 'mark_all_messages_read': {
      h.ensureScope(auth.scopes, 'portfolio:write');
      const id = h.requirePortfolioId(args);
      const row = await store.getPortfolio(id);
      if (!row) throw h.createError('Portfolio introuvable.', -32004);
      if (store.markAllMessagesRead) {
        const updatedCount = await store.markAllMessagesRead(row.id);
        return { ok: true, updated: true, updatedCount };
      }
      if (!store.listMessages || !store.updateMessageRead) {
        throw h.createError('La gestion des messages n’est pas disponible.', -32000);
      }
      const res = await store.listMessages(row.id, { unreadOnly: true, limit: 100 });
      let updatedCount = 0;
      for (const msg of res.messages) {
        const ok = await store.updateMessageRead(row.id, msg.id, true);
        if (ok) updatedCount += 1;
      }
      return { ok: true, updated: true, updatedCount };
    }

    default:
      return null;
  }
}
