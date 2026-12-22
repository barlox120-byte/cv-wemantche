import React, { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const PRO_EASE = [0.16, 1, 0.3, 1] as const;
const REVEAL_VIEWPORT = { once: true, amount: 0.14 } as const;

type CardTier = 'subtle' | 'standard' | 'highlighted';

interface PricingCardData {
  id: string;
  title: string;
  priceLabel: string;
  periodLabel?: string;
  metaNote?: string;
  description: string;
  features: string[];
  ctaLabel: string;
  tier: CardTier;
  onSelect: () => void;
}

function formatXof(value: number): string {
  return `${Math.max(0, Math.round(value)).toLocaleString('fr-FR')} FCFA`;
}

export function PricingSection() {
  const { openDashboardTab, openStudioTab, setRoute, subscriptionPlans } =
    useWemantche();
  const prefersReducedMotion = useReducedMotion();
  const [showTemplatesMode, setShowTemplatesMode] = useState(false);

  const aiPlan = subscriptionPlans.find((p) => p.planKey === 'ai_monthly');
  const onlineCvPlan = subscriptionPlans.find(
    (p) => p.planKey === 'online_cv_monthly'
  );
  const bundlePlan = subscriptionPlans.find(
    (p) => p.planKey === 'pro_bundle_monthly'
  );

  const aiPrice = aiPlan?.priceXof ?? 2000;
  const onlineCvPrice = onlineCvPlan?.priceXof ?? 1500;
  const bundlePrice = bundlePlan?.priceXof ?? 3000;
  const bundleSavings = Math.max(0, aiPrice + onlineCvPrice - bundlePrice);

  const periodSuffix = (days?: number) => {
    if (!days || days === 30) return '/m';
    if (days === 1) return '/j';
    return `/${days}j`;
  };

  const goToTemplates = () => {
    setRoute('templates');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cards = useMemo<PricingCardData[]>(() => {
    if (showTemplatesMode) {
      return [
        {
          id: 'free-studio',
          title: 'Studio gratuit',
          priceLabel: 'Gratuit',
          description:
            'Rédigez, structurez et exportez votre CV au format A4 sans carte bancaire.',
          features: [
            'Éditeur guidé en 13 rubriques',
            'Aperçu A4 en temps réel',
            'Lettre de motivation assortie',
            'Sauvegarde locale dans le navigateur',
            'Export PDF A4 haute fidélité',
          ],
          ctaLabel: 'Créer mon CV',
          tier: 'subtle',
          onSelect: () => openStudioTab('editor'),
        },
        {
          id: 'template-fixed',
          title: 'Modèle de CV',
          priceLabel: 'Prix fixe',
          metaNote: 'achat unique',
          description:
            'Payez une seule fois par modèle et réutilisez-le librement pour toutes vos candidatures.',
          features: [
            'Plus de 20 modèles A4 professionnels',
            'Paiement unique sans renouvellement',
            'Édition manuelle illimitée à vie',
            'Mises en page compatibles ATS',
            'Export net sans filigrane',
          ],
          ctaLabel: 'Voir les modèles',
          tier: 'standard',
          onSelect: goToTemplates,
        },
        {
          id: 'bundle-addon',
          title: bundlePlan?.name || 'Pack Complet',
          priceLabel: formatXof(bundlePrice),
          periodLabel: periodSuffix(bundlePlan?.durationDays),
          metaNote:
            bundleSavings > 0
              ? `Économisez ${formatXof(bundleSavings)} / mois`
              : undefined,
          description:
            'Associez vos modèles à l’IA illimitée et à votre CV en ligne public.',
          features: [
            'Modifications IA illimitées',
            'Analyseur ATS ciblé par offre',
            'CV en ligne public hébergé 24/7',
            'Lien personnalisé & formulaire recruteur',
            'Simulation d’entretien IA',
          ],
          ctaLabel: 'Choisir ce pack',
          tier: 'highlighted',
          onSelect: () => openDashboardTab('credits'),
        },
      ];
    }

    return [
      {
        id: 'online-cv-monthly',
        title: onlineCvPlan?.name || 'CV en ligne',
        priceLabel: formatXof(onlineCvPrice),
        periodLabel: periodSuffix(onlineCvPlan?.durationDays),
        description:
          'Publiez un portfolio professionnel accessible aux recruteurs par simple lien.',
        features: [
          'CV en ligne public hébergé 24/7',
          'Lien personnalisé professionnel',
          'Formulaire de contact recruteur',
          'Statistiques de vues et visites',
          'Mises à jour instantanées depuis le CV',
        ],
        ctaLabel: 'Choisir ce pack',
        tier: 'subtle',
        onSelect: () => openDashboardTab('credits'),
      },
      {
        id: 'ai-monthly',
        title: aiPlan?.name || 'Pack IA',
        priceLabel: formatXof(aiPrice),
        periodLabel: periodSuffix(aiPlan?.durationDays),
        description:
          'Accélérez chaque candidature grâce aux outils IA de rédaction et d’analyse ATS.',
        features: [
          'Modifications IA illimitées',
          'Analyseur ATS ciblé par offre',
          'Import intelligent PDF & Word',
          'Lettres de motivation personnalisées',
          'Coach de simulation d’entretien',
        ],
        ctaLabel: 'Choisir ce pack',
        tier: 'standard',
        onSelect: () => openDashboardTab('credits'),
      },
      {
        id: 'pro-bundle-monthly',
        title: bundlePlan?.name || 'Pack Complet',
        priceLabel: formatXof(bundlePrice),
        periodLabel: periodSuffix(bundlePlan?.durationDays),
        metaNote:
          bundleSavings > 0
            ? `Économisez ${formatXof(bundleSavings)} / mois`
            : undefined,
        description:
          'Toute la suite Wemantche réunie pour décrocher vos entretiens plus vite.',
        features: [
          'Modifications IA illimitées',
          'Analyseur ATS & coach d’entretien',
          'CV en ligne public hébergé 24/7',
          'Lien personnalisé & contact recruteur',
          'Statistiques et historique inclus',
        ],
        ctaLabel: 'Choisir ce pack',
        tier: 'highlighted',
        onSelect: () => openDashboardTab('credits'),
      },
    ];
  }, [
    showTemplatesMode,
    aiPlan?.name,
    aiPlan?.durationDays,
    aiPrice,
    onlineCvPlan?.name,
    onlineCvPlan?.durationDays,
    onlineCvPrice,
    bundlePlan?.name,
    bundlePlan?.durationDays,
    bundlePrice,
    bundleSavings,
  ]);

  const getCardClasses = (tier: CardTier): string => {
    if (tier === 'highlighted') {
      return [
        'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
        'border border-[#1D4ED8]/50',
        'bg-gradient-to-b from-[#EFF6FF]/92 via-white/82 to-[#E0F2FE]/86',
        'backdrop-blur-2xl',
        'shadow-[0_0_0_1px_rgba(56,189,248,0.32),0_26px_64px_-16px_rgba(11,86,164,0.28),inset_0_1px_0_rgba(255,255,255,0.95)]',
        'transition-transform duration-200 hover:-translate-y-1',
      ].join(' ');
    }
    if (tier === 'standard') {
      return [
        'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
        'border border-[#93C5FD]/65',
        'bg-white/74',
        'backdrop-blur-xl',
        'shadow-[0_20px_48px_-18px_rgba(11,86,164,0.2),inset_0_1px_0_rgba(255,255,255,0.92)]',
        'transition-transform duration-200 hover:-translate-y-1',
      ].join(' ');
    }
    return [
      'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
      'border border-[#DCE9FD]',
      'bg-white/82',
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
      {/* Sculptural luminous Wemantche cobalt & sky-blue light ribbon behind cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        {/* Top ambient sapphire aura */}
        <div
          className="absolute left-1/2 -top-28 -translate-x-1/2 w-[920px] h-[520px] rounded-full opacity-70 blur-[110px]"
          style={{
            background:
              'radial-gradient(ellipse at 58% 45%, rgba(56, 189, 248, 0.28) 0%, rgba(29, 78, 216, 0.16) 42%, rgba(219, 234, 254, 0.35) 70%, transparent 100%)',
          }}
        />

        {/* Lower diagonal electric cobalt beam */}
        <div
          className="absolute left-[22%] -bottom-36 w-[760px] h-[440px] rounded-full opacity-75 blur-[96px]"
          style={{
            background:
              'radial-gradient(ellipse at 45% 50%, rgba(56, 189, 248, 0.32) 0%, rgba(147, 197, 253, 0.28) 46%, transparent 78%)',
          }}
        />

        {/* Crisp sculptural crescent wave echoing the reference behind the glass cards */}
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

        {/* Subtle white edge vignette so the section blends seamlessly into white neighbors */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 88% 76% at 50% 50%, transparent 48%, rgba(255, 255, 255, 0.85) 100%)',
          }}
        />
      </div>

      {/* Subtle hairline top & bottom frame dividers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#CFE1FD] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#CFE1FD] to-transparent"
      />

      <div className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
        {/* Centered Header */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.4, ease: PRO_EASE }}
          className="max-w-2xl mx-auto text-center space-y-3"
        >
          <p className="text-[12.5px] font-semibold tracking-[0.02em] text-[#0B56A4]">
            Tarifs transparents · Paiement FedaPay
          </p>
          <h2 className="font-display text-[2rem] sm:text-[2.85rem] lg:text-[3.2rem] font-extrabold tracking-[-0.035em] leading-[1.08] text-[#050A38] text-balance">
            Un tarif clair, sans surprise
          </h2>
          <p className="text-[14px] sm:text-[15.5px] text-[#475569] leading-relaxed max-w-[540px] mx-auto">
            Activez l’IA illimitée et votre CV en ligne par abonnement mensuel, ou
            choisissez vos modèles à prix fixe en achat unique.
          </p>
        </motion.div>

        {/* 3 Frosted Glass Pricing Cards */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={showTemplatesMode ? 'templates-view' : 'subscriptions-view'}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: PRO_EASE }}
            className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6 items-stretch"
          >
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
                {/* Inner soft radial glow strictly inside the highlighted card */}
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
                  {/* Title & Price */}
                  <div className="space-y-3">
                    <h3 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0F172A]">
                      {card.title}
                    </h3>
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                      <span className="font-display text-[2rem] lg:text-[2.25rem] font-extrabold tracking-[-0.03em] leading-none text-[#050A38] tabular-nums">
                        {card.priceLabel}
                      </span>
                      {card.periodLabel && (
                        <span className="text-[15px] font-medium text-[#64748B]">
                          {card.periodLabel}
                        </span>
                      )}
                    </div>
                    {card.metaNote && (
                      <p className="text-[12px] font-semibold text-[#0B56A4] tabular-nums">
                        {card.metaNote}
                      </p>
                    )}
                    <p className="text-[13px] leading-[1.55] text-[#475569] min-h-[40px]">
                      {card.description}
                    </p>
                  </div>

                  {/* Feature List with Frosted Circular Checkmarks */}
                  <ul className="space-y-3.5 text-[13px] text-[#1E293B]">
                    {card.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={`w-5.5 h-5.5 rounded-full flex items-center justify-center shrink-0 border ${
                            card.tier === 'highlighted'
                              ? 'bg-[#0B56A4] border-[#0B56A4] text-white'
                              : 'bg-[#EFF6FF] border-[#CFE1FD] text-[#0B56A4]'
                          }`}
                        >
                          <Check size={11.5} strokeWidth={2.75} />
                        </span>
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Bottom Rounded Pill CTA */}
                <button
                  type="button"
                  onClick={card.onSelect}
                  className={`relative z-10 h-11 w-full rounded-full text-[13.5px] font-bold tracking-[-0.01em] transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                    card.tier === 'highlighted'
                      ? 'bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#082A73] text-white shadow-[0_12px_28px_-10px_rgba(11,86,164,0.42)]'
                      : 'bg-[#050A38] hover:bg-[#0B56A4] text-white shadow-[0_10px_24px_-10px_rgba(5,10,56,0.32)]'
                  }`}
                >
                  {card.ctaLabel}
                </button>
              </motion.article>
            ))}
          </motion.div>
        </AnimatePresence>

        {/* Bottom Bar: Interactive View Switch + Quiet FedaPay Line */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div className="inline-flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={showTemplatesMode}
              aria-label="Afficher les modèles à l'unité"
              onClick={() => setShowTemplatesMode((prev) => !prev)}
              className={`relative w-12 h-7 rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                showTemplatesMode
                  ? 'bg-[#0B56A4] border-[#0B56A4]'
                  : 'bg-[#E2E8F0] border-[#CBD5E1] hover:bg-[#CBD5E1]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`block w-5.5 h-5.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  showTemplatesMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="text-[13.5px] font-medium text-[#0F172A] select-none">
              Modèles à l&apos;unité
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-[#475569]">
            <span>Sans engagement</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span>Mobile Money &amp; carte via FedaPay</span>
            <span aria-hidden="true" className="hidden sm:inline text-[#CBD5E1]">
              ·
            </span>
            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              className="inline-flex items-center gap-1 font-semibold text-[#0B56A4] hover:text-[#082A73] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
            >
              <span>Voir toutes les formules</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
