import type { CoverLetterStyle } from '../types/wemantche.ts';

export type LetterLayoutGroup = 'letterhead' | 'classic';

export interface LetterLayoutMetrics {
  /** Usable horizontal text width in canonical A4 px (out of 495px). */
  textWidthPx: number;
  /** Approximate body font size in canonical px. */
  fontSizePx: number;
  /** Line height multiplier for prose paragraphs. */
  lineHeight: number;
  /** Vertical gap between consecutive paragraphs inside the body prose ("rédaction"). */
  paragraphGapPx: number;
  /** Vertical gap between the salutation ("Madame, Monsieur,") and the body prose. */
  salutationGapPx: number;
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
  label: string;
  shortLabel: string;
  desc: string;
  group: LetterLayoutGroup;
  defaultPrimary: string;
  defaultSecondary: string;
  defaultHighlight?: string;
  defaultCursiveSignature: boolean;
  metrics: LetterLayoutMetrics;
}

export const LETTER_LAYOUT_CONFIGS: LetterLayoutConfig[] = [
  // === 8 CORPORATE LETTERHEADS (from user references) ===
  {
    id: 'crimson-chevron',
    label: 'Ruban Carmin',
    shortLabel: 'Carmin',
    desc: 'Barres rouges franches et chevrons marine diagonaux aux coins gauche.',
    group: 'letterhead',
    defaultPrimary: '#E31E2D',
    defaultSecondary: '#1B2432',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 419,
      fontSizePx: 8.85,
      lineHeight: 1.46,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 426,
      continuationContentBudgetPx: 552,
      signatureBlockReservePx: 70,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'charcoal-crimson',
    label: 'Anthracite & Carmin',
    shortLabel: 'Anthracite',
    desc: 'Bandeau anthracite courbé à droite, retour carmin à gauche et contact 3 colonnes.',
    group: 'letterhead',
    defaultPrimary: '#DC143C',
    defaultSecondary: '#262629',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 399,
      fontSizePx: 8.8,
      lineHeight: 1.46,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 424,
      continuationContentBudgetPx: 552,
      signatureBlockReservePx: 70,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'azure-frame',
    label: 'Cadre Azur',
    shortLabel: 'Azur',
    desc: 'Bandeaux bleu azur à coins arrondis enveloppants et signature manuscrite.',
    group: 'letterhead',
    defaultPrimary: '#0099E5',
    defaultSecondary: '#0078B8',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 399,
      fontSizePx: 8.8,
      lineHeight: 1.46,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 426,
      continuationContentBudgetPx: 550,
      signatureBlockReservePx: 70,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'apex-sunset',
    label: 'Corail & Marine',
    shortLabel: 'Corail',
    desc: 'En-tête minimaliste à filet ambre et pied de page double pilule marine & dégradé.',
    group: 'letterhead',
    defaultPrimary: '#EE3A80',
    defaultSecondary: '#161053',
    defaultHighlight: '#FFA14A',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 419,
      fontSizePx: 8.8,
      lineHeight: 1.46,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 412,
      continuationContentBudgetPx: 540,
      signatureBlockReservePx: 68,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'lime-diagonal',
    label: 'Lime Géométrique',
    shortLabel: 'Lime',
    desc: 'Bandeau anthracite & vert lime à hachures diagonales et contacts empilés.',
    group: 'letterhead',
    defaultPrimary: '#65B319',
    defaultSecondary: '#2B2E30',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 419,
      fontSizePx: 8.8,
      lineHeight: 1.46,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 418,
      continuationContentBudgetPx: 550,
      signatureBlockReservePx: 74,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'forest-capsule',
    label: 'Capsule Émeraude',
    shortLabel: 'Capsule',
    desc: 'Cartouche arrondi vert sapin en relief, liseré vert clair et pied bicolore.',
    group: 'letterhead',
    defaultPrimary: '#65B32E',
    defaultSecondary: '#0D2D2A',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 419,
      fontSizePx: 8.8,
      lineHeight: 1.46,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 424,
      continuationContentBudgetPx: 516,
      signatureBlockReservePx: 70,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'emerald-origami',
    label: 'Origami Vert',
    shortLabel: 'Origami',
    desc: 'Rubans polygonaux émeraude en diagonale avec trame de points discrète.',
    group: 'letterhead',
    defaultPrimary: '#16A34A',
    defaultSecondary: '#86C86C',
    defaultHighlight: '#E2E8F0',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 419,
      fontSizePx: 8.75,
      lineHeight: 1.44,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 392,
      continuationContentBudgetPx: 522,
      signatureBlockReservePx: 72,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'cyan-ribbon',
    label: 'Ruban Cyan 3D',
    shortLabel: 'Cyan 3D',
    desc: 'Ruban plié marine & cyan sur barre supérieure et pied de page à icônes cerclées.',
    group: 'letterhead',
    defaultPrimary: '#00B4F0',
    defaultSecondary: '#0D253F',
    defaultCursiveSignature: true,
    metrics: {
      textWidthPx: 419,
      fontSizePx: 8.75,
      lineHeight: 1.44,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 388,
      continuationContentBudgetPx: 500,
      signatureBlockReservePx: 84,
      objectExtraLineReservePx: 12,
    },
  },

  // === 4 CLASSIC / CV-MATCHED LAYOUTS ===
  {
    id: 'assorti-cv',
    label: 'Assortie au CV',
    shortLabel: 'Assortie CV',
    desc: 'Reprend le bandeau, la police et la couleur du CV lié.',
    group: 'classic',
    defaultPrimary: '#0057B8',
    defaultSecondary: '#0F172A',
    defaultCursiveSignature: false,
    metrics: {
      textWidthPx: 423,
      fontSizePx: 8.95,
      lineHeight: 1.48,
      paragraphGapPx: 2,
      salutationGapPx: 13,
      page1ContentBudgetPx: 422,
      continuationContentBudgetPx: 552,
      signatureBlockReservePx: 56,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'classique-francais',
    label: 'Classique français',
    shortLabel: 'Classique',
    desc: 'Présentation formelle traditionnelle (expéditeur, destinataire, alinéas).',
    group: 'classic',
    defaultPrimary: '#0057B8',
    defaultSecondary: '#0F172A',
    defaultCursiveSignature: false,
    metrics: {
      textWidthPx: 415,
      fontSizePx: 8.95,
      lineHeight: 1.48,
      paragraphGapPx: 2,
      salutationGapPx: 13,
      page1ContentBudgetPx: 436,
      continuationContentBudgetPx: 564,
      signatureBlockReservePx: 54,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'executif-epure',
    label: 'Exécutif épuré',
    shortLabel: 'Exécutif',
    desc: 'Ligne de titre sobre avec filet d’accent et cartouche objet.',
    group: 'classic',
    defaultPrimary: '#0057B8',
    defaultSecondary: '#0B1F33',
    defaultCursiveSignature: false,
    metrics: {
      textWidthPx: 423,
      fontSizePx: 8.9,
      lineHeight: 1.48,
      paragraphGapPx: 2,
      salutationGapPx: 13,
      page1ContentBudgetPx: 416,
      continuationContentBudgetPx: 564,
      signatureBlockReservePx: 56,
      objectExtraLineReservePx: 12,
    },
  },
  {
    id: 'editorial-bicolonne',
    label: 'Éditorial bi-colonne',
    shortLabel: 'Bi-colonne',
    desc: 'Colonne latérale de coordonnées et corps structuré à droite.',
    group: 'classic',
    defaultPrimary: '#0057B8',
    defaultSecondary: '#0F172A',
    defaultCursiveSignature: false,
    metrics: {
      textWidthPx: 295,
      fontSizePx: 8.8,
      lineHeight: 1.46,
      paragraphGapPx: 2,
      salutationGapPx: 12,
      page1ContentBudgetPx: 492,
      continuationContentBudgetPx: 586,
      signatureBlockReservePx: 56,
      objectExtraLineReservePx: 14,
    },
  },
];

export const LETTERHEAD_IDS = new Set<CoverLetterStyle>(
  LETTER_LAYOUT_CONFIGS.filter((l) => l.group === 'letterhead').map((l) => l.id)
);

export function getLetterLayoutConfig(style: CoverLetterStyle): LetterLayoutConfig {
  return (
    LETTER_LAYOUT_CONFIGS.find((l) => l.id === style) ||
    LETTER_LAYOUT_CONFIGS.find((l) => l.id === 'assorti-cv')!
  );
}

export function isCorporateLetterhead(style: CoverLetterStyle): boolean {
  return LETTERHEAD_IDS.has(style);
}
