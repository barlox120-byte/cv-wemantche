import test from 'node:test';
import assert from 'node:assert/strict';
import type { CVDocument } from '../types/wemantche';
import {
  MCP_SERVER_INSTRUCTIONS,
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
import {
  PortfolioImageUploadError,
  assertSafeRemoteImageUrl,
  decodeBase64ImageInput,
  detectImageExtensionFromBuffer,
  isPrivateOrReservedIp,
} from './portfolioImageStorage';

function makeFixtureStore(): {
  store: McpToolStore;
  rows: McpPortfolioRow[];
  cvs: CVDocument[];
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

  const unpublishedCv: CVDocument = {
    ...structuredClone(sampleCv),
    id: 'cv-2',
    docTitle: 'CV Product Designer',
    personal: {
      ...sampleCv.personal,
      fullName: 'Awa Diallo',
      title: 'Product Designer',
    },
  };

  const cvs: CVDocument[] = [sampleCv, unpublishedCv];

  const revisions: Array<McpRevisionSummary & { previousSnapshot: CVDocument; previousSlug: string }> = [];

  const store: McpToolStore = {
    publicBaseUrl: 'https://cv.wemantche.com',
    async listPortfolios() {
      return rows;
    },
    async getPortfolio(identifier) {
      return rows.find((r) => r.id === identifier || r.slug === identifier || r.cvId === identifier) ?? null;
    },
    async listCvs() {
      return cvs;
    },
    async getCv(cvId) {
      return cvs.find((c) => c.id === cvId) ?? null;
    },
    async createOnlineCvFromCv(input) {
      if (rows.some((r) => r.cvId === input.cvId)) {
        throw new Error('cv already has online cv');
      }
      if (rows.some((r) => r.slug === input.slug)) {
        throw new Error('slug already exists');
      }
      const created: McpPortfolioRow = {
        id: `pf-uuid-${rows.length + 1}`,
        cvId: input.cvId,
        slug: input.slug,
        title: input.title,
        isPublic: input.isPublic,
        showContact: input.showContact,
        allowPdfDownload: input.allowPdfDownload,
        viewsCount: 0,
        updatedAt: new Date(),
        snapshot: structuredClone(input.snapshot),
      };
      rows.push(created);
      return created;
    },
    async createPortfolio(input) {
      if (rows.some((r) => r.slug === input.slug)) {
        throw new Error('slug already exists');
      }
      const created: McpPortfolioRow = {
        id: `pf-uuid-${rows.length + 1}`,
        cvId: `cv-${rows.length + 1}`,
        slug: input.slug,
        title: input.title,
        isPublic: input.isPublic,
        showContact: input.showContact,
        allowPdfDownload: input.allowPdfDownload,
        viewsCount: 0,
        updatedAt: new Date(),
        snapshot: structuredClone(input.snapshot),
      };
      rows.push(created);
      return created;
    },
    async deletePortfolio(onlineCvId) {
      const idx = rows.findIndex((r) => r.id === onlineCvId);
      if (idx < 0) return false;
      rows.splice(idx, 1);
      return true;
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

  return { store, rows, cvs, revisions };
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

test('exposes all 87 MCP tools (33 base + 30 extended + 24 suite) with valid schemas', () => {
  assert.equal(MCP_TOOL_DEFINITIONS.length, 87);
  const names = MCP_TOOL_DEFINITIONS.map((t) => t.name);
  assert.equal(new Set(names).size, 87, 'Duplicate MCP tool name detected');
  for (const required of [
    'list_mcp_targets',
    'create_online_cv_from_cv',
    'list_portfolios',
    'get_portfolio',
    'list_portfolio_catalog',
    'get_portfolio_public_url',
    'create_portfolio',
    'duplicate_portfolio',
    'delete_portfolio',
    'update_portfolio_visibility',
    'update_portfolio_theme',
    'update_portfolio_hero',
    'update_portfolio_identity',
    'update_portfolio_collections',
    'upsert_portfolio_item',
    'delete_portfolio_item',
    'upload_portfolio_image',
    'manage_portfolio_media',
    'update_portfolio_full',
    'update_portfolio_motion',
    'update_portfolio_navbar',
    'create_custom_section_blueprint',
    'add_portfolio_section',
    'update_portfolio_section',
    'toggle_portfolio_section',
    'duplicate_portfolio_section',
    'reorder_portfolio_sections',
    'delete_portfolio_section',
    'list_portfolio_revisions',
    'rollback_portfolio_revision',
    'get_portfolio_analytics',
    'list_portfolio_messages',
    'manage_portfolio_message',
    // 30 extended modification tools
    'update_portfolio_contact_links',
    'update_portfolio_summary',
    'update_portfolio_social_links',
    'update_portfolio_values_ticker',
    'update_portfolio_slug_and_title',
    'set_portfolio_palette',
    'set_portfolio_accent_color',
    'set_portfolio_typography',
    'set_portfolio_color_mode',
    'set_portfolio_layout_style',
    'apply_section_animation',
    'reset_portfolio_animations',
    'rename_navbar_item',
    'toggle_navbar_item_visibility',
    'reorder_navbar_items',
    'update_section_title_subtitle',
    'update_section_visual_style',
    'update_section_layout',
    'move_section_to_position',
    'enable_only_sections',
    'reorder_collection_items',
    'add_string_list_entry',
    'remove_string_list_entry',
    'update_portfolio_references',
    'update_project_metadata',
    'bulk_upsert_skills',
    'set_portfolio_image_label',
    'clear_portfolio_gallery',
    'update_cv_document_template',
    'mark_all_messages_read',
    // 24 suite tools
    'get_account_entitlements',
    'list_cv_documents',
    'get_cv_document',
    'create_cv_document',
    'update_cv_document',
    'duplicate_cv_document',
    'delete_cv_document',
    'list_cover_letters',
    'get_cover_letter',
    'create_cover_letter',
    'update_cover_letter',
    'duplicate_cover_letter',
    'delete_cover_letter',
    'list_job_applications',
    'create_job_application',
    'update_job_application',
    'delete_job_application',
    'analyze_ats_match',
    'update_portfolio_favicon',
    'update_portfolio_seo',
    'get_portfolio_revision',
    'manage_portfolio_structured_section',
    'export_portfolio_json',
    'import_portfolio_json',
  ]) {
    assert.ok(names.includes(required), `Missing tool: ${required}`);
  }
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

test('list_portfolio_catalog and get_portfolio_public_url work for read-only tokens', async () => {
  const { store } = makeFixtureStore();
  const catalog = await executeMcpTool('list_portfolio_catalog', {}, roAuth, store);
  assert.ok(Array.isArray(catalog.themes) && catalog.themes.length > 0);
  assert.ok(Array.isArray(catalog.sectionTypes) && catalog.sectionTypes.length > 0);

  const pub = await executeMcpTool('get_portfolio_public_url', { portfolioId: 'jean-benoise' }, roAuth, store);
  assert.equal(pub.publicUrl, 'https://cv.wemantche.com/cv/jean-benoise');
  assert.equal(pub.isPublic, true);
});

test('create, duplicate, and guarded delete portfolio lifecycle', async () => {
  const { store, rows } = makeFixtureStore();
  const created = await executeMcpTool(
    'create_portfolio',
    {
      title: 'Portfolio Studio',
      slug: 'portfolio-studio',
      isPublic: true,
      themeId: 'dev-minimal',
      identity: { fullName: 'Aline Studio', title: 'Product Designer' },
    },
    rwAuth,
    store
  );
  assert.equal(created.created, true);
  assert.equal(rows.length, 2);

  const dup = await executeMcpTool(
    'duplicate_portfolio',
    { portfolioId: 'portfolio-studio', slug: 'portfolio-studio-v2', title: 'Portfolio Studio V2' },
    rwAuth,
    store
  );
  assert.equal(dup.duplicated, true);
  assert.equal(rows.length, 3);

  await assert.rejects(
    () => executeMcpTool('delete_portfolio', { portfolioId: 'portfolio-studio-v2' }, rwAuth, store),
    McpToolError
  );

  const deleted = await executeMcpTool(
    'delete_portfolio',
    { portfolioId: 'portfolio-studio-v2', confirmDelete: true },
    rwAuth,
    store
  );
  assert.equal(deleted.deleted, true);
  assert.equal(rows.length, 2);
});

test('identity, collections, item upsert/delete, and media management', async () => {
  const { store, rows } = makeFixtureStore();

  await executeMcpTool(
    'update_portfolio_identity',
    {
      portfolioId: 'jean-benoise',
      fullName: 'Jean B. Senior',
      photoUrl: 'https://cdn.example.com/jean.jpg',
      valuesTicker: ['React', 'TypeScript', 'Architecture'],
    },
    rwAuth,
    store
  );
  assert.equal(rows[0].snapshot.personal.fullName, 'Jean B. Senior');
  assert.equal(rows[0].snapshot.personal.photoDataUrl, 'https://cdn.example.com/jean.jpg');

  await assert.rejects(
    () =>
      executeMcpTool(
        'update_portfolio_identity',
        { portfolioId: 'jean-benoise', photoUrl: 'javascript:alert(1)' },
        rwAuth,
        store
      ),
    McpToolError
  );

  await executeMcpTool(
    'update_portfolio_collections',
    {
      portfolioId: 'jean-benoise',
      stats: [{ label: 'Projets', value: '42+' }],
      services: [{ title: 'Audit Cloud', description: 'Architecture scalable', icon: 'code' }],
    },
    rwAuth,
    store
  );
  assert.equal(rows[0].snapshot.portfolioData?.stats?.length, 1);

  const up = await executeMcpTool(
    'upsert_portfolio_item',
    {
      portfolioId: 'jean-benoise',
      collection: 'projects',
      item: {
        name: 'Wemantche CV',
        description: 'Créateur de CV et portfolios',
        category: 'SaaS',
        linkUrl: 'https://cv.wemantche.com',
        tags: ['React', 'PostgreSQL'],
      },
    },
    rwAuth,
    store
  );
  const projectId = (up.item as { id: string }).id;
  assert.ok(projectId);
  assert.equal(rows[0].snapshot.projects.length, 1);

  const addedMedia = await executeMcpTool(
    'manage_portfolio_media',
    {
      portfolioId: 'jean-benoise',
      action: 'add',
      url: 'https://cdn.example.com/cover.png',
      label: 'Couverture Wemantche',
      slot: 'project',
    },
    rwAuth,
    store
  );
  const mediaList = addedMedia.galleryImages as Array<{ id: string }>;
  const mediaId = mediaList[0]?.id;
  assert.ok(mediaId);

  await executeMcpTool(
    'manage_portfolio_media',
    {
      portfolioId: 'jean-benoise',
      action: 'assign',
      imageId: mediaId,
      slot: 'project',
      projectId,
    },
    rwAuth,
    store
  );

  await executeMcpTool(
    'manage_portfolio_media',
    {
      portfolioId: 'jean-benoise',
      action: 'set_profile_photo',
      url: 'https://cdn.example.com/avatar.png',
    },
    rwAuth,
    store
  );
  assert.equal(rows[0].snapshot.personal.photoDataUrl, 'https://cdn.example.com/avatar.png');

  await assert.rejects(
    () =>
      executeMcpTool(
        'manage_portfolio_media',
        { portfolioId: 'jean-benoise', action: 'add', url: 'javascript:evil()' },
        rwAuth,
        store
      ),
    McpToolError
  );

  await assert.rejects(
    () =>
      executeMcpTool(
        'delete_portfolio_item',
        { portfolioId: 'jean-benoise', collection: 'projects', itemId: projectId },
        rwAuth,
        store
      ),
    McpToolError
  );

  const delItem = await executeMcpTool(
    'delete_portfolio_item',
    { portfolioId: 'jean-benoise', collection: 'projects', itemId: projectId, confirmDelete: true },
    rwAuth,
    store
  );
  assert.equal(delItem.deleted, true);
  assert.equal(rows[0].snapshot.projects.length, 0);

  await executeMcpTool(
    'manage_portfolio_media',
    { portfolioId: 'jean-benoise', action: 'delete', imageId: mediaId },
    rwAuth,
    store
  );
});

test('update_portfolio_full atomically updates theme, identity, collections, sections and rolls back in one step', async () => {
  const { store, rows, revisions } = makeFixtureStore();
  const res = await executeMcpTool(
    'update_portfolio_full',
    {
      portfolioId: 'jean-benoise',
      themeId: 'designer-amber',
      identity: { fullName: 'Jean Fullstack', title: 'CTO Fractionnel' },
      collections: {
        skills: [{ name: 'Node.js', level: 5 }],
        languages: [{ name: 'Français', level: 'Natif' }],
      },
      sections: [
        { type: 'hero', title: 'Bienvenue' },
        { type: 'faq', title: 'FAQ', data: { items: [{ id: 'q1', question: 'Dispo ?', answer: 'Oui' }] } },
      ],
    },
    rwAuth,
    store
  );
  assert.equal(res.updated, true);
  assert.equal(rows[0].snapshot.portfolioTheme, 'designer-amber');
  assert.equal(rows[0].snapshot.personal.fullName, 'Jean Fullstack');
  assert.equal(rows[0].snapshot.skills.length, 1);
  assert.equal(revisions.length, 1);

  await executeMcpTool('rollback_portfolio_revision', { revisionId: revisions[0].id }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioTheme, 'agency-yellow');
  assert.equal(rows[0].snapshot.personal.fullName, 'Jean Benoise');
});

test('no-code catalog, global motion preset, and animated custom section blueprint', async () => {
  const { store, rows } = makeFixtureStore();
  const catalog = await executeMcpTool('list_portfolio_catalog', {}, roAuth, store);
  assert.ok(Array.isArray(catalog.motionPresets) && (catalog.motionPresets as unknown[]).length >= 6);
  assert.ok(Array.isArray(catalog.blockKinds) && (catalog.blockKinds as unknown[]).length >= 15);
  assert.ok(Array.isArray(catalog.sectionLayouts) && (catalog.sectionLayouts as unknown[]).length >= 10);

  const motionRes = await executeMcpTool(
    'update_portfolio_motion',
    {
      portfolioId: 'jean-benoise',
      preset: 'cinematic',
      applyToAllSections: true,
    },
    rwAuth,
    store
  );
  assert.equal(motionRes.updated, true);
  assert.equal(rows[0].snapshot.portfolioData?.motion?.preset, 'cinematic');
  assert.equal(rows[0].snapshot.portfolioData?.motion?.scrollProgressBar, true);

  const bp = await executeMcpTool(
    'create_custom_section_blueprint',
    {
      portfolioId: 'jean-benoise',
      title: 'Mon processus créatif',
      subtitle: 'De l’idée au produit final',
      layout: 'bento',
      insertAt: 0,
      animation: { entrance: 'blur-in', hover: 'shine', durationMs: 700, easing: 'cubic-smooth' },
      visualStyle: { background: 'aurora', alignment: 'center', eyebrow: 'MÉTHODE', badgeText: 'Sur mesure', divider: 'gradient-line' },
      blocks: [
        { kind: 'metrics', items: [{ value: '99%', label: 'Qualité' }, { value: '14j', label: 'Livraison' }] },
        { kind: 'steps', items: [{ step: '01', title: 'Audit' }, { step: '02', title: 'Design' }, { step: '03', title: 'Lancement' }] },
        { kind: 'buttons', buttons: [{ label: 'Réserver', url: '#pf-contact', variant: 'primary' }] },
      ],
    },
    rwAuth,
    store
  );
  assert.equal(bp.created, true);
  const createdSec = bp.section as { order: number; animation?: { entrance?: string }; visualStyle?: { background?: string }; data: { blocks?: Array<Record<string, unknown>> } };
  assert.equal(createdSec.order, 0);
  assert.equal(createdSec.animation?.entrance, 'blur-in');
  assert.equal(createdSec.visualStyle?.background, 'aurora');
  assert.equal(createdSec.data.blocks?.length, 3);

  await assert.rejects(
    () =>
      executeMcpTool(
        'create_custom_section_blueprint',
        {
          portfolioId: 'jean-benoise',
          title: 'Section XSS',
          blocks: [{ kind: 'buttons', buttons: [{ label: 'Bad', url: 'javascript:alert(1)' }] }],
        },
        rwAuth,
        store
      ),
    McpToolError
  );
});

test('MCP_SERVER_INSTRUCTIONS mandates target selection and forbids generating documents outside Wemantche', () => {
  assert.match(MCP_SERVER_INSTRUCTIONS, /list_mcp_targets/);
  assert.match(MCP_SERVER_INSTRUCTIONS, /1 CV = 1 CV en ligne/);
  assert.match(MCP_SERVER_INSTRUCTIONS, /create_online_cv_from_cv/);
  assert.match(MCP_SERVER_INSTRUCTIONS, /Avant de commencer toute discussion/i);
  assert.match(MCP_SERVER_INSTRUCTIONS, /INTERDICTION DE GÉNÉRER EN DEHORS DE WEMANTCHE/i);
  assert.match(MCP_SERVER_INSTRUCTIONS, /get_account_entitlements/);
  assert.match(MCP_SERVER_INSTRUCTIONS, /ne contourne JAMAIS ce blocage/i);
});

test('list_mcp_targets returns unpublished availableCvs and existing onlineCvs with selectionRequired', async () => {
  const { store } = makeFixtureStore();
  const res = await executeMcpTool('list_mcp_targets', {}, roAuth, store);
  assert.equal(res.selectionRequired, true);
  assert.equal(res.rule, '1 CV = 1 CV en ligne');
  assert.equal(res.availableCvsCount, 1);
  assert.equal(res.onlineCvsCount, 1);
  const avail = res.availableCvs as Array<{ cvId: string; hasOnlineCv: boolean }>;
  assert.equal(avail[0].cvId, 'cv-2');
  assert.equal(avail[0].hasOnlineCv, false);
  const online = res.onlineCvs as Array<{ cvId: string; slug: string }>;
  assert.equal(online[0].cvId, 'cv-1');
  assert.equal(online[0].slug, 'jean-benoise');
});

test('create_online_cv_from_cv enforces 1 CV = 1 CV en ligne, ownership, and write scope', async () => {
  const { store, rows } = makeFixtureStore();

  // Read-only scope blocked
  await assert.rejects(
    () => executeMcpTool('create_online_cv_from_cv', { cvId: 'cv-2' }, roAuth, store),
    (err: unknown) => err instanceof McpToolError && err.code === -32003
  );

  // Missing cvId guides back to list_mcp_targets
  await assert.rejects(
    () => executeMcpTool('create_online_cv_from_cv', {}, rwAuth, store),
    (err: unknown) => err instanceof McpToolError && /list_mcp_targets/.test(err.message)
  );

  // Foreign/missing CV rejected
  await assert.rejects(
    () => executeMcpTool('create_online_cv_from_cv', { cvId: 'cv-other-user' }, rwAuth, store),
    (err: unknown) => err instanceof McpToolError && err.code === -32004
  );

  // Existing CV that already has an online CV rejected (strict 1:1)
  await assert.rejects(
    () => executeMcpTool('create_online_cv_from_cv', { cvId: 'cv-1' }, rwAuth, store),
    (err: unknown) => err instanceof McpToolError && err.code === -32009 && /1 CV = 1 CV en ligne/.test(err.message)
  );

  // Unpublished CV creates linked online CV once
  const created = await executeMcpTool(
    'create_online_cv_from_cv',
    { cvId: 'cv-2', themeId: 'dev-minimal', slug: 'awa-diallo' },
    rwAuth,
    store
  );
  assert.equal(created.created, true);
  assert.equal(created.rule, '1 CV = 1 CV en ligne');
  assert.equal(rows.length, 2);
  assert.equal(rows[1].cvId, 'cv-2');
  assert.equal(rows[1].slug, 'awa-diallo');

  // After creation, list_mcp_targets reports 0 available CVs and 2 online CVs
  const targetsAfter = await executeMcpTool('list_mcp_targets', {}, roAuth, store);
  assert.equal(targetsAfter.availableCvsCount, 0);
  assert.equal(targetsAfter.onlineCvsCount, 2);
});

test('missing portfolioId on read/write tools instructs assistant to call list_mcp_targets first', async () => {
  const { store } = makeFixtureStore();
  for (const toolName of ['get_portfolio', 'update_portfolio_theme', 'update_portfolio_hero']) {
    await assert.rejects(
      () => executeMcpTool(toolName, {}, rwAuth, store),
      (err: unknown) => err instanceof McpToolError && /list_mcp_targets/.test(err.message)
    );
  }
});

test('partial upsert preserves existing fields and enforces 6-project limit', async () => {
  const { store, rows } = makeFixtureStore();

  // Add project #1 with full fields + meta
  const first = await executeMcpTool(
    'upsert_portfolio_item',
    {
      portfolioId: 'jean-benoise',
      collection: 'projects',
      item: {
        title: 'Atlas CRM',
        role: 'Lead Dev',
        period: '2025',
        description: 'Plateforme CRM multi-tenant.',
        category: 'SaaS',
        linkUrl: 'https://atlas.example.com',
        tags: ['React', 'PostgreSQL'],
      },
    },
    rwAuth,
    store
  );
  const firstId = String((first.item as { id: string }).id);

  // Partial update: change only the title -> existing role/period/description MUST stay intact
  const updated = await executeMcpTool(
    'upsert_portfolio_item',
    {
      portfolioId: 'jean-benoise',
      collection: 'projects',
      itemId: firstId,
      item: { title: 'Atlas CRM v2' },
    },
    rwAuth,
    store
  );
  const updatedItem = updated.item as Record<string, unknown>;
  assert.equal(updatedItem.title, 'Atlas CRM v2');
  assert.equal(updatedItem.role, 'Lead Dev');
  assert.equal(updatedItem.period, '2025');
  assert.equal(updatedItem.description, 'Plateforme CRM multi-tenant.');

  // Add 5 more projects (total 6)
  for (let i = 2; i <= 6; i++) {
    await executeMcpTool(
      'upsert_portfolio_item',
      {
        portfolioId: 'jean-benoise',
        collection: 'projects',
        item: { title: `Projet ${i}` },
      },
      rwAuth,
      store
    );
  }
  assert.equal(rows[0].snapshot.projects.length, 6);

  // 7th project must be rejected
  await assert.rejects(
    () =>
      executeMcpTool(
        'upsert_portfolio_item',
        {
          portfolioId: 'jean-benoise',
          collection: 'projects',
          item: { title: 'Projet 7' },
        },
        rwAuth,
        store
      ),
    (err: unknown) => err instanceof McpToolError && /maximum 6 projets/.test(err.message)
  );
});

test('update_portfolio_collections preserves inline projectMeta, prunes orphans, and enforces max 6 projects', async () => {
  const { store, rows } = makeFixtureStore();

  await assert.rejects(
    () =>
      executeMcpTool(
        'update_portfolio_collections',
        {
          portfolioId: 'jean-benoise',
          projects: Array.from({ length: 7 }, (_, i) => ({ title: `P${i + 1}` })),
        },
        rwAuth,
        store
      ),
    (err: unknown) => err instanceof McpToolError && /maximum 6 projets/.test(err.message)
  );

  await executeMcpTool(
    'update_portfolio_collections',
    {
      portfolioId: 'jean-benoise',
      projects: [
        {
          id: 'p-keep',
          title: 'Vitrine',
          category: 'Design',
          linkUrl: 'https://vitrine.example.com',
          tags: ['UI'],
        },
      ],
    },
    rwAuth,
    store
  );
  assert.equal(rows[0].snapshot.portfolioData?.projectMeta?.['p-keep']?.category, 'Design');
  assert.equal(rows[0].snapshot.portfolioData?.projectMeta?.['p-keep']?.linkUrl, 'https://vitrine.example.com/');

  // Replace projects with another ID -> orphan p-keep metadata is pruned
  await executeMcpTool(
    'update_portfolio_collections',
    {
      portfolioId: 'jean-benoise',
      projects: [{ id: 'p-new', title: 'Nouveau' }],
    },
    rwAuth,
    store
  );
  assert.equal(rows[0].snapshot.portfolioData?.projectMeta?.['p-keep'], undefined);
});

test('deleting gallery image cleans orphaned imageId references and URL sanitizer blocks unsafe schemes', async () => {
  const { store, rows } = makeFixtureStore();

  const media = await executeMcpTool(
    'manage_portfolio_media',
    {
      portfolioId: 'jean-benoise',
      action: 'add',
      slot: 'project',
      url: 'https://cdn.example.com/cover.png',
      projectId: 'p-1',
    },
    rwAuth,
    store
  );
  const imgId = String((media.galleryImages as Array<{ id: string }>)[0].id);
  assert.equal(rows[0].snapshot.portfolioData?.projectMeta?.['p-1']?.imageId, imgId);

  await executeMcpTool(
    'manage_portfolio_media',
    { portfolioId: 'jean-benoise', action: 'delete', imageId: imgId },
    rwAuth,
    store
  );
  assert.equal(rows[0].snapshot.portfolioData?.projectMeta?.['p-1']?.imageId, undefined);

  assert.throws(() => sanitizeSafeHttpUrl('data:text/html,<script>alert(1)</script>'), McpToolError);
  assert.throws(() => sanitizeSafeHttpUrl('vbscript:msgbox(1)'), McpToolError);
  assert.throws(() => sanitizeSafeHttpUrl('javascript:foo'), McpToolError);
});

test('upload_portfolio_image uploads hero, profile photo, project, and enforces 8-image quota with rollback', async () => {
  const { store, rows } = makeFixtureStore();
  let uploadCounter = 0;
  store.publicBaseUrl = 'https://cv.wemantche.com';
  store.uploadImage = async () => {
    uploadCounter += 1;
    return {
      url: `/uploads/portfolio/pf-test-${uploadCounter}.png`,
      storage: 'upload',
      mimeType: 'image/png',
      sizeBytes: 128,
    };
  };

  // Read-only token is rejected
  await assert.rejects(
    () =>
      executeMcpTool(
        'upload_portfolio_image',
        { portfolioId: 'jean-benoise', target: 'hero', base64: 'iVBORw0KGgoAAAANSUhEUg==' },
        roAuth,
        store
      ),
    McpToolError
  );

  // Upload hero image #1
  const hero1 = await executeMcpTool(
    'upload_portfolio_image',
    {
      portfolioId: 'jean-benoise',
      target: 'hero',
      label: 'Hero 1',
      base64: 'iVBORw0KGgoAAAANSUhEUg==',
    },
    rwAuth,
    store
  );
  assert.equal(hero1.uploaded, true);
  assert.equal(hero1.slot, 'hero');
  assert.equal(hero1.publicUrl, 'https://cv.wemantche.com/uploads/portfolio/pf-test-1.png');

  // Upload hero image #2 -> demotes Hero 1 to unassigned
  await executeMcpTool(
    'upload_portfolio_image',
    {
      portfolioId: 'jean-benoise',
      target: 'hero',
      label: 'Hero 2',
      sourceUrl: 'https://cdn.example.com/hero2.png',
    },
    rwAuth,
    store
  );
  const galleryAfterHero2 = rows[0].snapshot.portfolioData?.galleryImages || [];
  assert.equal(galleryAfterHero2.filter((i) => i.slot === 'hero').length, 1);
  assert.equal(galleryAfterHero2.find((i) => i.slot === 'hero')?.label, 'Hero 2');

  // Upload profile photo -> updates personal.photoDataUrl without consuming gallery slot
  const profile = await executeMcpTool(
    'upload_portfolio_image',
    {
      portfolioId: 'jean-benoise',
      target: 'profile_photo',
      dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
    },
    rwAuth,
    store
  );
  assert.equal(profile.photoUrl, '/uploads/portfolio/pf-test-3.png');
  assert.equal(rows[0].snapshot.personal.photoDataUrl, '/uploads/portfolio/pf-test-3.png');

  // Upload project cover -> links imageId in projectMeta
  const projImg = await executeMcpTool(
    'upload_portfolio_image',
    {
      portfolioId: 'jean-benoise',
      target: 'project',
      projectId: 'proj-alpha',
      label: 'Capture Alpha',
      base64: 'iVBORw0KGgoAAAANSUhEUg==',
    },
    rwAuth,
    store
  );
  const projImgId = (projImg.image as { id: string }).id;
  assert.equal(rows[0].snapshot.portfolioData?.projectMeta?.['proj-alpha']?.imageId, projImgId);

  // Fill remaining slots up to 8
  for (let i = (rows[0].snapshot.portfolioData?.galleryImages || []).length; i < 8; i++) {
    await executeMcpTool(
      'upload_portfolio_image',
      {
        portfolioId: 'jean-benoise',
        target: 'gallery',
        label: `Extra ${i}`,
        base64: 'iVBORw0KGgoAAAANSUhEUg==',
      },
      rwAuth,
      store
    );
  }
  assert.equal(rows[0].snapshot.portfolioData?.galleryImages?.length, 8);

  // 9th non-hero gallery upload is rejected before hitting uploadImage
  const countBeforeReject = uploadCounter;
  await assert.rejects(
    () =>
      executeMcpTool(
        'upload_portfolio_image',
        { portfolioId: 'jean-benoise', target: 'gallery', base64: 'iVBORw0KGgoAAAANSUhEUg==' },
        rwAuth,
        store
      ),
    McpToolError
  );
  assert.equal(uploadCounter, countBeforeReject);

  // Uploading a new hero at capacity replaces existing hero cleanly
  await executeMcpTool(
    'upload_portfolio_image',
    { portfolioId: 'jean-benoise', target: 'hero', label: 'Hero 3', base64: 'iVBORw0KGgoAAAANSUhEUg==' },
    rwAuth,
    store
  );
  const finalGallery = rows[0].snapshot.portfolioData?.galleryImages || [];
  assert.equal(finalGallery.length, 8);
  assert.equal(finalGallery.find((i) => i.slot === 'hero')?.label, 'Hero 3');

  // Re-uploading for the same projectId replaces its image in place at capacity
  const projReplaced = await executeMcpTool(
    'upload_portfolio_image',
    {
      portfolioId: 'jean-benoise',
      target: 'project',
      projectId: 'proj-alpha',
      label: 'Capture Alpha v2',
      base64: 'iVBORw0KGgoAAAANSUhEUg==',
    },
    rwAuth,
    store
  );
  assert.equal((projReplaced.image as { id: string }).id, projImgId);
  assert.equal(rows[0].snapshot.portfolioData?.galleryImages?.length, 8);

  // Rollback restores previous state
  await executeMcpTool(
    'rollback_portfolio_revision',
    { revisionId: String(projReplaced.revisionId) },
    rwAuth,
    store
  );
  assert.equal(
    rows[0].snapshot.portfolioData?.galleryImages?.find((i) => i.id === projImgId)?.label,
    'Capture Alpha'
  );
});

test('portfolioImageStorage validates magic bytes and blocks SSRF targets', async () => {
  assert.equal(detectImageExtensionFromBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), 'png');
  assert.equal(detectImageExtensionFromBuffer(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'jpg');
  assert.equal(detectImageExtensionFromBuffer(Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary')), 'webp');
  assert.equal(detectImageExtensionFromBuffer(Buffer.from('<svg onload=alert(1)></svg>')), null);

  assert.throws(
    () => decodeBase64ImageInput({ dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }),
    PortfolioImageUploadError
  );

  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);

  await assert.rejects(
    () => assertSafeRemoteImageUrl('http://example.com/a.png'),
    PortfolioImageUploadError
  );
  await assert.rejects(
    () => assertSafeRemoteImageUrl('https://127.0.0.1/secret.png'),
    PortfolioImageUploadError
  );
  await assert.rejects(
    () => assertSafeRemoteImageUrl('https://169.254.169.254/latest/meta-data/'),
    PortfolioImageUploadError
  );
  await assert.rejects(
    () => assertSafeRemoteImageUrl('https://localhost/a.png'),
    PortfolioImageUploadError
  );
});

test('MCP navbar, analytics, and messages tools enforce scopes and persist cleanly', async () => {
  const { store, rows, revisions } = makeFixtureStore();

  const messages = [
    {
      id: 'msg-1',
      onlineCvId: 'pf-uuid-1',
      senderName: 'Claire Martin',
      senderEmail: 'claire@acme.com',
      subject: 'Opportunité Lead Dev',
      message: 'Votre profil nous intéresse.',
      source: 'linkedin',
      isRead: false,
      createdAt: '2026-12-20T09:00:00.000Z',
    },
  ];

  store.getAnalytics = async (_onlineCvId, days) => ({
    onlineCvId: 'pf-uuid-1',
    days,
    totalViews: 42,
    periodViews: 18,
    totalClicks: 9,
    totalMessages: messages.length,
    unreadMessages: messages.filter((m) => !m.isRead).length,
    viewsByDay: [{ date: '2026-12-20', views: 5, clicks: 3 }],
    sources: [{ source: 'linkedin', count: 10 }],
    devices: [{ device: 'desktop', count: 14 }],
    clicksByType: [{ type: 'pdf_download', count: 4 }],
    topTargets: [{ type: 'project_click', label: 'Atlas CRM', count: 3 }],
  });
  store.listMessages = async (_onlineCvId, opts) => {
    const filtered = opts?.unreadOnly ? messages.filter((m) => !m.isRead) : messages;
    return {
      messages: filtered,
      unreadCount: messages.filter((m) => !m.isRead).length,
    };
  };
  store.updateMessageRead = async (onlineCvId, messageId, isRead) => {
    const found = messages.find((m) => m.onlineCvId === onlineCvId && m.id === messageId);
    if (!found) return false;
    found.isRead = isRead;
    return true;
  };
  store.deleteMessage = async (onlineCvId, messageId) => {
    const idx = messages.findIndex((m) => m.onlineCvId === onlineCvId && m.id === messageId);
    if (idx < 0) return false;
    messages.splice(idx, 1);
    return true;
  };

  // Ensure portfolio has sections so navbar items can reference one
  const added = await executeMcpTool(
    'add_portfolio_section',
    { portfolioId: 'jean-benoise', type: 'projects', title: 'Projets' },
    rwAuth,
    store
  );
  const secId = (added.section as { id: string }).id;

  // Read-only cannot edit navbar
  await assert.rejects(
    () =>
      executeMcpTool(
        'update_portfolio_navbar',
        { portfolioId: 'jean-benoise', style: 'floating' },
        roAuth,
        store
      ),
    (err: unknown) => err instanceof McpToolError && err.code === -32003
  );

  // Update navbar to floating mode with custom label
  const navRes = await executeMcpTool(
    'update_portfolio_navbar',
    {
      portfolioId: 'jean-benoise',
      enabled: true,
      style: 'floating',
      showBrand: true,
      showContactButton: true,
      contactLabel: 'Me contacter',
      items: [{ sectionId: secId, label: 'Mes travaux', hidden: false }],
    },
    rwAuth,
    store
  );
  assert.equal(navRes.updated, true);
  assert.equal(rows[0].snapshot.portfolioData?.navbar?.style, 'floating');
  assert.equal(rows[0].snapshot.portfolioData?.navbar?.contactLabel, 'Me contacter');
  assert.equal(
    rows[0].snapshot.portfolioData?.navbar?.items.find((i) => i.sectionId === secId)?.label,
    'Mes travaux'
  );
  assert.ok(revisions.length >= 1);

  // Analytics readable with read-only token
  const analyticsRes = await executeMcpTool(
    'get_portfolio_analytics',
    { portfolioId: 'jean-benoise', days: 7 },
    roAuth,
    store
  );
  assert.equal((analyticsRes.analytics as { periodViews: number; days: number }).days, 7);
  assert.equal((analyticsRes.analytics as { totalClicks: number }).totalClicks, 9);

  // Messages readable with read-only token
  const listMsg = await executeMcpTool(
    'list_portfolio_messages',
    { portfolioId: 'jean-benoise', unreadOnly: true },
    roAuth,
    store
  );
  assert.equal(listMsg.unreadCount, 1);

  // Read-only token cannot mutate messages
  await assert.rejects(
    () =>
      executeMcpTool(
        'manage_portfolio_message',
        { portfolioId: 'jean-benoise', messageId: 'msg-1', action: 'mark_read' },
        roAuth,
        store
      ),
    (err: unknown) => err instanceof McpToolError && err.code === -32003
  );

  // Mark read succeeds with write token
  const markRes = await executeMcpTool(
    'manage_portfolio_message',
    { portfolioId: 'jean-benoise', messageId: 'msg-1', action: 'mark_read' },
    rwAuth,
    store
  );
  assert.equal(markRes.updated, true);
  assert.equal(messages[0].isRead, true);

  // Delete requires confirmDelete
  await assert.rejects(
    () =>
      executeMcpTool(
        'manage_portfolio_message',
        { portfolioId: 'jean-benoise', messageId: 'msg-1', action: 'delete' },
        rwAuth,
        store
      ),
    McpToolError
  );

  const delRes = await executeMcpTool(
    'manage_portfolio_message',
    { portfolioId: 'jean-benoise', messageId: 'msg-1', action: 'delete', confirmDelete: true },
    rwAuth,
    store
  );
  assert.equal(delRes.deleted, true);
  assert.equal(messages.length, 0);
});

test('all 30 extended modification tools enforce write scope and perform safe mutations', async () => {
  const { store, rows } = makeFixtureStore();
  const extendedWriteNames = [
    'update_portfolio_contact_links',
    'update_portfolio_summary',
    'update_portfolio_social_links',
    'update_portfolio_values_ticker',
    'update_portfolio_slug_and_title',
    'set_portfolio_palette',
    'set_portfolio_accent_color',
    'set_portfolio_typography',
    'set_portfolio_color_mode',
    'set_portfolio_layout_style',
    'apply_section_animation',
    'reset_portfolio_animations',
    'rename_navbar_item',
    'toggle_navbar_item_visibility',
    'reorder_navbar_items',
    'update_section_title_subtitle',
    'update_section_visual_style',
    'update_section_layout',
    'move_section_to_position',
    'enable_only_sections',
    'reorder_collection_items',
    'add_string_list_entry',
    'remove_string_list_entry',
    'update_portfolio_references',
    'update_project_metadata',
    'bulk_upsert_skills',
    'set_portfolio_image_label',
    'clear_portfolio_gallery',
    'update_cv_document_template',
    'mark_all_messages_read',
  ];
  assert.equal(extendedWriteNames.length, 30);

  // Every extended tool must reject read-only tokens
  for (const name of extendedWriteNames) {
    const def = MCP_TOOL_DEFINITIONS.find((t) => t.name === name);
    assert.equal(def?.requiredScope, 'portfolio:write', `${name} must require portfolio:write`);
    await assert.rejects(
      () => executeMcpTool(name, { portfolioId: 'jean-benoise' }, roAuth, store),
      (err: unknown) => err instanceof McpToolError && err.code === -32003
    );
  }

  // Identity / Contact / Social / Ticker / Slug
  await executeMcpTool(
    'update_portfolio_contact_links',
    { portfolioId: 'jean-benoise', email: 'new@example.com', phone: '+22911111111', linkedin: 'linkedin.com/in/jb' },
    rwAuth,
    store
  );
  assert.equal(rows[0].snapshot.personal.email, 'new@example.com');
  await assert.rejects(
    () => executeMcpTool('update_portfolio_social_links', { portfolioId: 'jean-benoise', github: 'javascript:alert(1)' }, rwAuth, store),
    McpToolError
  );
  await executeMcpTool('update_portfolio_social_links', { portfolioId: 'jean-benoise', github: 'github.com/jb' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.socialLinks?.github, 'https://github.com/jb');

  await executeMcpTool('update_portfolio_summary', { portfolioId: 'jean-benoise', summary: 'Expert Cloud.' }, rwAuth, store);
  assert.equal(rows[0].snapshot.personal.summary, 'Expert Cloud.');

  await executeMcpTool('update_portfolio_values_ticker', { portfolioId: 'jean-benoise', mode: 'replace', items: ['Rigueur', 'Vitesse'] }, rwAuth, store);
  await executeMcpTool('update_portfolio_values_ticker', { portfolioId: 'jean-benoise', mode: 'add', items: ['Qualité', 'rigueur'] }, rwAuth, store);
  assert.deepEqual(rows[0].snapshot.portfolioData?.valuesTicker, ['Rigueur', 'Vitesse', 'Qualité']);
  await executeMcpTool('update_portfolio_values_ticker', { portfolioId: 'jean-benoise', mode: 'remove', items: ['vitesse'] }, rwAuth, store);
  assert.deepEqual(rows[0].snapshot.portfolioData?.valuesTicker, ['Rigueur', 'Qualité']);

  await executeMcpTool('update_portfolio_slug_and_title', { portfolioId: 'jean-benoise', title: 'Jean Pro', slug: 'Jean Pro 2026' }, rwAuth, store);
  assert.equal(rows[0].slug, 'jean-pro-2026');
  assert.equal(rows[0].title, 'Jean Pro');

  // Design & style tools
  await executeMcpTool('set_portfolio_palette', { portfolioId: 'jean-pro-2026', paletteId: 'cobalt' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.style?.paletteId, 'cobalt');
  await executeMcpTool('set_portfolio_accent_color', { portfolioId: 'jean-pro-2026', accentColor: '#1d4ed8' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.style?.accentColor, '#1D4ED8');
  await executeMcpTool('set_portfolio_typography', { portfolioId: 'jean-pro-2026', fontPairing: 'tech-mono', density: 'compact' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.style?.fontPairing, 'tech-mono');
  await executeMcpTool('set_portfolio_color_mode', { portfolioId: 'jean-pro-2026', colorMode: 'dark' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.style?.colorMode, 'dark');
  await executeMcpTool('set_portfolio_layout_style', { portfolioId: 'jean-pro-2026', radius: 'sharp', gridColumns: 3, projectLayout: 'bento' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.style?.gridColumns, 3);

  // Sections & animations & navbar
  const secA = (await executeMcpTool('add_portfolio_section', { portfolioId: 'jean-pro-2026', type: 'faq', title: 'FAQ' }, rwAuth, store)).section as { id: string };
  const secB = (await executeMcpTool('add_portfolio_section', { portfolioId: 'jean-pro-2026', type: 'cta', title: 'Contact' }, rwAuth, store)).section as { id: string };

  await executeMcpTool('apply_section_animation', { portfolioId: 'jean-pro-2026', applyToAll: true, animation: { entrance: 'blur-in', durationMs: 650 } }, rwAuth, store);
  await executeMcpTool('reset_portfolio_animations', { portfolioId: 'jean-pro-2026' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.motion?.preset, 'none');

  await executeMcpTool('rename_navbar_item', { portfolioId: 'jean-pro-2026', sectionId: secA.id, label: 'Aide' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.navbar?.items.find((i) => i.sectionId === secA.id)?.label, 'Aide');
  await executeMcpTool('toggle_navbar_item_visibility', { portfolioId: 'jean-pro-2026', sectionId: secA.id, hidden: true }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.navbar?.items.find((i) => i.sectionId === secA.id)?.hidden, true);
  await executeMcpTool('reorder_navbar_items', { portfolioId: 'jean-pro-2026', orderedSectionIds: [secB.id, secA.id] }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.navbar?.items[0].sectionId, secB.id);

  await executeMcpTool('update_section_title_subtitle', { portfolioId: 'jean-pro-2026', sectionId: secA.id, title: 'Questions', subtitle: 'Réponses' }, rwAuth, store);
  await executeMcpTool('update_section_visual_style', { portfolioId: 'jean-pro-2026', sectionId: secA.id, visualStyle: { background: 'aurora', alignment: 'center' } }, rwAuth, store);
  await executeMcpTool('update_section_layout', { portfolioId: 'jean-pro-2026', sectionId: secA.id, layout: 'bento' }, rwAuth, store);
  await executeMcpTool('move_section_to_position', { portfolioId: 'jean-pro-2026', sectionId: secB.id, position: 0 }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.sections?.[0].id, secB.id);
  await executeMcpTool('enable_only_sections', { portfolioId: 'jean-pro-2026', sectionIds: [secB.id] }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.sections?.find((s) => s.id === secA.id)?.enabled, false);
  assert.equal(rows[0].snapshot.portfolioData?.sections?.find((s) => s.id === secB.id)?.enabled, true);

  // Collections, lists, skills, project metadata, references
  await executeMcpTool('bulk_upsert_skills', { portfolioId: 'jean-pro-2026', skills: [{ name: 'typescript', level: 4 }, { name: 'Docker', level: 5 }] }, rwAuth, store);
  assert.equal(rows[0].snapshot.skills.length, 2);
  const dockerId = rows[0].snapshot.skills.find((s) => s.name === 'Docker')!.id;
  await executeMcpTool('reorder_collection_items', { portfolioId: 'jean-pro-2026', collection: 'skills', orderedIds: [dockerId] }, rwAuth, store);
  assert.equal(rows[0].snapshot.skills[0].id, dockerId);

  await executeMcpTool('add_string_list_entry', { portfolioId: 'jean-pro-2026', listName: 'interests', value: 'Robotique' }, rwAuth, store);
  assert.deepEqual(rows[0].snapshot.interests, ['Robotique']);
  await executeMcpTool('remove_string_list_entry', { portfolioId: 'jean-pro-2026', listName: 'interests', value: 'robotique' }, rwAuth, store);
  assert.deepEqual(rows[0].snapshot.interests, []);

  await executeMcpTool('update_portfolio_references', { portfolioId: 'jean-pro-2026', references: 'Disponibles sur demande.' }, rwAuth, store);
  assert.equal(rows[0].snapshot.references, 'Disponibles sur demande.');

  const prj = (await executeMcpTool('upsert_portfolio_item', { portfolioId: 'jean-pro-2026', collection: 'projects', item: { title: 'Atlas' } }, rwAuth, store)).item as { id: string };
  await executeMcpTool('update_project_metadata', { portfolioId: 'jean-pro-2026', projectId: prj.id, category: 'Cloud', linkUrl: 'https://atlas.dev', tags: ['AWS'] }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.projectMeta?.[prj.id]?.category, 'Cloud');

  // Gallery label & guarded clear
  const addedImg = await executeMcpTool('manage_portfolio_media', { portfolioId: 'jean-pro-2026', action: 'add', url: 'https://cdn.example.com/a.png', label: 'Old' }, rwAuth, store);
  const imgId = (addedImg.galleryImages as Array<{ id: string }>)[0].id;
  await executeMcpTool('set_portfolio_image_label', { portfolioId: 'jean-pro-2026', imageId: imgId, label: 'New Cover' }, rwAuth, store);
  assert.equal(rows[0].snapshot.portfolioData?.galleryImages?.[0]?.label, 'New Cover');
  await assert.rejects(() => executeMcpTool('clear_portfolio_gallery', { portfolioId: 'jean-pro-2026' }, rwAuth, store), McpToolError);
  const cleared = await executeMcpTool('clear_portfolio_gallery', { portfolioId: 'jean-pro-2026', confirmClear: true }, rwAuth, store);
  assert.equal(cleared.removedCount, 1);

  // Paid template lock enforcement
  store.checkTemplateAccess = async (tplId) =>
    tplId === 'morgan-royal' ? { allowed: false, priceCredits: 50 } : { allowed: true, priceCredits: 0 };
  await assert.rejects(
    () => executeMcpTool('update_cv_document_template', { portfolioId: 'jean-pro-2026', templateId: 'morgan-royal' }, rwAuth, store),
    (err: unknown) => err instanceof McpToolError && err.code === -32003
  );
  await executeMcpTool('update_cv_document_template', { portfolioId: 'jean-pro-2026', templateId: 'jonathan-navy', accentOverride: '#0ea5e9' }, rwAuth, store);
  assert.equal(rows[0].snapshot.templateId, 'jonathan-navy');
  assert.equal(rows[0].snapshot.accentOverride, '#0EA5E9');

  // Mark all messages read
  store.markAllMessagesRead = async () => 3;
  const markedAll = await executeMcpTool('mark_all_messages_read', { portfolioId: 'jean-pro-2026' }, rwAuth, store);
  assert.equal(markedAll.updatedCount, 3);
});




