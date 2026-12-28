import {
  CVDocument,
  PortfolioData,
  PortfolioExpertItem,
  PortfolioGalleryImage,
  PortfolioImageSlot,
  PortfolioProjectMeta,
  PortfolioServiceItem,
  PortfolioStatItem,
  PortfolioTestimonialItem,
  PortfolioThemeId,
} from '../types/wemantche';
import { resolvePortfolioTheme } from '../data/portfolioTemplates';
import { resolveHeroVariant } from '../data/portfolioHeroes';
import {
  buildDefaultSectionsFromPortfolio,
  getDefaultStyleForTheme,
  mergeStyleOnThemeSwitch,
  normalizeGlobalMotion,
  normalizeSections,
  normalizeStyleConfig,
  PORTFOLIO_SCHEMA_VERSION,
} from './portfolioSchema';

import { normalizeFaviconConfig } from '../data/portfolioFavicons';
import { normalizeNavbarConfig } from './portfolioNavbar';

import {
  MAX_PORTFOLIO_EXPERTS,
  MAX_PORTFOLIO_IMAGE_BYTES,
  MAX_PORTFOLIO_IMAGES,
  MAX_PORTFOLIO_LABEL_LENGTH,
  MAX_PORTFOLIO_PROJECTS,
  MAX_PORTFOLIO_SERVICES,
  MAX_PORTFOLIO_STATS,
  MAX_PORTFOLIO_TESTIMONIALS,
} from './portfolioLimits';

export {
  MAX_PORTFOLIO_IMAGES,
  MAX_PORTFOLIO_PROJECTS,
  MAX_PORTFOLIO_IMAGE_BYTES,
};

export const PORTFOLIO_IMAGE_SLOT_LABELS: Record<PortfolioImageSlot, string> = {
  unassigned: 'Non assignée (galerie libre)',
  hero: 'Portrait principal (Héro)',
  about: 'Section À propos',
  'editorial-1': 'Photo éditoriale 1',
  'editorial-2': 'Photo éditoriale 2',
  services: 'Visuel Services',
  cta: 'Bannière Contact / CTA',
  project: 'Projet (vignette)',
  expert: 'Équipe / Expert',
  testimonial: 'Avatar témoignage',
};

const SERVICE_ICONS: PortfolioServiceItem['icon'][] = [
  'layout',
  'code',
  'palette',
  'smartphone',
  'layers',
  'sparkles',
];

export function makePortfolioId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return trimmed;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function safeImageSrc(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/') || trimmed.startsWith('/images/')) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getInitials(name?: string | null): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function splitFullName(fullName?: string | null): { first: string; rest: string } {
  const clean = String(fullName || '').trim() || 'Votre Nom';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) {
    return { first: parts[0], rest: '' };
  }
  return {
    first: parts[0],
    rest: parts.slice(1).join(' '),
  };
}

function estimateYearsExperience(cv: CVDocument): number {
  const allPeriods = [...(cv.experiences || []), ...(cv.internships || [])]
    .map((e) => e.period || '')
    .join(' ');
  const years = (allPeriods.match(/\b(19|20)\d{2}\b/g) || []).map((y) => Number(y));
  if (years.length === 0) return Math.max(1, (cv.experiences || []).length || 1);
  const minYear = Math.min(...years);
  const currentYear = new Date().getFullYear();
  return Math.max(1, Math.min(45, currentYear - minYear + 1));
}

function inferProjectCategory(title: string, description: string, idx: number): string {
  const haystack = `${title} ${description}`.toLowerCase();
  if (/ui|ux|figma|maquette|prototype|design system/.test(haystack)) return 'UI/UX';
  if (/mobile|android|ios|flutter|react native|app/.test(haystack)) return 'App Mobile';
  if (/web|site|landing|react|next|vue|wordpress|e-commerce|boutique/.test(haystack)) {
    return 'Web Design';
  }
  if (/api|backend|node|php|sql|docker|cloud|python|data/.test(haystack)) return 'Développement';
  if (/brand|logo|identit|charte|affiche|visuel|graph/.test(haystack)) return 'Identité visuelle';
  const fallbacks = ['UI/UX', 'Web Design', 'Développement', 'Identité visuelle'];
  return fallbacks[idx % fallbacks.length];
}

function buildDefaultServices(cv: CVDocument): PortfolioServiceItem[] {
  const skillNames = (cv.skills || []).map((s) => s.name).filter(Boolean);
  const titleLower = (cv.personal?.title || '').toLowerCase();

  if (skillNames.length >= 4) {
    return skillNames.slice(0, 6).map((skill, idx) => ({
      id: `srv-${idx + 1}`,
      title: skill,
      description: `Accompagnement concret en ${skill} orienté qualité, performance et résultats mesurables.`,
      tags: skillNames
        .filter((_, j) => j !== idx)
        .slice(idx % Math.max(1, skillNames.length - 1), (idx % Math.max(1, skillNames.length - 1)) + 3),
      icon: SERVICE_ICONS[idx % SERVICE_ICONS.length],
    }));
  }

  if (/dev|développ|engineer|ing[ée]nieur|full[- ]?stack|backend|frontend|data/.test(titleLower)) {
    return [
      {
        id: 'srv-1',
        title: 'Applications Web',
        description: 'Conception et développement d’applications web rapides, accessibles et évolutives.',
        tags: ['Frontend', 'Responsive', 'Performance'],
        icon: 'code',
      },
      {
        id: 'srv-2',
        title: 'API & Architecture',
        description: 'Structuration de services backend fiables, sécurisés et documentés.',
        tags: ['API REST', 'Base de données', 'Sécurité'],
        icon: 'layers',
      },
      {
        id: 'srv-3',
        title: 'Interfaces UI',
        description: 'Intégration fidèle de maquettes avec un souci constant du détail et de l’ergonomie.',
        tags: ['Design System', 'Accessibilité'],
        icon: 'layout',
      },
      {
        id: 'srv-4',
        title: 'Audit & Déploiement',
        description: 'Optimisation continue, automatisation et mise en production maîtrisée.',
        tags: ['CI/CD', 'Qualité', 'Suivi'],
        icon: 'sparkles',
      },
    ];
  }

  return [
    {
      id: 'srv-1',
      title: 'UI/UX Design',
      description: 'Création de parcours clairs et d’interfaces modernes centrées sur l’utilisateur.',
      tags: ['Recherche', 'Wireframes', 'Prototype'],
      icon: 'layout',
    },
    {
      id: 'srv-2',
      title: 'Design Web',
      description: 'Conception de sites vitrines et pages de conversion élégantes et responsives.',
      tags: ['Landing Page', 'Responsive', 'SEO'],
      icon: 'palette',
    },
    {
      id: 'srv-3',
      title: 'Applications Mobiles',
      description: 'Expériences fluides pensées pour iOS et Android avec des composants cohérents.',
      tags: ['Mobile First', 'iOS / Android'],
      icon: 'smartphone',
    },
    {
      id: 'srv-4',
      title: 'Identité & Stratégie',
      description: 'Cohérence visuelle, positionnement clair et supports adaptés à votre marque.',
      tags: ['Direction artistique', 'Charte visuelle'],
      icon: 'sparkles',
    },
  ];
}

function buildDefaultExperts(cv: CVDocument): PortfolioExpertItem[] {
  const refs = String(cv.references || '').trim();
  if (!refs || /disponible sur demande/i.test(refs)) return [];
  const lines = refs
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3)
    .slice(0, 6);
  return lines.map((line, idx) => {
    const parts = line.split(/[-–—,]/).map((p) => p.trim()).filter(Boolean);
    return {
      id: `exp-${idx + 1}`,
      name: parts[0] || `Référence ${idx + 1}`,
      role: parts[1] || 'Référent professionnel',
      bio: parts.slice(2).join(' · ') || 'Collaborateur ou supérieur hiérarchique disponible sur demande.',
    };
  });
}

export function buildDefaultPortfolioDataFromCv(
  cv: CVDocument,
  themeId?: PortfolioThemeId
): PortfolioData {
  const resolvedTheme = resolvePortfolioTheme(themeId || cv.portfolioTheme);
  const fullName = cv.personal?.fullName || 'Votre Nom';
  const roleTitle = cv.personal?.title || 'Expert Digital & Produit';
  const years = estimateYearsExperience(cv);
  const projectCount = (cv.projects || []).length;
  const skillCount = (cv.skills || []).length;
  const expCount = (cv.experiences || []).length;

  const stats: PortfolioStatItem[] = [
    { id: 'stat-1', value: `${years}+`, label: 'Années d’expérience' },
    { id: 'stat-2', value: `${Math.max(projectCount, expCount, 1)}+`, label: 'Projets livrés' },
    { id: 'stat-3', value: `${Math.max(skillCount, 4)}+`, label: 'Compétences clés' },
    {
      id: 'stat-4',
      value: `${Math.max((cv.languages || []).length, 1)}`,
      label: (cv.languages || []).length > 1 ? 'Langues parlées' : 'Langue de travail',
    },
  ];

  const projectMeta: Record<string, PortfolioProjectMeta> = {};
  (cv.projects || []).forEach((proj, idx) => {
    projectMeta[proj.id] = {
      projectId: proj.id,
      category: inferProjectCategory(proj.title, proj.description, idx),
      tags: proj.role ? [proj.role] : [],
    };
  });

  const headline = roleTitle;

  const subheadline =
    cv.personal?.summary?.trim() ||
    `${roleTitle} basé à ${cv.personal?.location || 'votre écoute'}, orienté qualité, clarté et impact durable.`;

  const valuesFromSkills = (cv.skills || []).slice(0, 5).map((s) => s.name).filter(Boolean);
  const valuesTicker =
    valuesFromSkills.length >= 3
      ? valuesFromSkills
      : ['Créativité', 'Excellence', 'Fiabilité', 'Innovation'];

  const built: PortfolioData = {
    schemaVersion: PORTFOLIO_SCHEMA_VERSION,
    themeId: resolvedTheme,
    availabilityText: 'Disponible pour opportunités',
    headline,
    subheadline,
    badgeLabel: `${roleTitle}${cv.personal?.location ? ` · ${cv.personal.location}` : ''}`,
    quoteText:
      'Transformer chaque besoin en expérience claire, mesurable et mémorable.',
    ctaPrimaryLabel: 'Voir mes projets',
    ctaSecondaryLabel: 'Me contacter',
    signatureName: fullName,
    valuesTicker,
    stats,
    services: buildDefaultServices(cv),
    experts: buildDefaultExperts(cv),
    testimonials: [],
    projectMeta,
    galleryImages: [],
    socialLinks: {
      linkedin: cv.personal?.linkedin || '',
      website: cv.personal?.website || '',
      github:
        cv.personal?.website && /github\.com/i.test(cv.personal.website)
          ? cv.personal.website
          : '',
    },
    style: getDefaultStyleForTheme(resolvedTheme),
  };
  built.sections = buildDefaultSectionsFromPortfolio(cv, built);
  return built;
}

export function normalizePortfolioData(
  cv: CVDocument,
  fallbackTheme?: PortfolioThemeId
): PortfolioData {
  const theme = resolvePortfolioTheme(fallbackTheme || cv.portfolioTheme);
  const defaults = buildDefaultPortfolioDataFromCv(cv, theme);
  const existing = cv.portfolioData;
  if (!existing || typeof existing !== 'object') {
    return defaults;
  }

  const galleryImages: PortfolioGalleryImage[] = Array.isArray(existing.galleryImages)
    ? existing.galleryImages
        .filter((img) => img && typeof img.url === 'string' && safeImageSrc(img.url))
        .slice(0, MAX_PORTFOLIO_IMAGES)
        .map((img, idx) => ({
          id: img.id || `img-${idx + 1}`,
          label: typeof img.label === 'string' ? img.label : `Image ${idx + 1}`,
          url: img.url,
          storage: img.storage === 'upload' ? 'upload' : 'inline',
          slot: img.slot || 'unassigned',
        }))
    : [];

  const mergedProjectMeta: Record<string, PortfolioProjectMeta> = {
    ...defaults.projectMeta,
  };
  if (existing.projectMeta && typeof existing.projectMeta === 'object') {
    Object.entries(existing.projectMeta).forEach(([projectId, meta]) => {
      if (meta && typeof meta === 'object') {
        const cleanImageUrl =
          typeof meta.imageUrl === 'string' && safeImageSrc(meta.imageUrl)
            ? meta.imageUrl.trim()
            : undefined;
        mergedProjectMeta[projectId] = {
          projectId,
          category: typeof meta.category === 'string' && meta.category.trim()
            ? meta.category.trim()
            : defaults.projectMeta[projectId]?.category || 'Projet',
          ...(typeof meta.title === 'string' ? { title: meta.title } : {}),
          ...(typeof meta.description === 'string' ? { description: meta.description } : {}),
          ...(typeof meta.role === 'string' ? { role: meta.role } : {}),
          ...(typeof meta.period === 'string' ? { period: meta.period } : {}),
          linkUrl: typeof meta.linkUrl === 'string' ? meta.linkUrl.trim() : '',
          imageId: typeof meta.imageId === 'string' ? meta.imageId : '',
          ...(cleanImageUrl ? { imageUrl: cleanImageUrl } : {}),
          tags: Array.isArray(meta.tags) ? meta.tags.filter((t) => typeof t === 'string') : [],
        };
      }
    });
  }

  const previousThemeId = existing.themeId ? resolvePortfolioTheme(existing.themeId) : theme;
  const resolvedThemeId = resolvePortfolioTheme(fallbackTheme || existing.themeId || theme);
  const switchedTheme = Boolean(
    fallbackTheme && existing.themeId && previousThemeId !== resolvedThemeId
  );
  const normalizedMotion = normalizeGlobalMotion(existing.motion);
  const baseMerged: PortfolioData = {
    schemaVersion: PORTFOLIO_SCHEMA_VERSION,
    themeId: resolvedThemeId,
    ...(existing.heroVariant ? { heroVariant: resolveHeroVariant(existing.heroVariant) } : {}),
    availabilityText: existing.availabilityText ?? defaults.availabilityText,
    headline: existing.headline ?? defaults.headline,
    subheadline: existing.subheadline ?? defaults.subheadline,
    badgeLabel: existing.badgeLabel ?? defaults.badgeLabel,
    quoteText: existing.quoteText ?? defaults.quoteText,
    ctaPrimaryLabel: existing.ctaPrimaryLabel ?? defaults.ctaPrimaryLabel,
    ctaSecondaryLabel: existing.ctaSecondaryLabel ?? defaults.ctaSecondaryLabel,
    signatureName: existing.signatureName ?? defaults.signatureName,
    valuesTicker:
      Array.isArray(existing.valuesTicker) && existing.valuesTicker.length > 0
        ? existing.valuesTicker.filter((v) => typeof v === 'string' && v.trim())
        : defaults.valuesTicker,
    stats:
      Array.isArray(existing.stats) && existing.stats.length > 0
        ? existing.stats.slice(0, MAX_PORTFOLIO_STATS)
        : defaults.stats,
    services:
      Array.isArray(existing.services) && existing.services.length > 0
        ? existing.services.slice(0, MAX_PORTFOLIO_SERVICES)
        : defaults.services,
    experts: Array.isArray(existing.experts)
      ? existing.experts.slice(0, MAX_PORTFOLIO_EXPERTS)
      : defaults.experts,
    testimonials: Array.isArray(existing.testimonials)
      ? existing.testimonials.slice(0, MAX_PORTFOLIO_TESTIMONIALS)
      : defaults.testimonials,
    projectMeta: mergedProjectMeta,
    galleryImages,
    socialLinks: {
      ...defaults.socialLinks,
      ...(existing.socialLinks || {}),
    },
    ...(existing.favicon ? (() => {
      const normalizedFavicon = normalizeFaviconConfig(existing.favicon);
      return normalizedFavicon ? { favicon: normalizedFavicon } : {};
    })() : {}),
    ...(normalizedMotion ? { motion: normalizedMotion } : {}),
    style: switchedTheme
      ? mergeStyleOnThemeSwitch(previousThemeId, resolvedThemeId, existing.style)
      : normalizeStyleConfig(resolvedThemeId, existing.style),
  };
  baseMerged.sections = normalizeSections(existing.sections, cv, baseMerged);
  if (existing.navbar) {
    baseMerged.navbar = normalizeNavbarConfig(existing.navbar, baseMerged.sections);
  }
  if (existing.footer && typeof existing.footer === 'object') {
    baseMerged.footer = { ...existing.footer };
  }
  return baseMerged;
}

export function getImageById(
  data: PortfolioData,
  imageId?: string | null
): PortfolioGalleryImage | null {
  if (!imageId) return null;
  const found = (data.galleryImages || []).find((img) => img.id === imageId);
  return found && safeImageSrc(found.url) ? found : null;
}

export function getSlotImageUrl(
  data: PortfolioData,
  cv: CVDocument,
  slot: PortfolioImageSlot,
  options?: { allowCvPhotoFallback?: boolean; allowAnyFallbackIndex?: number }
): string | null {
  const slotted = (data.galleryImages || []).find(
    (img) => img.slot === slot && safeImageSrc(img.url)
  );
  if (slotted) return safeImageSrc(slotted.url);

  if (options?.allowCvPhotoFallback) {
    const cvPhoto = safeImageSrc(cv.personal?.photoDataUrl);
    if (cvPhoto) return cvPhoto;
  }

  if (typeof options?.allowAnyFallbackIndex === 'number') {
    const candidates = (data.galleryImages || []).filter((img) => safeImageSrc(img.url));
    if (candidates[options.allowAnyFallbackIndex]) {
      return safeImageSrc(candidates[options.allowAnyFallbackIndex].url);
    }
  }

  return null;
}

export function getProjectImageUrl(
  data: PortfolioData,
  projectId: string,
  index: number
): string | null {
  const meta = data.projectMeta?.[projectId];
  if (meta?.imageUrl) {
    const direct = safeImageSrc(meta.imageUrl);
    if (direct) return direct;
  }
  if (meta?.imageId) {
    const explicit = getImageById(data, meta.imageId);
    if (explicit) return safeImageSrc(explicit.url);
  }
  const projectSlotImages = (data.galleryImages || []).filter(
    (img) => img.slot === 'project' && safeImageSrc(img.url)
  );
  if (projectSlotImages[index]) {
    return safeImageSrc(projectSlotImages[index].url);
  }
  return null;
}

export function upsertHeroGalleryImage(
  galleryImages: PortfolioGalleryImage[],
  uploaded: { url: string; storage: 'upload' | 'inline' },
  label?: string
): { ok: true; next: PortfolioGalleryImage[]; added: PortfolioGalleryImage } | { ok: false; error: string } {
  const cleanLabel =
    (label || 'Portrait Héro').replace(/\.[^.]+$/, '').slice(0, MAX_PORTFOLIO_LABEL_LENGTH) ||
    'Portrait Héro';
  const existingHeroIdx = galleryImages.findIndex((img) => img.slot === 'hero');

  if (galleryImages.length >= MAX_PORTFOLIO_IMAGES) {
    if (existingHeroIdx >= 0) {
      const updatedHero: PortfolioGalleryImage = {
        ...galleryImages[existingHeroIdx],
        label: cleanLabel,
        url: uploaded.url,
        storage: uploaded.storage,
        slot: 'hero',
      };
      const next = galleryImages.map((img, i) => (i === existingHeroIdx ? updatedHero : img));
      return { ok: true, next, added: updatedHero };
    }
    return {
      ok: false,
      error: `Limite de ${MAX_PORTFOLIO_IMAGES} images atteinte. Retirez une image dans la Galerie pour importer une nouvelle photo héro.`,
    };
  }

  const added: PortfolioGalleryImage = {
    id: makePortfolioId('img'),
    label: cleanLabel,
    url: uploaded.url,
    storage: uploaded.storage,
    slot: 'hero',
  };
  const demoted = galleryImages.map((img) =>
    img.slot === 'hero' ? { ...img, slot: 'unassigned' as PortfolioImageSlot } : img
  );
  return { ok: true, next: [added, ...demoted], added };
}

/**
 * Compresses an uploaded image file client-side to WebP (fallback JPEG),
 * capped at 1024px wide/high so storage stays fast and compact.
 */
export async function compressPortfolioImage(file: File): Promise<string> {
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

  const maxSide = 1024;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxSide || height > maxSide) {
    const ratio = Math.min(maxSide / width, maxSide / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible de compresser l’image sur ce navigateur.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL('image/webp', 0.8);
  if (!compressed.startsWith('data:image/webp')) {
    compressed = canvas.toDataURL('image/jpeg', 0.8);
  }
  // If still large (> 650 KB base64), step down quality once
  if (compressed.length > 650_000) {
    const tighter = canvas.toDataURL('image/jpeg', 0.65);
    if (tighter.length < compressed.length) {
      compressed = tighter;
    }
  }
  return compressed;
}
