import {
  CVDocument,
  OnlineCVRecord,
  PortfolioData,
  PortfolioSection,
  PortfolioSectionType,
  PortfolioThemeId,
} from '../types/wemantche';
import type { PortfolioEditorTab } from '../components/dashboard/PortfolioContentEditor';

export const MIN_ONLINE_CV_SLUG_LENGTH = 3;
export const MAX_ONLINE_CV_SLUG_LENGTH = 60;

export function sanitizeOnlineCvSlug(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_ONLINE_CV_SLUG_LENGTH);
}

export interface SlugValidationResult {
  ok: boolean;
  cleanSlug: string;
  errorMessage: string | null;
  hint: string;
}

export function validateOnlineCvSlug(raw: string): SlugValidationResult {
  const cleanSlug = sanitizeOnlineCvSlug(raw);
  if (!cleanSlug) {
    return {
      ok: false,
      cleanSlug,
      errorMessage: 'Choisissez un nom pour votre lien (ex. jean-dupont).',
      hint: 'Lettres, chiffres et tirets uniquement.',
    };
  }
  if (cleanSlug.length < MIN_ONLINE_CV_SLUG_LENGTH) {
    return {
      ok: false,
      cleanSlug,
      errorMessage: `Votre lien doit contenir au moins ${MIN_ONLINE_CV_SLUG_LENGTH} caractères.`,
      hint: `Il manque ${MIN_ONLINE_CV_SLUG_LENGTH - cleanSlug.length} caractère${MIN_ONLINE_CV_SLUG_LENGTH - cleanSlug.length > 1 ? 's' : ''}.`,
    };
  }
  return {
    ok: true,
    cleanSlug,
    errorMessage: null,
    hint: `Lien prêt : ?cv=${cleanSlug}`,
  };
}

export type BlockEditMode = 'section' | 'content' | 'blocks' | 'style';

export interface BlockEditorTarget {
  mode: BlockEditMode;
  coreTab?: PortfolioEditorTab;
}

/**
 * Ouvre directement le bon panneau d’édition quand l’utilisateur clique sur une section
 * (ex. Projets ouvre la liste des projets, Services ouvre les services, etc.).
 */
export function resolveBlockEditorTarget(
  sectionType?: PortfolioSectionType | null
): BlockEditorTarget {
  switch (sectionType) {
    case 'projects':
      return { mode: 'content', coreTab: 'projects' };
    case 'services':
      return { mode: 'content', coreTab: 'services' };
    case 'stats':
      return { mode: 'content', coreTab: 'stats' };
    case 'team':
    case 'testimonials':
      return { mode: 'content', coreTab: 'social-proof' };
    default:
      return { mode: 'section' };
  }
}

export interface OnlineCvSnapshotInput {
  cvId: string;
  themeId: PortfolioThemeId;
  slug: string;
  isPublic: boolean;
  showContact: boolean;
  allowPdfDownload: boolean;
  headline: string;
  subheadline: string;
  portfolioData?: PortfolioData | null;
  personalFullName?: string;
  personalTitle?: string;
  personalSummary?: string;
  personalEmail?: string;
  personalPhone?: string;
  personalLocation?: string;
}

/**
 * Empreinte légère de l’état brouillon pour détecter les modifications non publiées.
 */
export function computeOnlineCvFingerprint(input: OnlineCvSnapshotInput): string {
  const data = input.portfolioData;
  const sectionsSummary = (data?.sections || []).map((s) => ({
    id: s.id,
    type: s.type,
    enabled: s.enabled,
    order: s.order,
    title: s.title,
    subtitle: s.subtitle || '',
    layout: s.layout || '',
    visualStyle: s.visualStyle || null,
    data: s.data || {},
  }));

  return JSON.stringify({
    cvId: input.cvId,
    themeId: input.themeId,
    slug: sanitizeOnlineCvSlug(input.slug),
    isPublic: Boolean(input.isPublic),
    showContact: Boolean(input.showContact),
    allowPdfDownload: Boolean(input.allowPdfDownload),
    headline: input.headline,
    subheadline: input.subheadline,
    badgeLabel: data?.badgeLabel || '',
    availabilityText: data?.availabilityText || '',
    signatureName: data?.signatureName || '',
    quoteText: data?.quoteText || '',
    ctaPrimaryLabel: data?.ctaPrimaryLabel || '',
    ctaSecondaryLabel: data?.ctaSecondaryLabel || '',
    valuesTicker: data?.valuesTicker || [],
    style: data?.style || null,
    motion: data?.motion || null,
    navbar: data?.navbar || null,
    footer: data?.footer || null,
    favicon: data?.favicon || null,
    socialLinks: data?.socialLinks || null,
    galleryCount: data?.galleryImages?.length || 0,
    galleryIds: (data?.galleryImages || [])
      .map((g) => `${g.id || ''}:${g.slot || ''}:${g.label || ''}:${(g.url || '').length}:${(g.url || '').slice(-24)}`)
      .slice(0, 120),
    stats: data?.stats || [],
    services: data?.services || [],
    experts: data?.experts || [],
    testimonials: data?.testimonials || [],
    projectMeta: data?.projectMeta || {},
    sections: sectionsSummary,
    personalFullName: input.personalFullName || '',
    personalTitle: input.personalTitle || '',
    personalSummary: input.personalSummary || '',
    personalEmail: input.personalEmail || '',
    personalPhone: input.personalPhone || '',
    personalLocation: input.personalLocation || '',
  });
}

export interface OnlineCvReadinessStep {
  id: 'identity' | 'sections' | 'contact' | 'slug' | 'published';
  label: string;
  done: boolean;
}

export interface OnlineCvReadiness {
  percent: number;
  steps: OnlineCvReadinessStep[];
  nextActionLabel: string;
  nextActionTarget: 'hero' | 'sections' | 'contact' | 'lien' | 'publish' | 'done';
}

export function computeOnlineCvReadiness(params: {
  cv: CVDocument | null;
  data: PortfolioData | null;
  sections: PortfolioSection[];
  cleanSlug: string;
  existingRecord: OnlineCVRecord | null;
  hasUnsavedChanges: boolean;
}): OnlineCvReadiness {
  const { cv, data, sections, cleanSlug, existingRecord, hasUnsavedChanges } = params;
  const hasName = Boolean(cv?.personal.fullName?.trim());
  const hasHeadline = Boolean(data?.headline?.trim() || cv?.personal.title?.trim());
  const hasIdentity = hasName && hasHeadline;
  const hasVisibleSection = sections.some((s) => s.enabled);
  const hasContact = Boolean(
    cv?.personal.email?.trim() ||
      cv?.personal.phone?.trim() ||
      data?.socialLinks?.linkedin?.trim()
  );
  const hasValidSlug = cleanSlug.length >= MIN_ONLINE_CV_SLUG_LENGTH;
  const isPublishedAndFresh = Boolean(existingRecord?.isPublic) && !hasUnsavedChanges;

  const steps: OnlineCvReadinessStep[] = [
    { id: 'identity', label: 'Nom et titre renseignés', done: hasIdentity },
    { id: 'sections', label: 'Au moins une section visible', done: hasVisibleSection },
    { id: 'contact', label: 'Moyen de contact ajouté', done: hasContact },
    { id: 'slug', label: 'Lien personnalisé prêt', done: hasValidSlug },
    { id: 'published', label: 'En ligne et à jour', done: isPublishedAndFresh },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);

  if (!hasIdentity) {
    return {
      percent,
      steps,
      nextActionLabel: 'Compléter mon titre',
      nextActionTarget: 'hero',
    };
  }
  if (!hasVisibleSection) {
    return {
      percent,
      steps,
      nextActionLabel: 'Ajouter une section',
      nextActionTarget: 'sections',
    };
  }
  if (!hasContact) {
    return {
      percent,
      steps,
      nextActionLabel: 'Ajouter mon e-mail',
      nextActionTarget: 'contact',
    };
  }
  if (!hasValidSlug) {
    return {
      percent,
      steps,
      nextActionLabel: 'Choisir mon lien',
      nextActionTarget: 'lien',
    };
  }
  if (!isPublishedAndFresh) {
    return {
      percent,
      steps,
      nextActionLabel: existingRecord ? 'Mettre à jour en ligne' : 'Publier mon CV',
      nextActionTarget: 'publish',
    };
  }
  return {
    percent: 100,
    steps,
    nextActionLabel: 'Prêt à partager',
    nextActionTarget: 'done',
  };
}

export interface OnlineCvShareLinks {
  whatsapp: string;
  linkedin: string;
  email: string;
}

export function buildOnlineCvShareLinks(url: string, displayName?: string): OnlineCvShareLinks {
  const safeUrl = String(url || '').trim();
  const label = displayName?.trim()
    ? `Découvrez le CV en ligne de ${displayName.trim()}`
    : 'Découvrez mon CV en ligne';
  const encodedUrl = encodeURIComponent(safeUrl);
  const encodedText = encodeURIComponent(`${label} : ${safeUrl}`);
  return {
    whatsapp: `https://wa.me/?text=${encodedText}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    email: `mailto:?subject=${encodeURIComponent(label)}&body=${encodedText}`,
  };
}

export function isShortDisplayUrl(fullUrl: string, slug: string): string {
  if (!slug) return fullUrl;
  try {
    const u = new URL(fullUrl);
    return `${u.host}/?cv=${slug}`;
  } catch {
    return `/?cv=${slug}`;
  }
}
