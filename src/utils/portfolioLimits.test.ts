import test from 'node:test';
import assert from 'node:assert/strict';
import { CVDocument, PortfolioData, PortfolioSection } from '../types/wemantche';
import {
  MAX_GALLERY_BLOCK_IMAGES,
  MAX_PORTFOLIO_EXPERTS,
  MAX_PORTFOLIO_IMAGES,
  MAX_PORTFOLIO_PROJECTS,
  MAX_PORTFOLIO_SECTIONS,
  MAX_PORTFOLIO_SERVICES,
  MAX_PORTFOLIO_STATS,
  MAX_PORTFOLIO_TESTIMONIALS,
  MAX_PORTFOLIO_TEXT_LENGTH,
  MAX_SECTION_BLOCKS,
  MAX_SECTION_ITEMS,
} from './portfolioLimits';
import { buildDefaultPortfolioDataFromCv, normalizePortfolioData } from './portfolioHelpers';
import { getUnifiedProjects } from './portfolioUnified';
import { parseImportedPortfolioJson, syncLegacyFromSections } from './portfolioSchema';
import { serializeSectionToGutenbergHtml } from './gutenbergBlocks';

function makeCv(): CVDocument {
  return {
    id: 'cv-limits-1',
    docTitle: 'CV Capacité 100+',
    templateId: 'swiss-modern',
    updatedAt: '2026-12-26T00:00:00.000Z',
    personal: {
      fullName: 'Lucas Martin',
      title: 'Architecte Logiciel',
      email: 'lucas@exemple.com',
      phone: '',
      location: 'Lyon',
      summary: 'Résumé test.',
    },
    experiences: [],
    education: [],
    skills: [],
    languages: [],
    certifications: [],
    projects: [],
    internships: [],
    volunteering: [],
    publications: [],
    achievements: [],
    interests: [],
    references: '',
    sectionOrder: ['profile'],
    hiddenSections: [],
    portfolioTheme: 'agency-yellow',
  };
}

test('portfolio limits enforce 6 projects and 8 images max while keeping 100+ capacity elsewhere and 20 000-char text', () => {
  assert.equal(MAX_PORTFOLIO_IMAGES, 8);
  assert.equal(MAX_PORTFOLIO_PROJECTS, 6);
  assert.ok(MAX_PORTFOLIO_STATS >= 100);
  assert.ok(MAX_PORTFOLIO_SERVICES >= 100);
  assert.ok(MAX_PORTFOLIO_EXPERTS >= 100);
  assert.ok(MAX_PORTFOLIO_TESTIMONIALS >= 100);
  assert.ok(MAX_PORTFOLIO_SECTIONS >= 100);
  assert.ok(MAX_SECTION_BLOCKS >= 100);
  assert.ok(MAX_SECTION_ITEMS >= 100);
  assert.equal(MAX_GALLERY_BLOCK_IMAGES, 8);
  assert.ok(MAX_PORTFOLIO_TEXT_LENGTH >= 20000);
});

test('105+ images, projects, stats, services, experts, testimonials survive normalize & sync without truncation', () => {
  const cv = makeCv();
  const base = buildDefaultPortfolioDataFromCv(cv, 'agency-yellow');
  const count = 105;

  const galleryImages = Array.from({ length: count }, (_, i) => ({
    id: `img-${i}`,
    label: `Visuel ${i}`,
    url: `https://example.com/img-${i}.jpg`,
    storage: 'upload' as const,
    slot: i === 0 ? ('hero' as const) : ('unassigned' as const),
  }));

  const stats = Array.from({ length: count }, (_, i) => ({
    id: `st-${i}`,
    value: `${i}+`,
    label: `Métrique ${i}`,
  }));

  const services = Array.from({ length: count }, (_, i) => ({
    id: `sv-${i}`,
    title: `Service ${i}`,
    description: `Description détaillée du service ${i}`,
    tags: ['Web'],
    icon: 'layout' as const,
  }));

  const experts = Array.from({ length: count }, (_, i) => ({
    id: `ex-${i}`,
    name: `Expert ${i}`,
    role: `Rôle ${i}`,
    bio: `Biographie ${i}`,
  }));

  const testimonials = Array.from({ length: count }, (_, i) => ({
    id: `tm-${i}`,
    quote: `Témoignage complet ${i}`,
    author: `Client ${i}`,
    role: `Directeur ${i}`,
    company: `Entreprise ${i}`,
    rating: 5,
  }));

  const projectItems = Array.from({ length: count }, (_, i) => ({
    id: `pr-${i}`,
    title: `Projet ${i}`,
    category: 'Web',
    role: 'Lead',
    description: `Description complète du projet ${i}`,
  }));

  const sections: PortfolioSection[] = [
    {
      id: 'sec-stats',
      type: 'stats',
      title: 'Chiffres',
      enabled: true,
      order: 0,
      data: {
        items: stats.map((s) => ({ id: s.id, title: s.label, value: s.value })),
      },
    },
    {
      id: 'sec-services',
      type: 'services',
      title: 'Services',
      enabled: true,
      order: 1,
      data: {
        items: services.map((s) => ({ id: s.id, title: s.title, description: s.description })),
      },
    },
    {
      id: 'sec-team',
      type: 'team',
      title: 'Équipe',
      enabled: true,
      order: 2,
      data: {
        items: experts.map((e) => ({ id: e.id, title: e.name, subtitle: e.role })),
      },
    },
    {
      id: 'sec-testimonials',
      type: 'testimonials',
      title: 'Avis',
      enabled: true,
      order: 3,
      data: {
        items: testimonials.map((t) => ({
          id: t.id,
          description: t.quote,
          title: t.author,
          subtitle: t.role,
        })),
      },
    },
    {
      id: 'sec-projects',
      type: 'projects',
      title: 'Projets',
      enabled: true,
      order: 4,
      data: {
        managed: true,
        items: projectItems,
      },
    },
  ];

  const raw: PortfolioData = {
    ...base,
    galleryImages,
    stats,
    services,
    experts,
    testimonials,
    sections,
  };

  const docWithData: CVDocument = { ...cv, portfolioData: raw };
  const normalized = normalizePortfolioData(docWithData, 'agency-yellow');

  assert.equal(normalized.galleryImages.length, MAX_PORTFOLIO_IMAGES);
  assert.equal(normalized.stats.length, count);
  assert.equal(normalized.services.length, count);
  assert.equal(normalized.experts.length, count);
  assert.equal(normalized.testimonials.length, count);
  assert.equal(getUnifiedProjects(normalized, docWithData).length, MAX_PORTFOLIO_PROJECTS);

  const synced = syncLegacyFromSections(normalized, sections);
  assert.equal(synced.stats.length, count);
  assert.equal(synced.services.length, count);
  assert.equal(synced.experts.length, count);
  assert.equal(synced.testimonials.length, count);
});

test('parseImportedPortfolioJson caps gallery images at 8 and preserves long 15 000-char text', () => {
  const cv = makeCv();
  const longText = 'A'.repeat(15000);
  const payload = JSON.stringify({
    headline: 'Mon portfolio complet',
    subheadline: longText,
    galleryImages: Array.from({ length: 12 }, (_, i) => ({
      id: `imp-${i}`,
      label: `Image ${i}`,
      url: `https://example.com/${i}.png`,
      storage: 'upload',
      slot: 'unassigned',
    })),
    sections: [
      {
        id: 'custom-1',
        type: 'custom',
        title: 'Manifeste',
        enabled: true,
        order: 0,
        data: { body: longText },
      },
    ],
  });

  const parsed = parseImportedPortfolioJson(payload, cv);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.galleryImages.length, 8);
  assert.equal(String(parsed.data.sections?.[0].data?.body || '').length, 15000);
});

test('serializeSectionToGutenbergHtml serializes free blocks including gallery safely', () => {
  const cv = makeCv();
  const data = buildDefaultPortfolioDataFromCv(cv, 'agency-yellow');
  const section: PortfolioSection = {
    id: 'sec-free-gallery',
    type: 'custom',
    title: 'Étude complète',
    enabled: true,
    order: 0,
    data: {
      body: 'Introduction détaillée.',
      blocks: [
        {
          id: 'b-text',
          kind: 'text',
          text: 'Paragraphe avec <script>alert(1)</script> échappé.',
        },
        {
          id: 'b-gallery',
          kind: 'gallery',
          columns: 3,
          images: [
            { id: 'g1', url: 'https://example.com/one.jpg', caption: 'Photo 1' },
            { id: 'g2', url: 'javascript:alert(2)', caption: 'Malicious' },
          ],
        },
      ],
    },
  };

  const html = serializeSectionToGutenbergHtml(section, cv, data);
  assert.ok(html.includes('<!-- wp:gallery'), 'should emit wp:gallery comment');
  assert.ok(html.includes('https://example.com/one.jpg'), 'should keep safe image URL');
  assert.ok(!html.includes('javascript:alert(2)'), 'should drop unsafe javascript URL');
  assert.ok(!html.includes('<script>'), 'should escape raw script tags');
});
