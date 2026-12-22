import type { CoverLetterStyle } from '../types/wemantche.ts';

export type LetterLayoutGroup = 'contraste' | 'marine' | 'creatif' | 'ats';

export type LetterLayoutArchetype = 'sidebar' | 'top-band' | 'framed' | 'minimal';

export interface LetterLayoutMetrics {
  /** Usable horizontal text width in canonical A4 px (out of 495px). */
  textWidthPx: number;
  /** Approximate body font size in canonical px. */
  fontSizePx: number;
  /** Line height multiplier for prose paragraphs. */
  lineHeight: number;
  /** Vertical gap between paragraphs in canonical px. */
  paragraphGapPx: number;
  /** Space available for prose + salutation on Page 1 (before closing/signature). */
  page1ContentBudgetPx: number;
  /** Space available for prose on continuation pages (Page 2+). */
  continuationContentBudgetPx: number;
  /** Space reserved for the closing paragraph + signature block on the final page. */
  signatureBlockReservePx: number;
  /** Extra height consumed when the object line wraps to 2 lines. */
  objectExtraLineReservePx: number;
}

export interface LetterLayoutConfig {
  id: CoverLetterStyle;
  cvTemplateId: CoverLetterStyle;
  label: string;
  shortLabel: string;
  desc: string;
  group: LetterLayoutGroup;
  archetype: LetterLayoutArchetype;
  defaultPrimary: string;
  defaultSecondary: string;
  defaultHighlight?: string;
  pageBg: string;
  font: 'jakarta' | 'playfair';
  defaultCursiveSignature: boolean;
  metrics: LetterLayoutMetrics;
}

const SIDEBAR_METRICS: LetterLayoutMetrics = {
  textWidthPx: 298,
  fontSizePx: 9.15,
  lineHeight: 1.58,
  paragraphGapPx: 10.5,
  page1ContentBudgetPx: 492,
  continuationContentBudgetPx: 548,
  signatureBlockReservePx: 90,
  objectExtraLineReservePx: 15,
};

const BAND_METRICS: LetterLayoutMetrics = {
  textWidthPx: 416,
  fontSizePx: 9.3,
  lineHeight: 1.6,
  paragraphGapPx: 11,
  page1ContentBudgetPx: 418,
  continuationContentBudgetPx: 536,
  signatureBlockReservePx: 92,
  objectExtraLineReservePx: 14,
};

const FRAMED_METRICS: LetterLayoutMetrics = {
  textWidthPx: 400,
  fontSizePx: 9.25,
  lineHeight: 1.59,
  paragraphGapPx: 11,
  page1ContentBudgetPx: 404,
  continuationContentBudgetPx: 516,
  signatureBlockReservePx: 94,
  objectExtraLineReservePx: 14,
};

const MINIMAL_METRICS: LetterLayoutMetrics = {
  textWidthPx: 420,
  fontSizePx: 9.35,
  lineHeight: 1.62,
  paragraphGapPx: 11.5,
  page1ContentBudgetPx: 432,
  continuationContentBudgetPx: 548,
  signatureBlockReservePx: 90,
  objectExtraLineReservePx: 14,
};

/**
 * Exact 1-to-1 matched cover letter / letterhead designs for all 20 CV templates.
 * Zero logos/emblems: pure typography, geometry, frames, and colors matching each CV.
 */
export const LETTER_LAYOUT_CONFIGS: LetterLayoutConfig[] = [
  {
    id: 'mathew-gold',
    cvTemplateId: 'mathew-gold',
    label: 'Obsidienne Or',
    shortLabel: 'Obsidienne',
    desc: 'Colonne obsidienne découpée en courbe, filet or solaire et corps blanc net.',
    group: 'contraste',
    archetype: 'sidebar',
    defaultPrimary: '#F7C600',
    defaultSecondary: '#1E1F24',
    defaultHighlight: '#FEF3C7',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: SIDEBAR_METRICS,
  },
  {
    id: 'jonathan-navy',
    cvTemplateId: 'jonathan-navy',
    label: 'Arche Marine',
    shortLabel: 'Arche',
    desc: 'Arche marine courbée en tête de page, colonne coordonnées bleu nuit assortie.',
    group: 'marine',
    archetype: 'sidebar',
    defaultPrimary: '#1D3557',
    defaultSecondary: '#1D3557',
    defaultHighlight: '#E2E8F0',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: SIDEBAR_METRICS,
  },
  {
    id: 'jon-waves',
    cvTemplateId: 'jon-waves',
    label: 'Facettes Nuit',
    shortLabel: 'Facettes',
    desc: 'Facettes géométriques bleu nuit en diagonale et bandeau supérieur gris ardoise.',
    group: 'marine',
    archetype: 'top-band',
    defaultPrimary: '#162447',
    defaultSecondary: '#F3F5F8',
    defaultHighlight: '#E2E8F0',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'hanif-amber',
    cvTemplateId: 'hanif-amber',
    label: 'Chronologie Ambre',
    shortLabel: 'Ambre',
    desc: 'Bandeau charbon supérieur et fil chronologique ambre jalonné de pastilles.',
    group: 'contraste',
    archetype: 'top-band',
    defaultPrimary: '#FBB03B',
    defaultSecondary: '#3E3F42',
    defaultHighlight: '#F2F2F2',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: BAND_METRICS,
  },
  {
    id: 'crimson-tabs',
    cvTemplateId: 'crimson-tabs',
    label: 'Onglets Carmin',
    shortLabel: 'Onglets',
    desc: 'Colonne bleu nuit ponctuée d’onglets verticaux framboise à la charnière.',
    group: 'creatif',
    archetype: 'sidebar',
    defaultPrimary: '#E61E50',
    defaultSecondary: '#0F2744',
    defaultHighlight: '#FFE4EC',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: SIDEBAR_METRICS,
  },
  {
    id: 'sam-monochrome',
    cvTemplateId: 'sam-monochrome',
    label: 'Dôme Graphite',
    shortLabel: 'Graphite',
    desc: 'En-tête gris perle monochrome et dôme inférieur anthracite accueillant les contacts.',
    group: 'contraste',
    archetype: 'framed',
    defaultPrimary: '#333333',
    defaultSecondary: '#EAEAEA',
    defaultHighlight: '#D1D5DB',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'helene-grid',
    cvTemplateId: 'helene-grid',
    label: 'Grille Créative',
    shortLabel: 'Grille',
    desc: 'Papier quadrillé façon carnet créatif, bandeau jaune vif et cartouche blanc bordé.',
    group: 'creatif',
    archetype: 'framed',
    defaultPrimary: '#FFEB14',
    defaultSecondary: '#1E293B',
    defaultHighlight: '#FEF9C3',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'cobalt-studio',
    cvTemplateId: 'cobalt-studio',
    label: 'Studio Cobalt',
    shortLabel: 'Cobalt',
    desc: 'Colonne latérale bleu cobalt vibrante et fond crème vanille avec badges pilules.',
    group: 'creatif',
    archetype: 'sidebar',
    defaultPrimary: '#1B49DF',
    defaultSecondary: '#1B49DF',
    defaultHighlight: '#FCFCE0',
    pageBg: '#FCFCE0',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: SIDEBAR_METRICS,
  },
  {
    id: 'lime-bento',
    cvTemplateId: 'lime-bento',
    label: 'Bento Lime',
    shortLabel: 'Lime',
    desc: 'Fond papier cassé, blocs bento gris doux arrondis et filets vert lime énergiques.',
    group: 'marine',
    archetype: 'framed',
    defaultPrimary: '#CEE021',
    defaultSecondary: '#111827',
    defaultHighlight: '#F0EFEA',
    pageBg: '#FAF9F5',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'confetti-bento',
    cvTemplateId: 'confetti-bento',
    label: 'Bento Modulaire',
    shortLabel: 'Modulaire',
    desc: 'Cartes blanches ombrées épurées, bandeau pastel bleu et barre contact dock en bas.',
    group: 'creatif',
    archetype: 'framed',
    defaultPrimary: '#2563EB',
    defaultSecondary: '#0F172A',
    defaultHighlight: '#EFF6FF',
    pageBg: '#F8FAFC',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'periwinkle-dark',
    cvTemplateId: 'periwinkle-dark',
    label: 'Charbon Pervenche',
    shortLabel: 'Pervenche',
    desc: 'Cadre charbon contrasté, vague organique pervenche et feuillet clair ultra-lisible.',
    group: 'contraste',
    archetype: 'framed',
    defaultPrimary: '#9EAFF9',
    defaultSecondary: '#222325',
    defaultHighlight: '#F3F4F6',
    pageBg: '#222325',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'amber-cream',
    cvTemplateId: 'amber-cream',
    label: 'Crème Abricot',
    shortLabel: 'Abricot',
    desc: 'Fond crème abricot chaleureux, cartouche pêche doux et filet vertical pointillé ambre.',
    group: 'marine',
    archetype: 'framed',
    defaultPrimary: '#D98218',
    defaultSecondary: '#1F2937',
    defaultHighlight: '#FEF3DF',
    pageBg: '#FDF5E6',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'ethan-atelier',
    cvTemplateId: 'ethan-atelier',
    label: 'Atelier Bronze',
    shortLabel: 'Bronze',
    desc: 'Colonne ardoise sombre, typographie serif dorée et filets à losanges bronze.',
    group: 'contraste',
    archetype: 'sidebar',
    defaultPrimary: '#C9924A',
    defaultSecondary: '#1D2733',
    defaultHighlight: '#FBF5EC',
    pageBg: '#FFFFFF',
    font: 'playfair',
    defaultCursiveSignature: true,
    metrics: SIDEBAR_METRICS,
  },
  {
    id: 'sarah-bordeaux',
    cvTemplateId: 'sarah-bordeaux',
    label: 'Atelier Bordeaux',
    shortLabel: 'Bordeaux',
    desc: 'Colonne bordeaux profonde rayée en oblique et double filet or raffiné.',
    group: 'contraste',
    archetype: 'sidebar',
    defaultPrimary: '#D4A73A',
    defaultSecondary: '#4A142D',
    defaultHighlight: '#FDF7E7',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: SIDEBAR_METRICS,
  },
  {
    id: 'henson-sable',
    cvTemplateId: 'henson-sable',
    label: 'Équerre Sable',
    shortLabel: 'Sable',
    desc: 'Papier sable chaleureux, bandeau lin naturel et équerres expresso architecturales.',
    group: 'marine',
    archetype: 'framed',
    defaultPrimary: '#3E2A1E',
    defaultSecondary: '#E5DFD5',
    defaultHighlight: '#E5DFD5',
    pageBg: '#F3EFEA',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'executive-bandeau',
    cvTemplateId: 'executive-bandeau',
    label: 'Exécutif Bandeau',
    shortLabel: 'Bandeau',
    desc: 'Pleine largeur ATS à bandeaux gris perle, titre serif bleu direction et filets nets.',
    group: 'ats',
    archetype: 'minimal',
    defaultPrimary: '#12395B',
    defaultSecondary: '#EAEEF2',
    defaultHighlight: '#EAEEF2',
    pageBg: '#FFFFFF',
    font: 'playfair',
    defaultCursiveSignature: false,
    metrics: MINIMAL_METRICS,
  },
  {
    id: 'anderson-terracotta',
    cvTemplateId: 'anderson-terracotta',
    label: 'Ruban Terracotta',
    shortLabel: 'Terracotta',
    desc: 'Ruban architectural terracotta, barre contact anthracite et corps blanc structuré.',
    group: 'marine',
    archetype: 'top-band',
    defaultPrimary: '#C84B24',
    defaultSecondary: '#1F2937',
    defaultHighlight: '#FBECE7',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: BAND_METRICS,
  },
  {
    id: 'baxter-cyan',
    cvTemplateId: 'baxter-cyan',
    label: 'Cadre Cyan',
    shortLabel: 'Cyan',
    desc: 'Cadre cyan électrique, angle diagonal marine et rail d’icônes continu à gauche.',
    group: 'contraste',
    archetype: 'framed',
    defaultPrimary: '#00A8E8',
    defaultSecondary: '#0F273B',
    defaultHighlight: '#E0F5FE',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'saleh-slate',
    cvTemplateId: 'saleh-slate',
    label: 'Ligne Ardoise',
    shortLabel: 'Ardoise',
    desc: 'Bandeau supérieur charbon net, colonne gris doux et hiérarchie ATS équilibrée.',
    group: 'ats',
    archetype: 'sidebar',
    defaultPrimary: '#454545',
    defaultSecondary: '#EFEFEF',
    defaultHighlight: '#EFEFEF',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: false,
    metrics: SIDEBAR_METRICS,
  },
  {
    id: 'morgan-royal',
    cvTemplateId: 'morgan-royal',
    label: 'Exécutif Royal',
    shortLabel: 'Royal',
    desc: 'En-tête exécutif bleu royal haute lisibilité ATS et cartouche objet sobre.',
    group: 'ats',
    archetype: 'minimal',
    defaultPrimary: '#0B3C74',
    defaultSecondary: '#0B3C74',
    defaultHighlight: '#EAF2FA',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: false,
    metrics: MINIMAL_METRICS,
  },
];

const VALID_LAYOUT_IDS = new Set<string>(LETTER_LAYOUT_CONFIGS.map((l) => l.id));

export const LETTERHEAD_IDS = new Set<CoverLetterStyle>(
  LETTER_LAYOUT_CONFIGS.map((l) => l.id)
);

export const LETTER_LAYOUT_GROUPS: { id: 'all' | LetterLayoutGroup; label: string }[] = [
  { id: 'all', label: 'Tous (20)' },
  { id: 'contraste', label: 'Contraste' },
  { id: 'marine', label: 'Éditorial' },
  { id: 'creatif', label: 'Créatif' },
  { id: 'ats', label: 'ATS' },
];

export function resolveLetterLayoutId(
  style: string | null | undefined,
  fallbackTemplateId?: string | null
): CoverLetterStyle {
  if (style && VALID_LAYOUT_IDS.has(style)) {
    return style as CoverLetterStyle;
  }
  if (fallbackTemplateId && VALID_LAYOUT_IDS.has(fallbackTemplateId)) {
    return fallbackTemplateId as CoverLetterStyle;
  }
  return 'mathew-gold';
}

export function getLetterLayoutConfig(
  style: CoverLetterStyle | string | null | undefined,
  fallbackTemplateId?: string | null
): LetterLayoutConfig {
  const resolved = resolveLetterLayoutId(style, fallbackTemplateId);
  return (
    LETTER_LAYOUT_CONFIGS.find((l) => l.id === resolved) ||
    LETTER_LAYOUT_CONFIGS[0]
  );
}

/** Kept for callers distinguishing custom-themed stationery from legacy fallbacks. */
export function isCorporateLetterhead(_style: CoverLetterStyle | string): boolean {
  return true;
}
