import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRevisionViewMeta,
  classifyRevisionSource,
  computeRevisionDiffs,
  formatRelativeRevisionTime,
  getShortRevisionHash,
} from './onlineCvRevisions.ts';
import type { CVDocument, PortfolioRevisionDetailRecord } from '../types/wemantche.ts';

function makeDoc(overrides: Partial<CVDocument> = {}): CVDocument {
  return {
    id: 'cv-1',
    docTitle: 'CV Dev',
    templateId: 'modern',
    accentColor: '#0057B8',
    fontFamily: 'inter',
    fontSizeScale: 1,
    lineHeight: 1.4,
    pageMargin: 16,
    showPhoto: false,
    photoPosition: 'top-right',
    photoSize: 'md',
    language: 'fr',
    personal: {
      fullName: 'Alice Martin',
      title: 'Développeuse Full-Stack',
      email: 'alice@example.com',
      phone: '',
      location: 'Cotonou',
      summary: 'Ingénieure passionnée.',
    },
    experiences: [{ id: 'e1', role: 'Dev', company: 'Acme', period: '2022–2024', description: '' }],
    education: [],
    skills: [{ id: 's1', name: 'TypeScript', level: 4 }],
    languages: [],
    projects: [],
    certifications: [],
    interests: [],
    customSections: [],
    portfolioTheme: 'editorial-noir',
    portfolioData: {
      themeId: 'editorial-noir',
      headline: 'Alice Martin',
      subheadline: 'Full-Stack',
      sections: [
        { id: 'sec1', type: 'about', title: 'À propos', enabled: true, order: 0 },
      ],
    } as unknown as CVDocument['portfolioData'],
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  } as CVDocument;
}

test('getShortRevisionHash returns deterministic 7-char lowercase hex', () => {
  assert.equal(getShortRevisionHash('A1B2C3D4-E5F6-7890-1234-567890ABCDEF'), 'a1b2c3d');
  assert.match(getShortRevisionHash('non-uuid-id'), /^[a-f0-9]{7}$/);
});

test('formatRelativeRevisionTime formats French intervals cleanly', () => {
  const now = Date.parse('2026-06-15T12:00:00.000Z');
  assert.equal(formatRelativeRevisionTime('2026-06-15T11:59:30.000Z', now), 'À l’instant');
  assert.equal(formatRelativeRevisionTime('2026-06-15T11:45:00.000Z', now), 'Il y a 15 min');
  assert.equal(formatRelativeRevisionTime('2026-06-15T09:00:00.000Z', now), 'Il y a 3 h');
  assert.equal(formatRelativeRevisionTime('2026-06-14T12:00:00.000Z', now), 'Hier');
  assert.equal(formatRelativeRevisionTime('2026-06-10T12:00:00.000Z', now), 'Il y a 5 j');
});

test('computeRevisionDiffs detects theme, sections, experiences, and meta diffs', () => {
  const oldDoc = makeDoc({
    portfolioTheme: 'classic-a4',
    experiences: [
      { id: 'e1', role: 'Dev', company: 'Acme', period: '2022–2024', description: '' },
      { id: 'e2', role: 'Intern', company: 'Beta', period: '2021–2022', description: '' },
    ],
  });
  const curDoc = makeDoc();
  const diffs = computeRevisionDiffs(
    oldDoc,
    { slug: 'ancien-lien', title: 'CV', isPublic: false, showContact: true, allowPdfDownload: true },
    curDoc,
    { slug: 'alice-martin', title: 'CV', isPublic: true, showContact: true, allowPdfDownload: true }
  );
  assert.ok(diffs.some((d) => d.key === 'theme'));
  assert.ok(diffs.some((d) => d.key === 'exp' && d.label === '+1 expérience'));
  assert.ok(diffs.some((d) => d.key === 'slug' && d.label.includes('ancien-lien')));
  assert.ok(diffs.some((d) => d.key === 'visibility' && d.label === 'État : Privé'));
});

test('computeRevisionDiffs reports empty array for identical snapshots', () => {
  const doc = makeDoc();
  const meta = { slug: 'alice-martin', title: 'CV', isPublic: true, showContact: true, allowPdfDownload: true };
  assert.deepEqual(computeRevisionDiffs(doc, meta, doc, meta), []);
});

test('classifyRevisionSource and buildRevisionViewMeta label commit/rollback/mcp', () => {
  const doc = makeDoc();
  const baseRev: PortfolioRevisionDetailRecord = {
    id: '12345678-0000-4000-8000-000000000001',
    onlineCvId: 'ocv-1',
    portfolioSlug: 'alice',
    portfolioTitle: 'CV',
    action: 'dashboard.commit',
    summary: 'Avant refonte',
    previousSnapshot: doc,
    previousMeta: { slug: 'alice', title: 'CV', isPublic: true, showContact: true, allowPdfDownload: true },
    isMcp: false,
    createdAt: '2026-06-15T11:50:00.000Z',
  };
  assert.equal(classifyRevisionSource(baseRev).kind, 'commit');
  assert.equal(classifyRevisionSource({ ...baseRev, action: 'rollback_portfolio_revision' }).kind, 'rollback');
  assert.equal(classifyRevisionSource({ ...baseRev, action: 'update_theme', isMcp: true }).kind, 'mcp');

  const meta = buildRevisionViewMeta(
    baseRev,
    0,
    4,
    doc,
    { slug: 'alice', title: 'CV', isPublic: true, showContact: true, allowPdfDownload: true },
    Date.parse('2026-06-15T12:00:00.000Z')
  );
  assert.equal(meta.shortHash, '1234567');
  assert.equal(meta.versionNumber, 4);
  assert.equal(meta.isIdenticalToCurrent, true);
});
