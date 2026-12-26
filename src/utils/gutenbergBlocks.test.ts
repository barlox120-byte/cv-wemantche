import test from 'node:test';
import assert from 'node:assert/strict';
import { CVDocument, PortfolioData } from '../types/wemantche';
import {
  buildThemeJsonForPortfolioTheme,
  GUTENBERG_PATTERN_CATALOG,
} from '../data/gutenbergThemeJson';
import {
  buildLockedPortfolioPatterns,
  isContentOnlyLocked,
  safeGutenbergUrl,
  serializePatternToGutenbergHtml,
  serializePortfolioToGutenbergHtml,
  serializeSectionToGutenbergHtml,
} from './gutenbergBlocks';
import {
  createPortfolioSection,
  PORTFOLIO_SECTION_CATALOG,
} from './portfolioSchema';
import { PortfolioSectionType } from '../types/wemantche';

function createSampleCv(): CVDocument {
  return {
    id: 'cv-test-1',
    docTitle: 'CV Portfolio Test',
    templateId: 'swiss-modern',
    updatedAt: '2026-12-26T00:00:00.000Z',
    personal: {
      fullName: 'Amina Koffi',
      title: 'Designer Produit & Front-end',
      email: 'amina@exemple.com',
      phone: '+33 6 00 00 00 00',
      location: 'Paris',
      summary: 'Conception d’interfaces claires et performantes.',
    },
    experiences: [
      {
        id: 'exp-1',
        role: 'Lead Designer',
        company: 'Studio Test',
        period: '2023 — Présent',
        description: 'Système de design et refonte web.',
      },
    ],
    education: [],
    skills: [
      { id: 'sk-1', name: 'Figma', level: 5 },
      { id: 'sk-2', name: 'WordPress Gutenberg', level: 4 },
    ],
    languages: [],
    certifications: [],
    projects: [
      {
        id: 'proj-1',
        title: 'Refonte SaaS',
        role: 'Application Web',
        description: 'Parcours simplifié et rapide.',
      },
    ],
    internships: [],
    volunteering: [],
    publications: [],
    achievements: [],
    interests: [],
    references: '',
    sectionOrder: ['profile', 'experiences', 'skills', 'projects'],
    hiddenSections: [],
    portfolioTheme: 'agency-yellow',
  };
}

function createSamplePortfolioData(): PortfolioData {
  return {
    themeId: 'agency-yellow',
    availabilityText: 'Disponible',
    headline: 'Amina Koffi — Designer <script>alert(1)</script>',
    subheadline: 'Interfaces rapides -- sans surcharge.',
    badgeLabel: 'Portfolio',
    quoteText: 'La clarté avant la décoration.',
    ctaPrimaryLabel: 'Voir mes projets',
    ctaSecondaryLabel: 'Me contacter',
    signatureName: 'Amina Koffi',
    valuesTicker: [],
    stats: [],
    services: [],
    experts: [],
    testimonials: [],
    projectMeta: {
      'proj-1': {
        projectId: 'proj-1',
        category: 'SaaS',
        title: 'Refonte SaaS',
        imageUrl: 'https://example.com/project-1.jpg',
      },
    },
    galleryImages: [
      {
        id: 'img-hero',
        label: 'Portrait',
        url: 'https://example.com/hero.jpg',
        storage: 'upload',
        slot: 'hero',
      },
    ],
    socialLinks: {},
  };
}

test('exposes all 6 required portfolio/CV patterns with strict contentOnly locking', () => {
  const cv = createSampleCv();
  const data = createSamplePortfolioData();
  const patterns = buildLockedPortfolioPatterns(cv, data);

  assert.equal(patterns.length, 6);
  assert.deepEqual(
    GUTENBERG_PATTERN_CATALOG.map((p) => p.id),
    ['hero', 'about', 'skills', 'experiences', 'projects', 'contact']
  );

  for (const pattern of patterns) {
    assert.equal(isContentOnlyLocked(pattern), true);
    assert.equal(pattern.root.attributes.templateLock, 'contentOnly');
    assert.deepEqual(pattern.root.attributes.lock, { move: true, remove: true });
  }
});

test('serializes valid Gutenberg block comments and escapes XSS / HTML comment breaks', () => {
  const cv = createSampleCv();
  const data = createSamplePortfolioData();
  const [hero] = buildLockedPortfolioPatterns(cv, data);
  const markup = serializePatternToGutenbergHtml(hero);

  assert.match(markup, /^<!-- wp:group /);
  assert.match(markup, /"templateLock":"contentOnly"/);
  assert.match(markup, /"lock":\{"move":true,"remove":true\}/);
  assert.match(markup, /<!-- \/wp:group -->$/);
  assert.equal(markup.includes('<script>'), false);
  assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const fullMarkup = serializePortfolioToGutenbergHtml(cv, data);
  assert.equal((fullMarkup.match(/<!-- wp:group /g) || []).length >= 6, true);
});

test('blocks dangerous URL schemes when serializing image/button URLs', () => {
  assert.equal(safeGutenbergUrl('javascript:alert(1)'), '#');
  assert.equal(safeGutenbergUrl('https://example.com/ok.png'), 'https://example.com/ok.png');
  assert.equal(safeGutenbergUrl('mailto:amina@exemple.com'), 'mailto:amina@exemple.com');
  assert.equal(safeGutenbergUrl('#projets'), '#projets');
});

test('generates valid WordPress theme.json v3 with locked layout controls', () => {
  const themeJson = buildThemeJsonForPortfolioTheme('designer-amber');
  assert.equal(themeJson.version, 3);
  assert.equal(themeJson.settings.appearanceTools, false);
  assert.equal(themeJson.settings.color.custom, false);
  assert.equal(themeJson.settings.typography.customFontSize, false);
  assert.equal(themeJson.settings.blocks['core/group'].layout && (themeJson.settings.blocks['core/group'].layout as { allowEditing: boolean }).allowEditing, false);
  assert.equal(themeJson.templateParts.length, 2);
});

test('serializes all 23 portfolio section types with contentOnly lock and live order', () => {
  const cv = createSampleCv();
  const data = createSamplePortfolioData();
  const allTypes = Object.keys(PORTFOLIO_SECTION_CATALOG) as PortfolioSectionType[];
  assert.equal(allTypes.length, 23);

  const sections = allTypes.map((type, idx) =>
    createPortfolioSection(type, idx, { portfolioData: data, cv })
  );

  for (const sec of sections) {
    const html = serializeSectionToGutenbergHtml(sec, cv, data);
    assert.match(html, /^<!-- wp:group /);
    assert.match(html, /"templateLock":"contentOnly"/);
    assert.match(html, /"lock":\{"move":true,"remove":true\}/);
    assert.match(html, /<!-- \/wp:group -->$/);
  }

  const orderedHtml = serializePortfolioToGutenbergHtml(cv, {
    ...data,
    sections,
  });
  const firstIdx = orderedHtml.indexOf(`id="${sections[0].id}"`);
  const lastIdx = orderedHtml.indexOf(`id="${sections[sections.length - 1].id}"`);
  assert.equal(firstIdx > 0 && lastIdx > firstIdx, true);
});

