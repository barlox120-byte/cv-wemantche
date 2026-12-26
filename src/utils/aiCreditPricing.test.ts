import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_ACTION_KEYS,
  DEFAULT_AI_ACTION_COSTS,
  formatAiActionCostLabel,
  formatAiActionCostShort,
  formatAiActionDelta,
  getAiActionCostCredits,
  isValidAiActionKey,
  mergeAiActionCosts,
} from './aiCreditPricing.ts';

test('isValidAiActionKey accepts only known AI action keys', () => {
  for (const key of AI_ACTION_KEYS) {
    assert.equal(isValidAiActionKey(key), true);
  }
  assert.equal(isValidAiActionKey('unknown_action'), false);
  assert.equal(isValidAiActionKey(''), false);
  assert.equal(isValidAiActionKey(null), false);
});

test('mergeAiActionCosts merges overrides while preserving defaults and 0 (free)', () => {
  const merged = mergeAiActionCosts({
    ai_bullet_enhance: 0,
    ai_studio_generate: 15,
    ai_ats_analysis: -4,
    extra_key: 99,
  });
  assert.equal(merged.ai_bullet_enhance, 0);
  assert.equal(merged.ai_studio_generate, 15);
  assert.equal(merged.ai_ats_analysis, DEFAULT_AI_ACTION_COSTS.ai_ats_analysis);
  assert.equal(merged.ai_cover_letter, DEFAULT_AI_ACTION_COSTS.ai_cover_letter);
  assert.equal('extra_key' in merged, false);
});

test('getAiActionCostCredits returns override, 0 for free, or fallback', () => {
  assert.equal(getAiActionCostCredits('ai_bullet_enhance', { ai_bullet_enhance: 0 }), 0);
  assert.equal(getAiActionCostCredits('ai_bullet_enhance', { ai_bullet_enhance: 7.9 }), 7);
  assert.equal(getAiActionCostCredits('ai_cover_letter', {}), DEFAULT_AI_ACTION_COSTS.ai_cover_letter);
  assert.equal(getAiActionCostCredits('ai_cover_letter', null), DEFAULT_AI_ACTION_COSTS.ai_cover_letter);
});

test('formatting helpers render Gratuit or credit amounts cleanly', () => {
  assert.equal(formatAiActionCostShort(0), 'Gratuit');
  assert.equal(formatAiActionCostShort(5), '5 cr.');
  assert.equal(formatAiActionCostLabel(0), 'Gratuit');
  assert.match(formatAiActionCostLabel(5), /5 cr\. \(50 FCFA\)/);
  assert.equal(formatAiActionDelta(0), 'gratuit');
  assert.equal(formatAiActionDelta(2), '-2 cr.');
});
