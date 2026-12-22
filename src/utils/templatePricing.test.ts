import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTemplatePriceLabel,
  formatTemplatePriceShort,
  getTemplatePriceCredits,
  isTemplateUnlockedForUser,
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

test('isTemplateUnlockedForUser handles free, admin, unlocked, and locked templates', () => {
  assert.equal(
    isTemplateUnlockedForUser({ templateId: 'a', priceCredits: 0, unlockedIds: [] }),
    true
  );
  assert.equal(
    isTemplateUnlockedForUser({ templateId: 'a', priceCredits: 100, unlockedIds: [], isAdmin: true }),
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
