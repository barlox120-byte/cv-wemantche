import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicTalentProfile,
  isSafeImageUrl,
  matchesTalentFilters,
  normalizeAvailabilityStatus,
  normalizeExperienceYears,
  normalizeWorkModes,
  sortTalentProfiles,
} from './talentDirectory';
import type { CVDocument } from '../types/wemantche';

const baseCv = {
  id: 'cv-1',
  docTitle: 'CV Senior Dev',
  templateId: 'mathew-gold',
  updatedAt: '2026-12-20T10:00:00.000Z',
  personal: {
    fullName: 'Aminata Koudou',
    title: 'Développeuse Full-Stack React & Node',
    email: 'aminata@secret.example',
    phone: '+229 01 99 99 99 99',
    location: 'Cotonou, Bénin',
    summary: 'Ingénieure avec 5 ans d’expérience en applications web SaaS.',
    photoDataUrl: 'javascript:alert(1)',
  },
  experiences: [
    {
      id: 'e1',
      role: 'Lead Frontend',
      company: 'Kori Tech',
      period: '2022 - 2026',
      description: 'Architecture TypeScript et React.',
    },
  ],
  education: [{ id: 'ed1', degree: 'Master Génie Logiciel', school: 'EPAC', year: '2020' }],
  skills: [
    { id: 's1', name: 'React', level: 5 },
    { id: 's2', name: 'PostgreSQL', level: 4 },
  ],
  languages: [{ id: 'l1', name: 'Français', level: 'Natif' }],
  certifications: [],
  projects: [],
  internships: [],
  volunteering: [],
  publications: [],
  achievements: [],
  interests: [],
  references: '',
  sectionOrder: ['profile', 'experiences', 'education', 'skills'],
  hiddenSections: [],
} as CVDocument;

test('buildPublicTalentProfile strips email, phone, and unsafe image URLs', () => {
  const profile = buildPublicTalentProfile({
    slug: 'aminata-koudou',
    title: 'CV Senior Dev',
    showContact: false,
    allowPdfDownload: true,
    availabilityStatus: 'immediate',
    preferredWorkModes: ['hybrid', 'remote', 'invalid'],
    experienceYears: 5,
    targetSector: 'Informatique & Tech',
    salaryExpectation: '800 000 FCFA / mois',
    viewsCount: 42,
    updatedAt: new Date('2026-12-20T10:00:00.000Z'),
    snapshot: baseCv,
  });

  assert.equal('email' in profile, false);
  assert.equal('phone' in profile, false);
  assert.equal(profile.photoDataUrl, undefined);
  assert.deepEqual(profile.preferredWorkModes, ['hybrid', 'remote']);
  assert.deepEqual(profile.skills, ['React', 'PostgreSQL']);
  assert.equal(profile.experienceYears, 5);
});

test('isSafeImageUrl blocks javascript and svg data URIs', () => {
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:image/svg+xml,<svg></svg>'), false);
  assert.equal(isSafeImageUrl('//evil.example/a.jpg'), false);
  assert.equal(isSafeImageUrl('https://cdn.example.com/a.jpg'), true);
  assert.equal(isSafeImageUrl('/uploads/avatar.jpg'), true);
  assert.equal(isSafeImageUrl('data:image/jpeg;base64,abc'), true);
});

test('normalization helpers reject invalid inputs', () => {
  assert.equal(normalizeAvailabilityStatus('bogus'), 'immediate');
  assert.equal(normalizeAvailabilityStatus('mission'), 'mission');
  assert.deepEqual(normalizeWorkModes(['remote', 'remote', 'bad', 123]), ['remote']);
  assert.equal(normalizeExperienceYears(-3), null);
  assert.equal(normalizeExperienceYears(99), null);
  assert.equal(normalizeExperienceYears('6.4'), 6);
});

test('matchesTalentFilters supports multi-token accent-insensitive search and facets', () => {
  const p = buildPublicTalentProfile({
    slug: 'aminata-koudou',
    title: 'CV Senior Dev',
    showContact: true,
    allowPdfDownload: true,
    availabilityStatus: 'under_1_month',
    preferredWorkModes: ['remote'],
    experienceYears: 5,
    targetSector: 'Informatique & Tech',
    salaryExpectation: null,
    viewsCount: 10,
    updatedAt: '2026-12-20T10:00:00.000Z',
    snapshot: baseCv,
  });

  assert.equal(matchesTalentFilters(p, { q: 'developpeuse react' }), true);
  assert.equal(matchesTalentFilters(p, { location: 'benin' }), true);
  assert.equal(matchesTalentFilters(p, { skill: 'postgresql' }), true);
  assert.equal(matchesTalentFilters(p, { sector: 'Informatique & Tech' }), true);
  assert.equal(matchesTalentFilters(p, { workMode: 'remote' }), true);
  assert.equal(matchesTalentFilters(p, { workMode: 'onsite' }), false);
  assert.equal(matchesTalentFilters(p, { minExp: 5 }), true);
  assert.equal(matchesTalentFilters(p, { minExp: 8 }), false);
});

test('sortTalentProfiles orders by experience, views, and recency', () => {
  const p1 = buildPublicTalentProfile({
    slug: 'a',
    title: 'A',
    showContact: true,
    allowPdfDownload: true,
    availabilityStatus: 'immediate',
    preferredWorkModes: [],
    experienceYears: 2,
    targetSector: null,
    salaryExpectation: null,
    viewsCount: 50,
    updatedAt: '2026-12-22T10:00:00.000Z',
    snapshot: baseCv,
  });
  const p2 = buildPublicTalentProfile({
    slug: 'b',
    title: 'B',
    showContact: true,
    allowPdfDownload: true,
    availabilityStatus: 'immediate',
    preferredWorkModes: [],
    experienceYears: 9,
    targetSector: null,
    salaryExpectation: null,
    viewsCount: 5,
    updatedAt: '2026-12-19T10:00:00.000Z',
    snapshot: baseCv,
  });

  assert.deepEqual(
    sortTalentProfiles([p1, p2], 'experience').map((x) => x.slug),
    ['b', 'a']
  );
  assert.deepEqual(
    sortTalentProfiles([p1, p2], 'views').map((x) => x.slug),
    ['a', 'b']
  );
  assert.deepEqual(
    sortTalentProfiles([p1, p2], 'recent').map((x) => x.slug),
    ['a', 'b']
  );
});

test('buildPublicTalentProfile prefers hero gallery image over personal.photoDataUrl', () => {
  const cvWithHero = {
    ...baseCv,
    personal: {
      ...baseCv.personal,
      photoDataUrl: 'https://cdn.example.com/old-avatar.jpg',
    },
    portfolioData: {
      galleryImages: [
        {
          id: 'img-other',
          label: 'Autre',
          url: 'https://cdn.example.com/other.jpg',
          storage: 'upload' as const,
          slot: 'about' as const,
        },
        {
          id: 'img-hero',
          label: 'Portrait Hero',
          url: 'https://cdn.example.com/hero-portrait.webp',
          storage: 'upload' as const,
          slot: 'hero' as const,
        },
      ],
    },
  } as CVDocument;

  const profileWithHero = buildPublicTalentProfile({
    slug: 'hero-user',
    title: 'Hero User',
    showContact: true,
    allowPdfDownload: true,
    availabilityStatus: 'immediate',
    preferredWorkModes: [],
    experienceYears: 4,
    targetSector: null,
    salaryExpectation: null,
    viewsCount: 1,
    updatedAt: '2026-12-22T10:00:00.000Z',
    snapshot: cvWithHero,
  });

  assert.equal(profileWithHero.photoDataUrl, 'https://cdn.example.com/hero-portrait.webp');

  const cvFallback = {
    ...baseCv,
    personal: {
      ...baseCv.personal,
      photoDataUrl: 'https://cdn.example.com/fallback.jpg',
    },
    portfolioData: {
      galleryImages: [
        {
          id: 'img-bad-hero',
          label: 'Bad Hero',
          url: 'javascript:alert(1)',
          storage: 'upload' as const,
          slot: 'hero' as const,
        },
      ],
    },
  } as CVDocument;

  const profileFallback = buildPublicTalentProfile({
    slug: 'fallback-user',
    title: 'Fallback User',
    showContact: true,
    allowPdfDownload: true,
    availabilityStatus: 'immediate',
    preferredWorkModes: [],
    experienceYears: 4,
    targetSector: null,
    salaryExpectation: null,
    viewsCount: 1,
    updatedAt: '2026-12-22T10:00:00.000Z',
    snapshot: cvFallback,
  });

  assert.equal(profileFallback.photoDataUrl, 'https://cdn.example.com/fallback.jpg');
});

