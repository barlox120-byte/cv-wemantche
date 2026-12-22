import test from 'node:test';
import assert from 'node:assert/strict';
import type { PortfolioSection } from '../types/wemantche';
import {
  classifyTrafficSource,
  formatEventTypeLabel,
  formatSourceLabel,
  normalizeNavbarConfig,
  resolveNavbarLinks,
} from './portfolioNavbar';

const SAMPLE_SECTIONS: PortfolioSection[] = [
  { id: 'sec-about', type: 'about', title: 'À propos', order: 0, enabled: true, data: {} },
  { id: 'sec-projects', type: 'projects', title: 'Mes projets', order: 1, enabled: true, data: {} },
  { id: 'sec-faq', type: 'faq', title: 'FAQ', order: 2, enabled: true, data: {} },
  { id: 'sec-skills', type: 'skills', title: 'Compétences', order: 3, enabled: false, data: {} },
];

test('normalizeNavbarConfig defaults to sticky style and auto-populates visible core sections', () => {
  const cfg = normalizeNavbarConfig(undefined, SAMPLE_SECTIONS);
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.style, 'sticky');
  assert.equal(cfg.showBrand, true);
  assert.equal(cfg.showContactButton, true);
  assert.equal(cfg.contactLabel, 'Contact');
  assert.equal(cfg.items.length, 4);
  assert.equal(cfg.items.find((i) => i.sectionId === 'sec-about')?.hidden, false);
  assert.equal(cfg.items.find((i) => i.sectionId === 'sec-projects')?.hidden, false);
  assert.equal(cfg.items.find((i) => i.sectionId === 'sec-faq')?.hidden, true);
});

test('normalizeNavbarConfig supports floating/static styles, renames, reorders, and prunes orphan ids', () => {
  const cfg = normalizeNavbarConfig(
    {
      enabled: true,
      style: 'floating',
      showBrand: false,
      showContactButton: true,
      contactLabel: 'Discutons ensemble',
      items: [
        { sectionId: 'sec-projects', label: 'Réalisations', hidden: false },
        { sectionId: 'sec-orphan', label: 'Introuvable', hidden: false },
        { sectionId: 'sec-about', label: 'Bio', hidden: true },
      ],
    },
    SAMPLE_SECTIONS
  );
  assert.equal(cfg.style, 'floating');
  assert.equal(cfg.showBrand, false);
  assert.equal(cfg.contactLabel, 'Discutons ensemble');
  assert.deepEqual(
    cfg.items.map((i) => i.sectionId),
    ['sec-projects', 'sec-about', 'sec-faq', 'sec-skills']
  );
  assert.equal(cfg.items[0].label, 'Réalisations');
  assert.equal(cfg.items[1].hidden, true);

  const staticCfg = normalizeNavbarConfig({ style: 'invalid-style' }, SAMPLE_SECTIONS);
  assert.equal(staticCfg.style, 'sticky');
  const validStatic = normalizeNavbarConfig({ style: 'static' }, SAMPLE_SECTIONS);
  assert.equal(validStatic.style, 'static');
});

test('resolveNavbarLinks skips hidden and disabled sections and respects enabled flag', () => {
  const links = resolveNavbarLinks(
    {
      enabled: true,
      style: 'floating',
      showBrand: true,
      showContactButton: true,
      contactLabel: 'Contact',
      items: [
        { sectionId: 'sec-projects', label: 'Travaux', hidden: false },
        { sectionId: 'sec-skills', label: 'Stack', hidden: false },
        { sectionId: 'sec-about', label: 'Profil', hidden: true },
      ],
    },
    SAMPLE_SECTIONS
  );
  assert.deepEqual(links, [{ id: 'sec-projects', targetId: 'pf-sec-sec-projects', label: 'Travaux' }]);

  const disabled = resolveNavbarLinks(
    {
      enabled: false,
      style: 'sticky',
      showBrand: true,
      showContactButton: false,
      contactLabel: 'Contact',
      items: [{ sectionId: 'sec-projects', label: 'Travaux', hidden: false }],
    },
    SAMPLE_SECTIONS
  );
  assert.deepEqual(disabled, []);
});

test('classifyTrafficSource classifies explicit UTM/src tags and HTTP referrers', () => {
  assert.equal(classifyTrafficSource('qr'), 'qr');
  assert.equal(classifyTrafficSource('qrcode'), 'qr');
  assert.equal(classifyTrafficSource('linkedin'), 'linkedin');
  assert.equal(classifyTrafficSource('newsletter'), 'email');
  assert.equal(classifyTrafficSource('wa'), 'whatsapp');
  assert.equal(classifyTrafficSource(null, 'https://www.linkedin.com/feed/'), 'linkedin');
  assert.equal(classifyTrafficSource(null, 'https://www.google.com/search?q=cv'), 'google');
  assert.equal(classifyTrafficSource(null, 'https://github.com/user/repo'), 'github');
  assert.equal(classifyTrafficSource(null, null), 'direct');
  assert.equal(classifyTrafficSource(null, 'https://example.org/blog'), 'other');
});

test('formatSourceLabel and formatEventTypeLabel return clear French labels', () => {
  assert.equal(formatSourceLabel('qr'), 'QR Code');
  assert.equal(formatSourceLabel('linkedin'), 'LinkedIn');
  assert.equal(formatSourceLabel('direct'), 'Accès direct');
  assert.equal(formatEventTypeLabel('pdf_download'), 'Téléchargement PDF');
  assert.equal(formatEventTypeLabel('contact_submit'), 'Message envoyé');
});
