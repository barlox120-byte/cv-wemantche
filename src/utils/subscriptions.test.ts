import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PASS_RESEARCH_TEMPLATE_IDS,
  PASS_SPRINT_TEMPLATE_IDS,
  buildSubscriptionPackId,
  computeRemainingDays,
  computeSubscriptionEntitlements,
  formatSubscriptionPriceLabel,
  getPassIncludedTemplateIds,
  getPassTemplateLimit,
  hasActiveAiSubscription,
  hasActiveOnlineCvSubscription,
  parseSubscriptionPlanKeyFromPackId,
  summarizeActiveSubscriptions,
  validateSubscriptionPlanInput,
  type UserSubscriptionRecord,
} from './subscriptions.ts';

test('packId round-trip for monthly subscription plans', () => {
  assert.equal(buildSubscriptionPackId('ai_monthly'), 'sub:ai_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:ai_monthly'), 'ai_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:online_cv_monthly'), 'online_cv_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:pro_bundle_monthly'), 'pro_bundle_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:unknown_plan'), null);
  assert.equal(parseSubscriptionPlanKeyFromPackId('candidature'), null);
});

test('entitlements detect active AI and online CV subscriptions accurately', () => {
  const now = Date.parse('2026-06-01T12:00:00.000Z');
  const futureAi = '2026-07-01T12:00:00.000Z';
  const expiredOnline = '2026-05-01T12:00:00.000Z';
  const futureBundle = '2026-08-01T12:00:00.000Z';

  const subs: UserSubscriptionRecord[] = [
    {
      id: '1',
      userId: 'u1',
      planKey: 'ai_monthly',
      status: 'active',
      priceXof: 2000,
      startsAt: '2026-06-01T00:00:00.000Z',
      expiresAt: futureAi,
      includesAi: true,
      includesOnlineCv: false,
    },
    {
      id: '2',
      userId: 'u1',
      planKey: 'online_cv_monthly',
      status: 'active',
      priceXof: 1500,
      startsAt: '2026-04-01T00:00:00.000Z',
      expiresAt: expiredOnline,
      includesAi: false,
      includesOnlineCv: true,
    },
    {
      id: '3',
      userId: 'u1',
      planKey: 'pro_bundle_monthly',
      status: 'revoked',
      priceXof: 3000,
      startsAt: '2026-06-01T00:00:00.000Z',
      expiresAt: futureBundle,
      includesAi: true,
      includesOnlineCv: true,
    },
  ];

  assert.equal(hasActiveAiSubscription(subs, now), true);
  assert.equal(hasActiveOnlineCvSubscription(subs, now), false);

  const ent = computeSubscriptionEntitlements(subs, now);
  assert.equal(ent.aiExpiresAt, futureAi);
  assert.equal(ent.onlineCvExpiresAt, null);
  assert.equal(ent.passTemplateLimit, 5);
  assert.deepEqual(ent.passIncludedTemplateIds, [...PASS_SPRINT_TEMPLATE_IDS]);
  assert.deepEqual(ent.activePlanKeys, ['ai_monthly']);
  assert.equal(computeRemainingDays(futureAi, now), 30);
  assert.equal(computeRemainingDays(expiredOnline, now), 0);
});

test('pass template limits grant 5 templates for Sprint, 13 for Research, and 0 for Portfolio', () => {
  assert.equal(getPassTemplateLimit('ai_monthly'), 5);
  assert.equal(getPassTemplateLimit('pro_bundle_monthly'), 13);
  assert.equal(getPassTemplateLimit('online_cv_monthly'), 0);
  assert.equal(PASS_SPRINT_TEMPLATE_IDS.length, 5);
  assert.equal(PASS_RESEARCH_TEMPLATE_IDS.length, 13);
  for (const id of PASS_SPRINT_TEMPLATE_IDS) {
    assert.ok(
      getPassIncludedTemplateIds('pro_bundle_monthly').includes(id),
      `Research pass should include Sprint template ${id}`
    );
  }
  const now = Date.parse('2026-06-01T12:00:00.000Z');
  const entResearch = computeSubscriptionEntitlements(
    [
      {
        id: 'r1',
        userId: 'u1',
        planKey: 'pro_bundle_monthly',
        status: 'active',
        priceXof: 6000,
        startsAt: '2026-06-01T00:00:00.000Z',
        expiresAt: '2026-08-30T12:00:00.000Z',
        includesAi: true,
        includesOnlineCv: true,
      },
    ],
    now
  );
  assert.equal(entResearch.passTemplateLimit, 13);
  assert.equal(entResearch.passIncludedTemplateIds.length, 13);
});

test('validateSubscriptionPlanInput enforces integer bounds', () => {
  const valid = validateSubscriptionPlanInput({
    name: 'Pack IA Pro',
    priceXof: 2500,
    durationDays: 30,
    isActive: true,
  });
  assert.equal(valid.ok, true);

  const negPrice = validateSubscriptionPlanInput({ priceXof: -500, durationDays: 30 });
  assert.equal(negPrice.ok, false);

  const badDuration = validateSubscriptionPlanInput({ priceXof: 1500, durationDays: 0 });
  assert.equal(badDuration.ok, false);

  const floatPrice = validateSubscriptionPlanInput({ priceXof: 1500.5, durationDays: 30 });
  assert.equal(floatPrice.ok, false);
});

test('formatSubscriptionPriceLabel handles 30j, 90j, and annual passes', () => {
  assert.equal(formatSubscriptionPriceLabel(0, 30), 'Gratuit / 30 jours');
  assert.match(formatSubscriptionPriceLabel(3000, 30), /3[\s\u00a0\u202f]000 FCFA \/ 30 jours/);
  assert.match(formatSubscriptionPriceLabel(6000, 90), /6[\s\u00a0\u202f]000 FCFA \/ 90 jours/);
  assert.match(formatSubscriptionPriceLabel(8000, 365), /8[\s\u00a0\u202f]000 FCFA \/ an/);
  assert.match(formatSubscriptionPriceLabel(1000, 1), /1[\s\u00a0\u202f]000 FCFA \/ jour/);
});

test('summarizeActiveSubscriptions prioritizes bundle, deduplicates by plan, and lists perks', () => {
  const now = Date.parse('2026-06-01T12:00:00.000Z');
  const empty = summarizeActiveSubscriptions([], undefined, now);
  assert.equal(empty.hasAny, false);
  assert.equal(empty.primary, null);
  assert.equal(empty.totalCount, 0);

  const summary = summarizeActiveSubscriptions(
    [
      {
        id: 'o1',
        userId: 'u1',
        planKey: 'online_cv_monthly',
        status: 'active',
        priceXof: 1000,
        startsAt: '2026-06-01T00:00:00.000Z',
        expiresAt: '2026-07-01T12:00:00.000Z',
        includesAi: false,
        includesOnlineCv: true,
      },
      {
        id: 'a1',
        userId: 'u1',
        planKey: 'ai_monthly',
        status: 'active',
        priceXof: 3000,
        startsAt: '2026-05-01T00:00:00.000Z',
        expiresAt: '2026-06-11T12:00:00.000Z',
        includesAi: true,
        includesOnlineCv: false,
      },
      {
        id: 'a2',
        userId: 'u1',
        planKey: 'ai_monthly',
        status: 'active',
        priceXof: 3000,
        startsAt: '2026-06-01T00:00:00.000Z',
        expiresAt: '2026-07-11T12:00:00.000Z',
        includesAi: true,
        includesOnlineCv: false,
      },
      {
        id: 'exp1',
        userId: 'u1',
        planKey: 'pro_bundle_monthly',
        status: 'active',
        priceXof: 6000,
        startsAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2026-04-01T00:00:00.000Z',
        includesAi: true,
        includesOnlineCv: true,
      },
    ],
    undefined,
    now
  );

  assert.equal(summary.hasAny, true);
  assert.equal(summary.totalCount, 2);
  assert.equal(summary.primary?.planKey, 'ai_monthly');
  assert.equal(summary.primary?.remainingDays, 40);
  assert.equal(summary.items[1]?.planKey, 'online_cv_monthly');
  assert.deepEqual(summary.perks, [
    '5 modèles CV',
    '12 en-têtes lettres',
    'Outils IA & PDF (4/modèle, 16 max.)',
    'CV en ligne public',
  ]);
});
