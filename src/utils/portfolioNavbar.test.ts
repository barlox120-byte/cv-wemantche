import test from 'node:test';
import assert from 'node:assert/strict';
import type { PortfolioSection } from '../types/wemantche';
import {
  classifyTrafficSource,
  formatEventTypeLabel,
  formatSourceLabel,
  getDefaultNavbarConfig,
  normalizeNavbarConfig,
  resolveNavbarCustomLinks,
  resolveNavbarLinks,
  sanitizeNavbarHref,
} from './portfolioNavbar';

const SAMPLE_SECTIONS: PortfolioSection[] = [
  { id: 'sec-about', type: 'about', title: 'À propos', order: 0, enabled: true, data: {} },
  { id: 'sec-projects', type: 'projects', title: 'Mes projets', order: 1, enabled: true, data: {} },
  { id: 'sec-faq', type: 'faq', title: 'FAQ', order: 2, enabled: true, data: {} },
  { id: 'sec-skills', type: 'skills', title: 'Compétences', order: 3, enabled: false, data: {} },
];

test('normalizeNavbarConfig defaults to floating capsule style and auto-populates visible core sections', () => {
  const cfg = normalizeNavbarConfig(undefined, SAMPLE_SECTIONS);
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.style, 'floating');
  assert.equal(cfg.surface, 'glass');
  assert.equal(cfg.radius, 'pill');
  assert.equal(cfg.showScrollSpy, true);
  assert.equal(cfg.showBrand, true);
  assert.equal(cfg.showContactButton, true);
  assert.equal(cfg.contactLabel, 'Contact');
  assert.equal(cfg.items.length, 4);
  assert.deepEqual(cfg.customLinks, []);
  assert.equal(cfg.items.find((i) => i.sectionId === 'sec-about')?.hidden, false);
  assert.equal(cfg.items.find((i) => i.sectionId === 'sec-projects')?.hidden, false);
  assert.equal(cfg.items.find((i) => i.sectionId === 'sec-faq')?.hidden, true);

  const reset = getDefaultNavbarConfig(SAMPLE_SECTIONS);
  assert.equal(reset.style, 'floating');
  assert.equal(reset.surface, 'glass');
  assert.equal(reset.radius, 'pill');
});

test('normalizeNavbarConfig supports floating-dock/sticky/static styles, brandLabel, surface, radius, renames, reorders, and prunes orphan ids', () => {
  const cfg = normalizeNavbarConfig(
    {
      enabled: true,
      style: 'floating-dock',
      brandLabel: 'Studio Enoch',
      surface: 'solid',
      radius: 'rounded',
      showScrollSpy: false,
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
  assert.equal(cfg.style, 'floating-dock');
  assert.equal(cfg.brandLabel, 'Studio Enoch');
  assert.equal(cfg.surface, 'solid');
  assert.equal(cfg.radius, 'rounded');
  assert.equal(cfg.showScrollSpy, false);
  assert.equal(cfg.showBrand, false);
  assert.equal(cfg.contactLabel, 'Discutons ensemble');
  assert.deepEqual(
    cfg.items.map((i) => i.sectionId),
    ['sec-projects', 'sec-about', 'sec-faq', 'sec-skills']
  );
  assert.equal(cfg.items[0].label, 'Réalisations');
  assert.equal(cfg.items[1].hidden, true);

  const fallbackCfg = normalizeNavbarConfig({ style: 'invalid-style' }, SAMPLE_SECTIONS);
  assert.equal(fallbackCfg.style, 'floating');
  const validSticky = normalizeNavbarConfig({ style: 'sticky' }, SAMPLE_SECTIONS);
  assert.equal(validSticky.style, 'sticky');
  const validStatic = normalizeNavbarConfig({ style: 'static' }, SAMPLE_SECTIONS);
  assert.equal(validStatic.style, 'static');
});

test('sanitizeNavbarHref and customLinks block unsafe schemes and cap at 4 links', () => {
  assert.equal(sanitizeNavbarHref('javascript:alert(1)'), '');
  assert.equal(sanitizeNavbarHref('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeNavbarHref('https://github.com/wemantche'), 'https://github.com/wemantche');
  assert.equal(sanitizeNavbarHref('mailto:contact@wemantche.com'), 'mailto:contact@wemantche.com');
  assert.equal(sanitizeNavbarHref('tel:+22901020304'), 'tel:+22901020304');
  assert.equal(sanitizeNavbarHref('#pf-contact'), '#pf-contact');

  const cfg = normalizeNavbarConfig(
    {
      enabled: true,
      customLinks: [
        { id: 'bad', label: 'Evil', href: 'javascript:alert(1)' },
        { id: 'gh', label: 'GitHub', href: 'https://github.com/user' },
        { id: 'li', label: 'LinkedIn', href: 'https://linkedin.com/in/user', hidden: true },
        { id: 'mail', label: 'E-mail', href: 'mailto:a@b.com' },
        { id: 'top', label: 'Contact', href: '#pf-contact' },
        { id: 'extra', label: 'Trop', href: 'https://example.com' },
      ],
    },
    SAMPLE_SECTIONS
  );
  assert.equal(cfg.customLinks?.length, 4);
  assert.deepEqual(
    cfg.customLinks?.map((l) => l.id),
    ['gh', 'li', 'mail', 'top']
  );

  const visibleCustom = resolveNavbarCustomLinks(cfg, SAMPLE_SECTIONS);
  assert.deepEqual(
    visibleCustom.map((l) => l.id),
    ['gh', 'mail', 'top']
  );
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
