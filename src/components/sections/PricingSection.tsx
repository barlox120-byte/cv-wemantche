import React, { useMemo } from 'react';
import { ArrowRight, Check, Globe } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CREDIT_VALUE_XOF } from '../../utils/adminCredits';
import { getEffectiveTemplatePriceCredits } from '../../utils/templatePricing';
import {
  PASS_RESEARCH_TEMPLATE_COUNT,
  PASS_SPRINT_TEMPLATE_COUNT,
} from '../../utils/subscriptions';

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

  const cards = useMemo<PricingCardData[]>(
    () => [
      {
        id: 'template-unit',
        kicker: 'Achat unique',
        title: 'Modèle à l’unité',
        pricePrefix: unitPricesVary ? 'dès' : undefined,
        priceLabel: `${Math.round(minUnitPriceXof / CREDIT_VALUE_XOF).toLocaleString('fr-FR')} crédits`,
        periodLabel: 'Paiement en crédits',
        metaNote: 'Valable à vie, sans renouvellement',
        description:
          'Débloquez un modèle de CV A4 avec un modèle de lettre de votre choix inclus.',
        features: [
          '1 modèle de CV A4 au choix',
          '1 modèle de lettre (en-tête) inclus',
          'Mises en page vectorielles prêtes à l’envoi',
          'Édition manuelle libre dans le studio',
          'Export PDF A4 (4 par modèle, 16 au total) et Word (.docx)',
          'Connecteur MCP (20 outils : compte, CV, lettres et ATS)',
        ],
        ctaLabel: 'Choisir un modèle',
        tier: 'subtle',
        onSelect: goToTemplates,
      },
      {
        id: 'pass-sprint',
        kicker: `Campagne · ${sprintDays} jours`,
        title: sprintPlan?.name || 'Pass Sprint 30j',
        priceLabel: formatXof(sprintPrice),
        periodLabel: formatPeriodSuffix(sprintDays),
        metaNote: 'Paiement unique, sans prélèvement auto',
        description:
          `Pour une recherche active : ${PASS_SPRINT_TEMPLATE_COUNT} modèles de CV, exports PDF inclus et outils de rédaction.`,
        features: [
          `${PASS_SPRINT_TEMPLATE_COUNT} modèles de CV et 12 en-têtes de lettres`,
          'Exports PDF A4 sans filigrane (4 par modèle, 16 au total)',
          'Rédaction assistée et import PDF ou Word',
          'Analyseur ATS ciblé par offre d’emploi',
          'Préparation de réponses d’entretien',
          'Connecteur MCP (20 outils : compte, CV, lettres et ATS)',
        ],
        ctaLabel: 'Activer ce Pass',
        tier: 'standard',
        onSelect: () => openDashboardTab('credits'),
      },
      {
        id: 'pass-research',
        kicker: 'Offre complète',
        title: researchPlan?.name || 'Pass Recherche 90j',
        priceLabel: formatXof(researchPrice),
        periodLabel: formatPeriodSuffix(researchDays),
        metaNote:
          researchSavings > 0
            ? `Économisez ${formatXof(researchSavings)}${researchSavingsPct > 0 ? ` (−${researchSavingsPct} %)` : ''}`
            : 'Paiement unique, sans prélèvement auto',
        description:
          'CV A4, lettres de motivation, analyse ATS et portfolio web public sur 90 jours.',
        features: [
          `${PASS_RESEARCH_TEMPLATE_COUNT} modèles de CV et 12 en-têtes de lettres`,
          'Exports PDF A4 sans filigrane (4 par modèle, 16 au total)',
          'Outils ATS, lettres et préparation d’entretien',
          'CV en ligne public hébergé en continu',
          'Lien personnalisé, formulaire de contact et statistiques',
          'Connecteur MCP complet (87 outils avec portfolio)',
        ],
        ctaLabel: 'Choisir ce Pass',
        tier: 'highlighted',
        onSelect: () => openDashboardTab('credits'),
      },
    ],
    [
      templateCount,
      unitPricesVary,
      minUnitPriceXof,
      sprintPlan?.name,
      sprintPrice,
      sprintDays,
      researchPlan?.name,
      researchPrice,
      researchDays,
      researchSavings,
      researchSavingsPct,
    ]
  );

  return (
    <section
      id="tarifs"
      className="bg-white border-b border-[#DCE5F2] py-16 sm:py-24 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
        {/* Asymmetric Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          <div className="lg:col-span-7 space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
              Tarifs en FCFA · Sans abonnement automatique
            </p>
            <h2 className="font-display text-[1.95rem] sm:text-[2.5rem] font-extrabold tracking-[-0.025em] leading-[1.1] text-[#050A38] text-balance">
              Des formules claires, à l’unité ou en Pass
            </h2>
          </div>
          <p className="lg:col-span-5 text-[14.5px] sm:text-[15px] text-[#475569] leading-[1.6]">
            Préparez et prévisualisez librement vos documents dans le studio.
            Vous ne réglez qu’au moment de débloquer un modèle, d’activer un
            Pass ou de publier votre CV en ligne.
          </p>
        </div>

        {/* Highlighted Featured Offer Row + Two Secondary Options */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Featured Pass Recherche (Left wide ink anchor) */}
          {(() => {
            const featured = cards[2];
            return (
              <article className="lg:col-span-5 rounded-2xl bg-[#050A38] text-white p-6 sm:p-8 flex flex-col justify-between gap-8 border border-[#050A38]">
                <div className="space-y-6">
                  <div className="space-y-2.5">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#9EC5FF]">
                      {featured.kicker}
                    </p>
                    <h3 className="text-[20px] font-bold tracking-[-0.015em] text-white">
                      {featured.title}
                    </h3>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 pt-1">
                      <span className="font-display text-[2.25rem] sm:text-[2.5rem] font-extrabold tracking-[-0.03em] leading-none font-mono tabular-nums">
                        {featured.priceLabel}
                      </span>
                      <span className="text-[14px] text-white/75 font-mono tabular-nums">
                        {featured.periodLabel}
                      </span>
                    </div>
                    <p className="text-[12.5px] font-medium text-[#9EC5FF] tabular-nums">
                      {featured.metaNote}
                    </p>
                    <p className="text-[13.5px] leading-[1.55] text-white/80 pt-1">
                      {featured.description}
                    </p>
                  </div>

                  <ul className="space-y-3 text-[13px] text-white/90 border-t border-white/15 pt-5">
                    {featured.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          size={15}
                          strokeWidth={1.75}
                          className="text-[#9EC5FF] shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={featured.onSelect}
                  className="h-11 w-full rounded-lg bg-white hover:bg-[#E7F0FF] text-[#050A38] text-[13.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {featured.ctaLabel}
                </button>
              </article>
            );
          })()}

          {/* Secondary Tiers Stacked Cleanly in Right Column */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
            {cards.slice(0, 2).map((card) => (
              <article
                key={card.id}
                className={`rounded-2xl p-6 flex flex-col justify-between gap-7 border ${
                  card.tier === 'standard'
                    ? 'bg-white border-[#0B56A4]/45'
                    : 'bg-[#F6F8FC] border-[#DCE5F2]'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                      {card.kicker}
                    </p>
                    <h3 className="text-[18px] font-bold tracking-[-0.015em] text-[#050A38]">
                      {card.title}
                    </h3>
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 pt-0.5">
                      {card.pricePrefix && (
                        <span className="text-[13px] font-medium text-[#64748B]">
                          {card.pricePrefix}
                        </span>
                      )}
                      <span className="font-display text-[1.95rem] font-extrabold tracking-[-0.03em] leading-none text-[#050A38] font-mono tabular-nums">
                        {card.priceLabel}
                      </span>
                      <span className="text-[12.5px] font-medium text-[#64748B] tabular-nums">
                        {card.periodLabel}
                      </span>
                    </div>
                    <p className="text-[12px] font-medium text-[#0B56A4] tabular-nums">
                      {card.metaNote}
                    </p>
                    <p className="text-[13px] leading-[1.55] text-[#475569] pt-0.5">
                      {card.description}
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-[12.5px] text-[#334155] border-t border-[#DCE5F2] pt-4">
                    {card.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          size={14}
                          strokeWidth={1.75}
                          className="text-[#0B56A4] shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={card.onSelect}
                  className={`h-11 w-full rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    card.tier === 'standard'
                      ? 'bg-[#0B56A4] hover:bg-[#050A38] text-white'
                      : 'bg-white hover:bg-[#050A38] text-[#050A38] hover:text-white border border-[#DCE5F2]'
                  }`}
                >
                  {card.ctaLabel}
                </button>
              </article>
            ))}
          </div>
        </div>

        {/* Standalone Portfolio 30j Row */}
        <div className="rounded-xl border border-[#DCE5F2] bg-[#F6F8FC] px-5 py-5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-lg bg-white border border-[#DCE5F2] text-[#0B56A4] flex items-center justify-center shrink-0 mt-0.5"
            >
              <Globe size={17} strokeWidth={1.75} />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="text-[15px] font-bold text-[#050A38]">
                  {portfolioPlan?.name || 'Portfolio 30j'}
                </h3>
                <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                <span className="font-mono text-[15px] font-bold text-[#050A38] tabular-nums">
                  {formatXof(portfolioPrice)}
                </span>
                <span className="text-[12.5px] font-mono text-[#64748B] tabular-nums">
                  {formatPeriodSuffix(portfolioDays)}
                </span>
              </div>
              <p className="text-[13px] text-[#475569] leading-snug">
                Besoin uniquement d’un lien web ? Publiez votre CV en ligne avec
                adresse personnalisée, formulaire recruteur, statistiques de
                vues et connecteur MCP portfolio (70 outils).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openDashboardTab('credits')}
            className="h-10 px-4 rounded-lg bg-white hover:bg-[#050A38] border border-[#DCE5F2] text-[#050A38] hover:text-white text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
          >
            <span>Activer mon portfolio</span>
            <ArrowRight size={14} strokeWidth={1.75} />
          </button>
        </div>

        {/* Bottom Quiet Trust Line */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-[12.5px] text-[#475569]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Mobile Money et carte via FedaPay</span>
            <span aria-hidden="true" className="text-[#94A3B8]">·</span>
            <span>Paiement unique sans engagement</span>
            <span aria-hidden="true" className="text-[#94A3B8]">·</span>
            <span>{templateCount} modèles CV et 12 en-têtes de lettres</span>
          </div>
          <button
            type="button"
            onClick={() => openDashboardTab('credits')}
            className="inline-flex items-center gap-1 font-semibold text-[#0B56A4] hover:text-[#050A38] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Comparer dans mon espace</span>
            <ArrowRight size={13} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </section>
  );
}
