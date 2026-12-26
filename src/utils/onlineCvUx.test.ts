import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOnlineCvShareLinks,
  computeOnlineCvFingerprint,
  computeOnlineCvReadiness,
  isShortDisplayUrl,
  resolveBlockEditorTarget,
  sanitizeOnlineCvSlug,
  validateOnlineCvSlug,
} from './onlineCvUx';
import type { CVDocument, OnlineCVRecord, PortfolioData, PortfolioSection } from '../types/wemantche';

function makeMinimalCv(): CVDocument {
  return {
    id: 'cv-1',
    docTitle: 'Mon CV',
    templateId: 'modern-blue',
    updatedAt: '2026-12-26T00:00:00.000Z',
    personal: {
      fullName: 'Amina Koné',
      title: 'Product Designer',
      email: 'amina@example.com',
      phone: '+22901020304',
      location: 'Cotonou',
      summary: 'Designer produit orientée impact.',
    },
    experiences: [],
    education: [],
    skills: [],
    languages: [],
    projects: [],
    achievements: [],
  } as unknown as CVDocument;
}

function makeSection(id: string, type: PortfolioSection['type'], enabled = true): PortfolioSection {
  return {
    id,
    type,
    title: type,
    enabled,
    order: 0,
    data: {},
  };
}

test('sanitizeOnlineCvSlug removes accents, punctuation and caps length', () => {
  assert.equal(sanitizeOnlineCvSlug('  Élodie & Marc (Pro)! '), 'elodie-marc-pro');
  assert.equal(sanitizeOnlineCvSlug('a'.repeat(90)).length, 60);
});

test('validateOnlineCvSlug catches empty, too short, and valid slugs', () => {
  const empty = validateOnlineCvSlug('');
  assert.equal(empty.ok, false);
  assert.ok(empty.errorMessage);

  const short = validateOnlineCvSlug('ab');
  assert.equal(short.ok, false);
  assert.equal(short.cleanSlug, 'ab');
  assert.match(short.errorMessage || '', /3 caractères/);

  const valid = validateOnlineCvSlug('Amina Koné');
  assert.equal(valid.ok, true);
  assert.equal(valid.cleanSlug, 'amina-kone');
  assert.equal(valid.errorMessage, null);
});

test('resolveBlockEditorTarget routes data-heavy sections directly to their editor tab', () => {
  assert.deepEqual(resolveBlockEditorTarget('projects'), { mode: 'content', coreTab: 'projects' });
  assert.deepEqual(resolveBlockEditorTarget('services'), { mode: 'content', coreTab: 'services' });
  assert.deepEqual(resolveBlockEditorTarget('stats'), { mode: 'content', coreTab: 'stats' });
  assert.deepEqual(resolveBlockEditorTarget('team'), { mode: 'content', coreTab: 'social-proof' });
  assert.deepEqual(resolveBlockEditorTarget('testimonials'), { mode: 'content', coreTab: 'social-proof' });
  assert.deepEqual(resolveBlockEditorTarget('about'), { mode: 'section' });
  assert.deepEqual(resolveBlockEditorTarget('faq'), { mode: 'section' });
  assert.deepEqual(resolveBlockEditorTarget(null), { mode: 'section' });
});

test('computeOnlineCvFingerprint detects edits across slug, visibility, and content', () => {
  const base = {
    cvId: 'cv-1',
    themeId: 'agency-yellow' as const,
    slug: 'amina-kone',
    isPublic: true,
    showContact: true,
    allowPdfDownload: true,
    headline: 'Product Designer',
    subheadline: 'Je conçois des produits clairs.',
    portfolioData: {
      themeId: 'agency-yellow',
      sections: [makeSection('s1', 'about')],
      galleryImages: [],
      stats: [],
      services: [],
      experts: [],
      testimonials: [],
      projectMeta: {},
    } as unknown as PortfolioData,
    personalEmail: 'amina@example.com',
    personalPhone: '',
    personalLocation: 'Cotonou',
  };

  const fp1 = computeOnlineCvFingerprint(base);
  assert.equal(fp1, computeOnlineCvFingerprint({ ...base }));
  assert.notEqual(fp1, computeOnlineCvFingerprint({ ...base, headline: 'Lead Designer' }));
  assert.notEqual(fp1, computeOnlineCvFingerprint({ ...base, slug: 'amina-designer' }));
  assert.notEqual(fp1, computeOnlineCvFingerprint({ ...base, isPublic: false }));
  assert.notEqual(
    fp1,
    computeOnlineCvFingerprint({
      ...base,
      portfolioData: {
        ...base.portfolioData,
        footer: { heading: 'Travaillons ensemble' },
      },
    })
  );
});

test('computeOnlineCvReadiness guides the user to the next single action', () => {
  const cv = makeMinimalCv();
  const data = {
    themeId: 'agency-yellow',
    headline: 'Product Designer',
  } as unknown as PortfolioData;
  const sections = [makeSection('s1', 'projects', true)];

  const draft = computeOnlineCvReadiness({
    cv,
    data,
    sections,
    cleanSlug: 'ab',
    existingRecord: null,
    hasUnsavedChanges: false,
  });
  assert.equal(draft.nextActionTarget, 'lien');
  assert.equal(draft.percent, 60);

  const readyToPublish = computeOnlineCvReadiness({
    cv,
    data,
    sections,
    cleanSlug: 'amina-kone',
    existingRecord: null,
    hasUnsavedChanges: true,
  });
  assert.equal(readyToPublish.nextActionTarget, 'publish');
  assert.equal(readyToPublish.percent, 80);

  const live = computeOnlineCvReadiness({
    cv,
    data,
    sections,
    cleanSlug: 'amina-kone',
    existingRecord: { id: 'o1', isPublic: true } as OnlineCVRecord,
    hasUnsavedChanges: false,
  });
  assert.equal(live.nextActionTarget, 'done');
  assert.equal(live.percent, 100);
});

test('buildOnlineCvShareLinks and isShortDisplayUrl generate clean share targets', () => {
  const links = buildOnlineCvShareLinks('https://wemantche.com/?cv=amina-kone', 'Amina Koné');
  assert.ok(links.whatsapp.startsWith('https://wa.me/?text='));
  assert.ok(links.linkedin.startsWith('https://www.linkedin.com/sharing/share-offsite/?url='));
  assert.ok(links.email.startsWith('mailto:?subject='));
  assert.equal(
    isShortDisplayUrl('https://wemantche.com/?cv=amina-kone', 'amina-kone'),
    'wemantche.com/?cv=amina-kone'
  );
});
