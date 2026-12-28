import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CV_DOCUMENT } from '../data/defaultData';
import {
  DEFAULT_HERO_VARIANT,
  PORTFOLIO_HERO_VARIANTS,
  resolveHeroVariant,
} from '../data/portfolioHeroes';
import type { PortfolioThemeId } from '../types/wemantche';
import { normalizePortfolioData } from './portfolioHelpers';
import { applyThemeSwitchToPortfolioData } from './portfolioUnified';

test('catalog defines default plus all 4 custom switchable hero layouts', () => {
  assert.equal(PORTFOLIO_HERO_VARIANTS.length, 5);
  assert.deepEqual(
    PORTFOLIO_HERO_VARIANTS.map((h) => h.id),
    ['theme-default', 'centered-arch', 'editorial-glow', 'geometric-circle', 'glass-showcase']
  );
  assert.equal(resolveHeroVariant('unknown-hero'), DEFAULT_HERO_VARIANT);
  assert.equal(resolveHeroVariant('glass-showcase'), 'glass-showcase');
});

test('heroVariant is preserved across normalizePortfolioData and every theme switch', () => {
  const base = normalizePortfolioData(INITIAL_CV_DOCUMENT, 'agency-yellow');
  const withHero = { ...base, heroVariant: 'centered-arch' as const };
  const doc = { ...INITIAL_CV_DOCUMENT, portfolioData: withHero };

  const themes: PortfolioThemeId[] = [
    'agency-yellow',
    'designer-amber',
    'dev-minimal',
    'uiux-sunny',
    'classic-a4',
  ];

  let current = withHero as typeof base;
  for (const theme of themes) {
    current = applyThemeSwitchToPortfolioData(current, theme);
    assert.equal(current.heroVariant, 'centered-arch');
    const normalized = normalizePortfolioData({ ...doc, portfolioData: current }, theme);
    assert.equal(normalized.heroVariant, 'centered-arch');
  }
});
