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
        'border border-[#7DD3FC]/75',
        'bg-gradient-to-b from-[#0B56A4]/46 via-[#06153A]/72 to-[#040B22]/84',
        'backdrop-blur-2xl',
        'shadow-[0_0_0_1px_rgba(125,211,252,0.28),0_26px_70px_-14px_rgba(29,78,216,0.58),inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1px_0_rgba(56,189,248,0.28)]',
        'transition-transform duration-200 hover:-translate-y-1',
      ].join(' ');
    }
    if (tier === 'standard') {
      return [
        'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
        'border border-[#60A5FA]/28',
        'bg-gradient-to-b from-[#0B1E4E]/52 via-[#050C24]/72 to-[#030718]/82',
        'backdrop-blur-xl',
        'shadow-[0_20px_50px_-18px_rgba(8,42,115,0.5),inset_0_1px_0_rgba(255,255,255,0.24)]',
        'transition-transform duration-200 hover:-translate-y-1',
      ].join(' ');
    }
    return [
      'relative rounded-[28px] p-6 sm:p-7 lg:p-8 flex flex-col justify-between gap-8',
      'border border-white/15',
      'bg-gradient-to-b from-[#081230]/60 via-[#040818]/76 to-[#020512]/86',
      'backdrop-blur-xl',
      'shadow-[0_18px_46px_-20px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.16)]',
      'transition-transform duration-200 hover:-translate-y-1',
    ].join(' ');
  };

  return (
    <section
      id="tarifs"
      className="relative overflow-hidden bg-[#020512] text-white py-16 sm:py-24 lg:py-28 scroll-mt-16"
    >
      {/* Sculptural luminous Wemantche cobalt & sky-blue light ribbon behind cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        {/* Top ambient sapphire aura */}
        <div
          className="absolute left-1/2 -top-28 -translate-x-1/2 w-[920px] h-[520px] rounded-full opacity-75 blur-[110px]"
          style={{
            background:
              'radial-gradient(ellipse at 58% 45%, rgba(56, 189, 248, 0.42) 0%, rgba(29, 78, 216, 0.45) 38%, rgba(8, 42, 115, 0.28) 68%, transparent 100%)',
          }}
        />

        {/* Lower diagonal electric cobalt beam */}
        <div
          className="absolute left-[22%] -bottom-36 w-[760px] h-[440px] rounded-full opacity-80 blur-[96px]"
          style={{
            background:
              'radial-gradient(ellipse at 45% 50%, rgba(56, 189, 248, 0.52) 0%, rgba(11, 86, 164, 0.42) 45%, transparent 78%)',
          }}
        />

        {/* Sharp sculptural crescent wave echoing the reference's glowing orb edge */}
        <svg
          viewBox="0 0 1440 820"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full opacity-90"
        >
          <defs>
            <linearGradient id="wmPricingArcOuter" x1="18%" y1="95%" x2="82%" y2="5%">
              <stop offset="0%" stopColor="#082A73" stopOpacity="0" />
              <stop offset="28%" stopColor="#0B56A4" stopOpacity="0.65" />
              <stop offset="56%" stopColor="#38BDF8" stopOpacity="0.92" />
              <stop offset="78%" stopColor="#DBEAFE" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="wmPricingArcCore" x1="30%" y1="90%" x2="72%" y2="12%">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0" />
              <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.58" />
              <stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#0B56A4" stopOpacity="0" />
            </linearGradient>
            <filter id="wmPricingGlow" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="24" />
            </filter>
            <filter id="wmPricingSoftRim" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>

          {/* Soft wide volumetric sweep behind center & right cards */}
          <path
            d="M360 880 C 420 560, 740 480, 960 220 C 1065 96, 1135 -10, 1210 -80"
            stroke="url(#wmPricingArcOuter)"
            strokeWidth="128"
            strokeLinecap="round"
            filter="url(#wmPricingGlow)"
          />

          {/* Crisp inner luminous rim visible through frosted cards */}
          <path
            d="M415 865 C 470 590, 760 500, 965 255 C 1055 148, 1110 40, 1165 -55"
            stroke="url(#wmPricingArcCore)"
            strokeWidth="18"
            strokeLinecap="round"
            filter="url(#wmPricingSoftRim)"
          />

          {/* Specular hairline highlight */}
          <path
            d="M415 865 C 470 590, 760 500, 965 255 C 1055 148, 1110 40, 1165 -55"
            stroke="url(#wmPricingArcCore)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />
        </svg>

        {/* Subtle dark edge vignette for crisp card contrast */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 75% at 50% 50%, transparent 45%, rgba(2, 5, 18, 0.72) 100%)',
          }}
        />
      </div>

      {/* Subtle hairline top & bottom frame dividers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#60A5FA]/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#60A5FA]/28 to-transparent"
      />

      <div className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
        {/* Centered Header (clean, readable — no watermark text behind cards) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.4, ease: PRO_EASE }}
          className="max-w-2xl mx-auto text-center space-y-3"
        >
          <p className="text-[12.5px] font-medium tracking-[0.02em] text-[#93C5FD]">
            Tarifs transparents · Paiement FedaPay
          </p>
          <h2 className="font-display text-[2rem] sm:text-[2.85rem] lg:text-[3.2rem] font-extrabold tracking-[-0.035em] leading-[1.08] text-white text-balance">
            Un tarif clair, sans surprise
          </h2>
          <p className="text-[14px] sm:text-[15.5px] text-[#CBD5E1] leading-relaxed max-w-[540px] mx-auto">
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
                      className="absolute -top-12 -right-10 w-56 h-56 rounded-full opacity-55 blur-3xl"
                      style={{ background: 'rgba(56, 189, 248, 0.55)' }}
                    />
                    <div
                      className="absolute -bottom-16 -left-8 w-52 h-52 rounded-full opacity-40 blur-3xl"
                      style={{ background: 'rgba(29, 78, 216, 0.65)' }}
                    />
                  </div>
                )}

                <div className="relative z-10 space-y-6">
                  {/* Title & Price */}
                  <div className="space-y-3">
                    <h3 className="text-[15.5px] font-medium tracking-[-0.01em] text-white/92">
                      {card.title}
                    </h3>
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                      <span className="font-display text-[2rem] lg:text-[2.25rem] font-bold tracking-[-0.03em] leading-none text-white tabular-nums">
                        {card.priceLabel}
                      </span>
                      {card.periodLabel && (
                        <span className="text-[15px] font-medium text-white/78">
                          {card.periodLabel}
                        </span>
                      )}
                    </div>
                    {card.metaNote && (
                      <p className="text-[12px] font-medium text-[#93C5FD] tabular-nums">
                        {card.metaNote}
                      </p>
                    )}
                    <p className="text-[13px] leading-[1.55] text-[#CBD5E1] min-h-[40px]">
                      {card.description}
                    </p>
                  </div>

                  {/* Feature List with Dark Frosted Circular Checkmarks */}
                  <ul className="space-y-3.5 text-[13px] text-white/92">
                    {card.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={`w-5.5 h-5.5 rounded-full flex items-center justify-center shrink-0 border ${
                            card.tier === 'highlighted'
                              ? 'bg-[#38BDF8]/20 border-[#7DD3FC]/45 text-white'
                              : 'bg-white/12 border-white/18 text-white/92'
                          }`}
                        >
                          <Check size={11.5} strokeWidth={2.75} />
                        </span>
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Bottom Crisp White Pill CTA */}
                <button
                  type="button"
                  onClick={card.onSelect}
                  className="relative z-10 h-11 w-full rounded-full bg-white hover:bg-[#DBEAFE] text-[#050A38] text-[13.5px] font-bold tracking-[-0.01em] transition-[background-color,transform] duration-150 active:scale-[0.98] shadow-[0_10px_28px_-10px_rgba(255,255,255,0.34)] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7DD3FC]"
                >
                  {card.ctaLabel}
                </button>
              </motion.article>
            ))}
          </motion.div>
        </AnimatePresence>

        {/* Bottom Bar: Interactive View Switch (matches reference placement) + Quiet FedaPay Line */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div className="inline-flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={showTemplatesMode}
              aria-label="Afficher les modèles à l'unité"
              onClick={() => setShowTemplatesMode((prev) => !prev)}
              className={`relative w-12 h-7 rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7DD3FC] ${
                showTemplatesMode
                  ? 'bg-[#1D4ED8] border-[#7DD3FC]/70'
                  : 'bg-white/12 border-white/25 hover:bg-white/18'
              }`}
            >
              <span
                aria-hidden="true"
                className={`block w-5.5 h-5.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  showTemplatesMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="text-[13.5px] font-medium text-white/90 select-none">
              Modèles à l&apos;unité
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-[#CBD5E1]">
            <span>Sans engagement</span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span>Mobile Money &amp; carte via FedaPay</span>
            <span aria-hidden="true" className="hidden sm:inline text-white/30">
              ·
            </span>
            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              className="inline-flex items-center gap-1 font-semibold text-[#93C5FD] hover:text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7DD3FC]"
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
