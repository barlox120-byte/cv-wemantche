import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSectionToList,
  buildDefaultSectionsFromPortfolio,
  duplicateSectionInList,
  exportPortfolioJson,
  getContrastingTextColor,
  moveSectionInList,
  moveSectionToIndex,
  parseImportedPortfolioJson,
  removeSectionFromList,
  resolveThemeTokens,
  toggleSectionEnabledInList,
  validateSectionDataJson,
} from './portfolioSchema';
import { CVDocument, PortfolioData, PortfolioGalleryImage } from '../types/wemantche';
import {
  buildDefaultPortfolioDataFromCv,
  normalizePortfolioData,
  upsertHeroGalleryImage,
  MAX_PORTFOLIO_IMAGES,
} from './portfolioHelpers';

const SAMPLE_CV: CVDocument = {
  id: 'cv-test-1',
  docTitle: 'CV Ingénieur',
  templateId: 'swiss-pro',
  updatedAt: '2026-12-21T10:00:00Z',
  personal: {
    fullName: 'Amina Koné',
    title: 'Product Designer',
    email: 'amina@example.com',
    phone: '+229 01 00 00 00',
    location: 'Cotonou',
    summary: 'Designer orientée clarté et impact produit.',
  },
  experiences: [
    {
      id: 'exp-1',
      role: 'Lead Designer',
      company: 'Studio Horizon',
      period: '2023 - 2026',
      description: 'Direction de design system.',
    },
  ],
  education: [
    { id: 'edu-1', degree: 'Master Design', school: 'ESD', year: '2022' },
  ],
  skills: [{ id: 'sk-1', name: 'Figma', level: 5 }],
  languages: [{ id: 'lg-1', name: 'Français', level: 'Natif' }],
  certifications: [],
  projects: [
    {
      id: 'pr-1',
      title: 'Application Santé',
      role: 'UI/UX',
      period: '2025',
      description: 'Refonte du parcours patient.',
    },
  ],
  internships: [],
  volunteering: [],
  publications: [],
  achievements: [],
  interests: [],
  references: '',
  sectionOrder: ['profile', 'experiences', 'education', 'skills', 'projects'],
  hiddenSections: [],
};

const SAMPLE_PORTFOLIO: PortfolioData = {
  themeId: 'agency-yellow',
  availabilityText: 'Disponible',
  headline: 'Concevoir des expériences mémorables',
  subheadline: 'Design produit & interfaces.',
  badgeLabel: 'Product Designer',
  quoteText: 'La clarté avant tout.',
  ctaPrimaryLabel: 'Voir mes projets',
  ctaSecondaryLabel: 'Me contacter',
  signatureName: 'Amina Koné',
  valuesTicker: ['Clarté', 'Impact', 'Rigueur'],
  stats: [{ id: 's1', value: '6+', label: 'Années' }],
  services: [
    {
      id: 'srv-1',
      title: 'Design System',
      description: 'Composants durables.',
      tags: ['Figma', 'Tokens'],
      icon: 'layers',
    },
  ],
  experts: [],
  testimonials: [],
  projectMeta: {
    'pr-1': { projectId: 'pr-1', category: 'UI/UX', tags: ['Figma'] },
  },
  galleryImages: [],
  socialLinks: {},
};

test('resolveThemeTokens honors light/dark overrides and computes accessible foreground', () => {
  const darkTokens = resolveThemeTokens('agency-yellow', {
    paletteId: 'solaire',
    colorMode: 'dark',
    accentColor: '#F5C400',
  });
  assert.equal(darkTokens.isDark, true);
  assert.equal(darkTokens.accent, '#F5C400');
  assert.equal(darkTokens.accentFg, '#111110');

  const lightTokens = resolveThemeTokens('agency-yellow', {
    paletteId: 'cobalt',
    colorMode: 'light',
  });
  assert.equal(lightTokens.isDark, false);
  assert.equal(lightTokens.accent, '#2563EB');
  assert.equal(lightTokens.accentFg, '#FFFFFF');
  assert.equal(getContrastingTextColor('#111111'), '#FFFFFF');
  assert.equal(getContrastingTextColor('#FACC15'), '#111110');
});

test('section CRUD helpers add, duplicate, move, toggle and remove immutably', () => {
  const initial = buildDefaultSectionsFromPortfolio(SAMPLE_CV, SAMPLE_PORTFOLIO);
  assert.ok(initial.length >= 7);

  const { next: withFaq, added } = addSectionToList(initial, 'faq', SAMPLE_PORTFOLIO, SAMPLE_CV);
  assert.equal(withFaq.length, initial.length + 1);
  assert.equal(added.type, 'faq');

  const { next: withDup, added: dup } = duplicateSectionInList(withFaq, added.id);
  assert.equal(withDup.length, withFaq.length + 1);
  assert.ok(dup && dup.title.includes('copie'));

  const moved = moveSectionInList(withDup, added.id, 'up');
  const prevIdx = withDup.findIndex((s) => s.id === added.id);
  const nextIdx = moved.findIndex((s) => s.id === added.id);
  assert.equal(nextIdx, prevIdx - 1);

  const toggled = toggleSectionEnabledInList(moved, added.id);
  assert.equal(toggled.find((s) => s.id === added.id)?.enabled, false);

  const removed = removeSectionFromList(toggled, added.id);
  assert.equal(removed.find((s) => s.id === added.id), undefined);
  assert.equal(removed[removed.length - 1].order, removed.length - 1);
});

test('validateSectionDataJson accepts objects and rejects arrays or syntax errors', () => {
  assert.equal(validateSectionDataJson('{"items":[]}').ok, true);
  assert.equal(validateSectionDataJson('[1,2,3]').ok, false);
  assert.equal(validateSectionDataJson('{broken').ok, false);
});

test('exportPortfolioJson and parseImportedPortfolioJson round-trip cleanly', () => {
  const sections = buildDefaultSectionsFromPortfolio(SAMPLE_CV, SAMPLE_PORTFOLIO);
  const full: PortfolioData = {
    ...SAMPLE_PORTFOLIO,
    sections,
    motion: { preset: 'editorial', scrollProgressBar: true, ambientBackground: 'none' },
    favicon: { mode: 'preset', presetId: 'terminal-dark' },
    navbar: {
      enabled: true,
      style: 'floating',
      brandLabel: 'Amina.',
      items: [{ sectionId: sections[0].id, label: 'Intro' }],
    },
  };
  const exported = exportPortfolioJson(full);
  const parsed = parseImportedPortfolioJson(exported, SAMPLE_CV);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.headline, SAMPLE_PORTFOLIO.headline);
    assert.equal(parsed.data.sections?.length, sections.length);
    assert.equal(parsed.data.schemaVersion, 2);
    assert.deepEqual(parsed.data.motion, full.motion);
    assert.deepEqual(parsed.data.favicon, full.favicon);
    assert.equal(parsed.data.navbar?.brandLabel, 'Amina.');
  }

  const invalid = parseImportedPortfolioJson('{"hello":"world"}', SAMPLE_CV);
  assert.equal(invalid.ok, false);
});

test('upsertHeroGalleryImage adds hero, demotes previous hero, and respects 8-image quota', () => {
  const first = upsertHeroGalleryImage([], { url: '/uploads/a.webp', storage: 'upload' }, 'portrait-1.jpg');
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.next.length, 1);
  assert.equal(first.next[0].slot, 'hero');
  assert.equal(first.next[0].label, 'portrait-1');

  const second = upsertHeroGalleryImage(first.next, { url: '/uploads/b.webp', storage: 'upload' }, 'portrait-2.png');
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.next.length, 2);
  assert.equal(second.next.filter((i) => i.slot === 'hero').length, 1);
  assert.equal(second.next[0].url, '/uploads/b.webp');
  assert.equal(second.next[1].slot, 'unassigned');

  const filledWithHero: PortfolioGalleryImage[] = [
    ...second.next,
    ...Array.from({ length: MAX_PORTFOLIO_IMAGES - 2 }, (_, idx) => ({
      id: `extra-${idx}`,
      label: `Extra ${idx}`,
      url: `/uploads/e-${idx}.webp`,
      storage: 'upload' as const,
      slot: 'project' as const,
    })),
  ];
  const replaced = upsertHeroGalleryImage(filledWithHero, { url: '/uploads/c.webp', storage: 'upload' }, 'portrait-3.webp');
  assert.equal(replaced.ok, true);
  if (replaced.ok) {
    assert.equal(replaced.next.length, MAX_PORTFOLIO_IMAGES);
    assert.equal(replaced.next.find((i) => i.slot === 'hero')?.url, '/uploads/c.webp');
  }

  const filledNoHero: PortfolioGalleryImage[] = Array.from({ length: MAX_PORTFOLIO_IMAGES }, (_, idx) => ({
    id: `nh-${idx}`,
    label: `Img ${idx}`,
    url: `/uploads/n-${idx}.webp`,
    storage: 'upload' as const,
    slot: 'project' as const,
  }));
  const rejected = upsertHeroGalleryImage(filledNoHero, { url: '/uploads/d.webp', storage: 'upload' }, 'portrait-4.webp');
  assert.equal(rejected.ok, false);
});

test('moveSectionToIndex reorders sections arbitrarily and reindexes order', () => {
  const basePortfolio = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'agency-yellow');
  const sections = buildDefaultSectionsFromPortfolio(SAMPLE_CV, basePortfolio);
  assert.ok(sections.length >= 3);
  const firstId = sections[0].id;
  const thirdId = sections[2].id;
  const moved = moveSectionToIndex(sections, firstId, thirdId);
  assert.equal(moved[2].id, firstId);
  assert.deepEqual(
    moved.map((s) => s.order),
    moved.map((_, idx) => idx)
  );
  assert.equal(moveSectionToIndex(sections, firstId, firstId), sections);
});

test('normalizePortfolioData preserves intentionally cleared empty hero text fields', () => {
  const basePortfolio = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'agency-yellow');
  const clearedDoc: CVDocument = {
    ...SAMPLE_CV,
    portfolioData: {
      ...basePortfolio,
      headline: '',
      subheadline: '',
      badgeLabel: '',
      quoteText: '',
      ctaPrimaryLabel: '',
      ctaSecondaryLabel: '',
      signatureName: '',
    },
  };
  const normalized = normalizePortfolioData(clearedDoc, 'agency-yellow');
  assert.equal(normalized.headline, '');
  assert.equal(normalized.subheadline, '');
  assert.equal(normalized.badgeLabel, '');
  assert.equal(normalized.quoteText, '');
  assert.equal(normalized.ctaPrimaryLabel, '');
  assert.equal(normalized.ctaSecondaryLabel, '');
  assert.equal(normalized.signatureName, '');
});


