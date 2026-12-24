import type { CoverLetterStyle } from '../types/wemantche.ts';

export type LetterLayoutGroup = 'contraste' | 'marine' | 'creatif' | 'ats';

export type LetterLayoutArchetype = 'stepped' | 'diagonal' | 'parallel' | 'framed';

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

const STEPPED_METRICS: LetterLayoutMetrics = {
  textWidthPx: 412,
  fontSizePx: 9.15,
  lineHeight: 1.62,
  paragraphGapPx: 11,
  page1ContentBudgetPx: 382,
  continuationContentBudgetPx: 478,
  signatureBlockReservePx: 92,
  objectExtraLineReservePx: 15,
};

const DIAGONAL_METRICS: LetterLayoutMetrics = {
  textWidthPx: 408,
  fontSizePx: 9.15,
  lineHeight: 1.62,
  paragraphGapPx: 11,
  page1ContentBudgetPx: 368,
  continuationContentBudgetPx: 454,
  signatureBlockReservePx: 98,
  objectExtraLineReservePx: 15,
};

const PARALLEL_METRICS: LetterLayoutMetrics = {
  textWidthPx: 416,
  fontSizePx: 9.2,
  lineHeight: 1.63,
  paragraphGapPx: 11.5,
  page1ContentBudgetPx: 392,
  continuationContentBudgetPx: 486,
  signatureBlockReservePx: 92,
  objectExtraLineReservePx: 15,
};

const FRAMED_METRICS: LetterLayoutMetrics = {
  textWidthPx: 416,
  fontSizePx: 9.2,
  lineHeight: 1.62,
  paragraphGapPx: 11,
  page1ContentBudgetPx: 386,
  continuationContentBudgetPx: 480,
  signatureBlockReservePx: 92,
  objectExtraLineReservePx: 15,
};

/**
 * Exact 1-to-1 matched corporate/personal letterhead stationery for all 20 CV templates.
 * Authentic full-width A4 letterhead anatomy (top motif, wide body, signature, contact footer).
 * Zero logos, zero emblems, zero watermarks, zero QR codes.
 */
export const LETTER_LAYOUT_CONFIGS: LetterLayoutConfig[] = [
  // ── FAMILY 1: STEPPED (barre horizontale dégradée + pied 3 colonnes) ──
  {
    id: 'mathew-gold',
    cvTemplateId: 'mathew-gold',
    label: 'Obsidienne Or',
    shortLabel: 'Obsidienne',
    desc: 'Papier à en-tête à barre séquencée or & obsidienne, pied de page 3 colonnes.',
    group: 'contraste',
    archetype: 'stepped',
    defaultPrimary: '#F7C600',
    defaultSecondary: '#1E1F24',
    defaultHighlight: '#FEF3C7',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: STEPPED_METRICS,
  },
  {
    id: 'hanif-amber',
    cvTemplateId: 'hanif-amber',
    label: 'Chronologie Ambre',
    shortLabel: 'Ambre',
    desc: 'Papier à en-tête charbon avec ruban segmenté ambre en tête et en pied.',
    group: 'contraste',
    archetype: 'stepped',
    defaultPrimary: '#FBB03B',
    defaultSecondary: '#3E3F42',
    defaultHighlight: '#FEF3C7',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: STEPPED_METRICS,
  },
  {
    id: 'anderson-terracotta',
    cvTemplateId: 'anderson-terracotta',
    label: 'Ruban Terracotta',
    shortLabel: 'Terracotta',
    desc: 'Barre architecturale dégradée terracotta et coordonnées structurées en 3 colonnes.',
    group: 'marine',
    archetype: 'stepped',
    defaultPrimary: '#C84B24',
    defaultSecondary: '#1F2937',
    defaultHighlight: '#FBECE7',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: STEPPED_METRICS,
  },
  {
    id: 'lime-bento',
    cvTemplateId: 'lime-bento',
    label: 'Bento Lime',
    shortLabel: 'Lime',
    desc: 'Feuillet clair à barre séquencée vert lime et encre charbon contemporaine.',
    group: 'creatif',
    archetype: 'stepped',
    defaultPrimary: '#CEE021',
    defaultSecondary: '#111827',
    defaultHighlight: '#F4F7D5',
    pageBg: '#FCFCF8',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: STEPPED_METRICS,
  },
  {
    id: 'cobalt-studio',
    cvTemplateId: 'cobalt-studio',
    label: 'Studio Cobalt',
    shortLabel: 'Cobalt',
    desc: 'En-tête à barres dégradées bleu cobalt sur papier crème léger haute lisibilité.',
    group: 'creatif',
    archetype: 'stepped',
    defaultPrimary: '#1B49DF',
    defaultSecondary: '#0F2744',
    defaultHighlight: '#EEF2FF',
    pageBg: '#FCFCE8',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: STEPPED_METRICS,
  },

  // ── FAMILY 2: DIAGONAL (angles géométriques opposés + onglets contact à droite) ──
  {
    id: 'jon-waves',
    cvTemplateId: 'jon-waves',
    label: 'Facettes Nuit',
    shortLabel: 'Facettes',
    desc: 'Rubans obliques bleu nuit en angles opposés et pile de contacts à icônes.',
    group: 'marine',
    archetype: 'diagonal',
    defaultPrimary: '#162447',
    defaultSecondary: '#3B5998',
    defaultHighlight: '#E2E8F0',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: DIAGONAL_METRICS,
  },
  {
    id: 'crimson-tabs',
    cvTemplateId: 'crimson-tabs',
    label: 'Onglets Carmin',
    shortLabel: 'Onglets',
    desc: 'Angles géométriques carmin & marine et onglets de contact latéraux à droite.',
    group: 'creatif',
    archetype: 'diagonal',
    defaultPrimary: '#B91C1C',
    defaultSecondary: '#0F2744',
    defaultHighlight: '#FEE2E2',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: DIAGONAL_METRICS,
  },
  {
    id: 'baxter-cyan',
    cvTemplateId: 'baxter-cyan',
    label: 'Cadre Cyan',
    shortLabel: 'Cyan',
    desc: 'Chevrons diagonaux cyan électrique & marine avec cartouches contact alignés.',
    group: 'contraste',
    archetype: 'diagonal',
    defaultPrimary: '#00A8E8',
    defaultSecondary: '#0F273B',
    defaultHighlight: '#E0F5FE',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: DIAGONAL_METRICS,
  },
  {
    id: 'periwinkle-dark',
    cvTemplateId: 'periwinkle-dark',
    label: 'Charbon Pervenche',
    shortLabel: 'Pervenche',
    desc: 'Rubans diagonaux charbon & pervenche contrastés sur feuille blanche aérée.',
    group: 'contraste',
    archetype: 'diagonal',
    defaultPrimary: '#5B6FE6',
    defaultSecondary: '#222325',
    defaultHighlight: '#EEF2FF',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: DIAGONAL_METRICS,
  },
  {
    id: 'confetti-bento',
    cvTemplateId: 'confetti-bento',
    label: 'Bento Modulaire',
    shortLabel: 'Modulaire',
    desc: 'Faisceaux obliques bleu royal & ardoise et bloc coordonnées en bas à droite.',
    group: 'creatif',
    archetype: 'diagonal',
    defaultPrimary: '#2563EB',
    defaultSecondary: '#0F172A',
    defaultHighlight: '#EFF6FF',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: DIAGONAL_METRICS,
  },

  // ── FAMILY 3: PARALLEL (faisceau de filets parallèles + pied 2 colonnes épuré) ──
  {
    id: 'ethan-atelier',
    cvTemplateId: 'ethan-atelier',
    label: 'Atelier Bronze',
    shortLabel: 'Bronze',
    desc: 'Typographie serif bronze accompagnée de filets parallèles et pied épuré.',
    group: 'contraste',
    archetype: 'parallel',
    defaultPrimary: '#B87D32',
    defaultSecondary: '#1D2733',
    defaultHighlight: '#FBF5EC',
    pageBg: '#FFFFFF',
    font: 'playfair',
    defaultCursiveSignature: true,
    metrics: PARALLEL_METRICS,
  },
  {
    id: 'sarah-bordeaux',
    cvTemplateId: 'sarah-bordeaux',
    label: 'Atelier Bordeaux',
    shortLabel: 'Bordeaux',
    desc: 'En-tête éditorial bordeaux traversé de 4 lignes parallèles raffinées.',
    group: 'contraste',
    archetype: 'parallel',
    defaultPrimary: '#6D1A3D',
    defaultSecondary: '#D4A73A',
    defaultHighlight: '#FDF2F6',
    pageBg: '#FFFFFF',
    font: 'playfair',
    defaultCursiveSignature: true,
    metrics: PARALLEL_METRICS,
  },
  {
    id: 'amber-cream',
    cvTemplateId: 'amber-cream',
    label: 'Crème Abricot',
    shortLabel: 'Abricot',
    desc: 'Papier crème chaud souligné de 4 filets ambre parallèles et pied 2 colonnes.',
    group: 'marine',
    archetype: 'parallel',
    defaultPrimary: '#C26D10',
    defaultSecondary: '#1F2937',
    defaultHighlight: '#FEF3DF',
    pageBg: '#FFFCF6',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: PARALLEL_METRICS,
  },
  {
    id: 'henson-sable',
    cvTemplateId: 'henson-sable',
    label: 'Équerre Sable',
    shortLabel: 'Sable',
    desc: 'Papier sable naturel, lignes parallèles expresso et coordonnées en bas.',
    group: 'marine',
    archetype: 'parallel',
    defaultPrimary: '#4B3224',
    defaultSecondary: '#8A6B52',
    defaultHighlight: '#EFE9E0',
    pageBg: '#FAF7F2',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: PARALLEL_METRICS,
  },
  {
    id: 'sam-monochrome',
    cvTemplateId: 'sam-monochrome',
    label: 'Dôme Graphite',
    shortLabel: 'Graphite',
    desc: 'Stationery monochrome minimaliste à filets parallèles graphite & gris perle.',
    group: 'ats',
    archetype: 'parallel',
    defaultPrimary: '#27272A',
    defaultSecondary: '#71717A',
    defaultHighlight: '#F4F4F5',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: PARALLEL_METRICS,
  },

  // ── FAMILY 4: FRAMED (bandeau directionnel sobre + double filet exécutif ATS) ──
  {
    id: 'jonathan-navy',
    cvTemplateId: 'jonathan-navy',
    label: 'Arche Marine',
    shortLabel: 'Arche',
    desc: 'Papier à en-tête bleu nuit structuré, ruban supérieur net et double filet bas.',
    group: 'marine',
    archetype: 'framed',
    defaultPrimary: '#1D3557',
    defaultSecondary: '#457B9D',
    defaultHighlight: '#EEF3F8',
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
    desc: 'Stationery graphique au filet jaune solaire bordé d’encre ardoise franche.',
    group: 'creatif',
    archetype: 'framed',
    defaultPrimary: '#FACC15',
    defaultSecondary: '#1E293B',
    defaultHighlight: '#FEF9C3',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: true,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'executive-bandeau',
    cvTemplateId: 'executive-bandeau',
    label: 'Exécutif Bandeau',
    shortLabel: 'Bandeau',
    desc: 'Papier à en-tête exécutif serif bleu direction, filet net et pied ATS.',
    group: 'ats',
    archetype: 'framed',
    defaultPrimary: '#12395B',
    defaultSecondary: '#64748B',
    defaultHighlight: '#EAEEF2',
    pageBg: '#FFFFFF',
    font: 'playfair',
    defaultCursiveSignature: false,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'saleh-slate',
    cvTemplateId: 'saleh-slate',
    label: 'Ligne Ardoise',
    shortLabel: 'Ardoise',
    desc: 'Format administratif ardoise sobre à bandeau fin et pied de page structuré.',
    group: 'ats',
    archetype: 'framed',
    defaultPrimary: '#3F3F46',
    defaultSecondary: '#71717A',
    defaultHighlight: '#F4F4F5',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: false,
    metrics: FRAMED_METRICS,
  },
  {
    id: 'morgan-royal',
    cvTemplateId: 'morgan-royal',
    label: 'Exécutif Royal',
    shortLabel: 'Royal',
    desc: 'Papier à en-tête bleu royal haute lisibilité ATS et double filet inférieur.',
    group: 'ats',
    archetype: 'framed',
    defaultPrimary: '#0B3C74',
    defaultSecondary: '#1D4ED8',
    defaultHighlight: '#EAF2FA',
    pageBg: '#FFFFFF',
    font: 'jakarta',
    defaultCursiveSignature: false,
    metrics: FRAMED_METRICS,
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
