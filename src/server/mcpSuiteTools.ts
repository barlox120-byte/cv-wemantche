import type {
  AtsAnalysisResult,
  CVDocument,
  CVSectionKey,
  CoverLetterDocument,
  CoverLetterStyle,
  CoverLetterTone,
  JobApplication,
  JobApplicationStatus,
  McpTokenScope,
  PortfolioAwardItem,
  PortfolioData,
  PortfolioFaqItem,
  PortfolioFaviconConfig,
  PortfolioPricingItem,
  PortfolioSection,
} from '../types/wemantche.ts';
import { ALL_CV_SECTIONS, CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../data/cvTemplates.ts';
import { LETTER_LAYOUT_CONFIGS } from '../data/letterheads.ts';
import { normalizePortfolioData } from '../utils/portfolioHelpers.ts';
import { normalizeSections } from '../utils/portfolioSchema.ts';
import {
  PASS_RESEARCH_TEMPLATE_IDS,
  PASS_SPRINT_TEMPLATE_IDS,
} from '../utils/subscriptions.ts';
import type {
  McpAuthContext,
  McpPortfolioRow,
  McpToolDefinition,
  McpToolStore,
} from './mcpPortfolioService.ts';

export const MCP_ACCESS_BLOCKED_MESSAGE =
  'Accès ChatGPT bloqué : achetez au moins un modèle de CV (100 crédits, avec 1 modèle de lettre au choix inclus) ou activez un Pass (Portfolio 30j, Pass Sprint 30j ou Pass Recherche 90j) dans votre compte Wemantche avant d’utiliser ChatGPT.';

export const MCP_CV_ACCESS_REQUIRED_MESSAGE =
  'Accès refusé : achetez un modèle de CV (100 crédits, avec 1 modèle de lettre inclus) ou activez un Pass Sprint 30j / Pass Recherche 90j pour créer ou modifier des CV A4, lettres, candidatures et analyses ATS via ChatGPT.';

export const MCP_PORTFOLIO_ACCESS_REQUIRED_MESSAGE =
  'Accès refusé : activez Portfolio 30j (1 000 FCFA) ou Pass Recherche 90j (6 000 FCFA) pour créer ou modifier un CV en ligne / portfolio via ChatGPT.';

export interface McpEntitlementsSummary {
  isAdmin: boolean;
  hasAi: boolean;
  hasOnlineCv: boolean;
  aiExpiresAt?: string | null;
  onlineCvExpiresAt?: string | null;
  unlockedTemplateIds: string[];
  purchasedTemplates?: Array<{
    id: string;
    name: string;
    priceCredits: number;
    unlockedAt: string | null;
  }>;
  passTemplateLimit?: number;
  passIncludedTemplateIds?: string[];
  accessibleTemplateIds?: string[];
  lockedTemplateIds?: string[];
  cvTemplatesCatalog?: {
    total: number;
    accessibleCount: number;
    purchasedCount: number;
    passIncludedCount: number;
    lockedCount: number;
    availableLetterLayoutsCount: number;
  };
  creditsBalance: number;
  canUseMcp: boolean;
  canUseCvTools: boolean;
  canUsePortfolioTools: boolean;
  mcpAccess?: {
    toolsTotal: number;
    canUseCvTools: boolean;
    cvToolsCount: number;
    canUsePortfolioTools: boolean;
    portfolioToolsCount: number;
    openToolsCount: number;
  };
  activePlans: Array<{
    planKey: string;
    name?: string;
    status?: string;
    priceXof?: number;
    startsAt?: string | null;
    expiresAt: string;
    remainingDays?: number;
    includesAi?: boolean;
    includesOnlineCv?: boolean;
    includedCvTemplatesCount?: number;
    includedCvTemplateIds?: string[];
  }>;
  recentPastPlans?: Array<{
    planKey: string;
    name?: string;
    status: string;
    priceXof: number;
    startsAt: string | null;
    expiresAt: string;
  }>;
  subscriptionsSummary?: {
    activeCount: number;
    expiredCount: number;
    revokedCount: number;
  };
}

export interface PortfolioSeoConfig {
  metaTitle?: string;
  metaDescription?: string;
  ogImageUrl?: string;
  keywords?: string[];
  canonicalUrl?: string;
}

export interface McpRevisionDetail {
  id: string;
  onlineCvId: string;
  portfolioSlug: string;
  portfolioTitle: string;
  action: string;
  summary: string;
  createdAt: string;
  previousMeta: {
    slug: string;
    title: string;
    isPublic: boolean;
    showContact: boolean;
    allowPdfDownload: boolean;
  };
  previousSnapshot: CVDocument;
}

export interface McpSuiteStore {
  getEntitlements?: () => Promise<McpEntitlementsSummary>;
  upsertCv?: (doc: CVDocument) => Promise<CVDocument>;
  deleteCv?: (cvId: string) => Promise<boolean>;
  listCoverLetters?: () => Promise<CoverLetterDocument[]>;
  getCoverLetter?: (letterId: string) => Promise<CoverLetterDocument | null>;
  upsertCoverLetter?: (letter: CoverLetterDocument) => Promise<CoverLetterDocument>;
  deleteCoverLetter?: (letterId: string) => Promise<boolean>;
  listApplications?: () => Promise<JobApplication[]>;
  createApplication?: (payload: Omit<JobApplication, 'id'> & { id?: string }) => Promise<JobApplication>;
  updateApplication?: (
    appId: string,
    patch: Partial<Omit<JobApplication, 'id'>>
  ) => Promise<JobApplication | null>;
  deleteApplication?: (appId: string) => Promise<boolean>;
  saveAtsAnalysis?: (input: {
    cvId: string;
    atsScore: number;
    jobExcerpt: string;
    result: AtsAnalysisResult;
  }) => Promise<void>;
  getRevisionDetail?: (revisionId: string) => Promise<McpRevisionDetail | null>;
}

export interface McpSuiteHelpers {
  createError: (message: string, code?: number) => Error;
  ensureScope: (auth: McpAuthContext, required: McpTokenScope) => void;
  requirePortfolioId: (args: Record<string, unknown>, toolName: string) => string;
  clampString: (raw: unknown, maxLen: number) => string;
  clampStringList: (raw: unknown, maxItems: number, maxLen: number) => string[];
  sanitizeSafeHttpUrl: (raw: unknown) => string;
  getPortfolioContextFromRow: (row: McpPortfolioRow) => {
    portfolio: PortfolioData;
    sections: PortfolioSection[];
  };
  formatPortfolioSummary: (row: McpPortfolioRow, baseUrl?: string) => Record<string, unknown>;
}

const VALID_CV_TEMPLATE_IDS = new Set(CV_TEMPLATES.map((t) => t.id));
const VALID_LETTER_STYLES = new Set<string>(LETTER_LAYOUT_CONFIGS.map((l) => l.id));
const VALID_LETTER_TONES = new Set<CoverLetterTone>([
  'formel',
  'moderne',
  'percutant',
  'academique',
]);
const VALID_APP_STATUSES = new Set<JobApplicationStatus>([
  'todo',
  'applied',
  'interview',
  'offer',
  'rejected',
]);
const VALID_CV_SECTION_KEYS = new Set<string>(ALL_CV_SECTIONS);

export const MCP_CV_SUITE_TOOL_NAMES = new Set<string>([
  'list_cv_documents',
  'get_cv_document',
  'create_cv_document',
  'update_cv_document',
  'duplicate_cv_document',
  'delete_cv_document',
  'list_cover_letters',
  'get_cover_letter',
  'create_cover_letter',
  'update_cover_letter',
  'duplicate_cover_letter',
  'delete_cover_letter',
  'list_job_applications',
  'create_job_application',
  'update_job_application',
  'delete_job_application',
  'analyze_ats_match',
]);

export const MCP_OPEN_TOOL_NAMES = new Set<string>([
  'get_account_entitlements',
  'list_mcp_targets',
  'list_portfolio_catalog',
]);

export function classifyMcpToolAccess(
  toolName: string
): 'open' | 'cv_suite' | 'portfolio' {
  if (MCP_OPEN_TOOL_NAMES.has(toolName)) return 'open';
  if (MCP_CV_SUITE_TOOL_NAMES.has(toolName)) return 'cv_suite';
  return 'portfolio';
}

export const MCP_SUITE_TOOL_DEFINITIONS: McpToolDefinition[] = [
  // ── Compte & droits ───────────────────────────────────────────────────────
  {
    name: 'get_account_entitlements',
    description:
      'Retourne l’état complet du compte connecté : abonnements/Pass actifs (dates d’expiration, jours restants, prix, modèles inclus), historique récent des Pass expirés/révoqués, modèles de CV achetés à l’unité (avec prix et date), modèles inclus par le Pass (5 pour Pass Sprint 30j, 13 pour Pass Recherche 90j), modèles accessibles/verrouillés, solde de crédits IA et outils MCP autorisés.',
    requiredScope: 'portfolio:read',
    inputSchema: { type: 'object', properties: {} },
  },

  // ── CV A4 (PDF) ───────────────────────────────────────────────────────────
  {
    name: 'list_cv_documents',
    description: 'Liste tous les CV A4 (PDF) enregistrés dans le compte Wemantche.',
    requiredScope: 'portfolio:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_cv_document',
    description: 'Lit l’intégralité d’un CV A4 (coordonnées, expériences, formations, compétences, ordre et visibilité des rubriques).',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: { cvId: { type: 'string', description: 'Identifiant exact du CV A4.' } },
      required: ['cvId'],
    },
  },
  {
    name: 'create_cv_document',
    description:
      'Crée et enregistre obligatoirement un nouveau CV A4 dans Wemantche (ne génère jamais le CV en texte libre, PDF, Word ou HTML hors de Wemantche). Le modèle choisi doit être acheté à l’unité ou inclus dans le Pass actif (5 pour Pass Sprint 30j, 13 pour Pass Recherche 90j).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        docTitle: { type: 'string', description: 'Titre interne du CV (ex. CV Développeur Senior).' },
        templateId: { type: 'string', description: 'Identifiant du modèle CV A4 (optionnel).' },
        accentOverride: { type: 'string', description: 'Couleur d’accent hex (#0B56A4).' },
        personal: { type: 'object', description: 'fullName, title, email, phone, location, linkedin, website, summary.' },
        experiences: { type: 'array', items: { type: 'object' } },
        education: { type: 'array', items: { type: 'object' } },
        skills: { type: 'array', items: { type: 'object' } },
        languages: { type: 'array', items: { type: 'object' } },
        certifications: { type: 'array', items: { type: 'object' } },
        projects: { type: 'array', items: { type: 'object' } },
        internships: { type: 'array', items: { type: 'object' } },
        volunteering: { type: 'array', items: { type: 'object' } },
        publications: { type: 'array', items: { type: 'string' } },
        achievements: { type: 'array', items: { type: 'string' } },
        interests: { type: 'array', items: { type: 'string' } },
        references: { type: 'string' },
        sectionOrder: { type: 'array', items: { type: 'string' } },
        hiddenSections: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'update_cv_document',
    description:
      'Met à jour directement un CV A4 existant dans Wemantche (titre, modèle autorisé, couleur d’accent, coordonnées, rubriques, ordre et masquage). Ne réécris pas un CV complet hors de cet outil.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        cvId: { type: 'string' },
        docTitle: { type: 'string' },
        templateId: { type: 'string' },
        accentOverride: { type: 'string' },
        personal: { type: 'object' },
        experiences: { type: 'array', items: { type: 'object' } },
        education: { type: 'array', items: { type: 'object' } },
        skills: { type: 'array', items: { type: 'object' } },
        languages: { type: 'array', items: { type: 'object' } },
        certifications: { type: 'array', items: { type: 'object' } },
        projects: { type: 'array', items: { type: 'object' } },
        internships: { type: 'array', items: { type: 'object' } },
        volunteering: { type: 'array', items: { type: 'object' } },
        publications: { type: 'array', items: { type: 'string' } },
        achievements: { type: 'array', items: { type: 'string' } },
        interests: { type: 'array', items: { type: 'string' } },
        references: { type: 'string' },
        sectionOrder: { type: 'array', items: { type: 'string' } },
        hiddenSections: { type: 'array', items: { type: 'string' } },
      },
      required: ['cvId'],
    },
  },
  {
    name: 'duplicate_cv_document',
    description: 'Duplique un CV A4 existant avec un nouveau titre optionnel.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        cvId: { type: 'string' },
        newTitle: { type: 'string' },
      },
      required: ['cvId'],
    },
  },
  {
    name: 'delete_cv_document',
    description: 'Supprime définitivement un CV A4 (confirmDelete=true requis).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        cvId: { type: 'string' },
        confirmDelete: { type: 'boolean' },
      },
      required: ['cvId', 'confirmDelete'],
    },
  },

  // ── Lettres de motivation ─────────────────────────────────────────────────
  {
    name: 'list_cover_letters',
    description: 'Liste toutes les lettres de motivation du compte connecté.',
    requiredScope: 'portfolio:read',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_cover_letter',
    description: 'Lit le contenu complet d’une lettre de motivation.',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: { letterId: { type: 'string' } },
      required: ['letterId'],
    },
  },
  {
    name: 'create_cover_letter',
    description:
      'Crée et enregistre obligatoirement une nouvelle lettre de motivation dans Wemantche (parmi les 12 en-têtes/styles), éventuellement pré-remplie depuis un CV lié. Ne rédige jamais la lettre uniquement dans le chat ou en fichier local.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        docTitle: { type: 'string' },
        linkedCvId: { type: 'string' },
        templateId: { type: 'string' },
        accentOverride: { type: 'string' },
        layoutStyle: {
          type: 'string',
          enum: LETTER_LAYOUT_CONFIGS.map((l) => l.id),
        },
        tone: { type: 'string', enum: ['formel', 'moderne', 'percutant', 'academique'] },
        sender: { type: 'object' },
        recipient: { type: 'object' },
        meta: { type: 'object' },
        content: { type: 'object' },
      },
    },
  },
  {
    name: 'update_cover_letter',
    description:
      'Modifie directement une lettre de motivation existante dans Wemantche (en-tête parmi 12 styles, ton, expéditeur, destinataire, objet, paragraphes). Ne livre pas la version réécrite hors de Wemantche.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        letterId: { type: 'string' },
        docTitle: { type: 'string' },
        linkedCvId: { type: 'string' },
        templateId: { type: 'string' },
        accentOverride: { type: 'string' },
        layoutStyle: {
          type: 'string',
          enum: LETTER_LAYOUT_CONFIGS.map((l) => l.id),
        },
        tone: { type: 'string', enum: ['formel', 'moderne', 'percutant', 'academique'] },
        sender: { type: 'object' },
        recipient: { type: 'object' },
        meta: { type: 'object' },
        content: { type: 'object' },
      },
      required: ['letterId'],
    },
  },
  {
    name: 'duplicate_cover_letter',
    description: 'Duplique une lettre de motivation existante.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        letterId: { type: 'string' },
        newTitle: { type: 'string' },
      },
      required: ['letterId'],
    },
  },
  {
    name: 'delete_cover_letter',
    description: 'Supprime définitivement une lettre de motivation (confirmDelete=true requis).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        letterId: { type: 'string' },
        confirmDelete: { type: 'boolean' },
      },
      required: ['letterId', 'confirmDelete'],
    },
  },

  // ── Suivi des candidatures ────────────────────────────────────────────────
  {
    name: 'list_job_applications',
    description: 'Liste les candidatures suivies (filtrable par statut : todo, applied, interview, offer, rejected).',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['todo', 'applied', 'interview', 'offer', 'rejected'] },
      },
    },
  },
  {
    name: 'create_job_application',
    description: 'Ajoute une nouvelle candidature dans le tableau de suivi.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        company: { type: 'string' },
        role: { type: 'string' },
        cvId: { type: 'string' },
        location: { type: 'string' },
        salary: { type: 'string' },
        status: { type: 'string', enum: ['todo', 'applied', 'interview', 'offer', 'rejected'] },
        appliedAt: { type: 'string', description: 'Date YYYY-MM-DD (optionnel).' },
        jobUrl: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['company', 'role'],
    },
  },
  {
    name: 'update_job_application',
    description: 'Met à jour le statut, les notes, le salaire, la date ou le lien d’une candidature.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        applicationId: { type: 'string' },
        company: { type: 'string' },
        role: { type: 'string' },
        cvId: { type: 'string' },
        location: { type: 'string' },
        salary: { type: 'string' },
        status: { type: 'string', enum: ['todo', 'applied', 'interview', 'offer', 'rejected'] },
        appliedAt: { type: 'string' },
        jobUrl: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['applicationId'],
    },
  },
  {
    name: 'delete_job_application',
    description: 'Supprime une candidature du suivi (confirmDelete=true requis).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        applicationId: { type: 'string' },
        confirmDelete: { type: 'boolean' },
      },
      required: ['applicationId', 'confirmDelete'],
    },
  },

  // ── Analyse ATS ───────────────────────────────────────────────────────────
  {
    name: 'analyze_ats_match',
    description:
      'Analyse la compatibilité ATS d’un CV A4 (et optionnellement d’une lettre de motivation) face à une fiche de poste : scores, mots-clés trouvés/manquants, forces, faiblesses et recommandations. Archive obligatoirement le résultat dans Wemantche.',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: {
        cvId: { type: 'string' },
        letterId: { type: 'string' },
        jobDescription: { type: 'string', description: 'Texte complet de l’offre d’emploi.' },
      },
      required: ['cvId', 'jobDescription'],
    },
  },

  // ── Options manquantes du Portfolio en ligne ──────────────────────────────
  {
    name: 'update_portfolio_favicon',
    description: 'Configure le favicon du portfolio en ligne (default, preset ou customUrl).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        mode: { type: 'string', enum: ['default', 'preset', 'custom'] },
        presetId: { type: 'string' },
        customUrl: { type: 'string' },
      },
      required: ['portfolioId', 'mode'],
    },
  },
  {
    name: 'update_portfolio_seo',
    description: 'Configure le SEO / OpenGraph du portfolio en ligne (titre, description, image de partage, mots-clés, URL canonique).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        metaTitle: { type: 'string' },
        metaDescription: { type: 'string' },
        ogImageUrl: { type: 'string' },
        keywords: { type: 'array', items: { type: 'string' } },
        canonicalUrl: { type: 'string' },
      },
      required: ['portfolioId'],
    },
  },
  {
    name: 'get_portfolio_revision',
    description: 'Lit les détails complets d’une révision (avant rollback) afin de comparer l’ancien état avec la version actuelle.',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: { revisionId: { type: 'string' } },
      required: ['revisionId'],
    },
  },
  {
    name: 'manage_portfolio_structured_section',
    description:
      'Gère facilement les éléments structurés FAQ, Tarifs (pricing) ou Récompenses (awards) d’une section personnalisée du portfolio.',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        sectionId: { type: 'string', description: 'Section cible (si omis, utilise ou crée la première section custom).' },
        kind: { type: 'string', enum: ['faq', 'pricing', 'awards'] },
        action: { type: 'string', enum: ['add', 'update', 'remove', 'replace'] },
        item: { type: 'object' },
        itemId: { type: 'string' },
        items: { type: 'array', items: { type: 'object' } },
      },
      required: ['portfolioId', 'kind', 'action'],
    },
  },
  {
    name: 'export_portfolio_json',
    description: 'Exporte la sauvegarde JSON complète d’un portfolio (métadonnées + snapshot CV + configuration portfolio).',
    requiredScope: 'portfolio:read',
    inputSchema: {
      type: 'object',
      properties: { portfolioId: { type: 'string' } },
      required: ['portfolioId'],
    },
  },
  {
    name: 'import_portfolio_json',
    description: 'Restaure ou met à jour un portfolio existant à partir d’un export JSON (crée une révision avant modification).',
    requiredScope: 'portfolio:write',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioId: { type: 'string' },
        snapshot: { type: 'object', description: 'Objet CVDocument/snapshot complet exporté.' },
        title: { type: 'string' },
        summary: { type: 'string' },
      },
      required: ['portfolioId', 'snapshot'],
    },
  },
];

// ============================================================================
// Resources & Prompts
// ============================================================================
export const MCP_RESOURCES = [
  {
    uri: 'wemantche://catalog/cv-templates',
    name: 'Catalogue des 20 modèles CV A4',
    description: 'Liste des modèles de CV A4 disponibles dans Wemantche.',
    mimeType: 'application/json',
  },
  {
    uri: 'wemantche://catalog/letter-layouts',
    name: 'Catalogue des 12 en-têtes de lettres',
    description: 'Liste des 12 mises en page de lettres de motivation (8 en-têtes corporate + 4 classiques).',
    mimeType: 'application/json',
  },
  {
    uri: 'wemantche://account/entitlements',
    name: 'Droits et crédits du compte',
    description: 'Solde de crédits IA, Pass actifs, modèles débloqués et accès ChatGPT.',
    mimeType: 'application/json',
  },
  {
    uri: 'wemantche://cvs',
    name: 'Mes CV A4',
    description: 'Liste des CV A4 du compte connecté.',
    mimeType: 'application/json',
  },
  {
    uri: 'wemantche://letters',
    name: 'Mes lettres de motivation',
    description: 'Liste des lettres de motivation du compte connecté.',
    mimeType: 'application/json',
  },
  {
    uri: 'wemantche://portfolios',
    name: 'Mes portfolios / CV en ligne',
    description: 'Liste des CV en ligne du compte connecté.',
    mimeType: 'application/json',
  },
  {
    uri: 'wemantche://applications',
    name: 'Mes candidatures',
    description: 'Tableau de suivi des candidatures du compte connecté.',
    mimeType: 'application/json',
  },
];

export const MCP_PROMPTS = [
  {
    name: 'create-portfolio-from-cv',
    description: 'Guide l’assistant pour sélectionner un CV et créer un portfolio en ligne complet.',
    arguments: [
      { name: 'style', description: 'Style souhaité (minimal, executive, creative, dark)', required: false },
    ],
  },
  {
    name: 'optimize-cv-for-offer',
    description: 'Analyse ATS d’un CV face à une offre puis propose les améliorations concrètes.',
    arguments: [
      { name: 'cvId', description: 'Identifiant du CV A4 à optimiser', required: true },
      { name: 'jobDescription', description: 'Texte complet de l’offre d’emploi', required: true },
    ],
  },
  {
    name: 'write-cover-letter',
    description: 'Rédige et enregistre une lettre de motivation ciblée liée à un CV existant.',
    arguments: [
      { name: 'cvId', description: 'Identifiant du CV lié', required: true },
      { name: 'company', description: 'Entreprise ciblée', required: true },
      { name: 'role', description: 'Poste visé', required: true },
    ],
  },
  {
    name: 'audit-portfolio-seo',
    description: 'Audite un portfolio en ligne (héros, sections, favicon, SEO OpenGraph, CTA contact).',
    arguments: [
      { name: 'portfolioId', description: 'ID ou slug du portfolio', required: true },
    ],
  },
];

export async function readMcpResource(
  uri: string,
  store: McpToolStore & McpSuiteStore
): Promise<{ uri: string; mimeType: string; text: string } | null> {
  const wrap = (payload: unknown) => ({
    uri,
    mimeType: 'application/json',
    text: JSON.stringify(payload, null, 2),
  });

  switch (uri) {
    case 'wemantche://catalog/cv-templates':
      return wrap(
        CV_TEMPLATES.map((t) => ({
          id: t.id,
          name: t.name,
          group: t.group,
          color: t.color,
          includedInSprintPass: (PASS_SPRINT_TEMPLATE_IDS as readonly string[]).includes(t.id),
          includedInResearchPass: (PASS_RESEARCH_TEMPLATE_IDS as readonly string[]).includes(t.id),
        }))
      );
    case 'wemantche://catalog/letter-layouts':
      return wrap(
        LETTER_LAYOUT_CONFIGS.map((l) => ({
          id: l.id,
          label: l.label,
          group: l.group,
          defaultPrimary: l.defaultPrimary,
        }))
      );
    case 'wemantche://account/entitlements': {
      const ent = store.getEntitlements ? await store.getEntitlements() : null;
      return wrap(ent ?? { canUseMcp: false, message: 'Droits indisponibles.' });
    }
    case 'wemantche://cvs': {
      const cvs = store.listCvs ? await store.listCvs() : [];
      return wrap(
        cvs.map((c) => ({
          id: c.id,
          docTitle: c.docTitle,
          fullName: c.personal.fullName,
          title: c.personal.title,
          templateId: c.templateId,
          updatedAt: c.updatedAt,
        }))
      );
    }
    case 'wemantche://letters': {
      const letters = store.listCoverLetters ? await store.listCoverLetters() : [];
      return wrap(
        letters.map((l) => ({
          id: l.id,
          docTitle: l.docTitle,
          linkedCvId: l.linkedCvId,
          layoutStyle: l.layoutStyle,
          company: l.recipient.company,
          objectLine: l.meta.objectLine,
          updatedAt: l.updatedAt,
        }))
      );
    }
    case 'wemantche://portfolios': {
      const portfolios = await store.listPortfolios();
      return wrap(
        portfolios.map((p) => ({
          id: p.id,
          cvId: p.cvId,
          slug: p.slug,
          title: p.title,
          isPublic: p.isPublic,
          viewsCount: p.viewsCount,
          updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : String(p.updatedAt),
        }))
      );
    }
    case 'wemantche://applications': {
      const apps = store.listApplications ? await store.listApplications() : [];
      return wrap(apps);
    }
    default:
      return null;
  }
}

export function getMcpPrompt(
  name: string,
  args: Record<string, unknown> = {}
): { description: string; messages: Array<{ role: 'user'; content: { type: 'text'; text: string } }> } | null {
  switch (name) {
    case 'create-portfolio-from-cv': {
      const style = typeof args.style === 'string' && args.style.trim() ? args.style.trim() : 'moderne';
      return {
        description: 'Créer un CV en ligne / portfolio à partir d’un CV existant.',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Appelle list_mcp_targets, présente-moi mes CV disponibles et mes portfolios existants, puis après mon choix crée un CV en ligne au style ${style} avec un héros fort, un favicon et le SEO OpenGraph configuré.`,
            },
          },
        ],
      };
    }
    case 'optimize-cv-for-offer': {
      const cvId = String(args.cvId || '');
      const job = String(args.jobDescription || '');
      return {
        description: 'Analyse ATS puis optimisation ciblée du CV.',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Lance analyze_ats_match sur le CV "${cvId}" avec l’offre suivante :\n\n${job}\n\nEnsuite explique les mots-clés manquants et applique les modifications directement sur Wemantche via update_cv_document (ne génère jamais de CV dans ton environnement ni en fichier local).`,
            },
          },
        ],
      };
    }
    case 'write-cover-letter': {
      const cvId = String(args.cvId || '');
      const company = String(args.company || '');
      const role = String(args.role || '');
      return {
        description: 'Rédiger et enregistrer une lettre de motivation ciblée.',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Lis mon CV "${cvId}" via get_cv_document, puis rédige et sauvegarde obligatoirement sur Wemantche via create_cover_letter une lettre de motivation convaincante pour le poste "${role}" chez "${company}" en choisissant un en-tête professionnel (ne génère ni ne recopie la lettre dans ton environnement ni en fichier local).`,
            },
          },
        ],
      };
    }
    case 'audit-portfolio-seo': {
      const portfolioId = String(args.portfolioId || '');
      return {
        description: 'Auditer le SEO, le favicon et la structure d’un portfolio.',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Inspecte le portfolio "${portfolioId}" avec get_portfolio et get_portfolio_analytics, puis propose un plan d’amélioration couvrant le héros, les sections visibles, le favicon (update_portfolio_favicon) et le SEO OpenGraph (update_portfolio_seo).`,
            },
          },
        ],
      };
    }
    default:
      return null;
  }
}

// ============================================================================
// Deterministic French / English ATS scoring engine
// ============================================================================
const ATS_STOPWORDS = new Set([
  'pour', 'avec', 'dans', 'sans', 'plus', 'nous', 'vous', 'votre', 'notre', 'leur', 'leurs',
  'elle', 'elles', 'sont', 'être', 'avoir', 'faire', 'tout', 'tous', 'toute', 'toutes', 'cette',
  'cela', 'ceux', 'ainsi', 'donc', 'mais', 'comme', 'entre', 'chez', 'vers', 'sous', 'sur',
  'par', 'les', 'des', 'une', 'aux', 'qui', 'que', 'quoi', 'dont', 'où', 'est', 'serez', 'seront',
  'poste', 'mission', 'missions', 'profil', 'entreprise', 'équipe', 'travail', 'expérience',
  'experiences', 'compétences', 'competences', 'candidat', 'candidature', 'année', 'annees',
  'ans', 'niveau', 'minimum', 'requis', 'souhaité', 'recherche', 'recherchons', 'rejoindre',
  'with', 'from', 'that', 'this', 'your', 'have', 'will', 'about', 'into', 'team', 'work',
  'role', 'years', 'experience', 'skills', 'required', 'preferred', 'strong', 'good', 'looking',
]);

function normalizeTokenText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9+#.\s-]/g, ' ');
}

function extractKeywords(raw: string, limit = 24): string[] {
  const tokens = normalizeTokenText(raw).split(/\s+/);
  const counts = new Map<string, number>();
  for (const tok of tokens) {
    const clean = tok.replace(/^[.-]+|[.-]+$/g, '');
    if (clean.length < 3 || /^\d+$/.test(clean) || ATS_STOPWORDS.has(clean)) continue;
    counts.set(clean, (counts.get(clean) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([word]) => word);
}

export function computeAtsMatchReport(
  cv: CVDocument,
  letter: CoverLetterDocument | null,
  jobDescription: string
): AtsAnalysisResult {
  const cvText = normalizeTokenText(
    [
      cv.personal.title,
      cv.personal.summary,
      cv.experiences.map((e) => `${e.role} ${e.company} ${e.description}`).join(' '),
      cv.education.map((e) => `${e.degree} ${e.school}`).join(' '),
      cv.skills.map((s) => s.name).join(' '),
      cv.languages.map((l) => l.name).join(' '),
      cv.certifications.map((c) => `${c.title} ${c.issuer}`).join(' '),
      cv.projects.map((p) => `${p.title} ${p.description}`).join(' '),
    ].join(' ')
  );
  const letterText = letter
    ? normalizeTokenText(
        [
          letter.meta.objectLine,
          letter.content.hook,
          letter.content.valuePitch,
          letter.content.companyFit,
          ...(letter.content.extraParagraphs || []),
          letter.content.closing,
        ].join(' ')
      )
    : '';

  const jobKeywords = extractKeywords(jobDescription, 22);
  const cvKeywordsMatched = jobKeywords.filter((k) => cvText.includes(k));
  const letterKeywordsMatched = letter ? jobKeywords.filter((k) => letterText.includes(k)) : [];
  const missingKeywords = jobKeywords.filter(
    (k) => !cvText.includes(k) && (!letter || !letterText.includes(k))
  );

  const keywordRatio = jobKeywords.length ? cvKeywordsMatched.length / jobKeywords.length : 0.5;
  const completenessChecks = [
    Boolean((cv.personal?.fullName || '').trim()),
    Boolean((cv.personal?.title || '').trim()),
    Boolean((cv.personal?.email || '').trim()),
    (cv.personal?.summary || '').trim().length >= 40,
    (Array.isArray(cv.experiences) ? cv.experiences.length : 0) >= 1,
    (Array.isArray(cv.education) ? cv.education.length : 0) >= 1,
    (Array.isArray(cv.skills) ? cv.skills.length : 0) >= 3,
    (Array.isArray(cv.languages) ? cv.languages.length : 0) >= 1,
  ];
  const completenessPct = completenessChecks.filter(Boolean).length / completenessChecks.length;
  const cvScore = Math.max(15, Math.min(100, Math.round(keywordRatio * 65 + completenessPct * 35)));

  const letterRatio = letter && jobKeywords.length
    ? letterKeywordsMatched.length / jobKeywords.length
    : 0;
  const letterLengthOk = Boolean(
    letter &&
      [letter.content.hook, letter.content.valuePitch, letter.content.companyFit].join(' ').trim()
        .length >= 250
  );
  const letterScore = letter
    ? Math.max(20, Math.min(100, Math.round(letterRatio * 60 + (letterLengthOk ? 40 : 18))))
    : 0;

  const alignmentScore = letter
    ? Math.max(
        20,
        Math.min(
          100,
          Math.round(
            ((new Set([...cvKeywordsMatched, ...letterKeywordsMatched]).size) /
              Math.max(1, jobKeywords.length)) *
              100
          )
        )
      )
    : cvScore;
  const atsScore = letter
    ? Math.round(cvScore * 0.6 + letterScore * 0.25 + alignmentScore * 0.15)
    : cvScore;

  const strengths: string[] = [];
  if (cvKeywordsMatched.length > 0) {
    strengths.push(`${cvKeywordsMatched.length}/${jobKeywords.length} mots-clés clés présents dans le CV.`);
  }
  if (completenessPct >= 0.75) {
    strengths.push('Structure du CV complète (profil, expériences, formations, compétences).');
  }
  if (letter && letterScore >= 60) {
    strengths.push('Lettre de motivation bien alignée avec les attentes du poste.');
  }

  const weaknesses: string[] = [];
  if (missingKeywords.length > 0) {
    weaknesses.push(`Mots-clés absents : ${missingKeywords.slice(0, 8).join(', ')}.`);
  }
  if ((cv.personal?.summary || '').trim().length < 40) {
    weaknesses.push('Résumé / accroche trop court ou absent dans le CV.');
  }
  if (!letter) {
    weaknesses.push('Aucune lettre de motivation jointe à cette analyse.');
  }

  const cvRecommendations: string[] = [];
  if (missingKeywords.length > 0) {
    cvRecommendations.push(
      `Intégrez naturellement les termes suivants dans vos expériences et compétences : ${missingKeywords.slice(0, 6).join(', ')}.`
    );
  }
  if (cv.experiences.length === 0) {
    cvRecommendations.push('Ajoutez au moins une expérience professionnelle avec des résultats chiffrés.');
  }
  if (cv.skills.length < 5) {
    cvRecommendations.push('Complétez la rubrique Compétences (visez 6 à 10 compétences clés).');
  }

  const letterRecommendations: string[] = letter
    ? [
        ...(missingKeywords.length > 0
          ? [`Mentionnez ${missingKeywords.slice(0, 4).join(', ')} dans le paragraphe d’adéquation.`]
          : ['Personnalisez davantage l’accroche avec un résultat mesurable.']),
      ]
    : ['Créez une lettre de motivation ciblée liée à ce CV pour renforcer l’alignement ATS.'];

  return {
    atsScore,
    cvScore,
    letterScore,
    alignmentScore,
    hasCoverLetter: Boolean(letter),
    summary: `Compatibilité ATS globale estimée à ${atsScore}/100 (${cvKeywordsMatched.length}/${jobKeywords.length} mots-clés détectés dans le CV${letter ? `, ${letterKeywordsMatched.length} dans la lettre` : ''}).`,
    strengths,
    weaknesses,
    cvKeywordsMatched,
    letterKeywordsMatched,
    missingKeywords,
    cvRecommendations,
    letterRecommendations,
    recommendations: [...cvRecommendations, ...letterRecommendations],
  };
}

// ============================================================================
// Tool execution
// ============================================================================
function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function isTemplateAllowedForMcp(
  templateId: string,
  entitlements: McpEntitlementsSummary | null
): boolean {
  if (!entitlements || entitlements.isAdmin) return true;
  if (entitlements.unlockedTemplateIds.includes(templateId)) return true;
  if (Array.isArray(entitlements.passIncludedTemplateIds)) {
    return entitlements.passIncludedTemplateIds.includes(templateId);
  }
  return Boolean(entitlements.hasAi);
}

function resolveTemplateChoice(
  requestedId: string | undefined,
  entitlements: McpEntitlementsSummary | null,
  fallbackId?: string
): string {
  const candidate =
    requestedId && VALID_CV_TEMPLATE_IDS.has(requestedId)
      ? requestedId
      : fallbackId && VALID_CV_TEMPLATE_IDS.has(fallbackId)
        ? fallbackId
        : DEFAULT_CV_TEMPLATE.id;
  if (isTemplateAllowedForMcp(candidate, entitlements)) {
    return candidate;
  }
  if (entitlements && entitlements.unlockedTemplateIds.length > 0) {
    return entitlements.unlockedTemplateIds[0];
  }
  if (
    entitlements &&
    Array.isArray(entitlements.passIncludedTemplateIds) &&
    entitlements.passIncludedTemplateIds.length > 0
  ) {
    return entitlements.passIncludedTemplateIds[0];
  }
  return candidate;
}

function mergePersonal(
  base: CVDocument['personal'],
  patch: unknown,
  clampString: McpSuiteHelpers['clampString']
): CVDocument['personal'] {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return base;
  const p = patch as Record<string, unknown>;
  return {
    ...base,
    ...(p.fullName !== undefined ? { fullName: clampString(p.fullName, 140) } : {}),
    ...(p.title !== undefined ? { title: clampString(p.title, 180) } : {}),
    ...(p.email !== undefined ? { email: clampString(p.email, 180) } : {}),
    ...(p.phone !== undefined ? { phone: clampString(p.phone, 60) } : {}),
    ...(p.location !== undefined ? { location: clampString(p.location, 140) } : {}),
    ...(p.linkedin !== undefined ? { linkedin: clampString(p.linkedin, 240) } : {}),
    ...(p.website !== undefined ? { website: clampString(p.website, 240) } : {}),
    ...(p.summary !== undefined ? { summary: clampString(p.summary, 2400) } : {}),
    ...(p.photo !== undefined ? { photo: clampString(p.photo, 2000) } : {}),
  };
}

function sanitizeSectionList(raw: unknown): CVSectionKey[] {
  if (!Array.isArray(raw)) return [...ALL_CV_SECTIONS];
  const seen = new Set<CVSectionKey>();
  const out: CVSectionKey[] = [];
  for (const item of raw) {
    const key = String(item || '').trim();
    if (VALID_CV_SECTION_KEYS.has(key) && !seen.has(key as CVSectionKey)) {
      seen.add(key as CVSectionKey);
      out.push(key as CVSectionKey);
    }
  }
  return out;
}

export async function executeSuiteMcpTool(
  toolName: string,
  args: Record<string, unknown>,
  auth: McpAuthContext,
  store: McpToolStore & McpSuiteStore,
  helpers: McpSuiteHelpers
): Promise<Record<string, unknown> | null> {
  const {
    createError,
    ensureScope,
    requirePortfolioId,
    clampString,
    clampStringList,
    sanitizeSafeHttpUrl,
    getPortfolioContextFromRow,
    formatPortfolioSummary,
  } = helpers;

  const getEnt = async () =>
    store.getEntitlements ? await store.getEntitlements() : null;

  switch (toolName) {
    case 'get_account_entitlements': {
      ensureScope(auth, 'portfolio:read');
      const ent = await getEnt();
      if (!ent) throw createError('Informations de droits indisponibles.', -32000);
      return {
        ...ent,
        availableCvTemplatesCount: CV_TEMPLATES.length,
        availableLetterLayoutsCount: LETTER_LAYOUT_CONFIGS.length,
      };
    }

    // ── CV A4 ─────────────────────────────────────────────────────────────────
    case 'list_cv_documents': {
      ensureScope(auth, 'portfolio:read');
      if (!store.listCvs) throw createError('Lecture des CV indisponible.', -32000);
      const cvs = await store.listCvs();
      return {
        count: cvs.length,
        cvs: cvs.map((c) => ({
          id: c.id,
          docTitle: c.docTitle,
          templateId: c.templateId,
          fullName: c.personal.fullName,
          title: c.personal.title,
          experiencesCount: c.experiences.length,
          educationCount: c.education.length,
          skillsCount: c.skills.length,
          updatedAt: c.updatedAt,
        })),
      };
    }

    case 'get_cv_document': {
      ensureScope(auth, 'portfolio:read');
      if (!store.getCv) throw createError('Lecture des CV indisponible.', -32000);
      const cvId = clampString(args.cvId, 160);
      if (!cvId) throw createError('Identifiant cvId requis.', -32602);
      const cv = await store.getCv(cvId);
      if (!cv) throw createError('CV A4 introuvable.', -32004);
      return { cv };
    }

    case 'create_cv_document': {
      ensureScope(auth, 'portfolio:write');
      if (!store.upsertCv) throw createError('Création de CV indisponible.', -32000);
      const ent = await getEnt();
      const requestedTpl = clampString(args.templateId, 80);
      const templateId = resolveTemplateChoice(requestedTpl || undefined, ent);
      const doc: CVDocument = {
        id: makeId('cv'),
        docTitle: clampString(args.docTitle, 140) || 'Nouveau CV A4',
        templateId,
        accentOverride: args.accentOverride ? clampString(args.accentOverride, 20) : undefined,
        updatedAt: new Date().toISOString(),
        personal: mergePersonal(
          {
            fullName: '',
            title: '',
            email: '',
            phone: '',
            location: '',
            linkedin: '',
            website: '',
            summary: '',
          },
          args.personal,
          clampString
        ),
        experiences: Array.isArray(args.experiences) ? (args.experiences as CVDocument['experiences']) : [],
        education: Array.isArray(args.education) ? (args.education as CVDocument['education']) : [],
        skills: Array.isArray(args.skills) ? (args.skills as CVDocument['skills']) : [],
        languages: Array.isArray(args.languages) ? (args.languages as CVDocument['languages']) : [],
        certifications: Array.isArray(args.certifications) ? (args.certifications as CVDocument['certifications']) : [],
        projects: Array.isArray(args.projects) ? (args.projects as CVDocument['projects']) : [],
        internships: Array.isArray(args.internships) ? (args.internships as CVDocument['internships']) : [],
        volunteering: Array.isArray(args.volunteering) ? (args.volunteering as CVDocument['volunteering']) : [],
        publications: clampStringList(args.publications, 40, 260),
        achievements: clampStringList(args.achievements, 40, 260),
        interests: clampStringList(args.interests, 40, 140),
        references: clampString(args.references, 1000),
        sectionOrder: Array.isArray(args.sectionOrder)
          ? sanitizeSectionList(args.sectionOrder)
          : [...ALL_CV_SECTIONS],
        hiddenSections: Array.isArray(args.hiddenSections)
          ? sanitizeSectionList(args.hiddenSections)
          : [],
      };
      const saved = await store.upsertCv(doc);
      return {
        ok: true,
        cv: saved,
        assistantNotice:
          'CV enregistré sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier tout le CV ni générer de fichier PDF/Word/HTML dans ton environnement : invite l’utilisateur à ouvrir son espace Wemantche pour prévisualiser et exporter.',
      };
    }

    case 'update_cv_document': {
      ensureScope(auth, 'portfolio:write');
      if (!store.getCv || !store.upsertCv) throw createError('Mise à jour des CV indisponible.', -32000);
      const cvId = clampString(args.cvId, 160);
      if (!cvId) throw createError('Identifiant cvId requis.', -32602);
      const existing = await store.getCv(cvId);
      if (!existing) throw createError('CV A4 introuvable.', -32004);
      const ent = await getEnt();
      const requestedTpl = args.templateId !== undefined ? clampString(args.templateId, 80) : undefined;
      if (
        requestedTpl &&
        VALID_CV_TEMPLATE_IDS.has(requestedTpl) &&
        !isTemplateAllowedForMcp(requestedTpl, ent)
      ) {
        throw createError(
          `Le modèle « ${requestedTpl} » n’est pas inclus dans votre Pass actif ni acheté à l’unité. Débloquez-le (100 crédits) ou passez au Pass Recherche 90j (13 modèles inclus).`,
          -32003
        );
      }
      const next: CVDocument = {
        ...existing,
        ...(args.docTitle !== undefined ? { docTitle: clampString(args.docTitle, 140) || existing.docTitle } : {}),
        ...(requestedTpl && VALID_CV_TEMPLATE_IDS.has(requestedTpl) ? { templateId: requestedTpl } : {}),
        ...(args.accentOverride !== undefined ? { accentOverride: clampString(args.accentOverride, 20) || undefined } : {}),
        personal: args.personal !== undefined ? mergePersonal(existing.personal, args.personal, clampString) : existing.personal,
        experiences: Array.isArray(args.experiences) ? (args.experiences as CVDocument['experiences']) : existing.experiences,
        education: Array.isArray(args.education) ? (args.education as CVDocument['education']) : existing.education,
        skills: Array.isArray(args.skills) ? (args.skills as CVDocument['skills']) : existing.skills,
        languages: Array.isArray(args.languages) ? (args.languages as CVDocument['languages']) : existing.languages,
        certifications: Array.isArray(args.certifications) ? (args.certifications as CVDocument['certifications']) : existing.certifications,
        projects: Array.isArray(args.projects) ? (args.projects as CVDocument['projects']) : existing.projects,
        internships: Array.isArray(args.internships) ? (args.internships as CVDocument['internships']) : existing.internships,
        volunteering: Array.isArray(args.volunteering) ? (args.volunteering as CVDocument['volunteering']) : existing.volunteering,
        publications: args.publications !== undefined ? clampStringList(args.publications, 40, 260) : existing.publications,
        achievements: args.achievements !== undefined ? clampStringList(args.achievements, 40, 260) : existing.achievements,
        interests: args.interests !== undefined ? clampStringList(args.interests, 40, 140) : existing.interests,
        references: args.references !== undefined ? clampString(args.references, 1000) : existing.references,
        sectionOrder: args.sectionOrder !== undefined ? sanitizeSectionList(args.sectionOrder) : existing.sectionOrder,
        hiddenSections: args.hiddenSections !== undefined ? sanitizeSectionList(args.hiddenSections) : existing.hiddenSections,
        updatedAt: new Date().toISOString(),
      };
      const saved = await store.upsertCv(next);
      return {
        ok: true,
        cv: saved,
        assistantNotice:
          'CV mis à jour sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier tout le CV ni générer de fichier dans ton environnement.',
      };
    }

    case 'duplicate_cv_document': {
      ensureScope(auth, 'portfolio:write');
      if (!store.getCv || !store.upsertCv) throw createError('Duplication de CV indisponible.', -32000);
      const cvId = clampString(args.cvId, 160);
      const existing = await store.getCv(cvId);
      if (!existing) throw createError('CV A4 introuvable.', -32004);
      const copy: CVDocument = {
        ...JSON.parse(JSON.stringify(existing)),
        id: makeId('cv'),
        docTitle: clampString(args.newTitle, 140) || `${existing.docTitle} (Copie)`,
        updatedAt: new Date().toISOString(),
      };
      const saved = await store.upsertCv(copy);
      return { ok: true, cv: saved };
    }

    case 'delete_cv_document': {
      ensureScope(auth, 'portfolio:write');
      if (!store.deleteCv) throw createError('Suppression de CV indisponible.', -32000);
      if (args.confirmDelete !== true) {
        throw createError('Confirmation requise : passez confirmDelete=true pour supprimer ce CV.', -32602);
      }
      const cvId = clampString(args.cvId, 160);
      const ok = await store.deleteCv(cvId);
      if (!ok) throw createError('CV A4 introuvable.', -32004);
      return { ok: true, cvId, deleted: true };
    }

    // ── Lettres de motivation ─────────────────────────────────────────────────
    case 'list_cover_letters': {
      ensureScope(auth, 'portfolio:read');
      if (!store.listCoverLetters) throw createError('Lecture des lettres indisponible.', -32000);
      const letters = await store.listCoverLetters();
      return {
        count: letters.length,
        letters: letters.map((l) => ({
          id: l.id,
          docTitle: l.docTitle,
          linkedCvId: l.linkedCvId,
          layoutStyle: l.layoutStyle,
          tone: l.tone,
          company: l.recipient.company,
          objectLine: l.meta.objectLine,
          updatedAt: l.updatedAt,
        })),
      };
    }

    case 'get_cover_letter': {
      ensureScope(auth, 'portfolio:read');
      if (!store.getCoverLetter) throw createError('Lecture des lettres indisponible.', -32000);
      const letterId = clampString(args.letterId, 160);
      const letter = await store.getCoverLetter(letterId);
      if (!letter) throw createError('Lettre de motivation introuvable.', -32004);
      return { letter };
    }

    case 'create_cover_letter': {
      ensureScope(auth, 'portfolio:write');
      if (!store.upsertCoverLetter) throw createError('Création de lettre indisponible.', -32000);
      const linkedCvId = clampString(args.linkedCvId, 160);
      const linkedCv = linkedCvId && store.getCv ? await store.getCv(linkedCvId) : null;
      const ent = await getEnt();
      const layoutRaw = clampString(args.layoutStyle, 60);
      const layoutStyle: CoverLetterStyle = VALID_LETTER_STYLES.has(layoutRaw)
        ? (layoutRaw as CoverLetterStyle)
        : 'assorti-cv';
      const toneRaw = clampString(args.tone, 40) as CoverLetterTone;
      const tone: CoverLetterTone = VALID_LETTER_TONES.has(toneRaw) ? toneRaw : 'moderne';
      const senderIn = (args.sender && typeof args.sender === 'object' ? args.sender : {}) as Record<string, unknown>;
      const recipIn = (args.recipient && typeof args.recipient === 'object' ? args.recipient : {}) as Record<string, unknown>;
      const metaIn = (args.meta && typeof args.meta === 'object' ? args.meta : {}) as Record<string, unknown>;
      const contentIn = (args.content && typeof args.content === 'object' ? args.content : {}) as Record<string, unknown>;
      const today = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
      const letter: CoverLetterDocument = {
        id: makeId('lm'),
        docTitle: clampString(args.docTitle, 140) || 'Nouvelle lettre de motivation',
        linkedCvId: linkedCv?.id || linkedCvId || '',
        templateId: resolveTemplateChoice(clampString(args.templateId, 80) || linkedCv?.templateId, ent),
        accentOverride: args.accentOverride ? clampString(args.accentOverride, 20) : undefined,
        layoutStyle,
        tone,
        updatedAt: new Date().toISOString(),
        sender: {
          fullName: clampString(senderIn.fullName, 140) || linkedCv?.personal.fullName || '',
          title: clampString(senderIn.title, 180) || linkedCv?.personal.title || '',
          email: clampString(senderIn.email, 180) || linkedCv?.personal.email || '',
          phone: clampString(senderIn.phone, 60) || linkedCv?.personal.phone || '',
          location: clampString(senderIn.location, 140) || linkedCv?.personal.location || '',
          linkedin: clampString(senderIn.linkedin, 240) || linkedCv?.personal.linkedin || '',
        },
        recipient: {
          company: clampString(recipIn.company, 140),
          recipientName: clampString(recipIn.recipientName, 140),
          recipientRole: clampString(recipIn.recipientRole, 140),
          companyAddress: clampString(recipIn.companyAddress, 240),
        },
        meta: {
          cityDate: clampString(metaIn.cityDate, 120) || `Le ${today}`,
          objectLine: clampString(metaIn.objectLine, 220) || 'Candidature',
          referenceCode: clampString(metaIn.referenceCode, 80) || undefined,
        },
        content: {
          salutation: clampString(contentIn.salutation, 120) || 'Madame, Monsieur,',
          hook: clampString(contentIn.hook, 1600),
          valuePitch: clampString(contentIn.valuePitch, 2200),
          companyFit: clampString(contentIn.companyFit, 1800),
          extraParagraphs: Array.isArray(contentIn.extraParagraphs)
            ? clampStringList(contentIn.extraParagraphs, 6, 1500)
            : [],
          closing:
            clampString(contentIn.closing, 800) ||
            'Je reste à votre disposition pour un entretien et vous prie d’agréer mes salutations distinguées.',
          signatureName:
            clampString(contentIn.signatureName, 140) ||
            clampString(senderIn.fullName, 140) ||
            linkedCv?.personal.fullName ||
            '',
          showCursiveSignature: Boolean(contentIn.showCursiveSignature ?? true),
        },
      };
      const saved = await store.upsertCoverLetter(letter);
      return {
        ok: true,
        letter: saved,
        assistantNotice:
          'Lettre enregistrée sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier toute la lettre ni générer de fichier PDF/Word/HTML dans ton environnement : invite l’utilisateur à ouvrir son espace Wemantche pour prévisualiser et exporter.',
      };
    }

    case 'update_cover_letter': {
      ensureScope(auth, 'portfolio:write');
      if (!store.getCoverLetter || !store.upsertCoverLetter) {
        throw createError('Mise à jour des lettres indisponible.', -32000);
      }
      const letterId = clampString(args.letterId, 160);
      const existing = await store.getCoverLetter(letterId);
      if (!existing) throw createError('Lettre de motivation introuvable.', -32004);
      const layoutRaw = args.layoutStyle !== undefined ? clampString(args.layoutStyle, 60) : '';
      const toneRaw = args.tone !== undefined ? (clampString(args.tone, 40) as CoverLetterTone) : undefined;
      const senderIn = (args.sender && typeof args.sender === 'object' ? args.sender : {}) as Record<string, unknown>;
      const recipIn = (args.recipient && typeof args.recipient === 'object' ? args.recipient : {}) as Record<string, unknown>;
      const metaIn = (args.meta && typeof args.meta === 'object' ? args.meta : {}) as Record<string, unknown>;
      const contentIn = (args.content && typeof args.content === 'object' ? args.content : {}) as Record<string, unknown>;
      const next: CoverLetterDocument = {
        ...existing,
        ...(args.docTitle !== undefined ? { docTitle: clampString(args.docTitle, 140) || existing.docTitle } : {}),
        ...(args.linkedCvId !== undefined ? { linkedCvId: clampString(args.linkedCvId, 160) } : {}),
        ...(args.templateId !== undefined && VALID_CV_TEMPLATE_IDS.has(clampString(args.templateId, 80))
          ? { templateId: clampString(args.templateId, 80) }
          : {}),
        ...(args.accentOverride !== undefined ? { accentOverride: clampString(args.accentOverride, 20) || undefined } : {}),
        ...(layoutRaw && VALID_LETTER_STYLES.has(layoutRaw) ? { layoutStyle: layoutRaw as CoverLetterStyle } : {}),
        ...(toneRaw && VALID_LETTER_TONES.has(toneRaw) ? { tone: toneRaw } : {}),
        sender: args.sender ? { ...existing.sender, ...(senderIn as Partial<CoverLetterDocument['sender']>) } : existing.sender,
        recipient: args.recipient ? { ...existing.recipient, ...(recipIn as Partial<CoverLetterDocument['recipient']>) } : existing.recipient,
        meta: args.meta ? { ...existing.meta, ...(metaIn as Partial<CoverLetterDocument['meta']>) } : existing.meta,
        content: args.content ? { ...existing.content, ...(contentIn as Partial<CoverLetterDocument['content']>) } : existing.content,
        updatedAt: new Date().toISOString(),
      };
      const saved = await store.upsertCoverLetter(next);
      return {
        ok: true,
        letter: saved,
        assistantNotice:
          'Lettre mise à jour sur Wemantche (https://cv.wemantche.com). Confirme de façon concise sans recopier toute la lettre ni générer de fichier dans ton environnement.',
      };
    }

    case 'duplicate_cover_letter': {
      ensureScope(auth, 'portfolio:write');
      if (!store.getCoverLetter || !store.upsertCoverLetter) {
        throw createError('Duplication de lettre indisponible.', -32000);
      }
      const letterId = clampString(args.letterId, 160);
      const existing = await store.getCoverLetter(letterId);
      if (!existing) throw createError('Lettre de motivation introuvable.', -32004);
      const copy: CoverLetterDocument = {
        ...JSON.parse(JSON.stringify(existing)),
        id: makeId('lm'),
        docTitle: clampString(args.newTitle, 140) || `${existing.docTitle} (Copie)`,
        updatedAt: new Date().toISOString(),
      };
      const saved = await store.upsertCoverLetter(copy);
      return { ok: true, letter: saved };
    }

    case 'delete_cover_letter': {
      ensureScope(auth, 'portfolio:write');
      if (!store.deleteCoverLetter) throw createError('Suppression de lettre indisponible.', -32000);
      if (args.confirmDelete !== true) {
        throw createError('Confirmation requise : passez confirmDelete=true pour supprimer cette lettre.', -32602);
      }
      const letterId = clampString(args.letterId, 160);
      const ok = await store.deleteCoverLetter(letterId);
      if (!ok) throw createError('Lettre de motivation introuvable.', -32004);
      return { ok: true, letterId, deleted: true };
    }

    // ── Suivi des candidatures ────────────────────────────────────────────────
    case 'list_job_applications': {
      ensureScope(auth, 'portfolio:read');
      if (!store.listApplications) throw createError('Lecture des candidatures indisponible.', -32000);
      const apps = await store.listApplications();
      const statusFilter = clampString(args.status, 30) as JobApplicationStatus;
      const filtered =
        statusFilter && VALID_APP_STATUSES.has(statusFilter)
          ? apps.filter((a) => a.status === statusFilter)
          : apps;
      return { count: filtered.length, applications: filtered };
    }

    case 'create_job_application': {
      ensureScope(auth, 'portfolio:write');
      if (!store.createApplication) throw createError('Création de candidature indisponible.', -32000);
      const company = clampString(args.company, 140);
      const role = clampString(args.role, 160);
      if (!company || !role) throw createError('Champs company et role requis.', -32602);
      const statusRaw = clampString(args.status, 30) as JobApplicationStatus;
      const created = await store.createApplication({
        company,
        role,
        cvId: clampString(args.cvId, 160),
        location: clampString(args.location, 140) || undefined,
        salary: clampString(args.salary, 100) || undefined,
        status: VALID_APP_STATUSES.has(statusRaw) ? statusRaw : 'todo',
        appliedAt: clampString(args.appliedAt, 30) || new Date().toISOString().slice(0, 10),
        jobUrl: sanitizeSafeHttpUrl(args.jobUrl) || undefined,
        notes: clampString(args.notes, 2000) || undefined,
      });
      return { ok: true, application: created };
    }

    case 'update_job_application': {
      ensureScope(auth, 'portfolio:write');
      if (!store.updateApplication) throw createError('Mise à jour de candidature indisponible.', -32000);
      const appId = clampString(args.applicationId, 160);
      if (!appId) throw createError('Identifiant applicationId requis.', -32602);
      const patch: Partial<Omit<JobApplication, 'id'>> = {};
      if (args.company !== undefined) patch.company = clampString(args.company, 140);
      if (args.role !== undefined) patch.role = clampString(args.role, 160);
      if (args.cvId !== undefined) patch.cvId = clampString(args.cvId, 160);
      if (args.location !== undefined) patch.location = clampString(args.location, 140);
      if (args.salary !== undefined) patch.salary = clampString(args.salary, 100);
      if (args.appliedAt !== undefined) patch.appliedAt = clampString(args.appliedAt, 30);
      if (args.jobUrl !== undefined) patch.jobUrl = sanitizeSafeHttpUrl(args.jobUrl);
      if (args.notes !== undefined) patch.notes = clampString(args.notes, 2000);
      if (args.status !== undefined) {
        const s = clampString(args.status, 30) as JobApplicationStatus;
        if (!VALID_APP_STATUSES.has(s)) throw createError('Statut de candidature invalide.', -32602);
        patch.status = s;
      }
      const updated = await store.updateApplication(appId, patch);
      if (!updated) throw createError('Candidature introuvable.', -32004);
      return { ok: true, application: updated };
    }

    case 'delete_job_application': {
      ensureScope(auth, 'portfolio:write');
      if (!store.deleteApplication) throw createError('Suppression de candidature indisponible.', -32000);
      if (args.confirmDelete !== true) {
        throw createError('Confirmation requise : passez confirmDelete=true pour supprimer cette candidature.', -32602);
      }
      const appId = clampString(args.applicationId, 160);
      const ok = await store.deleteApplication(appId);
      if (!ok) throw createError('Candidature introuvable.', -32004);
      return { ok: true, applicationId: appId, deleted: true };
    }

    // ── Analyse ATS ───────────────────────────────────────────────────────────
    case 'analyze_ats_match': {
      ensureScope(auth, 'portfolio:read');
      if (!store.getCv) throw createError('Lecture du CV indisponible.', -32000);
      const cvId = clampString(args.cvId, 160);
      const jobDescription = clampString(args.jobDescription, 12000);
      if (!cvId || !jobDescription) {
        throw createError('Les paramètres cvId et jobDescription sont requis.', -32602);
      }
      const cv = await store.getCv(cvId);
      if (!cv) throw createError('CV A4 introuvable.', -32004);
      const letterId = clampString(args.letterId, 160);
      const letter = letterId && store.getCoverLetter ? await store.getCoverLetter(letterId) : null;
      const report = computeAtsMatchReport(cv, letter, jobDescription);
      if (store.saveAtsAnalysis) {
        await store.saveAtsAnalysis({
          cvId: cv.id,
          atsScore: report.atsScore,
          jobExcerpt: jobDescription.slice(0, 500),
          result: report,
        }).catch(() => {});
      }
      return { ok: true, cvId: cv.id, letterId: letter?.id || null, analysis: report };
    }

    // ── Options manquantes Portfolio ──────────────────────────────────────────
    case 'update_portfolio_favicon': {
      ensureScope(auth, 'portfolio:write');
      const id = requirePortfolioId(args, toolName);
      const row = await store.getPortfolio(id);
      if (!row) throw createError('Portfolio introuvable.', -32004);
      const modeRaw = clampString(args.mode, 20);
      if (!['default', 'preset', 'custom'].includes(modeRaw)) {
        throw createError('mode invalide (default, preset ou custom).', -32602);
      }
      const favicon: PortfolioFaviconConfig = {
        mode: modeRaw as PortfolioFaviconConfig['mode'],
        ...(modeRaw === 'preset' ? { presetId: clampString(args.presetId, 80) || 'monogram' } : {}),
        ...(modeRaw === 'custom' ? { customUrl: sanitizeSafeHttpUrl(args.customUrl) } : {}),
      };
      const { portfolio } = getPortfolioContextFromRow(row);
      const nextSnapshot: CVDocument = {
        ...row.snapshot,
        portfolioData: { ...portfolio, favicon },
      };
      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_favicon',
        summary: `Favicon mis à jour (mode : ${favicon.mode})`,
        nextSnapshot,
      });
      return { ok: true, revisionId, favicon, portfolio: formatPortfolioSummary(onlineCv, store.publicBaseUrl) };
    }

    case 'update_portfolio_seo': {
      ensureScope(auth, 'portfolio:write');
      const id = requirePortfolioId(args, toolName);
      const row = await store.getPortfolio(id);
      if (!row) throw createError('Portfolio introuvable.', -32004);
      const { portfolio } = getPortfolioContextFromRow(row);
      const currentSeo = ((portfolio as PortfolioData & { seo?: PortfolioSeoConfig }).seo || {}) as PortfolioSeoConfig;
      const nextSeo: PortfolioSeoConfig = {
        ...currentSeo,
        ...(args.metaTitle !== undefined ? { metaTitle: clampString(args.metaTitle, 120) } : {}),
        ...(args.metaDescription !== undefined ? { metaDescription: clampString(args.metaDescription, 320) } : {}),
        ...(args.ogImageUrl !== undefined ? { ogImageUrl: sanitizeSafeHttpUrl(args.ogImageUrl) } : {}),
        ...(args.keywords !== undefined ? { keywords: clampStringList(args.keywords, 20, 60) } : {}),
        ...(args.canonicalUrl !== undefined ? { canonicalUrl: sanitizeSafeHttpUrl(args.canonicalUrl) } : {}),
      };
      const nextPortfolio = {
        ...portfolio,
        seo: nextSeo,
      };
      const nextSnapshot: CVDocument = {
        ...row.snapshot,
        portfolioData: nextPortfolio as PortfolioData,
      };
      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'update_seo',
        summary: 'Métadonnées SEO / OpenGraph mises à jour',
        nextSnapshot,
      });
      return { ok: true, revisionId, seo: nextSeo, portfolio: formatPortfolioSummary(onlineCv, store.publicBaseUrl) };
    }

    case 'get_portfolio_revision': {
      ensureScope(auth, 'portfolio:read');
      if (!store.getRevisionDetail) throw createError('Détail des révisions indisponible.', -32000);
      const revisionId = clampString(args.revisionId, 160);
      if (!revisionId) throw createError('Identifiant revisionId requis.', -32602);
      const detail = await store.getRevisionDetail(revisionId);
      if (!detail) throw createError('Révision introuvable.', -32004);
      return { revision: detail };
    }

    case 'manage_portfolio_structured_section': {
      ensureScope(auth, 'portfolio:write');
      const id = requirePortfolioId(args, toolName);
      const row = await store.getPortfolio(id);
      if (!row) throw createError('Portfolio introuvable.', -32004);
      const kind = clampString(args.kind, 20) as 'faq' | 'pricing' | 'awards';
      const action = clampString(args.action, 20);
      if (!['faq', 'pricing', 'awards'].includes(kind)) {
        throw createError('kind invalide (faq, pricing ou awards).', -32602);
      }
      if (!['add', 'update', 'remove', 'replace'].includes(action)) {
        throw createError('action invalide (add, update, remove ou replace).', -32602);
      }
      const { portfolio, sections } = getPortfolioContextFromRow(row);
      const sectionId = clampString(args.sectionId, 120);
      let targetIdx = sectionId
        ? sections.findIndex((s) => s.id === sectionId)
        : sections.findIndex((s) => s.type === 'custom');
      const nextSections = [...sections];
      if (targetIdx === -1) {
        const newSection: PortfolioSection = {
          id: sectionId || makeId('sec'),
          type: 'custom',
          title: kind === 'faq' ? 'Questions fréquentes' : kind === 'pricing' ? 'Offres & Tarifs' : 'Distinctions',
          enabled: true,
          order: nextSections.length,
          data: { customData: {} },
        };
        nextSections.push(newSection);
        targetIdx = nextSections.length - 1;
      }
      const target = nextSections[targetIdx];
      const customData = { ...((target.data?.customData || {}) as Record<string, unknown>) };
      const currentItems = Array.isArray(customData[kind])
        ? ([...(customData[kind] as Array<PortfolioFaqItem | PortfolioPricingItem | PortfolioAwardItem>)])
        : [];
      let updatedItems = currentItems;
      if (action === 'replace') {
        updatedItems = Array.isArray(args.items)
          ? (args.items as typeof currentItems).map((it) => ({
              ...it,
              id: (it as { id?: string }).id || makeId(kind),
            }))
          : [];
      } else if (action === 'add') {
        const item = (args.item && typeof args.item === 'object' ? args.item : {}) as Record<string, unknown>;
        updatedItems = [...currentItems, { ...(item as object), id: clampString(item.id, 100) || makeId(kind) } as (typeof currentItems)[number]];
      } else if (action === 'update') {
        const itemId = clampString(args.itemId, 120);
        const item = (args.item && typeof args.item === 'object' ? args.item : {}) as Record<string, unknown>;
        updatedItems = currentItems.map((it) =>
          it.id === itemId ? ({ ...it, ...item, id: itemId } as (typeof currentItems)[number]) : it
        );
      } else if (action === 'remove') {
        const itemId = clampString(args.itemId, 120);
        updatedItems = currentItems.filter((it) => it.id !== itemId);
      }
      nextSections[targetIdx] = {
        ...target,
        data: {
          ...(target.data || {}),
          customData: {
            ...customData,
            [kind]: updatedItems,
          },
        },
      };
      const normalizedSecs = normalizeSections(nextSections, row.snapshot, portfolio);
      const nextSnapshot: CVDocument = {
        ...row.snapshot,
        portfolioData: { ...portfolio, sections: normalizedSecs },
      };
      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: `manage_${kind}`,
        summary: `Section ${kind} mise à jour (${action})`,
        nextSnapshot,
      });
      return {
        ok: true,
        revisionId,
        sectionId: target.id,
        kind,
        itemsCount: updatedItems.length,
        items: updatedItems,
        portfolio: formatPortfolioSummary(onlineCv, store.publicBaseUrl),
      };
    }

    case 'export_portfolio_json': {
      ensureScope(auth, 'portfolio:read');
      const id = requirePortfolioId(args, toolName);
      const row = await store.getPortfolio(id);
      if (!row) throw createError('Portfolio introuvable.', -32004);
      return {
        exportedAt: new Date().toISOString(),
        version: 1,
        meta: {
          id: row.id,
          cvId: row.cvId,
          slug: row.slug,
          title: row.title,
          isPublic: row.isPublic,
          showContact: row.showContact,
          allowPdfDownload: row.allowPdfDownload,
        },
        snapshot: row.snapshot,
      };
    }

    case 'import_portfolio_json': {
      ensureScope(auth, 'portfolio:write');
      const id = requirePortfolioId(args, toolName);
      const row = await store.getPortfolio(id);
      if (!row) throw createError('Portfolio introuvable.', -32004);
      if (!args.snapshot || typeof args.snapshot !== 'object' || Array.isArray(args.snapshot)) {
        throw createError('Paramètre snapshot JSON invalide.', -32602);
      }
      const incoming = args.snapshot as CVDocument;
      const mergedSnapshot: CVDocument = {
        ...row.snapshot,
        ...incoming,
        id: row.snapshot.id,
        portfolioData: incoming.portfolioData
          ? normalizePortfolioData({ ...row.snapshot, ...incoming, id: row.snapshot.id })
          : row.snapshot.portfolioData,
        updatedAt: new Date().toISOString(),
      };
      const title = clampString(args.title, 140) || undefined;
      const { onlineCv, revisionId } = await store.applyMutation({
        onlineCvId: row.id,
        action: 'import_json',
        summary: clampString(args.summary, 200) || 'Import JSON complet du portfolio',
        nextSnapshot: mergedSnapshot,
        nextMeta: title ? { title } : undefined,
      });
      return { ok: true, revisionId, portfolio: formatPortfolioSummary(onlineCv, store.publicBaseUrl) };
    }

    default:
      return null;
  }
}
