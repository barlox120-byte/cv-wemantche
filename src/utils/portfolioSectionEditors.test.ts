import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildManagedItemsPatch,
  getEffectiveAboutContent,
  getEffectiveMarqueeWords,
  getEffectiveSectionItems,
  moveItemInArray,
  parseMultilineList,
} from './portfolioSectionEditors';
import { getSectionItemsArray } from './portfolioUnified';
import { computeOnlineCvFingerprint } from './onlineCvUx';
import type { CVDocument, PortfolioData, PortfolioSection } from '../types/wemantche';

function makeCv(): CVDocument {
  return {
    id: 'cv-test',
    docTitle: 'CV Test',
    templateId: 'modern-blue',
    updatedAt: '2026-12-26T00:00:00.000Z',
    personal: {
      fullName: 'Amina Koné',
      title: 'Designer Produit',
      email: 'amina@example.com',
      phone: '+22901020304',
      location: 'Cotonou',
      summary: 'Designer produit orientée impact.',
    },
    experiences: [
      {
        id: 'exp-1',
        role: 'Lead Designer',
        company: 'Studio K',
        location: 'Cotonou',
        period: '2023 - 2026',
        description: 'Conception de produits SaaS.',
      },
    ],
    education: [
      {
        id: 'edu-1',
        degree: 'Master Design',
        school: 'École Supérieure',
        year: '2020 - 2022',
        details: 'Interaction & produit',
      },
    ],
    skills: [
      { id: 'sk-1', name: 'Figma', level: 5 },
      { id: 'sk-2', name: 'Design System', level: 4 },
    ],
    languages: [],
    projects: [],
    achievements: ['Refonte complète avec +40% de rétention'],
  } as unknown as CVDocument;
}

function makePortfolioData(): PortfolioData {
  return {
    themeId: 'agency-yellow',
    headline: 'Amina Koné',
    subheadline: 'Je conçois des interfaces simples.',
    badgeLabel: '',
    availabilityText: '',
    signatureName: 'Amina Koné',
    quoteText: '',
    ctaPrimaryLabel: 'Voir mes projets',
    ctaSecondaryLabel: 'Me contacter',
    valuesTicker: ['Clarté', 'Impact'],
    socialLinks: {},
    galleryImages: [
      { id: 'img-1', label: 'Prototype mobile', url: 'https://example.com/1.png', storage: 'upload' },
    ],
    stats: [{ id: 'st-1', value: '6 ans', label: 'Expérience' }],
    services: [{ id: 'srv-1', title: 'UI/UX', description: 'Maquettes', tags: [], icon: 'layout' }],
    experts: [],
    testimonials: [],
    projectMeta: {},
    sections: [],
  } as unknown as PortfolioData;
}

function makeSection(overrides: Partial<PortfolioSection>): PortfolioSection {
  return {
    id: 'sec-test',
    type: 'custom',
    title: 'Section',
    subtitle: '',
    enabled: true,
    order: 0,
    layout: 'cards',
    data: {},
    ...overrides,
  };
}

test('getEffectiveSectionItems seeds experience, skills, education, gallery, team, and testimonials from CV/portfolio when unmanaged', () => {
  const cv = makeCv();
  const data = makePortfolioData();

  const expItems = getEffectiveSectionItems(makeSection({ type: 'experience' }), cv, data);
  assert.equal(expItems.length, 1);
  assert.equal(expItems[0]?.role, 'Lead Designer');

  const skillItems = getEffectiveSectionItems(makeSection({ type: 'skills' }), cv, data);
  assert.equal(skillItems.length, 2);

  const eduItems = getEffectiveSectionItems(makeSection({ type: 'education' }), cv, data);
  assert.equal(eduItems.length, 1);
  assert.equal(eduItems[0]?.school, 'École Supérieure');

  const galItems = getEffectiveSectionItems(makeSection({ type: 'gallery' }), cv, data);
  assert.equal(galItems.length, 1);
  assert.equal(galItems[0]?.imageUrl, 'https://example.com/1.png');

  const teamItems = getEffectiveSectionItems(makeSection({ type: 'team' }), cv, data);
  assert.equal(teamItems.length, 1);
  assert.equal(teamItems[0]?.name, 'Studio K');

  const tmItems = getEffectiveSectionItems(makeSection({ type: 'testimonials' }), cv, data);
  assert.equal(tmItems.length, 1);
  assert.match(String(tmItems[0]?.quote || ''), /40%/);
});

test('getEffectiveSectionItems and getSectionItemsArray respect managed empty array so deletions stick', () => {
  const cv = makeCv();
  const data = makePortfolioData();

  const clearedExp = makeSection({
    type: 'experience',
    data: buildManagedItemsPatch([]),
  });
  assert.deepEqual(getEffectiveSectionItems(clearedExp, cv, data), []);
  assert.deepEqual(getSectionItemsArray(clearedExp, cv.experiences), []);

  const unmanagedExp = makeSection({ type: 'experience', data: { items: [] } });
  assert.equal(getSectionItemsArray(unmanagedExp, cv.experiences).length, 1);
});

test('getEffectiveAboutContent reflects fallback summary and skills unless managed', () => {
  const cv = makeCv();
  const data = makePortfolioData();

  const unmanaged = getEffectiveAboutContent(makeSection({ type: 'about', data: {} }), cv, data);
  assert.equal(unmanaged.body, 'Je conçois des interfaces simples.');
  assert.deepEqual(unmanaged.bullets, ['Figma', 'Design System']);

  const managedEmpty = getEffectiveAboutContent(
    makeSection({ type: 'about', data: { managed: true, body: '', bullets: [] } }),
    cv,
    data
  );
  assert.equal(managedEmpty.body, '');
  assert.deepEqual(managedEmpty.bullets, []);
});

test('getEffectiveMarqueeWords prefers badges, then items, then valuesTicker, and respects managed empty', () => {
  const data = makePortfolioData();

  assert.deepEqual(getEffectiveMarqueeWords(makeSection({ type: 'marquee', data: {} }), data), [
    'Clarté',
    'Impact',
  ]);
  assert.deepEqual(
    getEffectiveMarqueeWords(makeSection({ type: 'marquee', data: { badges: ['A', 'B'] } }), data),
    ['A', 'B']
  );
  assert.deepEqual(
    getEffectiveMarqueeWords(
      makeSection({ type: 'marquee', data: { managed: true, badges: [] } }),
      data
    ),
    []
  );
});

test('moveItemInArray and parseMultilineList handle edge cases cleanly', () => {
  assert.deepEqual(moveItemInArray(['a', 'b', 'c'], 0, 'up'), ['a', 'b', 'c']);
  assert.deepEqual(moveItemInArray(['a', 'b', 'c'], 0, 'down'), ['b', 'a', 'c']);
  assert.deepEqual(moveItemInArray(['a', 'b', 'c'], 2, 'up'), ['a', 'c', 'b']);
  assert.deepEqual(moveItemInArray(['a', 'b', 'c'], 2, 'down'), ['a', 'b', 'c']);
  assert.deepEqual(parseMultilineList('  Un \n\n  Deux\n  Trois  '), ['Un', 'Deux', 'Trois']);
});

test('computeOnlineCvFingerprint detects edits to hero identity and section content data', () => {
  const data = makePortfolioData();
  data.sections = [makeSection({ id: 'vid-1', type: 'video', data: { videoUrl: '' } })];
  const base = {
    cvId: 'cv-test',
    themeId: 'agency-yellow' as const,
    slug: 'amina-kone',
    isPublic: true,
    showContact: true,
    allowPdfDownload: true,
    headline: 'Amina Koné',
    subheadline: 'Bio',
    portfolioData: data,
    personalFullName: 'Amina Koné',
    personalTitle: 'Designer',
    personalSummary: 'Résumé',
  };
  const fp1 = computeOnlineCvFingerprint(base);
  const fpName = computeOnlineCvFingerprint({ ...base, personalFullName: 'Amina Diallo' });
  const fpTitle = computeOnlineCvFingerprint({ ...base, personalTitle: 'Lead Designer' });
  const fpVideo = computeOnlineCvFingerprint({
    ...base,
    portfolioData: {
      ...data,
      sections: [makeSection({ id: 'vid-1', type: 'video', data: { videoUrl: 'https://youtu.be/abc' } })],
    },
  });

  assert.notEqual(fp1, fpName);
  assert.notEqual(fp1, fpTitle);
  assert.notEqual(fp1, fpVideo);
});
