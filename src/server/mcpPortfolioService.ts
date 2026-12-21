import type {
  CVDocument,
  McpTokenScope,
  PortfolioColorMode,
  PortfolioData,
  PortfolioDensity,
  PortfolioFontPairing,
  PortfolioGridStyle,
  PortfolioRadiusStyle,
  PortfolioSection,
  PortfolioSectionType,
  PortfolioSocialLinks,
  PortfolioThemeId,
} from '../types/wemantche.ts';
import {
  PORTFOLIO_FONT_PAIRINGS,
  PORTFOLIO_PALETTES,
  PORTFOLIO_SECTION_CATALOG,
  addSectionToList,
  createPortfolioSection,
  duplicateSectionInList,
  moveSectionInList,
  normalizeHexColor,
  normalizeSections,
  normalizeStyleConfig,
  removeSectionFromList,
  syncLegacyFromSections,
  toggleSectionEnabledInList,
  updateSectionInList,
} from '../utils/portfolioSchema.ts';
import { normalizePortfolioData } from '../utils/portfolioHelpers.ts';

export interface McpPortfolioRow {
  id: string;
  cvId: string;
  slug: string;
  title: string;
  isPublic: boolean;
  showContact: boolean;
  allowPdfDownload: boolean;
  viewsCount: number;
  updatedAt: Date | string;
  snapshot: CVDocument;
}

export interface McpRevisionSummary {
  id: string;
  onlineCvId: string;
  portfolioSlug: string;
  portfolioTitle: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface McpToolStore {
  listPortfolios: () => Promise<McpPortfolioRow[]>;
  getPortfolio: (identifier: string) => Promise<McpPortfolioRow | null>;
  applyMutation: (input: {
    onlineCvId: string;
    action: string;
    summary: string;
    nextSnapshot: CVDocument;
    nextMeta?: {
      slug?: string;
      title?: string;
      isPublic?: boolean;
      showContact?: boolean;
      allowPdfDownload?: boolean;
    };
  }) => Promise<{ onlineCv: McpPortfolioRow; revisionId: string }>;
  listRevisions: (onlineCvId?: string, limit?: number) => Promise<McpRevisionSummary[]>;
  rollbackRevision: (
    revisionId: string
  ) => Promise<{ onlineCv: McpPortfolioRow; newRevisionId: string } | null>;
}

export interface McpAuthContext {
  userId: string;
  tokenId: string;
  scopes: McpTokenScope[];
}

export interface McpToolDefinition {
  name: string;
  description: string;
  requiredScope: McpTokenScope;
  inputSchema: Record<string, unknown>;
}

const VALID_THEMES: PortfolioThemeId[] = [
  'agency-yellow',
  'designer-amber',
  'dev-minimal',
  'uiux-sunny',
  'classic-a4',
];
const VALID_COLOR_MODES: PortfolioColorMode[] = ['auto', 'light', 'dark'];
const VALID_FONTS = Object.keys(PORTFOLIO_FONT_PAIRINGS) as PortfolioFontPairing[];
const VALID_PALETTES = PORTFOLIO_PALETTES.map((p) => p.id);
const VALID_RADII: PortfolioRadiusStyle[] = ['sharp', 'soft', 'rounded'];
const VALID_DENSITIES: PortfolioDensity[] = ['compact', 'normal', 'airy'];
const VALID_PROJECT_LAYOUTS: PortfolioGridStyle[] = ['grid', 'bento', 'list'];
const VALID_SECTION_TYPES = Object.keys(PORTFOLIO_SECTION_CATALOG) as PortfolioSectionType[];
const VALID_SECTION_LAYOUTS = ['default', 'cards', 'split', 'list', 'bento'] as const;

export const MCP_TOOL_DEFINITIONS: McpToolDefinition[] = [
  {
    name: 'list_portfolios',
    description:
      'Liste tous les portfolios en ligne de l’utilisateur connecté avec leur thème, slug, visibilité, nombre de sections et date de mise à jour.',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'get_portfolio',
    description:
      'Lit la structure complète d’un portfolio (thème, style, héros, sections, visibilité) à partir de son id ou de son slug.',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: {
          type: 'string',
          description: 'Identifiant UUID, cvId ou slug personnalisé du portfolio.',
        },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_theme',
    description:
      'Modifie le modèle, la palette, la couleur d’accent hexadécimale, le mode clair/sombre, les polices, les arrondis, la densité ou la disposition des projets d’un portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string', description: 'Identifiant ou slug du portfolio.' },
        themeId: { type: 'string', enum: VALID_THEMES },
        paletteId: { type: 'string', enum: VALID_PALETTES },
        accentColor: {
          type: 'string',
          description: 'Couleur hexadécimale valide (ex: #F5C400) ou vide pour réinitialiser.',
        },
        colorMode: { type: 'string', enum: VALID_COLOR_MODES },
        fontPairing: { type: 'string', enum: VALID_FONTS },
        radius: { type: 'string', enum: VALID_RADII },
        density: { type: 'string', enum: VALID_DENSITIES },
        gridColumns: { type: 'number', enum: [2, 3] },
        projectLayout: { type: 'string', enum: VALID_PROJECT_LAYOUTS },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_hero',
    description:
      'Met à jour les textes principaux de l’en-tête (Héro) : titre, sous-titre, badge, disponibilité, boutons d’action, citation et liens sociaux.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        headline: { type: 'string', maxLength: 180 },
        subheadline: { type: 'string', maxLength: 600 },
        badgeLabel: { type: 'string', maxLength: 120 },
        availabilityText: { type: 'string', maxLength: 100 },
        ctaPrimaryLabel: { type: 'string', maxLength: 60 },
        ctaSecondaryLabel: { type: 'string', maxLength: 60 },
        quoteText: { type: 'string', maxLength: 320 },
        signatureName: { type: 'string', maxLength: 120 },
        socialLinks: {
          type: 'object',
          properties: {
            linkedin: { type: 'string' },
            github: { type: 'string' },
            twitter: { type: 'string' },
            instagram: { type: 'string' },
            website: { type: 'string' },
            behance: { type: 'string' },
          },
          additionalProperties: false,
        },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'add_portfolio_section',
    description:
      'Ajoute une nouvelle section structurée au portfolio (services, faq, awards, pricing, testimonials, custom, etc.).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        type: { type: 'string', enum: VALID_SECTION_TYPES },
        title: { type: 'string', maxLength: 120 },
        subtitle: { type: 'string', maxLength: 260 },
        layout: { type: 'string', enum: VALID_SECTION_LAYOUTS },
        enabled: { type: 'boolean' },
        data: { type: 'object', description: 'Données structurées optionnelles de la section.' },
      },
      required: ['portfolioId', 'type'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_section',
    description:
      'Modifie le titre, sous-titre, disposition, visibilité ou données structurées d’une section existante.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        title: { type: 'string', maxLength: 120 },
        subtitle: { type: 'string', maxLength: 260 },
        layout: { type: 'string', enum: VALID_SECTION_LAYOUTS },
        enabled: { type: 'boolean' },
        data: { type: 'object' },
      },
      required: ['portfolioId', 'sectionId'],
      additionalProperties: false,
    },
  },
  {
    name: 'reorder_portfolio_sections',
    description:
      'Réorganise les sections d’un portfolio soit en déplaçant une section (up/down), soit en fournissant la liste complète ordonnée des sectionIds.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        direction: { type: 'string', enum: ['up', 'down'] },
        orderedSectionIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Ordre complet souhaité des identifiants de sections.',
        },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'toggle_portfolio_section',
    description: 'Affiche ou masque une section du portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        enabled: {
          type: 'boolean',
          description: 'Optionnel : force l’état visible (true) ou masqué (false).',
        },
      },
      required: ['portfolioId', 'sectionId'],
      additionalProperties: false,
    },
  },
  {
    name: 'duplicate_portfolio_section',
    description: 'Duplique une section existante juste en dessous de l’originale.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
      },
      required: ['portfolioId', 'sectionId'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_portfolio_section',
    description:
      'Supprime une section du portfolio. Requiert obligatoirement confirmDelete: true.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string' },
        confirmDelete: { type: 'boolean' },
      },
      required: ['portfolioId', 'sectionId', 'confirmDelete'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_portfolio_visibility',
    description:
      'Met à jour le lien personnalisé (slug), la visibilité publique, l’affichage des coordonnées ou l’autorisation de téléchargement PDF.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        slug: { type: 'string', minLength: 3, maxLength: 60 },
        title: { type: 'string', maxLength: 140 },
        isPublic: { type: 'boolean' },
        showContact: { type: 'boolean' },
        allowPdfDownload: { type: 'boolean' },
      },
      required: ['portfolioId'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_portfolio_revisions',
    description:
      'Affiche l’historique récent des modifications effectuées sur le portfolio (permet de revenir en arrière).',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        limit: { type: 'number', minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'rollback_portfolio_revision',
    description:
      'Restaure le portfolio à l’état exact enregistré avant une révision donnée (annulation en 1 étape).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        revisionId: { type: 'string' },
      },
      required: ['revisionId'],
      additionalProperties: false,
    },
  },
];

export class McpToolError extends Error {
  code: number;
  constructor(message: string, code = -32602) {
    super(message);
    this.name = 'McpToolError';
    this.code = code;
  }
}

export function sanitizePortfolioSlug(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

export function sanitizeSafeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500) {
    throw new McpToolError('URL trop longue (500 caractères maximum).');
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new McpToolError(`URL invalide : ${trimmed}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new McpToolError('Seules les URL http:// ou https:// sont autorisées.');
  }
  return parsed.toString();
}

function sanitizeSectionDataUrls(value: unknown, depth = 0): unknown {
  if (depth > 6) return null;
  if (typeof value === 'string') {
    return value.slice(0, 4000);
  }
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 40).map((item) => sanitizeSectionDataUrls(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if ((k === 'url' || k === 'ctaUrl' || k === 'linkUrl' || k === 'href') && typeof v === 'string') {
        const trimmed = v.trim();
        if (!trimmed) {
          out[k] = '';
        } else if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/')) {
          out[k] = trimmed.slice(0, 300);
        } else {
          out[k] = sanitizeSafeHttpUrl(trimmed) ?? '';
        }
      } else {
        out[k] = sanitizeSectionDataUrls(v, depth + 1);
      }
    }
    return out;
  }
  return undefined;
}

function clampString(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  return raw.trim().slice(0, maxLen);
}

function getPortfolioContextFromRow(row: McpPortfolioRow): {
  snapshot: CVDocument;
  themeId: PortfolioThemeId;
  portfolio: PortfolioData;
  sections: PortfolioSection[];
} {
  const snapshot = structuredClone(row.snapshot);
  const rawTheme = snapshot.portfolioData?.themeId || snapshot.portfolioTheme || 'agency-yellow';
  const themeId: PortfolioThemeId = VALID_THEMES.includes(rawTheme) ? rawTheme : 'agency-yellow';
  const portfolio = normalizePortfolioData(snapshot, themeId);
  const sections = normalizeSections(portfolio.sections, snapshot, portfolio);
  return { snapshot, themeId, portfolio, sections };
}

function formatIsoDate(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function formatPortfolioSummary(row: McpPortfolioRow) {
  const { themeId, portfolio, sections } = getPortfolioContextFromRow(row);
  return {
    id: row.id,
    cvId: row.cvId,
    slug: row.slug,
    title: row.title,
    isPublic: row.isPublic,
    showContact: row.showContact,
    allowPdfDownload: row.allowPdfDownload,
    viewsCount: row.viewsCount,
    themeId,
    paletteId: portfolio.style?.paletteId,
    colorMode: portfolio.style?.colorMode,
    sectionsCount: sections.length,
    enabledSectionsCount: sections.filter((s) => s.enabled).length,
    updatedAt: formatIsoDate(row.updatedAt),
  };
}

function formatPortfolioDetail(row: McpPortfolioRow) {
  const { themeId, portfolio, sections } = getPortfolioContextFromRow(row);
  return {
    ...formatPortfolioSummary(row),
    style: portfolio.style,
    hero: {
      headline: portfolio.headline,
      subheadline: portfolio.subheadline,
      badgeLabel: portfolio.badgeLabel,
      availabilityText: portfolio.availabilityText,
      ctaPrimaryLabel: portfolio.ctaPrimaryLabel,
      ctaSecondaryLabel: portfolio.ctaSecondaryLabel,
      quoteText: portfolio.quoteText,
      signatureName: portfolio.signatureName,
      socialLinks: portfolio.socialLinks,
    },
    sections: sections.map((s) => ({
      id: s.id,
      type: s.type,
      order: s.order,
      enabled: s.enabled,
      title: s.title,
      subtitle: s.subtitle || '',
      layout: s.layout || 'default',
      data: s.data,
    })),
  };
}

function ensureScope(scopes: McpTokenScope[], required: McpTokenScope): void {
  if (required === 'portfolio:read') {
    if (!scopes.includes('portfolio:read') && !scopes.includes('portfolio:write')) {
      throw new McpToolError('Permission insuffisante : accès en lecture requis.', -32003);
    }
    return;
  }
  if (!scopes.includes('portfolio:write')) {
    throw new McpToolError(
      'Permission insuffisante : cette clé est en lecture seule. Créez une clé avec droit de modification.',
      -32003
    );
  }
}

export async function executeMcpTool(
  toolName: string,
  rawArgs: unknown,
  auth: McpAuthContext,
  store: McpToolStore
): Promise<Record<string, unknown>> {
  const def = MCP_TOOL_DEFINITIONS.find((t) => t.name === toolName);
  if (!def) {
    throw new McpToolError(`Outil MCP inconnu : ${toolName}`, -32601);
  }
  ensureScope(auth.scopes, def.requiredScope);

  const args =
    rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {};

  switch (toolName) {
    case 'list_portfolios': {
      const rows = await store.listPortfolios();
      return {
        count: rows.length,
        portfolios: rows.map(formatPortfolioSummary),
      };
    }

    case 'get_portfolio': {
      const id = clampString(args.portfolioId, 120);
      if (!id) throw new McpToolError('Le paramètre portfolioId est requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
      return { portfolio: formatPortfolioDetail(row) };
    }

    case 'update_portfolio_theme': {
      const id = clampString(args.portfolioId, 120);
      if (!id) throw new McpToolError('Le paramètre portfolioId est requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);

      const ctx = getPortfolioContextFromRow(row);
      const nextThemeId =
        typeof args.themeId === 'string' && VALID_THEMES.includes(args.themeId as PortfolioThemeId)
          ? (args.themeId as PortfolioThemeId)
          : ctx.themeId;

      if (args.themeId !== undefined && !VALID_THEMES.includes(args.themeId as PortfolioThemeId)) {
        throw new McpToolError(`Modèle invalide. Valeurs acceptées : ${VALID_THEMES.join(', ')}.`);
      }

      const rawStylePatch: Record<string, unknown> = { ...(ctx.portfolio.style || {}) };
      if (args.paletteId !== undefined) {
        if (typeof args.paletteId !== 'string' || !VALID_PALETTES.includes(args.paletteId)) {
          throw new McpToolError(`Palette invalide. Valeurs acceptées : ${VALID_PALETTES.join(', ')}.`);
        }
        rawStylePatch.paletteId = args.paletteId;
      }
      if (args.accentColor !== undefined) {
        if (typeof args.accentColor === 'string' && args.accentColor.trim() === '') {
          delete rawStylePatch.accentColor;
        } else {
          const hex = normalizeHexColor(typeof args.accentColor === 'string' ? args.accentColor : null);
          if (!hex) throw new McpToolError('Couleur hexadécimale invalide (ex: #F5C400).');
          rawStylePatch.accentColor = hex;
        }
      }
      if (args.colorMode !== undefined) {
        if (!VALID_COLOR_MODES.includes(args.colorMode as PortfolioColorMode)) {
          throw new McpToolError('colorMode doit valoir auto, light ou dark.');
        }
        rawStylePatch.colorMode = args.colorMode;
      }
      if (args.fontPairing !== undefined) {
        if (!VALID_FONTS.includes(args.fontPairing as PortfolioFontPairing)) {
          throw new McpToolError(`fontPairing invalide. Valeurs acceptées : ${VALID_FONTS.join(', ')}.`);
        }
        rawStylePatch.fontPairing = args.fontPairing;
      }
      if (args.radius !== undefined) {
        if (!VALID_RADII.includes(args.radius as PortfolioRadiusStyle)) {
          throw new McpToolError('radius doit valoir sharp, soft ou rounded.');
        }
        rawStylePatch.radius = args.radius;
      }
      if (args.density !== undefined) {
        if (!VALID_DENSITIES.includes(args.density as PortfolioDensity)) {
          throw new McpToolError('density doit valoir compact, normal ou airy.');
        }
        rawStylePatch.density = args.density;
      }
      if (args.gridColumns !== undefined) {
        if (args.gridColumns !== 2 && args.gridColumns !== 3) {
          throw new McpToolError('gridColumns doit valoir 2 ou 3.');
        }
        rawStylePatch.gridColumns = args.gridColumns;
      }
      if (args.projectLayout !== undefined) {
        if (!VALID_PROJECT_LAYOUTS.includes(args.projectLayout as PortfolioGridStyle)) {
          throw new McpToolError('projectLayout doit valoir grid, bento ou list.');
        }
        rawStylePatch.projectLayout = args.projectLayout;
      }

      const nextStyle = normalizeStyleConfig(nextThemeId, rawStylePatch);
      const nextSnapshot: CVDocument = {
        ...ctx.snapshot,
        portfolioTheme: nextThemeId,
        portfolioData: {
          ...ctx.portfolio,
          themeId: nextThemeId,
          style: nextStyle,
        },
      };

      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_portfolio_theme',
        summary: `Thème mis à jour (${nextThemeId}, ${nextStyle.paletteId}, ${nextStyle.colorMode})`,
        nextSnapshot,
      });

      return {
        updated: true,
        revisionId,
        portfolio: formatPortfolioSummary(onlineCv),
        style: nextStyle,
      };
    }

    case 'update_portfolio_hero': {
      const id = clampString(args.portfolioId, 120);
      if (!id) throw new McpToolError('Le paramètre portfolioId est requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);

      const ctx = getPortfolioContextFromRow(row);
      const nextSocial: PortfolioSocialLinks = { ...(ctx.portfolio.socialLinks || {}) };
      if (args.socialLinks && typeof args.socialLinks === 'object' && !Array.isArray(args.socialLinks)) {
        const inputSocial = args.socialLinks as Record<string, unknown>;
        const keys: Array<keyof PortfolioSocialLinks> = [
          'linkedin',
          'github',
          'twitter',
          'instagram',
          'website',
          'behance',
        ];
        for (const key of keys) {
          if (inputSocial[key] !== undefined) {
            nextSocial[key] = sanitizeSafeHttpUrl(inputSocial[key]) ?? '';
          }
        }
      }

      const nextPortfolio: PortfolioData = {
        ...ctx.portfolio,
        headline: clampString(args.headline, 180) ?? ctx.portfolio.headline,
        subheadline: clampString(args.subheadline, 600) ?? ctx.portfolio.subheadline,
        badgeLabel: clampString(args.badgeLabel, 120) ?? ctx.portfolio.badgeLabel,
        availabilityText: clampString(args.availabilityText, 100) ?? ctx.portfolio.availabilityText,
        ctaPrimaryLabel: clampString(args.ctaPrimaryLabel, 60) ?? ctx.portfolio.ctaPrimaryLabel,
        ctaSecondaryLabel: clampString(args.ctaSecondaryLabel, 60) ?? ctx.portfolio.ctaSecondaryLabel,
        quoteText: clampString(args.quoteText, 320) ?? ctx.portfolio.quoteText,
        signatureName: clampString(args.signatureName, 120) ?? ctx.portfolio.signatureName,
        socialLinks: nextSocial,
      };

      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_portfolio_hero',
        summary: `Section Héro modifiée (« ${nextPortfolio.headline.slice(0, 60)} »)`,
        nextSnapshot: { ...ctx.snapshot, portfolioData: nextPortfolio },
      });

      return {
        updated: true,
        revisionId,
        portfolio: formatPortfolioSummary(onlineCv),
        hero: {
          headline: nextPortfolio.headline,
          subheadline: nextPortfolio.subheadline,
          badgeLabel: nextPortfolio.badgeLabel,
          availabilityText: nextPortfolio.availabilityText,
          ctaPrimaryLabel: nextPortfolio.ctaPrimaryLabel,
          ctaSecondaryLabel: nextPortfolio.ctaSecondaryLabel,
          quoteText: nextPortfolio.quoteText,
          signatureName: nextPortfolio.signatureName,
          socialLinks: nextPortfolio.socialLinks,
        },
      };
    }

    case 'add_portfolio_section': {
      const id = clampString(args.portfolioId, 120);
      const type = args.type as PortfolioSectionType;
      if (!id) throw new McpToolError('Le paramètre portfolioId est requis.');
      if (!VALID_SECTION_TYPES.includes(type)) {
        throw new McpToolError(`Type de section invalide. Valeurs acceptées : ${VALID_SECTION_TYPES.join(', ')}.`);
      }

      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
      const ctx = getPortfolioContextFromRow(row);

      if (ctx.sections.length >= 30) {
        throw new McpToolError('Limite maximale de 30 sections atteinte pour ce portfolio.');
      }

      const cleanLayout =
        typeof args.layout === 'string' &&
        (VALID_SECTION_LAYOUTS as readonly string[]).includes(args.layout)
          ? (args.layout as PortfolioSection['layout'])
          : 'default';

      const sanitizedData =
        args.data && typeof args.data === 'object' && !Array.isArray(args.data)
          ? (sanitizeSectionDataUrls(args.data) as Record<string, unknown>)
          : undefined;

      const added = createPortfolioSection(type, ctx.sections.length, {
        title: clampString(args.title, 120),
        subtitle: clampString(args.subtitle, 260),
        enabled: typeof args.enabled === 'boolean' ? args.enabled : true,
        layout: cleanLayout,
        data: sanitizedData,
        portfolioData: ctx.portfolio,
        cv: ctx.snapshot,
      });

      const nextSections = [...ctx.sections, added].map((sec, idx) => ({ ...sec, order: idx }));
      const nextPortfolio = syncLegacyFromSections(ctx.portfolio, nextSections);

      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'add_portfolio_section',
        summary: `Section ajoutée : « ${added.title} » (${added.type})`,
        nextSnapshot: { ...ctx.snapshot, portfolioData: nextPortfolio },
      });

      return {
        added: true,
        revisionId,
        section: added,
        portfolio: formatPortfolioSummary(onlineCv),
      };
    }

    case 'update_portfolio_section': {
      const id = clampString(args.portfolioId, 120);
      const sectionId = clampString(args.sectionId, 120);
      if (!id || !sectionId) {
        throw new McpToolError('Les paramètres portfolioId et sectionId sont requis.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
      const ctx = getPortfolioContextFromRow(row);
      const target = ctx.sections.find((s) => s.id === sectionId);
      if (!target) throw new McpToolError('Section introuvable dans ce portfolio.', -32004);

      const patch: Partial<PortfolioSection> = {};
      if (args.title !== undefined) {
        const cleanTitle = clampString(args.title, 120);
        if (!cleanTitle) throw new McpToolError('Le titre de la section ne peut pas être vide.');
        patch.title = cleanTitle;
      }
      if (args.subtitle !== undefined) {
        patch.subtitle = clampString(args.subtitle, 260) ?? '';
      }
      if (args.enabled !== undefined) {
        patch.enabled = Boolean(args.enabled);
      }
      if (args.layout !== undefined) {
        if (!(VALID_SECTION_LAYOUTS as readonly string[]).includes(String(args.layout))) {
          throw new McpToolError('Disposition (layout) invalide.');
        }
        patch.layout = args.layout as PortfolioSection['layout'];
      }
      if (args.data !== undefined) {
        if (!args.data || typeof args.data !== 'object' || Array.isArray(args.data)) {
          throw new McpToolError('Le champ data doit être un objet structuré.');
        }
        patch.data = sanitizeSectionDataUrls(args.data) as Record<string, unknown>;
      }

      const nextSections = updateSectionInList(ctx.sections, sectionId, patch);
      const nextPortfolio = syncLegacyFromSections(ctx.portfolio, nextSections);
      const updatedSection = nextSections.find((s) => s.id === sectionId)!;

      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_portfolio_section',
        summary: `Section modifiée : « ${updatedSection.title} »`,
        nextSnapshot: { ...ctx.snapshot, portfolioData: nextPortfolio },
      });

      return {
        updated: true,
        revisionId,
        section: updatedSection,
        portfolio: formatPortfolioSummary(onlineCv),
      };
    }

    case 'reorder_portfolio_sections': {
      const id = clampString(args.portfolioId, 120);
      if (!id) throw new McpToolError('Le paramètre portfolioId est requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
      const ctx = getPortfolioContextFromRow(row);

      let nextSections: PortfolioSection[];
      let summary = 'Sections réorganisées';

      if (Array.isArray(args.orderedSectionIds) && args.orderedSectionIds.length > 0) {
        const orderIds = args.orderedSectionIds.filter((s): s is string => typeof s === 'string');
        const byId = new Map(ctx.sections.map((s) => [s.id, s]));
        const placed = new Set<string>();
        nextSections = [];
        for (const secId of orderIds) {
          const found = byId.get(secId);
          if (found && !placed.has(secId)) {
            placed.add(secId);
            nextSections.push(found);
          }
        }
        for (const sec of ctx.sections) {
          if (!placed.has(sec.id)) {
            nextSections.push(sec);
          }
        }
        nextSections = nextSections.map((sec, idx) => ({ ...sec, order: idx }));
      } else {
        const sectionId = clampString(args.sectionId, 120);
        const direction = args.direction === 'up' || args.direction === 'down' ? args.direction : null;
        if (!sectionId || !direction) {
          throw new McpToolError(
            'Fournissez soit orderedSectionIds, soit sectionId et direction (up ou down).'
          );
        }
        if (!ctx.sections.some((s) => s.id === sectionId)) {
          throw new McpToolError('Section introuvable dans ce portfolio.', -32004);
        }
        nextSections = moveSectionInList(ctx.sections, sectionId, direction);
        summary = `Section déplacée (${direction === 'up' ? 'haut' : 'bas'})`;
      }

      const nextPortfolio = syncLegacyFromSections(ctx.portfolio, nextSections);
      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'reorder_portfolio_sections',
        summary,
        nextSnapshot: { ...ctx.snapshot, portfolioData: nextPortfolio },
      });

      return {
        reordered: true,
        revisionId,
        sections: nextSections.map((s) => ({ id: s.id, order: s.order, title: s.title, type: s.type })),
        portfolio: formatPortfolioSummary(onlineCv),
      };
    }

    case 'toggle_portfolio_section': {
      const id = clampString(args.portfolioId, 120);
      const sectionId = clampString(args.sectionId, 120);
      if (!id || !sectionId) {
        throw new McpToolError('Les paramètres portfolioId et sectionId sont requis.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
      const ctx = getPortfolioContextFromRow(row);
      const target = ctx.sections.find((s) => s.id === sectionId);
      if (!target) throw new McpToolError('Section introuvable dans ce portfolio.', -32004);

      const nextSections =
        typeof args.enabled === 'boolean'
          ? updateSectionInList(ctx.sections, sectionId, { enabled: args.enabled })
          : toggleSectionEnabledInList(ctx.sections, sectionId);
      const updated = nextSections.find((s) => s.id === sectionId)!;
      const nextPortfolio = syncLegacyFromSections(ctx.portfolio, nextSections);

      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'toggle_portfolio_section',
        summary: `Section « ${updated.title} » ${updated.enabled ? 'affichée' : 'masquée'}`,
        nextSnapshot: { ...ctx.snapshot, portfolioData: nextPortfolio },
      });

      return {
        updated: true,
        revisionId,
        sectionId,
        enabled: updated.enabled,
        portfolio: formatPortfolioSummary(onlineCv),
      };
    }

    case 'duplicate_portfolio_section': {
      const id = clampString(args.portfolioId, 120);
      const sectionId = clampString(args.sectionId, 120);
      if (!id || !sectionId) {
        throw new McpToolError('Les paramètres portfolioId et sectionId sont requis.');
      }
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
      const ctx = getPortfolioContextFromRow(row);
      if (ctx.sections.length >= 30) {
        throw new McpToolError('Limite maximale de 30 sections atteinte.');
      }

      const { next, added } = duplicateSectionInList(ctx.sections, sectionId);
      if (!added) throw new McpToolError('Section introuvable dans ce portfolio.', -32004);

      const nextPortfolio = syncLegacyFromSections(ctx.portfolio, next);
      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'duplicate_portfolio_section',
        summary: `Section dupliquée : « ${added.title} »`,
        nextSnapshot: { ...ctx.snapshot, portfolioData: nextPortfolio },
      });

      return {
        duplicated: true,
        revisionId,
        section: added,
        portfolio: formatPortfolioSummary(onlineCv),
      };
    }

    case 'delete_portfolio_section': {
      const id = clampString(args.portfolioId, 120);
      const sectionId = clampString(args.sectionId, 120);
      if (!id || !sectionId) {
        throw new McpToolError('Les paramètres portfolioId et sectionId sont requis.');
      }
      if (args.confirmDelete !== true) {
        throw new McpToolError(
          'Suppression refusée : confirmez explicitement avec confirmDelete: true.'
        );
      }

      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
      const ctx = getPortfolioContextFromRow(row);
      const target = ctx.sections.find((s) => s.id === sectionId);
      if (!target) throw new McpToolError('Section introuvable dans ce portfolio.', -32004);

      const nextSections = removeSectionFromList(ctx.sections, sectionId);
      const nextPortfolio = syncLegacyFromSections(ctx.portfolio, nextSections);

      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'delete_portfolio_section',
        summary: `Section supprimée : « ${target.title} »`,
        nextSnapshot: { ...ctx.snapshot, portfolioData: nextPortfolio },
      });

      return {
        deleted: true,
        revisionId,
        removedSectionId: sectionId,
        portfolio: formatPortfolioSummary(onlineCv),
      };
    }

    case 'update_portfolio_visibility': {
      const id = clampString(args.portfolioId, 120);
      if (!id) throw new McpToolError('Le paramètre portfolioId est requis.');
      const row = await store.getPortfolio(id);
      if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);

      const nextMeta: {
        slug?: string;
        title?: string;
        isPublic?: boolean;
        showContact?: boolean;
        allowPdfDownload?: boolean;
      } = {};

      if (args.slug !== undefined) {
        const cleanSlug = sanitizePortfolioSlug(String(args.slug));
        if (!/^[a-z0-9][a-z0-9-]{2,59}$/.test(cleanSlug)) {
          throw new McpToolError(
            'Slug invalide (3 à 60 caractères, lettres minuscules, chiffres et tirets).'
          );
        }
        nextMeta.slug = cleanSlug;
      }
      if (args.title !== undefined) {
        const cleanTitle = clampString(args.title, 140);
        if (!cleanTitle) throw new McpToolError('Le titre ne peut pas être vide.');
        nextMeta.title = cleanTitle;
      }
      if (args.isPublic !== undefined) nextMeta.isPublic = Boolean(args.isPublic);
      if (args.showContact !== undefined) nextMeta.showContact = Boolean(args.showContact);
      if (args.allowPdfDownload !== undefined) {
        nextMeta.allowPdfDownload = Boolean(args.allowPdfDownload);
      }

      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_portfolio_visibility',
        summary: `Paramètres de publication mis à jour (${nextMeta.slug ?? row.slug})`,
        nextSnapshot: row.snapshot,
        nextMeta,
      });

      return {
        updated: true,
        revisionId,
        portfolio: formatPortfolioSummary(onlineCv),
      };
    }

    case 'list_portfolio_revisions': {
      let targetOnlineCvId: string | undefined;
      if (args.portfolioId !== undefined) {
        const id = clampString(args.portfolioId, 120);
        if (id) {
          const row = await store.getPortfolio(id);
          if (!row) throw new McpToolError('Portfolio introuvable dans votre espace.', -32004);
          targetOnlineCvId = row.id;
        }
      }
      const limit =
        typeof args.limit === 'number' && Number.isFinite(args.limit) ? args.limit : 20;
      const revisions = await store.listRevisions(targetOnlineCvId, limit);
      return { count: revisions.length, revisions };
    }

    case 'rollback_portfolio_revision': {
      const revisionId = clampString(args.revisionId, 120);
      if (!revisionId) throw new McpToolError('Le paramètre revisionId est requis.');
      const result = await store.rollbackRevision(revisionId);
      if (!result) throw new McpToolError('Révision introuvable dans votre espace.', -32004);
      return {
        restored: true,
        newRevisionId: result.newRevisionId,
        portfolio: formatPortfolioSummary(result.onlineCv),
      };
    }

    default:
      throw new McpToolError(`Outil MCP inconnu : ${toolName}`, -32601);
  }
}

// Re-export helper for consumers/tests
export { addSectionToList };
