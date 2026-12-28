import test from 'node:test';
import assert from 'node:assert/strict';
import { CVDocument, PortfolioData, PortfolioThemeId } from '../types/wemantche';
import {
  buildDefaultPortfolioDataFromCv,
  MAX_PORTFOLIO_PROJECTS,
  normalizePortfolioData,
} from './portfolioHelpers';
import { addSectionToList, moveSectionInList, getDefaultStyleForTheme } from './portfolioSchema';
import {
  applyThemeSwitchToPortfolioData,
  dedupeOnlineCvsByCvId,
  getOrderedRenderableSections,
  getUnifiedContactInfo,
  getUnifiedHeroContent,
  getUnifiedNavItems,
  getUnifiedProjects,
  mapOnlineCvsByCvId,
} from './portfolioUnified';

const THEMES: PortfolioThemeId[] = [
  'agency-yellow',
  'designer-amber',
  'dev-minimal',
  'uiux-sunny',
];

const SAMPLE_CV: CVDocument = {
  id: 'cv-unified-1',
  docTitle: 'CV Complet',
  templateId: 'swiss-pro',
  updatedAt: '2026-12-21T10:00:00Z',
  personal: {
    fullName: 'Nadia Benali',
    title: 'Directrice Produit & Design',
    email: 'nadia@example.com',
    phone: '+33 6 12 34 56 78',
    location: 'Lyon',
    linkedin: 'https://linkedin.com/in/nadia-benali',
    website: 'https://github.com/nadia-benali',
    summary: 'Je conçois des produits digitaux clairs, utiles et mesurables.',
  },
  experiences: [
    {
      id: 'exp-1',
      role: 'Head of Product',
      company: 'Atlas Labs',
      period: '2022 - 2026',
      description: 'Pilotage roadmap produit et design system.',
    },
  ],
  education: [
    { id: 'edu-1', degree: 'Master Innovation', school: 'EM Lyon', year: '2020' },
  ],
  skills: [
    { id: 'sk-1', name: 'Stratégie produit', level: 5 },
    { id: 'sk-2', name: 'Figma', level: 5 },
    { id: 'sk-3', name: 'React', level: 4 },
  ],
  languages: [
    { id: 'lg-1', name: 'Français', level: 'Natif' },
    { id: 'lg-2', name: 'Anglais', level: 'Bilingue' },
  ],
  certifications: [],
  projects: [
    {
      id: 'pr-1',
      title: 'Plateforme Santé',
      role: 'Product Lead',
      period: '2025',
      description: 'Parcours patient simplifié.',
    },
  ],
  internships: [],
  volunteering: [],
  publications: [],
  achievements: ['Croissance de +45% de rétention'],
  interests: [],
  references: '',
  sectionOrder: ['profile', 'experiences', 'education', 'skills', 'projects'],
  hiddenSections: [],
};

test('buildDefaultPortfolioDataFromCv produces identical base copy and section order across all 4 portfolio themes', () => {
  const built = THEMES.map((theme) => buildDefaultPortfolioDataFromCv(SAMPLE_CV, theme));
  const baseline = built[0];

  for (let i = 1; i < built.length; i++) {
    const current = built[i];
    assert.equal(current.headline, baseline.headline);
    assert.equal(current.subheadline, baseline.subheadline);
    assert.equal(current.badgeLabel, baseline.badgeLabel);
    assert.equal(current.availabilityText, baseline.availabilityText);
    assert.equal(current.quoteText, baseline.quoteText);
    assert.equal(current.ctaPrimaryLabel, baseline.ctaPrimaryLabel);
    assert.equal(current.ctaSecondaryLabel, baseline.ctaSecondaryLabel);
    assert.deepEqual(current.valuesTicker, baseline.valuesTicker);
    assert.deepEqual(current.stats, baseline.stats);
    assert.deepEqual(
      (current.services || []).map((s) => s.title),
      (baseline.services || []).map((s) => s.title)
    );
    assert.deepEqual(
      (current.sections || []).map((s) => ({ type: s.type, enabled: s.enabled, order: s.order })),
      (baseline.sections || []).map((s) => ({ type: s.type, enabled: s.enabled, order: s.order }))
    );
  }
});

test('getOrderedRenderableSections preserves custom interleaved order, respects enabled flag, and keeps identical nav items', () => {
  const data = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'agency-yellow');
  const { next: withFaq, added: faq } = addSectionToList(data.sections || [], 'faq', data, SAMPLE_CV);
  let reordered = withFaq;
  for (let i = 0; i < 8; i += 1) {
    reordered = moveSectionInList(reordered, faq.id, 'up');
  }
  // Disable stats
  reordered = reordered.map((s) => (s.type === 'stats' ? { ...s, enabled: false } : s));

  const docWithData: CVDocument = {
    ...SAMPLE_CV,
    portfolioData: { ...data, sections: reordered },
  };

  const renderedPerTheme = THEMES.map((theme) => {
    const normalized = normalizePortfolioData(docWithData, theme);
    return {
      theme,
      sections: getOrderedRenderableSections(normalized).map((s) => ({
        id: s.id,
        type: s.type,
        title: s.title,
      })),
      nav: getUnifiedNavItems(getOrderedRenderableSections(normalized)),
      hero: getUnifiedHeroContent(docWithData, normalized),
    };
  });

  const base = renderedPerTheme[0];
  assert.equal(base.sections.some((s) => s.type === 'stats'), false);
  assert.equal(base.sections.some((s) => s.id === faq.id), true);
  // FAQ must not be pushed to the very end
  const faqIndex = base.sections.findIndex((s) => s.id === faq.id);
  assert.ok(faqIndex < base.sections.length - 1);

  for (let i = 1; i < renderedPerTheme.length; i++) {
    assert.deepEqual(renderedPerTheme[i].sections, base.sections);
    assert.deepEqual(renderedPerTheme[i].nav, base.nav);
    assert.equal(renderedPerTheme[i].hero.headline, base.hero.headline);
    assert.equal(renderedPerTheme[i].hero.ctaPrimaryLabel, base.hero.ctaPrimaryLabel);
    assert.equal(renderedPerTheme[i].hero.ctaSecondaryLabel, base.hero.ctaSecondaryLabel);
  }
});

test('getUnifiedContactInfo keeps all social links including website even when github is set and gates email/phone by showContact', () => {
  const data = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'dev-minimal');
  data.socialLinks = {
    linkedin: 'https://linkedin.com/in/nadia-benali',
    github: 'https://github.com/nadia-benali',
    behance: 'https://behance.net/nadia-benali',
    website: 'https://nadiabenali.fr',
  };

  const visible = getUnifiedContactInfo(SAMPLE_CV, data, true);
  assert.equal(visible.email, 'nadia@example.com');
  assert.equal(visible.phone, '+33 6 12 34 56 78');
  assert.equal(visible.location, 'Lyon');
  assert.equal(visible.linkedinUrl, 'https://linkedin.com/in/nadia-benali');
  assert.equal(visible.githubUrl, 'https://github.com/nadia-benali');
  assert.equal(visible.behanceUrl, 'https://behance.net/nadia-benali');
  assert.equal(visible.websiteUrl, 'https://nadiabenali.fr/');

  const hidden = getUnifiedContactInfo(SAMPLE_CV, data, false);
  assert.equal(hidden.email, '');
  assert.equal(hidden.phone, '');
  assert.equal(hidden.websiteUrl, 'https://nadiabenali.fr/');
});

test('switching themes changes only themeId and default style while preserving all content and sections', () => {
  const original = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'agency-yellow');
  original.headline = 'Mon titre personnalisé';
  original.quoteText = 'Ma citation unique.';
  const switched = applyThemeSwitchToPortfolioData(original, 'designer-amber');

  assert.equal(switched.themeId, 'designer-amber');
  assert.deepEqual(switched.style, getDefaultStyleForTheme('designer-amber'));
  assert.equal(switched.headline, 'Mon titre personnalisé');
  assert.equal(switched.quoteText, 'Ma citation unique.');
  assert.deepEqual(switched.sections, original.sections);
  assert.deepEqual(switched.socialLinks, original.socialLinks);
  assert.deepEqual(switched.galleryImages, original.galleryImages);
});

test('dedupeOnlineCvsByCvId enforces strict 1 CV = 1 online CV keeping the newest record', () => {
  const rows = [
    { id: 'old-a', cvId: 'cv-1', slug: 'old-slug', updatedAt: '2026-12-01T10:00:00Z' },
    { id: 'new-a', cvId: 'cv-1', slug: 'new-slug', updatedAt: '2026-12-20T10:00:00Z' },
    { id: 'only-b', cvId: 'cv-2', slug: 'cv-2-slug', updatedAt: '2026-12-10T10:00:00Z' },
  ];

  const deduped = dedupeOnlineCvsByCvId(rows);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].id, 'new-a');
  assert.equal(deduped[1].id, 'only-b');

  const mapped = mapOnlineCvsByCvId(rows);
  assert.equal(mapped.get('cv-1')?.slug, 'new-slug');
  assert.equal(mapped.get('cv-2')?.slug, 'cv-2-slug');
});

test('getUnifiedProjects caps Online CV projects at 6 and preserves direct imageUrl and metadata', () => {
  const data = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'agency-yellow');
  const eightItems = Array.from({ length: 8 }, (_, idx) => ({
    id: `custom-${idx + 1}`,
    title: `Projet Custom ${idx + 1}`,
    description: `Description ${idx + 1}`,
    role: 'Lead',
    period: '2026',
    category: 'Web',
    linkUrl: `https://example.com/${idx + 1}`,
    imageUrl: `https://example.com/img-${idx + 1}.jpg`,
    tags: ['React', 'TypeScript'],
  }));

  data.sections = (data.sections || []).map((s) =>
    s.type === 'projects' ? { ...s, data: { ...s.data, managed: true, items: eightItems } } : s
  );
  data.projectMeta = {
    ...data.projectMeta,
    'custom-1': {
      projectId: 'custom-1',
      category: 'SaaS',
      title: 'Titre Enrichi',
      imageUrl: 'https://example.com/cover-1.webp',
      linkUrl: 'https://demo.example.com',
      tags: ['Node', 'PostgreSQL'],
    },
  };

  const docWithProjects: CVDocument = { ...SAMPLE_CV, portfolioData: data };
  const normalized = normalizePortfolioData(docWithProjects, 'designer-amber');
  const resolved = getUnifiedProjects(normalized, docWithProjects);

  assert.equal(MAX_PORTFOLIO_PROJECTS, 6);
  assert.equal(resolved.length, 6);
  assert.equal(resolved[0].title, 'Titre Enrichi');
  assert.equal(resolved[0].category, 'SaaS');
  assert.equal(resolved[0].imageUrl, 'https://example.com/cover-1.webp');
  assert.equal(resolved[0].linkUrl, 'https://demo.example.com');
  assert.deepEqual(resolved[0].tags, ['Node', 'PostgreSQL']);
  assert.equal(resolved[5].id, 'custom-6');
});

test('getUnifiedProjects respects empty managed project list without resurrecting CV source projects', () => {
  const data = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'dev-minimal');
  data.sections = (data.sections || []).map((s) =>
    s.type === 'projects' ? { ...s, data: { ...s.data, managed: true, items: [] } } : s
  );

  const resolved = getUnifiedProjects(data, SAMPLE_CV);
  assert.equal(resolved.length, 0);
});

test('normalizePortfolioData preserves global motion settings and custom style overrides across all 5 templates', () => {
  const ALL_FIVE: PortfolioThemeId[] = [
    'agency-yellow',
    'designer-amber',
    'dev-minimal',
    'uiux-sunny',
    'classic-a4',
    'agency-yellow',
  ];

  const base = buildDefaultPortfolioDataFromCv(SAMPLE_CV, 'agency-yellow');
  const { next: withCustom } = addSectionToList(base.sections || [], 'custom', base, SAMPLE_CV);
  const sectionsWithBlocks = withCustom.map((sec) =>
    sec.type === 'custom'
      ? {
          ...sec,
          title: 'Manifeste Produit',
          animation: { entrance: 'blur-in' as const, hover: 'lift' as const, durationMs: 600 },
          visualStyle: { background: 'surface' as const, accentColor: '#E11D48', alignment: 'center' as const },
          data: {
            body: 'Texte unique à conserver.',
            blocks: [
              { id: 'blk-1', kind: 'text' as const, title: 'Bloc', body: 'Détail bloc libre' },
              { id: 'blk-2', kind: 'image' as const, imageUrl: 'https://example.com/bloc.webp', imageAlt: 'Aperçu' },
            ],
          },
        }
      : sec
  );

  const fullPortfolio: PortfolioData = {
    ...base,
    availabilityText: 'Disponible immédiatement',
    headline: 'Mon titre unique',
    subheadline: 'Mon sous-titre complet et détaillé.',
    badgeLabel: 'Directrice Produit',
    quoteText: 'La clarté crée la confiance.',
    ctaPrimaryLabel: 'Explorer mes cas',
    ctaSecondaryLabel: 'Planifier un appel',
    signatureName: 'Nadia B.',
    valuesTicker: ['Rigueur', 'Empathie', 'Impact'],
    galleryImages: [
      { id: 'img-hero', label: 'Portrait', url: '/uploads/portfolio/hero.webp', storage: 'upload' as const, slot: 'hero' as const },
      { id: 'img-about', label: 'Atelier', url: 'https://example.com/about.png', storage: 'upload' as const, slot: 'about' as const },
      { id: 'img-proj', label: 'Mockup', url: 'https://example.com/proj.jpg', storage: 'upload' as const, slot: 'project' as const },
    ],
    projectMeta: {
      'pr-1': {
        projectId: 'pr-1',
        category: 'Produit',
        title: 'Plateforme Santé v2',
        description: 'Description enrichie.',
        role: 'Lead',
        period: '2026',
        linkUrl: 'https://sante.example.com',
        imageId: 'img-proj',
        imageUrl: 'https://example.com/cover.webp',
        tags: ['Figma', 'React'],
      },
    },
    experts: [{ id: 'ex-1', name: 'Marc D.', role: 'CTO', bio: 'Mentor technique', imageId: 'img-about' }],
    testimonials: [{ id: 'ts-1', author: 'Sarah K.', role: 'CEO', company: 'Helios', quote: 'Travail remarquable.', rating: 5 }],
    socialLinks: {
      linkedin: 'https://linkedin.com/in/nadia',
      github: 'https://github.com/nadia',
      behance: 'https://behance.net/nadia',
      website: 'https://nadia.example.com',
    },
    favicon: { mode: 'preset' as const, presetId: 'briefcase-cobalt' },
    navbar: {
      enabled: true,
      style: 'floating-dock' as const,
      brandLabel: 'Nadia.',
      showBrand: true,
      showContactButton: true,
      contactLabel: 'Discutons',
      surface: 'glass' as const,
      radius: 'pill' as const,
      showScrollSpy: true,
      items: [{ sectionId: sectionsWithBlocks[0].id, label: 'Intro' }],
      customLinks: [{ id: 'lnk-1', label: 'Blog', href: 'https://nadia.example.com/blog', openInNewTab: true }],
    },
    footer: {
      eyebrow: 'Travaillons ensemble',
      heading: 'Prêt à collaborer ?',
      subtitle: 'Réponse sous 24h.',
      copyrightText: '© 2026 Nadia Benali',
      showForm: true,
      formSubmitLabel: 'Envoyer',
    },
    motion: {
      preset: 'cinematic' as const,
      defaultEntrance: 'flip-up' as const,
      defaultHover: 'shine' as const,
      scrollProgressBar: true,
      ambientBackground: 'glow-orbs' as const,
      smoothScroll: true,
    },
    style: {
      paletteId: 'emeraude',
      accentColor: '#E11D48',
      colorMode: 'dark' as const,
      fontPairing: 'bold-display' as const,
      radius: 'sharp' as const,
      density: 'airy' as const,
      gridColumns: 2 as const,
      projectLayout: 'bento' as const,
    },
    sections: sectionsWithBlocks,
  };

  let current = fullPortfolio;
  for (const nextTheme of ALL_FIVE) {
    const switched = applyThemeSwitchToPortfolioData(current, nextTheme);
    const doc = { ...SAMPLE_CV, portfolioTheme: nextTheme, portfolioData: switched };
    const normalized = normalizePortfolioData(doc, nextTheme);

    assert.equal(normalized.schemaVersion, 2);
    assert.equal(normalized.themeId, nextTheme);
    assert.equal(normalized.headline, fullPortfolio.headline);
    assert.equal(normalized.subheadline, fullPortfolio.subheadline);
    assert.equal(normalized.badgeLabel, fullPortfolio.badgeLabel);
    assert.equal(normalized.availabilityText, fullPortfolio.availabilityText);
    assert.equal(normalized.quoteText, fullPortfolio.quoteText);
    assert.equal(normalized.ctaPrimaryLabel, fullPortfolio.ctaPrimaryLabel);
    assert.equal(normalized.ctaSecondaryLabel, fullPortfolio.ctaSecondaryLabel);
    assert.equal(normalized.signatureName, fullPortfolio.signatureName);
    assert.deepEqual(normalized.valuesTicker, fullPortfolio.valuesTicker);
    assert.deepEqual(normalized.galleryImages, fullPortfolio.galleryImages);
    assert.deepEqual(normalized.projectMeta['pr-1'], fullPortfolio.projectMeta['pr-1']);
    assert.deepEqual(normalized.experts, fullPortfolio.experts);
    assert.deepEqual(normalized.testimonials, fullPortfolio.testimonials);
    assert.deepEqual(normalized.socialLinks, fullPortfolio.socialLinks);
    assert.deepEqual(normalized.favicon, fullPortfolio.favicon);
    assert.deepEqual(normalized.footer, fullPortfolio.footer);
    assert.deepEqual(normalized.motion, fullPortfolio.motion);
    assert.equal(normalized.navbar?.brandLabel, 'Nadia.');
    assert.equal(normalized.navbar?.style, 'floating-dock');
    assert.equal(normalized.style?.accentColor, '#E11D48');
    assert.equal(normalized.style?.paletteId, 'emeraude');
    assert.equal(normalized.style?.fontPairing, 'bold-display');
    assert.equal(normalized.style?.density, 'airy');
    assert.equal(normalized.style?.gridColumns, 2);
    assert.equal(normalized.style?.projectLayout, 'bento');
    assert.equal(normalized.sections?.length, fullPortfolio.sections?.length);
    const customSec = normalized.sections?.find((s) => s.type === 'custom');
    assert.equal(customSec?.title, 'Manifeste Produit');
    assert.equal((customSec?.data?.blocks as unknown[])?.length, 2);
    assert.deepEqual(customSec?.animation, sectionsWithBlocks.find((s) => s.type === 'custom')?.animation);
    assert.deepEqual(customSec?.visualStyle, sectionsWithBlocks.find((s) => s.type === 'custom')?.visualStyle);

    current = normalized;
  }
});

