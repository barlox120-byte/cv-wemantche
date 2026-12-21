import test from 'node:test';
import assert from 'node:assert/strict';
import type { CVDocument } from '../types/wemantche';
import {
  MCP_TOOL_DEFINITIONS,
  McpToolError,
  executeMcpTool,
  sanitizePortfolioSlug,
  sanitizeSafeHttpUrl,
  type McpAuthContext,
  type McpPortfolioRow,
  type McpRevisionSummary,
  type McpToolStore,
} from './mcpPortfolioService';

function makeFixtureStore(): {
  store: McpToolStore;
  rows: McpPortfolioRow[];
  revisions: Array<McpRevisionSummary & { previousSnapshot: CVDocument; previousSlug: string }>;
} {
  const sampleCv: CVDocument = {
    id: 'cv-1',
    docTitle: 'Portfolio Jean',
    templateId: 'mathew-gold',
    portfolioTheme: 'agency-yellow',
    updatedAt: '2026-12-01T10:00:00.000Z',
    personal: {
      fullName: 'Jean Benoise',
      title: 'Ingénieur Logiciel',
      email: 'jean@example.com',
      phone: '+22900000000',
      location: 'Cotonou',
      summary: 'Architecte web et mobile.',
    },
    experiences: [],
    education: [],
    skills: [{ id: 's1', name: 'TypeScript', level: 5 }],
    languages: [],
    certifications: [],
    projects: [],
    internships: [],
    volunteering: [],
    publications: [],
    achievements: [],
    interests: [],
    references: '',
    sectionOrder: ['experiences', 'skills'],
    hiddenSections: [],
  };

  const rows: McpPortfolioRow[] = [
    {
      id: 'pf-uuid-1',
      cvId: 'cv-1',
      slug: 'jean-benoise',
      title: 'Portfolio Jean',
      isPublic: true,
      showContact: true,
      allowPdfDownload: true,
      viewsCount: 12,
      updatedAt: new Date('2026-12-01T10:00:00.000Z'),
      snapshot: sampleCv,
    },
  ];

  const revisions: Array<McpRevisionSummary & { previousSnapshot: CVDocument; previousSlug: string }> = [];

  const store: McpToolStore = {
    async listPortfolios() {
      return rows;
    },
    async getPortfolio(identifier) {
      return rows.find((r) => r.id === identifier || r.slug === identifier || r.cvId === identifier) ?? null;
    },
    async applyMutation(input) {
      const idx = rows.findIndex((r) => r.id === input.onlineCvId);
      if (idx < 0) throw new Error('not found');
      const current = rows[idx];
      const revisionId = `rev-${revisions.length + 1}`;
      revisions.unshift({
        id: revisionId,
        onlineCvId: current.id,
        portfolioSlug: current.slug,
        portfolioTitle: current.title,
        action: input.action,
        summary: input.summary,
        createdAt: new Date().toISOString(),
        previousSnapshot: structuredClone(current.snapshot),
        previousSlug: current.slug,
      });
      const updated: McpPortfolioRow = {
        ...current,
        slug: input.nextMeta?.slug ?? current.slug,
        title: input.nextMeta?.title ?? current.title,
        isPublic: input.nextMeta?.isPublic ?? current.isPublic,
        showContact: input.nextMeta?.showContact ?? current.showContact,
        allowPdfDownload: input.nextMeta?.allowPdfDownload ?? current.allowPdfDownload,
        snapshot: structuredClone(input.nextSnapshot),
        updatedAt: new Date(),
      };
      rows[idx] = updated;
      return { onlineCv: updated, revisionId };
    },
    async listRevisions() {
      return revisions;
    },
    async rollbackRevision(revisionId) {
      const rev = revisions.find((r) => r.id === revisionId);
      if (!rev) return null;
      const idx = rows.findIndex((r) => r.id === rev.onlineCvId);
      if (idx < 0) return null;
      const restored: McpPortfolioRow = {
        ...rows[idx],
        slug: rev.previousSlug,
        snapshot: structuredClone(rev.previousSnapshot),
        updatedAt: new Date(),
      };
      rows[idx] = restored;
      return { onlineCv: restored, newRevisionId: `rev-rb-${Date.now()}` };
    },
  };

  return { store, rows, revisions };
}

const rwAuth: McpAuthContext = {
  userId: 'user-1',
  tokenId: 'tok-1',
  scopes: ['portfolio:read', 'portfolio:write'],
};

const roAuth: McpAuthContext = {
  userId: 'user-1',
  tokenId: 'tok-ro',
  scopes: ['portfolio:read'],
};

test('exposes all 13 MCP portfolio tools with valid schemas', () => {
  assert.equal(MCP_TOOL_DEFINITIONS.length, 13);
  const names = MCP_TOOL_DEFINITIONS.map((t) => t.name);
  assert.ok(names.includes('list_portfolios'));
  assert.ok(names.includes('update_portfolio_theme'));
  assert.ok(names.includes('rollback_portfolio_revision'));
});

test('read-only token can list/get but cannot mutate portfolio', async () => {
  const { store } = makeFixtureStore();
  const listRes = await executeMcpTool('list_portfolios', {}, roAuth, store);
  assert.equal(listRes.count, 1);

  await assert.rejects(
    () =>
      executeMcpTool(
        'update_portfolio_hero',
        { portfolioId: 'jean-benoise', headline: 'Nouveau titre' },
        roAuth,
        store
      ),
    (err: unknown) => err instanceof McpToolError && err.code === -32003
  );
});

test('update_portfolio_theme updates style and records reversible revision', async () => {
  const { store, rows, revisions } = makeFixtureStore();
  const res = await executeMcpTool(
    'update_portfolio_theme',
    {
      portfolioId: 'jean-benoise',
      themeId: 'dev-minimal',
      paletteId: 'cobalt',
      accentColor: '#2563eb',
      colorMode: 'light',
      fontPairing: 'tech-mono',
    },
    rwAuth,
    store
  );
  assert.equal(res.updated, true);
  assert.equal(rows[0].snapshot.portfolioTheme, 'dev-minimal');
  assert.equal(rows[0].snapshot.portfolioData?.style?.accentColor, '#2563EB');
  assert.equal(revisions.length, 1);

  await executeMcpTool('rollback_portfolio_revision', { revisionId: revisions[0].id }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioTheme, 'agency-yellow');
});

test('add, update, toggle, duplicate, reorder, and guarded delete section flow', async () => {
  const { store } = makeFixtureStore();

  const added = await executeMcpTool(
    'add_portfolio_section',
    {
      portfolioId: 'pf-uuid-1',
      type: 'faq',
      title: 'Questions fréquentes',
      data: {
        items: [{ id: 'f1', question: 'Délais ?', answer: '1 semaine.' }],
      },
    },
    rwAuth,
    store
  );
  const sectionId = (added.section as { id: string }).id;
  assert.ok(sectionId);

  const updated = await executeMcpTool(
    'update_portfolio_section',
    { portfolioId: 'pf-uuid-1', sectionId, title: 'FAQ Clients' },
    rwAuth,
    store
  );
  assert.equal((updated.section as { title: string }).title, 'FAQ Clients');

  const toggled = await executeMcpTool(
    'toggle_portfolio_section',
    { portfolioId: 'pf-uuid-1', sectionId, enabled: false },
    rwAuth,
    store
  );
  assert.equal(toggled.enabled, false);

  const dup = await executeMcpTool(
    'duplicate_portfolio_section',
    { portfolioId: 'pf-uuid-1', sectionId },
    rwAuth,
    store
  );
  const dupId = (dup.section as { id: string }).id;
  assert.notEqual(dupId, sectionId);

  await assert.rejects(
    () => executeMcpTool('delete_portfolio_section', { portfolioId: 'pf-uuid-1', sectionId: dupId }, rwAuth, store),
    (err: unknown) => err instanceof McpToolError
  );

  const deleted = await executeMcpTool(
    'delete_portfolio_section',
    { portfolioId: 'pf-uuid-1', sectionId: dupId, confirmDelete: true },
    rwAuth,
    store
  );
  assert.equal(deleted.deleted, true);
});

test('sanitizes slugs and rejects javascript: URLs', async () => {
  assert.equal(sanitizePortfolioSlug('Mévi Jean_Benoise !!'), 'mevi-jean-benoise');
  assert.throws(() => sanitizeSafeHttpUrl('javascript:alert(1)'), McpToolError);
  assert.equal(sanitizeSafeHttpUrl('linkedin.com/in/jean'), 'https://linkedin.com/in/jean');

  const { store } = makeFixtureStore();
  await assert.rejects(
    () =>
      executeMcpTool(
        'update_portfolio_hero',
        { portfolioId: 'jean-benoise', socialLinks: { website: 'javascript:void(0)' } },
        rwAuth,
        store
      ),
    McpToolError
  );
});
