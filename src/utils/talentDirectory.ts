import type {
  CVDocument,
  PublicTalentProfile,
  TalentAvailabilityStatus,
  TalentWorkMode,
} from '../types/wemantche';

export const TALENT_AVAILABILITY_OPTIONS: ReadonlyArray<{
  value: TalentAvailabilityStatus;
  label: string;
  shortLabel: string;
}> = [
  { value: 'immediate', label: 'Disponible immédiatement', shortLabel: 'Immédiat' },
  { value: 'under_1_month', label: 'Disponible sous 1 mois', shortLabel: 'Sous 1 mois' },
  { value: 'listening', label: 'À l’écoute du marché', shortLabel: 'À l’écoute' },
  { value: 'mission', label: 'Mission / Freelance', shortLabel: 'Mission' },
];

export const TALENT_WORK_MODE_OPTIONS: ReadonlyArray<{
  value: TalentWorkMode;
  label: string;
}> = [
  { value: 'onsite', label: 'Présentiel' },
  { value: 'hybrid', label: 'Hybride' },
  { value: 'remote', label: 'Télétravail' },
];

export const TALENT_SECTORS: readonly string[] = [
  'Informatique & Tech',
  'Design, Produit & UX',
  'Marketing & Communication',
  'Finance, Audit & Comptabilité',
  'Commerce & Vente',
  'Ressources Humaines',
  'Gestion de Projet & Conseil',
  'Ingénierie & Industrie',
  'Logistique & Supply Chain',
  'Santé & Sciences',
  'Droit & Juridique',
  'Éducation & Formation',
  'BTP & Architecture',
  'Administration & Secrétariat',
  'Hôtellerie & Tourisme',
  'Autre secteur',
];

const AVAILABILITY_SET = new Set<string>(TALENT_AVAILABILITY_OPTIONS.map((o) => o.value));
const WORK_MODE_SET = new Set<string>(TALENT_WORK_MODE_OPTIONS.map((o) => o.value));

export function normalizeAvailabilityStatus(raw: unknown): TalentAvailabilityStatus {
  if (typeof raw === 'string' && AVAILABILITY_SET.has(raw.trim())) {
    return raw.trim() as TalentAvailabilityStatus;
  }
  return 'immediate';
}

export function normalizeWorkModes(raw: unknown): TalentWorkMode[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<TalentWorkMode>();
  for (const item of raw) {
    if (typeof item === 'string' && WORK_MODE_SET.has(item.trim())) {
      seen.add(item.trim() as TalentWorkMode);
    }
  }
  return Array.from(seen);
}

export function normalizeExperienceYears(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < 0 || rounded > 50) return null;
  return rounded;
}

export function sanitizeOptionalText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.slice(0, maxLen);
}

export function isSafeImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('data:image/')) {
    return !/^data:image\/svg\+xml/i.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getAvailabilityLabel(status: TalentAvailabilityStatus): string {
  return (
    TALENT_AVAILABILITY_OPTIONS.find((o) => o.value === status)?.label ||
    'Disponible immédiatement'
  );
}

export function getAvailabilityShortLabel(status: TalentAvailabilityStatus): string {
  return (
    TALENT_AVAILABILITY_OPTIONS.find((o) => o.value === status)?.shortLabel || 'Immédiat'
  );
}

export function getWorkModeLabel(mode: TalentWorkMode): string {
  return TALENT_WORK_MODE_OPTIONS.find((o) => o.value === mode)?.label || mode;
}

export function getInitials(fullName: string): string {
  const parts = (fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) return '?';
  return parts.map((p) => p[0]?.toUpperCase() || '').join('');
}

export function formatExperienceYears(years: number | null | undefined): string {
  if (years === null || years === undefined) return 'Expérience non précisée';
  if (years === 0) return 'Débutant';
  return `${years} an${years > 1 ? 's' : ''} d’exp.`;
}

export function normalizeSearchText(value: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface TalentDirectoryRowInput {
  slug: string;
  title: string;
  showContact: boolean;
  allowPdfDownload: boolean;
  availabilityStatus: string;
  preferredWorkModes: unknown;
  experienceYears: number | null;
  targetSector: string | null;
  salaryExpectation: string | null;
  viewsCount: number;
  updatedAt: Date | string;
  snapshot: CVDocument | null | undefined;
}

/**
 * Projects an opted-in public online CV row into a safe directory profile.
 * Never exposes private account metadata, raw email, or phone number directly.
 */
export function buildPublicTalentProfile(row: TalentDirectoryRowInput): PublicTalentProfile {
  const snap = row.snapshot;
  const personal = snap?.personal;
  const fullName = sanitizeOptionalText(personal?.fullName, 120) || sanitizeOptionalText(row.title, 120) || 'Profil candidat';
  const title = sanitizeOptionalText(personal?.title, 140) || sanitizeOptionalText(row.title, 140) || 'Professionnel';
  const location = sanitizeOptionalText(personal?.location, 100) || '';
  const summary = sanitizeOptionalText(personal?.summary, 420) || '';
  const heroGalleryImage = Array.isArray(snap?.portfolioData?.galleryImages)
    ? snap.portfolioData.galleryImages.find(
        (img) => img && img.slot === 'hero' && isSafeImageUrl(img.url)
      )?.url
    : undefined;
  const rawPhoto = heroGalleryImage || personal?.photoDataUrl;
  const photoDataUrl = isSafeImageUrl(rawPhoto) ? rawPhoto : undefined;

  const skills = Array.isArray(snap?.skills)
    ? snap.skills
        .map((s) => sanitizeOptionalText(s?.name, 50))
        .filter((s): s is string => Boolean(s))
        .slice(0, 12)
    : [];

  const languages = Array.isArray(snap?.languages)
    ? snap.languages
        .map((l) => {
          const name = sanitizeOptionalText(l?.name, 40);
          const level = sanitizeOptionalText(l?.level, 40) || '';
          return name ? { name, level } : null;
        })
        .filter((l): l is { name: string; level: string } => Boolean(l))
        .slice(0, 6)
    : [];

  const experiences = Array.isArray(snap?.experiences)
    ? snap.experiences
        .map((e) => {
          const role = sanitizeOptionalText(e?.role, 120);
          const company = sanitizeOptionalText(e?.company, 120);
          if (!role && !company) return null;
          return {
            role: role || 'Poste',
            company: company || '',
            location: sanitizeOptionalText(e?.location, 80) || undefined,
            period: sanitizeOptionalText(e?.period, 60) || '',
            description: sanitizeOptionalText(e?.description, 320) || '',
          };
        })
        .filter((e): e is NonNullable<typeof e> => Boolean(e))
        .slice(0, 5)
    : [];

  const education = Array.isArray(snap?.education)
    ? snap.education
        .map((ed) => {
          const degree = sanitizeOptionalText(ed?.degree, 120);
          const school = sanitizeOptionalText(ed?.school, 120);
          if (!degree && !school) return null;
          return {
            degree: degree || 'Diplôme',
            school: school || '',
            year: sanitizeOptionalText(ed?.year, 30) || '',
          };
        })
        .filter((ed): ed is NonNullable<typeof ed> => Boolean(ed))
        .slice(0, 4)
    : [];

  const updatedAtIso =
    row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt);

  return {
    slug: row.slug,
    fullName,
    title,
    location,
    summary,
    ...(photoDataUrl ? { photoDataUrl } : {}),
    skills,
    languages,
    experiences,
    education,
    availabilityStatus: normalizeAvailabilityStatus(row.availabilityStatus),
    preferredWorkModes: normalizeWorkModes(row.preferredWorkModes),
    experienceYears: normalizeExperienceYears(row.experienceYears),
    targetSector: sanitizeOptionalText(row.targetSector, 80),
    salaryExpectation: sanitizeOptionalText(row.salaryExpectation, 80),
    showContact: Boolean(row.showContact),
    allowPdfDownload: Boolean(row.allowPdfDownload),
    viewsCount: Number.isFinite(row.viewsCount) ? Math.max(0, Math.floor(row.viewsCount)) : 0,
    updatedAt: updatedAtIso,
  };
}

export interface TalentFilterParams {
  q?: string;
  location?: string;
  skill?: string;
  sector?: string;
  availability?: string;
  workMode?: string;
  minExp?: number;
  sort?: 'recent' | 'experience' | 'views';
}

export function matchesTalentFilters(
  profile: PublicTalentProfile,
  filters: TalentFilterParams
): boolean {
  const qNorm = normalizeSearchText(filters.q || '');
  if (qNorm) {
    const tokens = qNorm.split(/\s+/).filter(Boolean);
    const haystack = normalizeSearchText(
      [
        profile.fullName,
        profile.title,
        profile.location,
        profile.summary,
        profile.targetSector || '',
        ...profile.skills,
        ...profile.experiences.map((e) => `${e.role} ${e.company} ${e.description}`),
        ...profile.education.map((ed) => `${ed.degree} ${ed.school}`),
      ].join(' ')
    );
    if (!tokens.every((t) => haystack.includes(t))) {
      return false;
    }
  }

  const locNorm = normalizeSearchText(filters.location || '');
  if (locNorm) {
    if (!normalizeSearchText(profile.location).includes(locNorm)) {
      return false;
    }
  }

  const skillNorm = normalizeSearchText(filters.skill || '');
  if (skillNorm) {
    const hasSkill = profile.skills.some((s) =>
      normalizeSearchText(s).includes(skillNorm)
    );
    if (!hasSkill) return false;
  }

  if (filters.sector && filters.sector.trim() && filters.sector !== 'all') {
    const sectorNorm = normalizeSearchText(filters.sector);
    if (normalizeSearchText(profile.targetSector || '') !== sectorNorm) {
      return false;
    }
  }

  if (
    filters.availability &&
    filters.availability.trim() &&
    filters.availability !== 'all'
  ) {
    if (profile.availabilityStatus !== filters.availability) {
      return false;
    }
  }

  if (filters.workMode && filters.workMode.trim() && filters.workMode !== 'all') {
    if (!profile.preferredWorkModes.includes(filters.workMode as TalentWorkMode)) {
      return false;
    }
  }

  if (
    typeof filters.minExp === 'number' &&
    Number.isFinite(filters.minExp) &&
    filters.minExp > 0
  ) {
    if (profile.experienceYears === null || profile.experienceYears < filters.minExp) {
      return false;
    }
  }

  return true;
}

export function sortTalentProfiles(
  profiles: PublicTalentProfile[],
  sort: TalentFilterParams['sort'] = 'recent'
): PublicTalentProfile[] {
  const copy = [...profiles];
  if (sort === 'experience') {
    copy.sort(
      (a, b) =>
        (b.experienceYears ?? -1) - (a.experienceYears ?? -1) ||
        b.updatedAt.localeCompare(a.updatedAt)
    );
    return copy;
  }
  if (sort === 'views') {
    copy.sort(
      (a, b) => b.viewsCount - a.viewsCount || b.updatedAt.localeCompare(a.updatedAt)
    );
    return copy;
  }
  copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return copy;
}
