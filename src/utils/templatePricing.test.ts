import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TEMPLATE_PRICE_CREDITS,
  formatTemplatePriceCredits,
  formatTemplatePriceLabel,
  formatTemplatePriceShort,
  getEffectiveTemplatePriceCredits,
  getTemplatePriceCredits,
  isTemplateUnlockedForUser,
  recommendCreditPackForShortfall,
  validateTemplatePriceInput,
} from './templatePricing';

test('getTemplatePriceCredits falls back to 0 for missing or negative entries', () => {
  assert.equal(getTemplatePriceCredits('mathew-gold', { 'mathew-gold': 50 }), 50);
  assert.equal(getTemplatePriceCredits('unknown', { 'mathew-gold': 50 }), 0);
  assert.equal(getTemplatePriceCredits('bad', { bad: -10 }), 0);
  assert.equal(getTemplatePriceCredits('mathew-gold', null), 0);
});

test('formatTemplatePriceLabel and short label display Gratuit or FCFA equivalent', () => {
  assert.equal(formatTemplatePriceLabel(0), 'Gratuit');
  assert.equal(formatTemplatePriceShort(0), 'Gratuit');
  assert.match(formatTemplatePriceLabel(50), /500 FCFA \(50 cr\)/);
  assert.match(formatTemplatePriceShort(120), /1\s?200 FCFA/);
});

test('formatTemplatePriceCredits displays strictly credits or Gratuit', () => {
  assert.equal(formatTemplatePriceCredits(0), 'Gratuit');
  assert.equal(formatTemplatePriceCredits(1), '1 crédit');
  assert.equal(formatTemplatePriceCredits(100), '100 crédits');
  assert.match(formatTemplatePriceCredits(1200), /1\s?200 crédits/);
});

test('getEffectiveTemplatePriceCredits defaults to 100 credits (1000 FCFA)', () => {
  assert.equal(DEFAULT_TEMPLATE_PRICE_CREDITS, 100);
  assert.equal(getEffectiveTemplatePriceCredits('unknown', {}), 100);
  assert.equal(getEffectiveTemplatePriceCredits('mathew-gold', { 'mathew-gold': 0 }), 100);
  assert.equal(getEffectiveTemplatePriceCredits('mathew-gold', { 'mathew-gold': 150 }), 150);
});

test('isTemplateUnlockedForUser handles free, admin, active pass, unlocked, and locked templates', () => {
  assert.equal(
    isTemplateUnlockedForUser({ templateId: 'a', priceCredits: 0, unlockedIds: [] }),
    true
  );
  assert.equal(
    isTemplateUnlockedForUser({ templateId: 'a', priceCredits: 100, unlockedIds: [], isAdmin: true }),
    true
  );
  assert.equal(
    isTemplateUnlockedForUser({ templateId: 'a', priceCredits: 100, unlockedIds: [], hasActivePass: true }),
    true
  );
  assert.equal(
    isTemplateUnlockedForUser({ templateId: 'a', priceCredits: 100, unlockedIds: ['a'] }),
    true
  );
  assert.equal(
    isTemplateUnlockedForUser({ templateId: 'a', priceCredits: 100, unlockedIds: ['b'] }),
    false
  );
  assert.equal(
    isTemplateUnlockedForUser({
      templateId: 'sprint-1',
      priceCredits: 100,
      unlockedIds: [],
      hasActivePass: true,
      passIncludedTemplateIds: ['sprint-1', 'sprint-2'],
    }),
    true
  );
  assert.equal(
    isTemplateUnlockedForUser({
      templateId: 'extra-20',
      priceCredits: 100,
      unlockedIds: [],
      hasActivePass: true,
      passIncludedTemplateIds: ['sprint-1', 'sprint-2'],
    }),
    false
  );
  assert.equal(
    isTemplateUnlockedForUser({
      templateId: 'extra-20',
      priceCredits: 100,
      unlockedIds: ['extra-20'],
      hasActivePass: true,
      passIncludedTemplateIds: ['sprint-1', 'sprint-2'],
    }),
    true
  );
});

test('validateTemplatePriceInput validates credits and FCFA sums', () => {
  assert.deepEqual(validateTemplatePriceInput({ unit: 'credits', rawValue: 0 }), {
    ok: true,
    priceCredits: 0,
  });
  assert.deepEqual(validateTemplatePriceInput({ unit: 'credits', rawValue: '75' }), {
    ok: true,
    priceCredits: 75,
  });
  assert.deepEqual(validateTemplatePriceInput({ unit: 'xof', rawValue: '1 500' }), {
    ok: true,
    priceCredits: 150,
  });
  assert.equal(validateTemplatePriceInput({ unit: 'credits', rawValue: -5 }).ok, false);
  assert.equal(validateTemplatePriceInput({ unit: 'credits', rawValue: 12.5 }).ok, false);
  assert.equal(validateTemplatePriceInput({ unit: 'xof', rawValue: 5 }).ok, false);
  assert.equal(validateTemplatePriceInput({ unit: 'credits', rawValue: 200000 }).ok, false);
});

test('recommendCreditPackForShortfall selects smallest covering pack or largest available', () => {
  const packs = [
    { id: 'p50', credits: 50, price: 500 },
    { id: 'p100', credits: 100, price: 1000 },
    { id: 'p200', credits: 200, price: 2000 },
    { id: 'p500', credits: 500, price: 5000 },
  ];
  assert.equal(recommendCreditPackForShortfall(30, packs)?.id, 'p50');
  assert.equal(recommendCreditPackForShortfall(50, packs)?.id, 'p50');
  assert.equal(recommendCreditPackForShortfall(120, packs)?.id, 'p200');
  assert.equal(recommendCreditPackForShortfall(900, packs)?.id, 'p500');
  assert.equal(recommendCreditPackForShortfall(50, []), null);
});
