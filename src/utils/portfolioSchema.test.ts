import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSectionToList,
  buildDefaultSectionsFromPortfolio,
  duplicateSectionInList,
  exportPortfolioJson,
  getContrastingTextColor,
  moveSectionInList,
  parseImportedPortfolioJson,
  removeSectionFromList,
  resolveThemeTokens,
  toggleSectionEnabledInList,
  validateSectionDataJson,
} from './portfolioSchema';
import { CVDocument, PortfolioData } from '../types/wemantche';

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
  const exported = exportPortfolioJson({ ...SAMPLE_PORTFOLIO, sections });
  const parsed = parseImportedPortfolioJson(exported, SAMPLE_CV);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.headline, SAMPLE_PORTFOLIO.headline);
    assert.equal(parsed.data.sections?.length, sections.length);
    assert.equal(parsed.data.schemaVersion, 2);
  }

  const invalid = parseImportedPortfolioJson('{"hello":"world"}', SAMPLE_CV);
  assert.equal(invalid.ok, false);
});
