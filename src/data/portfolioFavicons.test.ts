import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PORTFOLIO_FAVICON_PRESETS,
  buildPresetFaviconDataUri,
  normalizeFaviconConfig,
  resolvePortfolioFavicon,
  sanitizeFaviconUrl,
} from './portfolioFavicons';
import { normalizePortfolioData } from '../utils/portfolioHelpers';
import { INITIAL_CV_DOCUMENT } from '../data/defaultData';

test('exposes exactly 50 unique favicon presets with valid SVG data URIs', () => {
  assert.equal(PORTFOLIO_FAVICON_PRESETS.length, 50);
  const ids = new Set(PORTFOLIO_FAVICON_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 50);

  for (const preset of PORTFOLIO_FAVICON_PRESETS) {
    assert.ok(preset.label.trim().length > 0, `Missing label for ${preset.id}`);
    const uri = buildPresetFaviconDataUri(preset);
    assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'));
    const decoded = decodeURIComponent(uri.replace('data:image/svg+xml;charset=utf-8,', ''));
    assert.ok(decoded.startsWith('<svg '));
    assert.ok(decoded.endsWith('</svg>'));
    assert.ok(!decoded.includes('<script'));
  }
});

test('sanitizeFaviconUrl accepts safe URLs and rejects dangerous schemes', () => {
  assert.equal(
    sanitizeFaviconUrl('https://cdn.example.com/favicon.png'),
    'https://cdn.example.com/favicon.png'
  );
  assert.equal(
    sanitizeFaviconUrl('/uploads/portfolio/pf-123.webp'),
    '/uploads/portfolio/pf-123.webp'
  );
  assert.equal(sanitizeFaviconUrl('http://example.com/favicon.png'), '');
  assert.equal(sanitizeFaviconUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeFaviconUrl('data:image/svg+xml,<svg onload=alert(1)/>'), '');
  assert.equal(sanitizeFaviconUrl('/uploads/../config.php'), '');
});

test('normalizeFaviconConfig and resolvePortfolioFavicon work for default, preset, and custom modes', () => {
  assert.equal(resolvePortfolioFavicon(undefined), null);
  assert.equal(resolvePortfolioFavicon({ mode: 'default' }), null);

  const presetCfg = normalizeFaviconConfig({ mode: 'preset', presetId: 'terminal-dark' });
  assert.deepEqual(presetCfg, { mode: 'preset', presetId: 'terminal-dark' });
  const resolvedPreset = resolvePortfolioFavicon(presetCfg);
  assert.ok(resolvedPreset);
  assert.equal(resolvedPreset.type, 'image/svg+xml');
  assert.equal(resolvedPreset.isCustom, false);

  assert.equal(normalizeFaviconConfig({ mode: 'preset', presetId: 'does-not-exist' }), undefined);

  const customCfg = normalizeFaviconConfig({
    mode: 'custom',
    customUrl: 'https://cdn.example.com/icon.webp',
  });
  assert.deepEqual(customCfg, {
    mode: 'custom',
    customUrl: 'https://cdn.example.com/icon.webp',
  });
  const resolvedCustom = resolvePortfolioFavicon(customCfg);
  assert.ok(resolvedCustom);
  assert.equal(resolvedCustom.type, 'image/webp');
  assert.equal(resolvedCustom.isCustom, true);

  assert.equal(
    normalizeFaviconConfig({ mode: 'custom', customUrl: 'javascript:alert(1)' }),
    undefined
  );
});

test('normalizePortfolioData preserves valid favicon config and drops invalid ones', () => {
  const valid = normalizePortfolioData({
    ...INITIAL_CV_DOCUMENT,
    portfolioData: {
      themeId: 'agency-yellow',
      availabilityText: '',
      headline: '',
      subheadline: '',
      badgeLabel: '',
      quoteText: '',
      ctaPrimaryLabel: '',
      ctaSecondaryLabel: '',
      signatureName: '',
      valuesTicker: [],
      stats: [],
      services: [],
      experts: [],
      testimonials: [],
      projectMeta: {},
      galleryImages: [],
      socialLinks: {},
      favicon: { mode: 'preset', presetId: 'briefcase-cobalt' },
    },
  });
  assert.deepEqual(valid.favicon, { mode: 'preset', presetId: 'briefcase-cobalt' });

  const invalid = normalizePortfolioData({
    ...INITIAL_CV_DOCUMENT,
    portfolioData: {
      themeId: 'agency-yellow',
      availabilityText: '',
      headline: '',
      subheadline: '',
      badgeLabel: '',
      quoteText: '',
      ctaPrimaryLabel: '',
      ctaSecondaryLabel: '',
      signatureName: '',
      valuesTicker: [],
      stats: [],
      services: [],
      experts: [],
      testimonials: [],
      projectMeta: {},
      galleryImages: [],
      socialLinks: {},
      favicon: { mode: 'custom', customUrl: 'javascript:evil()' },
    },
  });
  assert.equal(invalid.favicon, undefined);
});
