import React, { useMemo } from 'react';
import { ArrowRight, Check, Globe } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CREDIT_VALUE_XOF } from '../../utils/adminCredits';
import { getEffectiveTemplatePriceCredits } from '../../utils/templatePricing';
import {
  PASS_RESEARCH_TEMPLATE_COUNT,
  PASS_SPRINT_TEMPLATE_COUNT,
  isCoreSubscriptionPlanKey,
} from '../../utils/subscriptions';

const PRO_EASE = [0.16, 1, 0.3, 1] as const;
const REVEAL_VIEWPORT = { once: true, amount: 0.14 } as const;

type CardTier = 'subtle' | 'standard' | 'highlighted';

interface PricingCardData {
  id: string;
  kicker?: string;
  title: string;
  priceLabel: string;
  pricePrefix?: string;
  periodLabel?: string;
  metaNote: string;
  description: string;
  features: string[];
  ctaLabel: string;
  tier: CardTier;
  onSelect: () => void;
}

function formatXof(value: number): string {
  return `${Math.max(0, Math.round(value)).toLocaleString('fr-FR')} FCFA`;
}

function formatPeriodSuffix(days?: number): string {
  if (!days) return '/30j';
  if (days === 1) return '/j';
  if (days === 365) return '/an';
  return `/${days}j`;
}

export function PricingSection() {
  const { openDashboardTab, setRoute, subscriptionPlans, templatePrices } =
    useWemantche();
  const prefersReducedMotion = useReducedMotion();

  const templateCount = CV_TEMPLATES.length;

  const { minUnitPriceXof, unitPricesVary } = useMemo(() => {
    const prices = CV_TEMPLATES.map(
      (tpl) => getEffectiveTemplatePriceCredits(tpl.id, templatePrices) * CREDIT_VALUE_XOF
    );
    const min = prices.length > 0 ? Math.min(...prices) : 1000;
    const max = prices.length > 0 ? Math.max(...prices) : min;
    return { minUnitPriceXof: min, unitPricesVary: max > min };
  }, [templatePrices]);

  const sprintPlan = subscriptionPlans.find((p) => p.planKey === 'ai_monthly');
  const portfolioPlan = subscriptionPlans.find(
    (p) => p.planKey === 'online_cv_monthly'
  );
  const researchPlan = subscriptionPlans.find(
    (p) => p.planKey === 'pro_bundle_monthly'
  );

  const sprintPrice = sprintPlan?.priceXof ?? 3000;
  const portfolioPrice = portfolioPlan?.priceXof ?? 1000;
  const researchPrice = researchPlan?.priceXof ?? 6000;
  const sprintDays = sprintPlan?.durationDays ?? 30;
  const portfolioDays = portfolioPlan?.durationDays ?? 30;
  const researchDays = researchPlan?.durationDays ?? 90;

  const { researchSavings, researchSavingsPct } = useMemo(() => {
    if (sprintDays <= 0 || researchDays <= sprintDays) {
      return { researchSavings: 0, researchSavingsPct: 0 };
    }
    const equivalent = Math.round(
      (sprintPrice + portfolioPrice) * (researchDays / sprintDays)
    );
    const savings = Math.max(0, equivalent - researchPrice);
    const pct = equivalent > 0 ? Math.round((savings / equivalent) * 100) : 0;
    return { researchSavings: savings, researchSavingsPct: pct };
  }, [sprintPrice, portfolioPrice, researchPrice, sprintDays, researchDays]);

  const goToTemplates = () => {
    setRoute('templates');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const extraCustomPlans = useMemo(
    () =>
      subscriptionPlans.filter(
        (p) => p.isActive && !isCoreSubscriptionPlanKey(p.planKey)
      ),
    [subscriptionPlans]
  );

  const cards = useMemo<PricingCardData[]>(() => {
    const out: PricingCardData[] = [
      {
        id: 'template-unit',
        kicker: 'Achat unique',
        title: 'Modèle à l’unité',
        pricePrefix: unitPricesVary ? 'dès' : undefined,
        priceLabel: `${Math.round(minUnitPriceXof / CREDIT_VALUE_XOF).toLocaleString('fr-FR')} crédits`,
        periodLabel: 'Paiement en crédits',
        metaNote: 'Valable à vie · sans renouvellement',
        description:
          'Débloquez un modèle de CV A4 avec 1 modèle de lettre de votre choix inclus.',
        features: [
          '1 modèle de CV A4 au choix',
          '1 modèle de lettre (en-tête) au choix inclus',
          'En-têtes vectoriels propres, prêts à envoyer',
          'Modifications manuelles libres dans le Studio',
          'Export PDF A4 (4/modèle, 16 au total) & Word (.docx) sans filigrane',
        ],
        ctaLabel: 'Choisir un modèle',
        tier: 'subtle',
        onSelect: goToTemplates,
      },
    ];

    if (!sprintPlan || sprintPlan.isActive) {
      const sprintTplCount =
        sprintPlan && Array.isArray(sprintPlan.includedTemplateIds)
          ? sprintPlan.includedTemplateIds.length
          : PASS_SPRINT_TEMPLATE_COUNT;
      const sprintFeatures =
        sprintPlan && Array.isArray(sprintPlan.features) && sprintPlan.features.length > 0
          ? sprintPlan.features
          : [
              `${sprintTplCount} modèles de CV & 12 en-têtes de lettres`,
              'Exports PDF A4 sans filigrane (4/modèle, 16 au total)',
              'Rédaction & import IA inclus (PDF, Word)',
              'Analyseur ATS ciblé par offre d’emploi',
              'Coach de simulation d’entretien IA',
            ];
      out.push({
        id: 'pass-sprint',
        kicker: sprintPlan?.badge || `Accès intensif · ${sprintDays} jours`,
        title: sprintPlan?.name || 'Pass Sprint 30j',
        priceLabel: formatXof(sprintPrice),
        periodLabel: formatPeriodSuffix(sprintDays),
        metaNote: 'Paiement unique · sans prélèvement auto',
        description:
          sprintPlan?.description ||
          `Pour une campagne intensive : ${sprintTplCount} modèles de CV, exports PDF inclus et suite IA complète.`,
        features: sprintFeatures,
        ctaLabel: 'Activer ce Pass',
        tier: sprintPlan?.isHighlighted ? 'highlighted' : 'standard',
        onSelect: () => openDashboardTab('credits'),
      });
    }

    if (!researchPlan || researchPlan.isActive) {
      const researchTplCount =
        researchPlan && Array.isArray(researchPlan.includedTemplateIds)
          ? researchPlan.includedTemplateIds.length
          : PASS_RESEARCH_TEMPLATE_COUNT;
      const researchFeatures =
        researchPlan && Array.isArray(researchPlan.features) && researchPlan.features.length > 0
          ? researchPlan.features
          : [
              `${researchTplCount} modèles de CV & 12 en-têtes de lettres`,
              'Exports PDF A4 sans filigrane (4/modèle, 16 au total)',
              'Suite IA incluse (ATS, lettres & entretien)',
              'CV en ligne public hébergé 24/7',
              'Lien personnalisé, contact recruteur & stats',
            ];
      out.push({
        id: 'pass-research',
        kicker: researchPlan?.badge || 'Recommandé · Tout inclus',
        title: researchPlan?.name || 'Pass Recherche 90j',
        priceLabel: formatXof(researchPrice),
        periodLabel: formatPeriodSuffix(researchDays),
        metaNote:
          researchSavings > 0
            ? `Économisez ${formatXof(researchSavings)}${researchSavingsPct > 0 ? ` (−${researchSavingsPct} %)` : ''} · paiement unique`
            : 'Paiement unique · sans prélèvement auto',
        description:
          researchPlan?.description ||
          'La formule la plus complète pour décrocher un poste avec CV, IA et portfolio public.',
        features: researchFeatures,
        ctaLabel: 'Choisir ce Pass',
        tier: researchPlan?.isHighlighted === false ? 'standard' : 'highlighted',
        onSelect: () => openDashboardTab('credits'),
      });
    }

    return out;
  }, [
    unitPricesVary,
    minUnitPriceXof,
    sprintPlan,
    sprintPrice,
    sprintDays,
    researchPlan,
    researchPrice,
    researchDays,
    researchSavings,
    researchSavingsPct,
  ]);

  const getCardClasses = (tier: CardTier): string => {
    if (tier === 'highlighted') {
      return [
        'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
        'border border-[#1D4ED8]/50',
        'bg-gradient-to-b from-[#EFF6FF]/92 via-white/86 to-[#E0F2FE]/86',
        'backdrop-blur-2xl',
        'shadow-[0_0_0_1px_rgba(56,189,248,0.32),0_26px_64px_-16px_rgba(11,86,164,0.28),inset_0_1px_0_rgba(255,255,255,0.95)]',
        'transition-transform duration-200 hover:-translate-y-1',
      ].join(' ');
    }
    if (tier === 'standard') {
      return [
        'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
        'border border-[#93C5FD]/65',
        'bg-white/78',
        'backdrop-blur-xl',
        'shadow-[0_20px_48px_-18px_rgba(11,86,164,0.18),inset_0_1px_0_rgba(255,255,255,0.92)]',
        'transition-transform duration-200 hover:-translate-y-1',
      ].join(' ');
    }
    return [
      'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
      'border border-[#DCE9FD]',
      'bg-white/84',
      'backdrop-blur-xl',
      'shadow-[0_18px_42px_-20px_rgba(11,86,164,0.12),inset_0_1px_0_rgba(255,255,255,0.9)]',
      'transition-transform duration-200 hover:-translate-y-1',
    ].join(' ');
  };

  return (
    <section
      id="tarifs"
      className="relative overflow-hidden bg-white text-[#050A38] py-16 sm:py-24 lg:py-28 scroll-mt-16"
    >
      {/* Luminous Wemantche cobalt & sky-blue light ribbon on white canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 -top-28 -translate-x-1/2 w-[920px] h-[520px] rounded-full opacity-70 blur-[110px]"
          style={{
            background:
              'radial-gradient(ellipse at 58% 45%, rgba(56, 189, 248, 0.28) 0%, rgba(29, 78, 216, 0.16) 42%, rgba(219, 234, 254, 0.35) 70%, transparent 100%)',
          }}
        />
        <div
          className="absolute left-[22%] -bottom-36 w-[760px] h-[440px] rounded-full opacity-75 blur-[96px]"
          style={{
            background:
              'radial-gradient(ellipse at 45% 50%, rgba(56, 189, 248, 0.32) 0%, rgba(147, 197, 253, 0.28) 46%, transparent 78%)',
          }}
        />
        <svg
          viewBox="0 0 1440 820"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full opacity-65"
        >
          <defs>
            <linearGradient id="wmPricingArcOuter" x1="18%" y1="95%" x2="82%" y2="5%">
              <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0" />
              <stop offset="28%" stopColor="#60A5FA" stopOpacity="0.45" />
              <stop offset="56%" stopColor="#1D4ED8" stopOpacity="0.34" />
              <stop offset="78%" stopColor="#38BDF8" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="wmPricingArcCore" x1="30%" y1="90%" x2="72%" y2="12%">
              <stop offset="0%" stopColor="#93C5FD" stopOpacity="0" />
              <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.45" />
              <stop offset="70%" stopColor="#0B56A4" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#93C5FD" stopOpacity="0" />
            </linearGradient>
            <filter id="wmPricingGlow" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="28" />
            </filter>
            <filter id="wmPricingSoftRim" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>
          <path
            d="M360 880 C 420 560, 740 480, 960 220 C 1065 96, 1135 -10, 1210 -80"
            stroke="url(#wmPricingArcOuter)"
            strokeWidth="136"
            strokeLinecap="round"
            filter="url(#wmPricingGlow)"
          />
          <path
            d="M415 865 C 470 590, 760 500, 965 255 C 1055 148, 1110 40, 1165 -55"
            stroke="url(#wmPricingArcCore)"
            strokeWidth="16"
            strokeLinecap="round"
            filter="url(#wmPricingSoftRim)"
          />
          <path
            d="M415 865 C 470 590, 760 500, 965 255 C 1055 148, 1110 40, 1165 -55"
            stroke="url(#wmPricingArcCore)"
            strokeWidth="1.75"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 88% 76% at 50% 50%, transparent 48%, rgba(255, 255, 255, 0.85) 100%)',
          }}
        />
      </div>

      {/* Subtle hairline top & bottom dividers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#CFE1FD] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#CFE1FD] to-transparent"
      />

      <div className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
        {/* Centered Header */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.4, ease: PRO_EASE }}
          className="max-w-2xl mx-auto text-center space-y-3"
        >
          <p className="text-[12.5px] font-semibold tracking-[0.02em] text-[#0B56A4]">
            Paiement unique en FCFA · Sans prélèvement automatique
          </p>
          <h2 className="font-display text-[2rem] sm:text-[2.85rem] lg:text-[3.2rem] font-extrabold tracking-[-0.035em] leading-[1.08] text-[#050A38] text-balance">
            Des tarifs clairs, à la carte ou en Pass
          </h2>
          <p className="text-[14px] sm:text-[15.5px] text-[#475569] leading-relaxed max-w-[580px] mx-auto">
            Composez et prévisualisez librement dans le studio. Payez uniquement quand
            vous exportez en PDF, utilisez l’IA ou publiez votre portfolio en ligne.
          </p>
        </motion.div>

        {/* 3 Primary Frosted Glass Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6 items-stretch">
          {cards.map((card, idx) => (
            <motion.article
              key={card.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{
                duration: 0.42,
                delay: idx * 0.06,
                ease: PRO_EASE,
              }}
              className={getCardClasses(card.tier)}
            >
              {card.tier === 'highlighted' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[28px] overflow-hidden"
                >
                  <div
                    className="absolute -top-12 -right-10 w-56 h-56 rounded-full opacity-45 blur-3xl"
                    style={{ background: 'rgba(56, 189, 248, 0.42)' }}
                  />
                  <div
                    className="absolute -bottom-16 -left-8 w-52 h-52 rounded-full opacity-35 blur-3xl"
                    style={{ background: 'rgba(147, 197, 253, 0.5)' }}
                  />
                </div>
              )}

              <div className="relative z-10 space-y-6">
                <div className="space-y-2.5">
                  {card.kicker && (
                    <p
                      className={`text-[12px] font-semibold tracking-[0.01em] ${
                        card.tier === 'highlighted'
                          ? 'text-[#0B56A4]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {card.kicker}
                    </p>
                  )}
                  <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#050A38]">
                    {card.title}
                  </h3>
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 pt-0.5">
                    {card.pricePrefix && (
                      <span className="text-[13px] font-medium text-[#64748B]">
                        {card.pricePrefix}
                      </span>
                    )}
                    <span className="font-display text-[2rem] lg:text-[2.25rem] font-extrabold tracking-[-0.03em] leading-none text-[#050A38] tabular-nums">
                      {card.priceLabel}
                    </span>
                    {card.periodLabel && (
                      <span className="text-[14.5px] font-medium text-[#64748B] tabular-nums">
                        {card.periodLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] font-semibold text-[#0B56A4] tabular-nums">
                    {card.metaNote}
                  </p>
                  <p className="text-[13px] leading-[1.55] text-[#475569] min-h-[40px] pt-0.5">
                    {card.description}
                  </p>
                </div>

                <ul className="space-y-3 text-[13px] text-[#1E293B]">
                  {card.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          card.tier === 'highlighted'
                            ? 'bg-[#0B56A4] border-[#0B56A4] text-white'
                            : 'bg-[#EFF6FF] border-[#CFE1FD] text-[#0B56A4]'
                        }`}
                      >
                        <Check size={11} strokeWidth={2.75} />
                      </span>
                      <span className="leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={card.onSelect}
                className={`relative z-10 h-11 w-full rounded-full text-[13.5px] font-bold tracking-[-0.01em] transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                  card.tier === 'highlighted'
                    ? 'bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#082A73] text-white shadow-[0_12px_28px_-10px_rgba(11,86,164,0.42)]'
                    : 'bg-[#050A38] hover:bg-[#0B56A4] text-white shadow-[0_10px_24px_-10px_rgba(5,10,56,0.32)]'
                }`}
              >
                {card.ctaLabel}
              </button>
            </motion.article>
          ))}
        </div>

        {/* Extra Custom Plans Created by Admin */}
        {extraCustomPlans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6 items-stretch">
            {extraCustomPlans.map((plan) => {
              const tier: CardTier = plan.isHighlighted ? 'highlighted' : 'standard';
              const tplCount = Array.isArray(plan.includedTemplateIds)
                ? plan.includedTemplateIds.length
                : 0;
              const fallbackPerks = [
                tplCount > 0 ? `${tplCount} modèle${tplCount > 1 ? 's' : ''} de CV` : null,
                plan.includesAi ? 'Suite IA incluse' : null,
                plan.includesOnlineCv ? 'CV en ligne public' : null,
              ].filter((x): x is string => Boolean(x));
              const featList =
                Array.isArray(plan.features) && plan.features.length > 0
                  ? plan.features
                  : fallbackPerks;
              return (
                <article key={plan.planKey} className={getCardClasses(tier)}>
                  <div className="relative z-10 space-y-5">
                    <div className="space-y-2">
                      {plan.badge && (
                        <p className="text-[12px] font-semibold text-[#0B56A4]">
                          {plan.badge}
                        </p>
                      )}
                      <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#050A38]">
                        {plan.name}
                      </h3>
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                        <span className="font-display text-[2rem] font-extrabold tracking-[-0.03em] leading-none text-[#050A38] tabular-nums">
                          {formatXof(plan.priceXof)}
                        </span>
                        <span className="text-[14px] font-medium text-[#64748B] tabular-nums">
                          {formatPeriodSuffix(plan.durationDays)}
                        </span>
                      </div>
                      <p className="text-[12px] font-semibold text-[#0B56A4]">
                        Paiement unique · sans prélèvement auto
                      </p>
                      {plan.description && (
                        <p className="text-[13px] leading-[1.55] text-[#475569]">
                          {plan.description}
                        </p>
                      )}
                    </div>
                    {featList.length > 0 && (
                      <ul className="space-y-2.5 text-[13px] text-[#1E293B]">
                        {featList.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                                tier === 'highlighted'
                                  ? 'bg-[#0B56A4] border-[#0B56A4] text-white'
                                  : 'bg-[#EFF6FF] border-[#CFE1FD] text-[#0B56A4]'
                              }`}
                            >
                              <Check size={11} strokeWidth={2.75} />
                            </span>
                            <span className="leading-snug">{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openDashboardTab('credits')}
                    className={`relative z-10 h-11 w-full rounded-full text-[13.5px] font-bold transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                      tier === 'highlighted'
                        ? 'bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#082A73] text-white shadow-[0_12px_28px_-10px_rgba(11,86,164,0.42)]'
                        : 'bg-[#050A38] hover:bg-[#0B56A4] text-white shadow-[0_10px_24px_-10px_rgba(5,10,56,0.32)]'
                    }`}
                  >
                    Activer ce Pass
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {/* Standalone Portfolio 30j Option Strip (only when active) */}
        {(!portfolioPlan || portfolioPlan.isActive) && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.36, delay: 0.12, ease: PRO_EASE }}
            className="rounded-[24px] border border-[#DCE9FD] bg-white/82 backdrop-blur-xl px-6 py-5 sm:px-7 sm:py-5 shadow-[0_14px_34px_-22px_rgba(11,86,164,0.18),inset_0_1px_0_rgba(255,255,255,0.92)] flex flex-col md:flex-row md:items-center justify-between gap-5"
          >
            <div className="flex items-start gap-4 min-w-0">
              <div
                aria-hidden="true"
                className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#CFE1FD] text-[#0B56A4] flex items-center justify-center shrink-0 mt-0.5"
              >
                <Globe size={18} />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h3 className="text-[15.5px] font-bold tracking-[-0.01em] text-[#050A38]">
                    {portfolioPlan?.name || 'Portfolio 30j'}
                  </h3>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="font-display text-[17px] font-extrabold text-[#050A38] tabular-nums">
                    {formatXof(portfolioPrice)}
                  </span>
                  <span className="text-[13px] font-medium text-[#64748B] tabular-nums">
                    {formatPeriodSuffix(portfolioDays)}
                  </span>
                </div>
                <p className="text-[13px] text-[#475569] leading-snug">
                  {portfolioPlan?.description ||
                    'Besoin uniquement d’un lien web ? Hébergez votre CV en ligne public 24/7 avec adresse personnalisée, formulaire de contact recruteur et statistiques de vues.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              className="h-10 px-5 rounded-full bg-white hover:bg-[#EFF6FF] border border-[#0B56A4]/35 text-[#0B56A4] text-[13px] font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
            >
              <span>Activer mon portfolio</span>
              <ArrowRight size={14} />
            </button>
          </motion.div>
        )}

        {/* Bottom Quiet Trust Line */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-[12.5px] text-[#475569]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Mobile Money &amp; carte via FedaPay</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span>Paiement unique sans engagement</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span>{templateCount} modèles CV &amp; 12 en-têtes de lettres</span>
          </div>
          <button
            type="button"
            onClick={() => openDashboardTab('credits')}
            className="inline-flex items-center gap-1 font-semibold text-[#0B56A4] hover:text-[#082A73] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
          >
            <span>Comparer dans mon espace</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </section>
  );
}
