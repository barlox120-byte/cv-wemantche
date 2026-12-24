import type { SubscriptionPlan, SubscriptionPlanKey } from './subscriptions';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  PASS_RESEARCH_TEMPLATE_COUNT,
  PASS_SPRINT_TEMPLATE_COUNT,
  formatSubscriptionPeriodLabel,
} from './subscriptions';

export type PurchaseGateTarget =
  | 'cv'
  | 'letter'
  | 'online-cv'
  | 'ai-studio'
  | 'ats'
  | 'interview';

export interface UserAccessFlags {
  isAdmin: boolean;
  hasActiveAiSubscription: boolean;
  hasActiveOnlineCvSubscription: boolean;
  hasAnyPaidAccess: boolean;
  unlockedTemplateCount?: number;
}

export function canAccessGateTarget(
  target: PurchaseGateTarget,
  access: UserAccessFlags
): boolean {
  if (access.isAdmin) return true;
  switch (target) {
    case 'online-cv':
      return access.hasActiveOnlineCvSubscription;
    case 'ai-studio':
    case 'ats':
    case 'interview':
      return access.hasActiveAiSubscription;
    case 'cv':
    case 'letter':
      return access.hasAnyPaidAccess;
  }
}

export interface GateOfferCard {
  id: 'unit' | SubscriptionPlanKey;
  title: string;
  badge: string;
  priceLabel: string;
  subLabel: string;
  features: string[];
  ctaLabel: string;
  action: 'templates' | 'credits';
  highlighted: boolean;
}

export interface PurchaseGateConfig {
  title: string;
  subtitle: string;
  contextNote: string | null;
  offers: [GateOfferCard, GateOfferCard];
}

function findPlan(plans: SubscriptionPlan[], key: SubscriptionPlanKey): SubscriptionPlan {
  return (
    plans.find((p) => p.planKey === key) ??
    DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.planKey === key)!
  );
}

function formatXof(value: number): string {
  return `${Math.max(0, Math.round(value)).toLocaleString('fr-FR')} FCFA`;
}

export function buildPurchaseGateConfig(
  target: PurchaseGateTarget,
  plans: SubscriptionPlan[],
  access: UserAccessFlags,
  minUnitPriceXof: number = 1000
): PurchaseGateConfig {
  const sprint = findPlan(plans, 'ai_monthly');
  const portfolio = findPlan(plans, 'online_cv_monthly');
  const research = findPlan(plans, 'pro_bundle_monthly');

  const sprintPeriod = formatSubscriptionPeriodLabel(sprint.durationDays);
  const portfolioPeriod = formatSubscriptionPeriodLabel(portfolio.durationDays);
  const researchPeriod = formatSubscriptionPeriodLabel(research.durationDays);

  const unitCredits = Math.round(minUnitPriceXof / 10);
  const unitCard: GateOfferCard = {
    id: 'unit',
    title: 'Modèle à l’unité',
    badge: 'À vie',
    priceLabel: `${unitCredits.toLocaleString('fr-FR')} crédit${unitCredits > 1 ? 's' : ''}`,
    subLabel: 'Déblocage définitif en crédits',
    features: [
      '1 modèle de CV A4 au choix',
      '1 modèle de lettre (en-tête) au choix inclus',
      'Jusqu’à 4 exports PDF par modèle (16 au total)',
    ],
    ctaLabel: 'Choisir mon modèle CV',
    action: 'templates',
    highlighted: false,
  };

  const sprintCard: GateOfferCard = {
    id: 'ai_monthly',
    title: sprint.name || 'Pass Sprint 30j',
    badge: `${sprint.durationDays} jours`,
    priceLabel: formatXof(sprint.priceXof),
    subLabel: `Accès complet ${sprintPeriod} · Paiement unique`,
    features: [
      `${PASS_SPRINT_TEMPLATE_COUNT} modèles de CV & 12 en-têtes de lettres`,
      'Studio AI, Analyseur ATS & Entretien IA inclus',
      'Jusqu’à 4 exports PDF par modèle (16 au total)',
    ],
    ctaLabel: `Activer ${sprint.name || 'Pass Sprint 30j'}`,
    action: 'credits',
    highlighted: false,
  };

  const portfolioCard: GateOfferCard = {
    id: 'online_cv_monthly',
    title: portfolio.name || 'Portfolio 30j',
    badge: 'Essentiel',
    priceLabel: formatXof(portfolio.priceXof),
    subLabel: `Valable ${portfolioPeriod} · Paiement unique`,
    features: [
      'Publication de votre CV en ligne public',
      'Lien personnalisé & formulaire recruteur',
      'Statistiques de vues et annuaire Talents (opt-in)',
    ],
    ctaLabel: `Activer ${portfolio.name || 'Portfolio 30j'}`,
    action: 'credits',
    highlighted: false,
  };

  const researchCard: GateOfferCard = {
    id: 'pro_bundle_monthly',
    title: research.name || 'Pass Recherche 90j',
    badge: 'Tout inclus',
    priceLabel: formatXof(research.priceXof),
    subLabel: `Valable ${researchPeriod} · Sans renouvellement auto`,
    features: [
      `${PASS_RESEARCH_TEMPLATE_COUNT} modèles CV, 12 en-têtes & PDF (4/modèle, 16 max.)`,
      'Studio AI, Analyseur ATS & Entretien IA inclus',
      'CV en ligne public hébergé + contact recruteur',
    ],
    ctaLabel: `Choisir ${research.name || 'Pass Recherche 90j'}`,
    action: 'credits',
    highlighted: true,
  };

  if (target === 'online-cv') {
    const contextNote = access.hasActiveAiSubscription
      ? `Votre ${sprint.name || 'Pass Sprint 30j'} inclut les outils CV et IA, mais pas l’hébergement du CV en ligne public.`
      : (access.unlockedTemplateCount ?? 0) > 0
        ? 'Votre modèle acheté à l’unité débloque le Studio CV A4 et les lettres, mais pas le CV en ligne public.'
        : null;

    return {
      title: 'Activez un Pass pour accéder au CV en ligne',
      subtitle:
        'Publiez votre portfolio professionnel avec lien personnalisé, formulaire de contact recruteur et statistiques.',
      contextNote,
      offers: [
        { ...portfolioCard, highlighted: true },
        { ...researchCard, highlighted: false },
      ],
    };
  }

  if (target === 'ai-studio' || target === 'ats' || target === 'interview') {
    const metaByTarget: Record<
      'ai-studio' | 'ats' | 'interview',
      { title: string; subtitle: string }
    > = {
      'ai-studio': {
        title: 'Activez un Pass pour accéder au Studio AI',
        subtitle:
          'Générez, importez et améliorez vos CV grâce à la suite IA incluse (Pass Sprint 30j ou Pass Recherche 90j).',
      },
      ats: {
        title: 'Activez un Pass pour utiliser l’Analyseur ATS',
        subtitle:
          'Comparez votre CV et votre lettre à une offre d’emploi et obtenez des corrections ciblées.',
      },
      interview: {
        title: 'Activez un Pass pour lancer Entretien IA',
        subtitle:
          'Préparez vos entretiens avec un simulateur de questions et des retours personnalisés sur votre parcours.',
      },
    };

    const contextNote = access.hasActiveOnlineCvSubscription
      ? `Votre ${portfolio.name || 'Portfolio 30j'} couvre uniquement le CV en ligne public, pas la suite IA.`
      : (access.unlockedTemplateCount ?? 0) > 0
        ? 'Votre modèle à l’unité inclut le Studio CV A4 et les lettres, mais pas les outils IA.'
        : null;

    return {
      title: metaByTarget[target].title,
      subtitle: metaByTarget[target].subtitle,
      contextNote,
      offers: [sprintCard, researchCard],
    };
  }

  const isLetter = target === 'letter';
  const contextNote = access.hasActiveOnlineCvSubscription
    ? `Votre ${portfolio.name || 'Portfolio 30j'} couvre uniquement le CV en ligne. Ajoutez un modèle à l’unité ou un Pass pour créer vos documents A4.`
    : null;

  return {
    title: isLetter
      ? 'Activez un accès pour ouvrir le Studio Lettre'
      : 'Activez un accès pour ouvrir le Studio CV A4',
    subtitle: isLetter
      ? 'Achetez un modèle de CV (avec 1 modèle de lettre au choix inclus) ou activez un Pass Sprint 30j / Recherche 90j.'
      : 'Choisissez un modèle de CV à l’unité (avec 1 modèle de lettre au choix inclus) ou activez un Pass Sprint 30j / Recherche 90j.',
    contextNote,
    offers: [
      unitCard,
      {
        ...researchCard,
        title: 'Pass 30j / 90j',
        badge: 'Tout inclus',
        priceLabel: `dès ${formatXof(sprint.priceXof)}`,
        subLabel: 'Paiement unique · Sans engagement',
        ctaLabel: 'Voir les Pass',
      },
    ],
  };
}
