import {
  CVDocument,
  CVEducation,
  CVExperience,
  CVProject,
  CVSkill,
  PortfolioData,
  PortfolioSection,
  PortfolioSectionType,
  PortfolioServiceItem,
  PortfolioStatItem,
  PortfolioTestimonialItem,
  PortfolioThemeId,
} from '../types/wemantche';
import {
  getImageById,
  getInitials,
  getProjectImageUrl,
  getSlotImageUrl,
  MAX_PORTFOLIO_PROJECTS,
  safeExternalUrl,
  safeImageSrc,
  splitFullName,
} from './portfolioHelpers';
import {
  MAX_PORTFOLIO_EXPERTS,
  MAX_PORTFOLIO_SERVICES,
  MAX_PORTFOLIO_STATS,
  MAX_PORTFOLIO_TESTIMONIALS,
  MAX_SECTION_ITEMS,
} from './portfolioLimits';
import { mergeStyleOnThemeSwitch, PORTFOLIO_SCHEMA_VERSION } from './portfolioSchema';

export const CORE_SECTION_TYPES: ReadonlySet<PortfolioSectionType> = new Set<PortfolioSectionType>([
  'stats',
  'about',
  'services',
  'projects',
  'skills',
  'experience',
  'education',
  'team',
  'testimonials',
]);

export function isCoreSectionType(type: PortfolioSectionType): boolean {
  return CORE_SECTION_TYPES.has(type);
}

export interface UnifiedHeroContent {
  fullName: string;
  firstName: string;
  lastName: string;
  initials: string;
  roleTitle: string;
  location: string;
  badgeLabel: string;
  availabilityText: string;
  headline: string;
  subheadline: string;
  quoteText: string;
  signatureName: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  tickerItems: string[];
  heroImg: string | null;
  aboutImg: string | null;
  editorial1: string | null;
  editorial2: string | null;
  ctaImg: string | null;
}

export function getUnifiedHeroContent(doc: CVDocument, data: PortfolioData): UnifiedHeroContent {
  const fullName = doc.personal.fullName?.trim() || 'Votre Nom';
  const { first: firstName, rest: lastName } = splitFullName(fullName);
  const roleTitle = doc.personal.title?.trim() || 'Portfolio Professionnel';
  const location = doc.personal.location?.trim() || '';
  const heroImg = getSlotImageUrl(data, doc, 'hero', { allowCvPhotoFallback: true });
  const aboutImg = getSlotImageUrl(data, doc, 'about', {
    allowCvPhotoFallback: true,
    allowAnyFallbackIndex: 1,
  });
  const editorial1 = getSlotImageUrl(data, doc, 'editorial-1', { allowAnyFallbackIndex: 1 });
  const editorial2 = getSlotImageUrl(data, doc, 'editorial-2', { allowAnyFallbackIndex: 2 });
  const ctaImg = getSlotImageUrl(data, doc, 'cta', {
    allowCvPhotoFallback: true,
    allowAnyFallbackIndex: 0,
  });

  const tickerItems =
    Array.isArray(data.valuesTicker) && data.valuesTicker.length > 0
      ? data.valuesTicker
      : ['Clarté', 'Exécution', 'Impact'];

  return {
    fullName,
    firstName,
    lastName,
    initials: getInitials(fullName),
    roleTitle,
    location,
    badgeLabel: data.badgeLabel || `${roleTitle}${location ? ` · ${location}` : ''}`,
    availabilityText: data.availabilityText || '',
    headline: data.headline?.trim() || roleTitle,
    subheadline: data.subheadline?.trim() || doc.personal.summary?.trim() || '',
    quoteText: data.quoteText?.trim() || '',
    signatureName: data.signatureName?.trim() || fullName,
    ctaPrimaryLabel: data.ctaPrimaryLabel?.trim() || 'Voir mes projets',
    ctaSecondaryLabel: data.ctaSecondaryLabel?.trim() || 'Me contacter',
    tickerItems,
    heroImg,
    aboutImg,
    editorial1,
    editorial2,
    ctaImg,
  };
}

export interface UnifiedContactInfo {
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string | null;
  githubUrl: string | null;
  behanceUrl: string | null;
  websiteUrl: string | null;
}

export function getUnifiedContactInfo(
  doc: CVDocument,
  data: PortfolioData,
  showContact: boolean
): UnifiedContactInfo {
  const rawWebsite = data.socialLinks?.website || doc.personal.website || '';
  const rawGithub =
    data.socialLinks?.github || (rawWebsite && /github\.com/i.test(rawWebsite) ? rawWebsite : '');
  return {
    email: showContact ? doc.personal.email?.trim() || '' : '',
    phone: showContact ? doc.personal.phone?.trim() || '' : '',
    location: doc.personal.location?.trim() || '',
    linkedinUrl: safeExternalUrl(data.socialLinks?.linkedin || doc.personal.linkedin),
    githubUrl: safeExternalUrl(rawGithub),
    behanceUrl: safeExternalUrl(data.socialLinks?.behance),
    websiteUrl: safeExternalUrl(rawWebsite),
  };
}

export function getOrderedRenderableSections(data: PortfolioData): PortfolioSection[] {
  const list = Array.isArray(data.sections) ? data.sections : [];
  return [...list]
    .filter((section) => Boolean(section) && section.enabled)
    .sort((a, b) => a.order - b.order);
}

export interface UnifiedNavItem {
  id: string;
  targetId: string;
  label: string;
}

const DEFAULT_NAV_LABELS: Partial<Record<PortfolioSectionType, string>> = {
  stats: 'Chiffres',
  about: 'À propos',
  services: 'Services',
  projects: 'Projets',
  skills: 'Compétences',
  experience: 'Parcours',
  education: 'Formation',
  team: 'Équipe',
  testimonials: 'Témoignages',
};

export function getUnifiedNavItems(
  sections: PortfolioSection[],
  maxItems = 5
): UnifiedNavItem[] {
  const priorityOrder: PortfolioSectionType[] = [
    'about',
    'services',
    'projects',
    'experience',
    'skills',
    'education',
    'team',
    'testimonials',
    'stats',
  ];
  const byOrder = sections.filter((s) => s.enabled);
  const picked: UnifiedNavItem[] = [];
  const usedIds = new Set<string>();

  for (const section of byOrder) {
    if (picked.length >= maxItems) break;
    if (!priorityOrder.includes(section.type)) continue;
    const label = DEFAULT_NAV_LABELS[section.type] || section.title;
    if (usedIds.has(section.type)) continue;
    usedIds.add(section.type);
    picked.push({
      id: section.id,
      targetId: `pf-sec-${section.id}`,
      label,
    });
  }

  return picked;
}

export interface UnifiedExpertCard {
  id: string;
  name: string;
  role: string;
  bio: string;
  img: string | null;
}

export interface CoreSectionResolvedData {
  stats: PortfolioStatItem[];
  aboutBody: string;
  aboutHighlights: string[];
  services: PortfolioServiceItem[];
  projects: CVProject[];
  unifiedProjects: UnifiedProjectEntry[];
  skills: CVSkill[];
  experiences: CVExperience[];
  education: CVEducation[];
  experts: UnifiedExpertCard[];
  testimonials: PortfolioTestimonialItem[];
}

export function getSectionItemsArray<T>(
  section: PortfolioSection | undefined,
  fallback: T[]
): T[] {
  const raw = section?.data?.items;
  if (Array.isArray(raw) && (section?.data?.managed === true || raw.length > 0)) {
    return raw as T[];
  }
  return fallback;
}

export interface UnifiedProjectEntry extends CVProject {
  category: string;
  linkUrl: string;
  imageId: string;
  imageUrl: string | null;
  tags: string[];
}

export function getUnifiedProjects(
  data: PortfolioData,
  doc: CVDocument,
  section?: PortfolioSection
): UnifiedProjectEntry[] {
  const targetSection =
    section && section.type === 'projects'
      ? section
      : (data.sections || []).find((s) => s.type === 'projects');

  const isManaged = targetSection?.data?.managed === true;
  const rawItems = targetSection?.data?.items;

  let baseList: Array<Partial<CVProject> & {
    category?: string;
    linkUrl?: string;
    imageId?: string;
    imageUrl?: string;
    tags?: string[];
  }> = [];

  if (Array.isArray(rawItems) && (rawItems.length > 0 || isManaged)) {
    baseList = rawItems as typeof baseList;
  } else {
    baseList = (doc.projects || []) as typeof baseList;
  }

  return baseList
    .filter((item) => item && typeof item === 'object')
    .slice(0, MAX_PORTFOLIO_PROJECTS)
    .map((proj, idx) => {
      const id =
        typeof proj.id === 'string' && proj.id.trim()
          ? proj.id.trim()
          : `proj-${idx + 1}`;
      const meta = data.projectMeta?.[id];
      const title =
        (typeof meta?.title === 'string' && meta.title.trim()) ||
        (typeof proj.title === 'string' && proj.title.trim()) ||
        `Projet ${idx + 1}`;
      const description =
        (typeof meta?.description === 'string' ? meta.description : undefined) ??
        (typeof proj.description === 'string' ? proj.description : '');
      const role =
        (typeof meta?.role === 'string' ? meta.role : undefined) ??
        (typeof proj.role === 'string' ? proj.role : '');
      const period =
        (typeof meta?.period === 'string' ? meta.period : undefined) ??
        (typeof proj.period === 'string' ? proj.period : '');
      const category =
        (typeof meta?.category === 'string' && meta.category.trim()) ||
        (typeof proj.category === 'string' && proj.category.trim()) ||
        role ||
        'Projet';
      const linkUrl =
        (typeof meta?.linkUrl === 'string' ? meta.linkUrl.trim() : '') ||
        (typeof proj.linkUrl === 'string' ? proj.linkUrl.trim() : '');
      const imageId =
        (typeof meta?.imageId === 'string' ? meta.imageId : '') ||
        (typeof proj.imageId === 'string' ? proj.imageId : '');
      const tags = Array.isArray(meta?.tags) && meta.tags.length > 0
        ? meta.tags.filter((t) => typeof t === 'string' && t.trim())
        : Array.isArray(proj.tags)
          ? proj.tags.filter((t) => typeof t === 'string' && t.trim())
          : [];
      const imageUrl =
        safeImageSrc(meta?.imageUrl) ||
        safeImageSrc(proj.imageUrl) ||
        getProjectImageUrl(data, id, idx);

      return {
        id,
        title,
        description,
        role,
        period,
        category,
        linkUrl,
        imageId,
        imageUrl,
        tags,
      };
    });
}

export function getCoreSectionData(
  section: PortfolioSection,
  data: PortfolioData,
  doc: CVDocument
): CoreSectionResolvedData {
  const rawBody =
    typeof section.data?.body === 'string' && section.data.body.trim()
      ? section.data.body.trim()
      : '';
  const rawBullets = Array.isArray(section.data?.bullets)
    ? section.data.bullets.filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
    : [];

  const stats = getSectionItemsArray<PortfolioStatItem>(
    section.type === 'stats' ? section : undefined,
    data.stats || []
  ).slice(0, MAX_PORTFOLIO_STATS);

  const services = getSectionItemsArray<PortfolioServiceItem>(
    section.type === 'services' ? section : undefined,
    data.services || []
  ).slice(0, MAX_PORTFOLIO_SERVICES);

  const unifiedProjects = getUnifiedProjects(
    data,
    doc,
    section.type === 'projects' ? section : undefined
  );
  const projects: CVProject[] = unifiedProjects;

  const skills = getSectionItemsArray<CVSkill>(
    section.type === 'skills' ? section : undefined,
    doc.skills || []
  );

  const experiences = getSectionItemsArray<CVExperience>(
    section.type === 'experience' ? section : undefined,
    doc.experiences || []
  );

  const education = getSectionItemsArray<CVEducation>(
    section.type === 'education' ? section : undefined,
    doc.education || []
  );

  const rawExperts = getSectionItemsArray<PortfolioData['experts'][number]>(
    section.type === 'team' ? section : undefined,
    data.experts || []
  );

  const experts: UnifiedExpertCard[] =
    rawExperts.length > 0
      ? rawExperts.slice(0, MAX_PORTFOLIO_EXPERTS).map((exp, idx) => ({
          id: exp.id || `exp-card-${idx}`,
          name: exp.name || '',
          role: exp.role || '',
          bio: exp.bio || '',
          img: getImageById(data, exp.imageId)?.url || null,
        }))
      : (doc.experiences || []).slice(0, MAX_PORTFOLIO_EXPERTS).map((exp) => ({
          id: exp.id,
          name: exp.company,
          role: exp.role,
          bio: `${exp.period}${exp.description ? ` — ${exp.description}` : ''}`,
          img: null,
        }));

  const rawTestimonials = getSectionItemsArray<PortfolioTestimonialItem>(
    section.type === 'testimonials' ? section : undefined,
    data.testimonials || []
  );

  const testimonials: PortfolioTestimonialItem[] =
    rawTestimonials.length > 0
      ? rawTestimonials.slice(0, MAX_PORTFOLIO_TESTIMONIALS)
      : (doc.achievements || []).slice(0, MAX_PORTFOLIO_TESTIMONIALS).map((ach, idx) => ({
          id: `ach-${idx}`,
          author: `Réalisation ${idx + 1}`,
          role: doc.personal.title || 'Résultat clé',
          company: doc.personal.fullName || '',
          quote: ach,
          rating: 5,
        }));

  const isAboutManaged = section.type === 'about' && section.data?.managed === true;
  const aboutHighlights =
    isAboutManaged && Array.isArray(section.data?.bullets)
      ? rawBullets
      : rawBullets.length > 0
        ? rawBullets
        : (doc.skills || []).slice(0, MAX_SECTION_ITEMS).map((s) => s.name).filter(Boolean);

  return {
    stats,
    aboutBody:
      isAboutManaged && typeof section.data?.body === 'string'
        ? rawBody
        : rawBody || data.subheadline || doc.personal.summary || '',
    aboutHighlights,
    services,
    projects,
    unifiedProjects,
    skills,
    experiences,
    education,
    experts,
    testimonials,
  };
}

export function findPrimaryScrollTarget(
  orderedSections: PortfolioSection[],
  preferredTypes: PortfolioSectionType[] = ['projects', 'services', 'about']
): string {
  for (const type of preferredTypes) {
    const match = orderedSections.find((s) => s.type === type && s.enabled);
    if (match) return `pf-sec-${match.id}`;
  }
  return orderedSections[0] ? `pf-sec-${orderedSections[0].id}` : 'pf-contact';
}

export function applyThemeSwitchToPortfolioData(
  current: PortfolioData,
  nextThemeId: PortfolioThemeId
): PortfolioData {
  const fromThemeId = current.themeId || nextThemeId;
  return {
    ...current,
    schemaVersion: PORTFOLIO_SCHEMA_VERSION,
    themeId: nextThemeId,
    style: mergeStyleOnThemeSwitch(fromThemeId, nextThemeId, current.style),
  };
}

export function dedupeOnlineCvsByCvId<T extends { cvId: string; updatedAt: string }>(
  records: T[]
): T[] {
  const byCvId = new Map<string, T>();
  for (const record of records) {
    if (!record || !record.cvId) continue;
    const prev = byCvId.get(record.cvId);
    if (!prev) {
      byCvId.set(record.cvId, record);
      continue;
    }
    const prevTs = Date.parse(prev.updatedAt) || 0;
    const nextTs = Date.parse(record.updatedAt) || 0;
    if (nextTs >= prevTs) {
      byCvId.set(record.cvId, record);
    }
  }
  return Array.from(byCvId.values()).sort(
    (a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0)
  );
}

export function mapOnlineCvsByCvId<T extends { cvId: string; updatedAt: string }>(
  records: T[]
): Map<string, T> {
  const map = new Map<string, T>();
  for (const record of dedupeOnlineCvsByCvId(records)) {
    map.set(record.cvId, record);
  }
  return map;
}
