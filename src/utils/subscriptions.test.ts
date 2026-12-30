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
  isCoreSubscriptionPlanKey,
  isValidSubscriptionPlanKey,
  mergeSubscriptionPlans,
  parseSubscriptionPlanKeyFromPackId,
  resolveSubscriptionTemplateIds,
  sanitizeSubscriptionFeatures,
  sanitizeTemplateIds,
  slugifyPlanKey,
  summarizeActiveSubscriptions,
  validateSubscriptionPlanInput,
  type UserSubscriptionRecord,
} from './subscriptions.ts';

test('packId round-trip supports core and custom subscription plan slugs', () => {
  assert.equal(buildSubscriptionPackId('ai_monthly'), 'sub:ai_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:ai_monthly'), 'ai_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:online_cv_monthly'), 'online_cv_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:pro_bundle_monthly'), 'pro_bundle_monthly');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:pass_etudiant_14j'), 'pass_etudiant_14j');
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:INVALID!'), null);
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:1abc'), null);
  assert.equal(parseSubscriptionPlanKeyFromPackId('sub:a'), null);
  assert.equal(parseSubscriptionPlanKeyFromPackId('candidature'), null);
});

test('plan key helpers distinguish core vs custom slugs and slugify French names', () => {
  assert.equal(isCoreSubscriptionPlanKey('ai_monthly'), true);
  assert.equal(isCoreSubscriptionPlanKey('online_cv_monthly'), true);
  assert.equal(isCoreSubscriptionPlanKey('pro_bundle_monthly'), true);
  assert.equal(isCoreSubscriptionPlanKey('pass_etudiant'), false);
  assert.equal(isValidSubscriptionPlanKey('pass_etudiant_2026'), true);
  assert.equal(isValidSubscriptionPlanKey('Pass Majuscule'), false);
  assert.equal(slugifyPlanKey('Pass Étudiant 14j !'), 'pass_etudiant_14j');
  assert.equal(slugifyPlanKey('90 jours Pro'), 'pass_90_jours_pro');
  assert.equal(slugifyPlanKey('   '), 'pass_perso');
});

test('sanitizers deduplicate and clean features and template IDs', () => {
  assert.deepEqual(
    sanitizeSubscriptionFeatures(['  5 modèles  ', '5 modèles', '', 'Exports PDF']),
    ['5 modèles', 'Exports PDF']
  );
  assert.deepEqual(
    sanitizeTemplateIds(['mathew-gold', 'mathew-gold', 'bad id!', 'jon-waves']),
    ['mathew-gold', 'jon-waves']
  );
});

test('mergeSubscriptionPlans preserves custom plans, explicit empty arrays, and sorts by sortOrder', () => {
  const merged = mergeSubscriptionPlans([
    {
      planKey: 'ai_monthly',
      name: 'Pass Sprint Custom',
      features: [],
      includedTemplateIds: [],
      sortOrder: 50,
    },
    {
      planKey: 'pass_etudiant',
      name: 'Pass Étudiant',
      description: 'Offre spéciale campus',
      priceXof: 1500,
      durationDays: 14,
      includesAi: true,
      includesOnlineCv: false,
      isActive: true,
      features: ['3 modèles de CV', 'IA incluse'],
      includedTemplateIds: ['mathew-gold', 'jon-waves'],
      badge: 'Étudiant',
      isHighlighted: false,
      sortOrder: 5,
    },
  ]);

  assert.equal(merged[0]?.planKey, 'pass_etudiant');
  assert.deepEqual(merged[0]?.includedTemplateIds, ['mathew-gold', 'jon-waves']);
  const sprint = merged.find((p) => p.planKey === 'ai_monthly');
  assert.equal(sprint?.name, 'Pass Sprint Custom');
  assert.deepEqual(sprint?.features, []);
  assert.deepEqual(sprint?.includedTemplateIds, []);
  assert.equal(merged.length, 4);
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

test('dynamic includedTemplateIds override core defaults and empower custom plans', () => {
  const now = Date.parse('2026-06-01T12:00:00.000Z');
  const future = '2026-07-01T12:00:00.000Z';

  assert.deepEqual(
    resolveSubscriptionTemplateIds({ planKey: 'ai_monthly', includedTemplateIds: [] }),
    []
  );
  assert.deepEqual(
    resolveSubscriptionTemplateIds({ planKey: 'ai_monthly', includedTemplateIds: null }),
    [...PASS_SPRINT_TEMPLATE_IDS]
  );

  const entCustom = computeSubscriptionEntitlements(
    [
      {
        id: 'c1',
        userId: 'u1',
        planKey: 'pass_etudiant',
        status: 'active',
        priceXof: 1500,
        startsAt: '2026-06-01T00:00:00.000Z',
        expiresAt: future,
        includesAi: true,
        includesOnlineCv: false,
        includedTemplateIds: ['mathew-gold', 'cobalt-studio'],
      },
      {
        id: 'a_empty',
        userId: 'u1',
        planKey: 'ai_monthly',
        status: 'active',
        priceXof: 3000,
        startsAt: '2026-06-01T00:00:00.000Z',
        expiresAt: future,
        includesAi: false,
        includesOnlineCv: false,
        includedTemplateIds: [],
      },
    ],
    now
  );

  assert.equal(entCustom.passTemplateLimit, 2);
  assert.deepEqual(entCustom.passIncludedTemplateIds, ['mathew-gold', 'cobalt-studio']);
  assert.deepEqual(entCustom.activePlanKeys, ['pass_etudiant', 'ai_monthly']);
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

test('validateSubscriptionPlanInput enforces bounds and sanitizes extended fields', () => {
  const valid = validateSubscriptionPlanInput({
    name: 'Pack IA Pro',
    priceXof: 2500,
    durationDays: 30,
    includesAi: true,
    includesOnlineCv: false,
    isActive: true,
    features: ['  ATS inclus ', 'ATS inclus', 'Export PDF'],
    includedTemplateIds: ['mathew-gold', 'bad space'],
    badge: ' Nouveau ',
    isHighlighted: true,
    sortOrder: 15,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.value.features, ['ATS inclus', 'Export PDF']);
    assert.deepEqual(valid.value.includedTemplateIds, ['mathew-gold']);
    assert.equal(valid.value.badge, 'Nouveau');
    assert.equal(valid.value.isHighlighted, true);
    assert.equal(valid.value.sortOrder, 15);
  }

  assert.equal(validateSubscriptionPlanInput({ priceXof: -500, durationDays: 30 }).ok, false);
  assert.equal(validateSubscriptionPlanInput({ priceXof: 1500, durationDays: 0 }).ok, false);
  assert.equal(validateSubscriptionPlanInput({ priceXof: 1500.5, durationDays: 30 }).ok, false);
  assert.equal(validateSubscriptionPlanInput({ priceXof: 1500, durationDays: 30, sortOrder: -1 }).ok, false);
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
