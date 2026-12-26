import type { PortfolioFaviconConfig } from '../types/wemantche';

export type FaviconCategory =
  | 'business'
  | 'tech'
  | 'design'
  | 'finance'
  | 'education'
  | 'minimal';

export interface PortfolioFaviconPreset {
  id: string;
  label: string;
  category: FaviconCategory;
  bg: string;
  bgEnd?: string;
  fg: string;
  /** Controlled geometric SVG inner markup rendered inside a 64x64 rounded square */
  glyph: string;
}

export const FAVICON_CATEGORY_LABELS: Record<'all' | FaviconCategory, string> = {
  all: 'Tous (50)',
  business: 'Business',
  tech: 'Tech',
  design: 'Design',
  finance: 'Finance',
  education: 'Éducation',
  minimal: 'Minimal',
};

export const PORTFOLIO_FAVICON_PRESETS: PortfolioFaviconPreset[] = [
  // --- Business & Carrière (10) ---
  {
    id: 'briefcase-cobalt',
    label: 'Mallette Cobalt',
    category: 'business',
    bg: '#0057B8',
    bgEnd: '#063B73',
    fg: '#FFFFFF',
    glyph:
      '<rect x="14" y="24" width="36" height="24" rx="4" fill="none" stroke="currentColor" stroke-width="3.6"/><path d="M24 24v-4a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4M14 34h36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>',
  },
  {
    id: 'star-gold',
    label: 'Étoile Or',
    category: 'business',
    bg: '#0F172A',
    bgEnd: '#1E293B',
    fg: '#F5C400',
    glyph:
      '<path d="M32 13l5.5 11.5L50 26.2l-9.1 8.8 2.2 12.6L32 41.5l-11.1 6.1 2.2-12.6-9.1-8.8 12.5-1.7Z" fill="currentColor"/>',
  },
  {
    id: 'crown-amber',
    label: 'Couronne Ambre',
    category: 'business',
    bg: '#D97706',
    bgEnd: '#92400E',
    fg: '#FFFBEB',
    glyph:
      '<path d="M14 44l3-22 10 9 5-15 5 15 10-9 3 22H14Z" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/><path d="M15 49h34" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>',
  },
  {
    id: 'growth-emerald',
    label: 'Flèche Croissance',
    category: 'business',
    bg: '#059669',
    bgEnd: '#065F46',
    fg: '#ECFDF5',
    glyph:
      '<path d="M15 43l12-12 8 8 14-16" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M39 23h10v10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'diamond-indigo',
    label: 'Diamant Indigo',
    category: 'business',
    bg: '#4338CA',
    bgEnd: '#312E81',
    fg: '#E0E7FF',
    glyph:
      '<path d="M22 18h20l9 12-19 20-19-20 9-12Z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M13 30h38M22 18l10 32 10-32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>',
  },
  {
    id: 'shield-slate',
    label: 'Bouclier Confiance',
    category: 'business',
    bg: '#0B1F33',
    bgEnd: '#1E3A5F',
    fg: '#38BDF8',
    glyph:
      '<path d="M32 12l16 6v14c0 10.5-6.8 17.5-16 20-9.2-2.5-16-9.5-16-20V18l16-6Z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M25 32l5 5 10-11" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'target-crimson',
    label: 'Cible Carmin',
    category: 'business',
    bg: '#BE123C',
    bgEnd: '#881337',
    fg: '#FFFFFF',
    glyph:
      '<circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="3.4"/><circle cx="32" cy="32" r="10" fill="none" stroke="currentColor" stroke-width="3.4"/><circle cx="32" cy="32" r="3.8" fill="currentColor"/>',
  },
  {
    id: 'award-bronze',
    label: 'Médaille Bronze',
    category: 'business',
    bg: '#1C1917',
    bgEnd: '#44403C',
    fg: '#F59E0B',
    glyph:
      '<circle cx="32" cy="26" r="12" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M24 36l-4 14 12-5 12 5-4-14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/>',
  },
  {
    id: 'trophy-solar',
    label: 'Trophée Solaire',
    category: 'business',
    bg: '#F5C400',
    bgEnd: '#EA580C',
    fg: '#0B1F33',
    glyph:
      '<path d="M21 16h22v11a11 11 0 0 1-22 0V16Z" fill="none" stroke="currentColor" stroke-width="3.6"/><path d="M21 20h-6v4a7 7 0 0 0 6 7M43 20h6v4a7 7 0 0 1-6 7M32 38v8M23 48h18" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>',
  },
  {
    id: 'ring-horizon',
    label: 'Anneau Horizon',
    category: 'business',
    bg: '#0EA5E9',
    bgEnd: '#0369A1',
    fg: '#FFFFFF',
    glyph:
      '<circle cx="32" cy="32" r="16" fill="none" stroke="currentColor" stroke-width="4.5"/><path d="M12 40c10-10 30-10 40 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  },

  // --- Tech & Ingénierie (10) ---
  {
    id: 'terminal-dark',
    label: 'Terminal Code',
    category: 'tech',
    bg: '#09090B',
    bgEnd: '#18181B',
    fg: '#22C55E',
    glyph:
      '<path d="M17 22l11 10-11 10M31 42h16" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'code-brackets',
    label: 'Chevrons Dev',
    category: 'tech',
    bg: '#1D4ED8',
    bgEnd: '#1E3A8A',
    fg: '#FFFFFF',
    glyph:
      '<path d="M23 20L12 32l11 12M41 20l11 12-11 12M35 16l-6 32" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'chip-ai',
    label: 'Puce IA',
    category: 'tech',
    bg: '#312E81',
    bgEnd: '#4F46E5',
    fg: '#A5F3FC',
    glyph:
      '<rect x="20" y="20" width="24" height="24" rx="4" fill="none" stroke="currentColor" stroke-width="3.5"/><rect x="27" y="27" width="10" height="10" rx="2" fill="currentColor"/><path d="M26 12v8M38 12v8M26 44v8M38 44v8M12 26h8M12 38h8M44 26h8M44 38h8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  },
  {
    id: 'nodes-network',
    label: 'Nœud Réseau',
    category: 'tech',
    bg: '#0F172A',
    bgEnd: '#0284C7',
    fg: '#FFFFFF',
    glyph:
      '<path d="M20 42l12-22 12 22M20 42h24" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="18" r="5.5" fill="currentColor"/><circle cx="18" cy="43" r="5.5" fill="currentColor"/><circle cx="46" cy="43" r="5.5" fill="currentColor"/>',
  },
  {
    id: 'hexagon-tech',
    label: 'Hexagone Tech',
    category: 'tech',
    bg: '#0E7490',
    bgEnd: '#155E75',
    fg: '#ECFEFF',
    glyph:
      '<path d="M32 12l17 10v20L32 52 15 42V22l17-10Z" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linejoin="round"/><circle cx="32" cy="32" r="5.5" fill="currentColor"/>',
  },
  {
    id: 'bolt-cyan',
    label: 'Éclair Cyan',
    category: 'tech',
    bg: '#083344',
    bgEnd: '#0E7490',
    fg: '#22D3EE',
    glyph:
      '<path d="M35 12L17 35h13l-3 17 20-24H34l1-16Z" fill="currentColor"/>',
  },
  {
    id: 'rocket-blue',
    label: 'Fusée Lancement',
    category: 'tech',
    bg: '#2563EB',
    bgEnd: '#7C3AED',
    fg: '#FFFFFF',
    glyph:
      '<path d="M32 12c7 6 10 15 10 24l-10 8-10-8c0-9 3-18 10-24Z" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/><circle cx="32" cy="27" r="4" fill="currentColor"/><path d="M22 36l-6 6 8 1M42 36l6 6-8 1M32 44v7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'cube-3d',
    label: 'Cube 3D',
    category: 'tech',
    bg: '#18181B',
    bgEnd: '#3F3F46',
    fg: '#38BDF8',
    glyph:
      '<path d="M32 13l17 9.5v19L32 51 15 41.5v-19L32 13Z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M15 22.5L32 32l17-9.5M32 32v19" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/>',
  },
  {
    id: 'orbit-violet',
    label: 'Orbite Violet',
    category: 'tech',
    bg: '#5B21B6',
    bgEnd: '#2E1065',
    fg: '#F5D0FE',
    glyph:
      '<ellipse cx="32" cy="32" rx="20" ry="9" transform="rotate(-28 32 32)" fill="none" stroke="currentColor" stroke-width="3.2"/><circle cx="32" cy="32" r="5.5" fill="currentColor"/><circle cx="48" cy="24" r="3.4" fill="currentColor"/>',
  },
  {
    id: 'radar-teal',
    label: 'Signal Radar',
    category: 'tech',
    bg: '#042F2E',
    bgEnd: '#0F766E',
    fg: '#5EEAD4',
    glyph:
      '<circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="3" opacity="0.55"/><circle cx="32" cy="32" r="11" fill="none" stroke="currentColor" stroke-width="3.2"/><path d="M32 32l12-12" stroke="currentColor" stroke-width="3.8" stroke-linecap="round"/><circle cx="32" cy="32" r="3.6" fill="currentColor"/>',
  },

  // --- Design & Créatif (10) ---
  {
    id: 'nib-editorial',
    label: 'Plume Éditoriale',
    category: 'design',
    bg: '#111827',
    bgEnd: '#374151',
    fg: '#FDE68A',
    glyph:
      '<path d="M32 13L18 35l7 15h14l7-15L32 13Z" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/><path d="M32 13v22" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="36" r="3.4" fill="currentColor"/>',
  },
  {
    id: 'prism-coral',
    label: 'Prisme Corail',
    category: 'design',
    bg: '#F43F5E',
    bgEnd: '#FB923C',
    fg: '#FFFFFF',
    glyph:
      '<path d="M32 14L50 47H14L32 14Z" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linejoin="round"/><path d="M32 14v33" stroke="currentColor" stroke-width="2.6" opacity="0.7"/>',
  },
  {
    id: 'palette-iris',
    label: 'Palette Iris',
    category: 'design',
    bg: '#7C3AED',
    bgEnd: '#DB2777',
    fg: '#FFFFFF',
    glyph:
      '<circle cx="24" cy="24" r="5" fill="currentColor"/><circle cx="40" cy="24" r="5" fill="currentColor" opacity="0.8"/><circle cx="24" cy="40" r="5" fill="currentColor" opacity="0.65"/><circle cx="40" cy="40" r="5" fill="none" stroke="currentColor" stroke-width="3.4"/>',
  },
  {
    id: 'layers-rose',
    label: 'Calques Rose',
    category: 'design',
    bg: '#831843',
    bgEnd: '#BE185D',
    fg: '#FCE7F3',
    glyph:
      '<path d="M32 14l19 9-19 9-19-9 19-9Z" fill="currentColor"/><path d="M13 33l19 9 19-9M13 42l19 9 19-9" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'spark-magenta',
    label: 'Étoile Créative',
    category: 'design',
    bg: '#9D174D',
    bgEnd: '#4C1D95',
    fg: '#FFFFFF',
    glyph:
      '<path d="M32 11c2 12 9 19 21 21-12 2-19 9-21 21-2-12-9-19-21-21 12-2 19-9 21-21Z" fill="currentColor"/>',
  },
  {
    id: 'frame-studio',
    label: 'Cadre Studio',
    category: 'design',
    bg: '#18181B',
    bgEnd: '#09090B',
    fg: '#E4E4E7',
    glyph:
      '<rect x="14" y="14" width="36" height="36" rx="4" fill="none" stroke="currentColor" stroke-width="3.6"/><rect x="23" y="23" width="18" height="18" rx="2" fill="currentColor"/>',
  },
  {
    id: 'bauhaus-circle',
    label: 'Bauhaus Cercle',
    category: 'design',
    bg: '#F5C400',
    bgEnd: '#EAB308',
    fg: '#111827',
    glyph:
      '<path d="M32 14a18 18 0 0 1 0 36V14Z" fill="currentColor"/><circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="3.6"/>',
  },
  {
    id: 'grid-swiss',
    label: 'Grille Suisse',
    category: 'design',
    bg: '#DC2626',
    bgEnd: '#991B1B',
    fg: '#FFFFFF',
    glyph:
      '<rect x="14" y="14" width="15" height="15" rx="2" fill="currentColor"/><rect x="35" y="14" width="15" height="15" rx="2" fill="currentColor" opacity="0.65"/><rect x="14" y="35" width="15" height="15" rx="2" fill="currentColor" opacity="0.65"/><rect x="35" y="35" width="15" height="15" rx="2" fill="currentColor"/>',
  },
  {
    id: 'wave-ocean',
    label: 'Vague Océan',
    category: 'design',
    bg: '#0284C7',
    bgEnd: '#0D9488',
    fg: '#FFFFFF',
    glyph:
      '<path d="M12 26c6-8 14-8 20 0s14 8 20 0M12 39c6-8 14-8 20 0s14 8 20 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
  },
  {
    id: 'swirl-plum',
    label: 'Spirale Prune',
    category: 'design',
    bg: '#4A044E',
    bgEnd: '#86198F',
    fg: '#F5D0FE',
    glyph:
      '<path d="M32 32m-4 0a4 4 0 1 0 8 0 8 8 0 1 0-16 0 12 12 0 1 0 24 0 16 16 0 1 0-32 0" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>',
  },

  // --- Finance & Conseil (6) ---
  {
    id: 'columns-bank',
    label: 'Colonnes Conseil',
    category: 'finance',
    bg: '#0F172A',
    bgEnd: '#1E3A8A',
    fg: '#F8FAFC',
    glyph:
      '<path d="M13 24l19-10 19 10H13ZM18 24v19M27 24v19M37 24v19M46 24v19M13 48h38" fill="none" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'bars-chart',
    label: 'Barres Haussières',
    category: 'finance',
    bg: '#064E3B',
    bgEnd: '#047857',
    fg: '#A7F3D0',
    glyph:
      '<rect x="14" y="34" width="8" height="15" rx="2" fill="currentColor" opacity="0.6"/><rect x="28" y="25" width="8" height="24" rx="2" fill="currentColor" opacity="0.8"/><rect x="42" y="15" width="8" height="34" rx="2" fill="currentColor"/>',
  },
  {
    id: 'scale-gold',
    label: 'Balance Équilibre',
    category: 'finance',
    bg: '#1E293B',
    bgEnd: '#0F172A',
    fg: '#FBBF24',
    glyph:
      '<path d="M32 14v35M21 49h22M15 24h34M21 24l-5 12h10l-5-12ZM43 24l-5 12h10l-5-12Z" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'pie-slate',
    label: 'Graphique Secteur',
    category: 'finance',
    bg: '#334155',
    bgEnd: '#0F172A',
    fg: '#38BDF8',
    glyph:
      '<path d="M32 14a18 18 0 1 0 18 18H32V14Z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M37 14v13h13a13 13 0 0 0-13-13Z" fill="currentColor"/>',
  },
  {
    id: 'compass-navy',
    label: 'Boussole Marine',
    category: 'finance',
    bg: '#0C4A6E',
    bgEnd: '#082F49',
    fg: '#E0F2FE',
    glyph:
      '<circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="3.2"/><path d="M26 38l4-12 12-4-4 12-12 4Z" fill="currentColor"/>',
  },
  {
    id: 'key-strategy',
    label: 'Clé Stratégique',
    category: 'finance',
    bg: '#3F6212',
    bgEnd: '#1A2E05',
    fg: '#ECFCCB',
    glyph:
      '<circle cx="24" cy="24" r="9" fill="none" stroke="currentColor" stroke-width="3.6"/><path d="M31 31l17 17M42 42l5-5M37 37l4-4" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>',
  },

  // --- Éducation & Sciences (7) ---
  {
    id: 'book-open',
    label: 'Livre Ouvert',
    category: 'education',
    bg: '#1E40AF',
    bgEnd: '#1E3A8A',
    fg: '#FFFFFF',
    glyph:
      '<path d="M32 20c-5-4-12-4-18-2v26c6-2 13-2 18 2 5-4 12-4 18-2V18c-6-2-13-2-18 2ZM32 20v26" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/>',
  },
  {
    id: 'cap-grad',
    label: 'Diplôme Académique',
    category: 'education',
    bg: '#0F172A',
    bgEnd: '#334155',
    fg: '#F8FAFC',
    glyph:
      '<path d="M11 26l21-10 21 10-21 10-21-10Z" fill="currentColor"/><path d="M19 31v10c0 4 6 8 13 8s13-4 13-8V31M50 28v13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  },
  {
    id: 'atom-blue',
    label: 'Atome Science',
    category: 'education',
    bg: '#0369A1',
    bgEnd: '#1D4ED8',
    fg: '#E0F2FE',
    glyph:
      '<ellipse cx="32" cy="32" rx="19" ry="8" fill="none" stroke="currentColor" stroke-width="2.9"/><ellipse cx="32" cy="32" rx="19" ry="8" transform="rotate(60 32 32)" fill="none" stroke="currentColor" stroke-width="2.9"/><ellipse cx="32" cy="32" rx="19" ry="8" transform="rotate(-60 32 32)" fill="none" stroke="currentColor" stroke-width="2.9"/><circle cx="32" cy="32" r="4" fill="currentColor"/>',
  },
  {
    id: 'bulb-idea',
    label: 'Ampoule Idée',
    category: 'education',
    bg: '#B45309',
    bgEnd: '#F59E0B',
    fg: '#FFFBEB',
    glyph:
      '<path d="M32 13a12 12 0 0 0-7 21.8c1.3 1 2 2.5 2 4.2h10c0-1.7.7-3.2 2-4.2A12 12 0 0 0 32 13Z" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/><path d="M26 45h12M28 50h8" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>',
  },
  {
    id: 'globe-world',
    label: 'Globe International',
    category: 'education',
    bg: '#0F766E',
    bgEnd: '#0369A1',
    fg: '#FFFFFF',
    glyph:
      '<circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="3.2"/><ellipse cx="32" cy="32" rx="8" ry="18" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M14 32h36" stroke="currentColor" stroke-width="2.8"/>',
  },
  {
    id: 'leaf-green',
    label: 'Feuille Nature',
    category: 'education',
    bg: '#15803D',
    bgEnd: '#14532D',
    fg: '#DCFCE7',
    glyph:
      '<path d="M47 16c-17 0-30 9-30 26v6h6c17 0 26-13 26-30l-2-2Z" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"/><path d="M18 46L39 25" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  },
  {
    id: 'heart-health',
    label: 'Santé & Soin',
    category: 'education',
    bg: '#E11D48',
    bgEnd: '#9F1239',
    fg: '#FFFFFF',
    glyph:
      '<path d="M32 49S14 37.5 14 25a10 10 0 0 1 18-6 10 10 0 0 1 18 6c0 12.5-18 24-18 24Z" fill="currentColor"/>',
  },

  // --- Minimal & Formes Pures (7) ---
  {
    id: 'minimal-circle',
    label: 'Cercle Pur',
    category: 'minimal',
    bg: '#0B1F33',
    fg: '#FFFFFF',
    glyph: '<circle cx="32" cy="32" r="14" fill="currentColor"/>',
  },
  {
    id: 'minimal-ring',
    label: 'Anneau Blanc',
    category: 'minimal',
    bg: '#000000',
    fg: '#FFFFFF',
    glyph: '<circle cx="32" cy="32" r="15" fill="none" stroke="currentColor" stroke-width="5.5"/>',
  },
  {
    id: 'minimal-square',
    label: 'Carré Arrondi',
    category: 'minimal',
    bg: '#F8FAFC',
    fg: '#0B1F33',
    glyph: '<rect x="17" y="17" width="30" height="30" rx="7" fill="currentColor"/>',
  },
  {
    id: 'minimal-diamond',
    label: 'Losange Noir',
    category: 'minimal',
    bg: '#FFFFFF',
    fg: '#0B1F33',
    glyph: '<path d="M32 12l20 20-20 20-20-20 20-20Z" fill="currentColor"/>',
  },
  {
    id: 'minimal-arch',
    label: 'Arche Épurée',
    category: 'minimal',
    bg: '#18181B',
    fg: '#F5C400',
    glyph: '<path d="M18 48V30a14 14 0 0 1 28 0v18" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>',
  },
  {
    id: 'minimal-bars',
    label: 'Deux Lignes',
    category: 'minimal',
    bg: '#0057B8',
    fg: '#FFFFFF',
    glyph: '<path d="M16 25h32M16 39h22" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
  },
  {
    id: 'minimal-dot',
    label: 'Point Focal',
    category: 'minimal',
    bg: '#050A38',
    fg: '#38BDF8',
    glyph:
      '<rect x="15" y="15" width="34" height="34" rx="17" fill="none" stroke="currentColor" stroke-width="3.6" opacity="0.5"/><circle cx="32" cy="32" r="8" fill="currentColor"/>',
  },
];

export const PORTFOLIO_FAVICON_PRESET_MAP = new Map<string, PortfolioFaviconPreset>(
  PORTFOLIO_FAVICON_PRESETS.map((preset) => [preset.id, preset])
);

export function buildPresetFaviconDataUri(preset: PortfolioFaviconPreset): string {
  const gradId = `g_${preset.id}`;
  const defs = preset.bgEnd
    ? `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${preset.bg}"/><stop offset="100%" stop-color="${preset.bgEnd}"/></linearGradient></defs>`
    : '';
  const fill = preset.bgEnd ? `url(#${gradId})` : preset.bg;
  const border =
    preset.bg.toUpperCase() === '#FFFFFF' || preset.bg.toUpperCase() === '#F8FAFC'
      ? '<rect x="1.5" y="1.5" width="61" height="61" rx="14.5" fill="none" stroke="#CBD5E1" stroke-width="3"/>'
      : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${defs}<rect width="64" height="64" rx="16" fill="${fill}"/>${border}<g color="${preset.fg}">${preset.glyph}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function sanitizeFaviconUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return '';
  if (/^\/(uploads|images|assets)\/[a-zA-Z0-9._\-\/]+$/.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return '';
}

export function normalizeFaviconConfig(raw: unknown): PortfolioFaviconConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const mode = obj.mode;
  if (mode === 'preset' && typeof obj.presetId === 'string') {
    const cleanId = obj.presetId.trim();
    if (PORTFOLIO_FAVICON_PRESET_MAP.has(cleanId)) {
      return { mode: 'preset', presetId: cleanId };
    }
    return undefined;
  }
  if (mode === 'custom' && typeof obj.customUrl === 'string') {
    const cleanUrl = sanitizeFaviconUrl(obj.customUrl);
    if (cleanUrl) {
      return { mode: 'custom', customUrl: cleanUrl };
    }
    return undefined;
  }
  if (mode === 'default') {
    return { mode: 'default' };
  }
  return undefined;
}

export function resolvePortfolioFavicon(favicon?: PortfolioFaviconConfig | null): {
  href: string;
  type: string;
  label: string;
  isCustom: boolean;
} | null {
  if (!favicon || favicon.mode === 'default') {
    return null;
  }
  if (favicon.mode === 'preset' && favicon.presetId) {
    const preset = PORTFOLIO_FAVICON_PRESET_MAP.get(favicon.presetId);
    if (preset) {
      return {
        href: buildPresetFaviconDataUri(preset),
        type: 'image/svg+xml',
        label: preset.label,
        isCustom: false,
      };
    }
  }
  if (favicon.mode === 'custom' && favicon.customUrl) {
    const clean = sanitizeFaviconUrl(favicon.customUrl);
    if (clean) {
      const lower = clean.toLowerCase();
      const type = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
            ? 'image/jpeg'
            : lower.endsWith('.ico')
              ? 'image/x-icon'
              : 'image/png';
      return {
        href: clean,
        type,
        label: 'Favicon personnalisé',
        isCustom: true,
      };
    }
  }
  return null;
}

/**
 * Crops and resizes an uploaded image into a crisp 128x128 square WebP/PNG data URL
 * suitable for browser tab favicons and server upload.
 */
export async function compressFaviconImage(file: File): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Format non supporté. Utilisez une image JPG, PNG ou WebP.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Fichier image invalide ou corrompu.'));
    element.src = rawDataUrl;
  });

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Traitement image indisponible dans ce navigateur.');
  }

  // Center-crop square so the favicon never looks stretched
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const side = Math.min(srcW, srcH);
  const sx = Math.max(0, (srcW - side) / 2);
  const sy = Math.max(0, (srcH - side) / 2);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

  const webp = canvas.toDataURL('image/webp', 0.92);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/png');
}
