import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  CreditCard,
  Crown,
  FileText,
  Globe,
  Layers,
  Loader2,
  RefreshCw,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { AI_ACTION_DEFINITIONS } from '../../utils/aiCreditPricing';
import {
  computeRemainingDays,
  formatExpiryDateFr,
  formatSubscriptionPriceLabel,
  isSubscriptionRecordActive,
  summarizeActiveSubscriptions,
  type SubscriptionPlanKey,
} from '../../utils/subscriptions';
import { FedapayPaymentRecord } from '../../types/wemantche';
import { CREDIT_PACKS } from '../../data/defaultData';
import { PaymentReceiptModal } from '../modals/PaymentReceiptModal';

function formatSafeDateFr(raw?: string | null): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR');
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

type TxFilter = 'all' | 'credit' | 'debit';

function getPaymentStatusBadge(rawStatus: string): { label: string; className: string } {
  const s = (rawStatus || '').toLowerCase();
  if (s === 'approved' || s === 'transferred' || s === 'completed') {
    return { label: 'Validé', className: 'text-[#0B56A4]' };
  }
  if (s === 'pending' || s === 'created') {
    return { label: 'En attente', className: 'text-[#1D4ED8]' };
  }
  if (s === 'declined' || s === 'failed') {
    return { label: 'Refusé', className: 'text-red-700' };
  }
  if (s === 'canceled' || s === 'cancelled') {
    return { label: 'Annulé', className: 'text-[#64748B]' };
  }
  if (s === 'refunded') {
    return { label: 'Remboursé', className: 'text-[#082A73]' };
  }
  return { label: rawStatus || 'Inconnu', className: 'text-[#64748B]' };
}

export function DashboardCreditsTab() {
  const {
    user,
    creditsBalance,
    transactions,
    startSubscriptionCheckout,
    startFedapayCheckout,
    verifyFedapayTransaction,
    listFedapayPayments,
    pendingFedapayTxId,
    subscriptionPlans,
    userSubscriptions,
    hasActiveAiSubscription,
    hasActiveOnlineCvSubscription,
    notify,
  } = useWemantche();

  const activeSubSummary = useMemo(
    () => summarizeActiveSubscriptions(userSubscriptions, subscriptionPlans),
    [userSubscriptions, subscriptionPlans]
  );
  const [filterType, setFilterType] = useState<TxFilter>('all');
  const [loadingPlanKey, setLoadingPlanKey] = useState<SubscriptionPlanKey | null>(null);
  const [loadingPackId, setLoadingPackId] = useState<string | null>(null);
  const [verifyingPending, setVerifyingPending] = useState(false);
  const [payments, setPayments] = useState<FedapayPaymentRecord[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(true);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [focusedPlanKey, setFocusedPlanKey] = useState<string | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<FedapayPaymentRecord | null>(null);

  const listPaymentsRef = useRef(listFedapayPayments);
  listPaymentsRef.current = listFedapayPayments;

  const loadPayments = useCallback(async () => {
    setLoadingPayments(true);
    setPaymentsError(null);
    try {
      const items = await listPaymentsRef.current();
      setPayments(items);
    } catch (err: unknown) {
      setPaymentsError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger l’historique des paiements FedaPay.'
      );
    } finally {
      setLoadingPayments(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const target = window.sessionStorage.getItem('wemantche_focus_plan');
      if (target) {
        setFocusedPlanKey(target);
        window.sessionStorage.removeItem('wemantche_focus_plan');
        const el = document.getElementById(`plan-card-${target}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const timer = window.setTimeout(() => setFocusedPlanKey(null), 4000);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Ignore storage errors
    }
  }, [subscriptionPlans.length]);

  const { totalAdded, totalSpent } = useMemo(() => {
    let added = 0;
    let spent = 0;
    for (const tx of transactions) {
      if (tx.amount >= 0) added += tx.amount;
      else spent += Math.abs(tx.amount);
    }
    return { totalAdded: added, totalSpent: spent };
  }, [transactions]);

  const filteredTx = useMemo(
    () =>
      transactions.filter((tx) => {
        if (filterType === 'credit') return tx.amount >= 0;
        if (filterType === 'debit') return tx.amount < 0;
        return true;
      }),
    [transactions, filterType]
  );

  useEffect(() => {
    const handlePageShow = () => {
      setLoadingPlanKey(null);
      setLoadingPackId(null);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  const handleSubscribePlan = async (planKey: SubscriptionPlanKey) => {
    if (loadingPlanKey || loadingPackId) return;
    setLoadingPlanKey(planKey);
    try {
      await startSubscriptionCheckout(planKey);
    } catch (err: unknown) {
      notify(
        err instanceof Error
          ? err.message
          : 'Impossible d’ouvrir la page de paiement FedaPay.',
        'error'
      );
    } finally {
      setLoadingPlanKey(null);
    }
  };

  const handleBuyCreditPack = async (packId: string) => {
    if (loadingPackId || loadingPlanKey) return;
    setLoadingPackId(packId);
    try {
      await startFedapayCheckout(packId);
    } catch (err: unknown) {
      notify(
        err instanceof Error
          ? err.message
          : 'Impossible d’ouvrir la page de paiement FedaPay.',
        'error'
      );
    } finally {
      setLoadingPackId(null);
    }
  };

  const handleVerifyPending = async () => {
    if (!pendingFedapayTxId || verifyingPending) return;
    setVerifyingPending(true);
    try {
      await verifyFedapayTransaction(pendingFedapayTxId);
      await loadPayments();
    } finally {
      setVerifyingPending(false);
    }
  };

  const filterOptions: { id: TxFilter; label: string }[] = [
    { id: 'all', label: 'Tout' },
    { id: 'credit', label: 'Ajouts' },
    { id: 'debit', label: 'Dépenses' },
  ];

  return (
    <div className="space-y-6">
      {activeSubSummary.hasAny && activeSubSummary.primary && (
        <section
          aria-label="Abonnement actif"
          className="rounded-2xl border border-[#DCE9FD] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
              <Crown size={18} />
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#0B56A4]">
                  Pass actif
                </span>
                <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                <span className="text-sm font-bold text-[#050A38]">
                  {activeSubSummary.items.map((item) => item.name).join(' + ')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                {activeSubSummary.items.map((item) => (
                  <span key={item.id} className="inline-flex items-center gap-1.5 tabular-nums">
                    <CheckCircle2 size={13} className="text-[#0B56A4] shrink-0" />
                    <span>
                      {activeSubSummary.totalCount > 1 ? (
                        <strong className="font-semibold text-[#050A38]">{item.name} :</strong>
                      ) : null}{' '}
                      jusqu’au{' '}
                      <strong className="font-semibold text-[#050A38]">
                        {item.expiryDateLabel}
                      </strong>{' '}
                      <span className="text-[#0B56A4] font-semibold font-mono">
                        ({item.remainingDays}j)
                      </span>
                    </span>
                  </span>
                ))}
              </div>
              {activeSubSummary.perks.length > 0 && (
                <div className="text-[11px] font-medium text-[#475569]">
                  Inclus : {activeSubSummary.perks.join(' · ')}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Compact flat balance summary row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E1EAF8] p-5 flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-medium text-[#64748B]">
              {activeSubSummary.hasAny ? 'Crédits en réserve (modèles)' : 'Solde de crédits'}
            </div>
            <div className="text-2xl font-bold text-[#050A38] font-mono tabular-nums">
              {creditsBalance.toLocaleString('fr-FR')}
              <span className="text-xs font-sans font-medium text-[#64748B] ml-1.5">
                crédits
              </span>
            </div>
            <div className="text-[11px] text-[#64748B]">
              {activeSubSummary.hasAny
                ? 'Vos outils IA sont déjà inclus dans votre Pass actif.'
                : 'Utilisables pour débloquer des modèles à l’unité.'}
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
            <Coins size={18} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E1EAF8] p-5 flex flex-col justify-center space-y-0.5">
          <div className="text-xs font-medium text-[#64748B]">Total ajouté</div>
          <div className="text-2xl font-bold text-[#0B56A4] font-mono tabular-nums">
            +{totalAdded.toLocaleString('fr-FR')}
            <span className="text-xs font-sans font-medium text-[#64748B] ml-1.5">cr.</span>
          </div>
          <div className="text-[11px] text-[#64748B]">
            Crédits ajoutés sur votre compte
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E1EAF8] p-5 flex flex-col justify-center space-y-0.5">
          <div className="text-xs font-medium text-[#64748B]">Total utilisé</div>
          <div className="text-2xl font-bold text-[#050A38] font-mono tabular-nums">
            -{totalSpent.toLocaleString('fr-FR')}
            <span className="text-xs font-sans font-medium text-[#64748B] ml-1.5">cr.</span>
          </div>
          <div className="text-[11px] text-[#64748B]">
            Modèles et actions débitées
          </div>
        </div>
      </div>

      {pendingFedapayTxId && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#E7F0FF] border border-[#0B56A4]/25 text-[#050A38]">
          <div className="text-xs leading-relaxed">
            <span className="font-semibold">Paiement FedaPay en cours de vérification</span>{' '}
            <span className="font-mono text-[#0B56A4]">#{pendingFedapayTxId}</span>. Si vous avez
            validé sur Mobile Money, cliquez pour actualiser votre solde.
          </div>
          <button
            type="button"
            disabled={verifyingPending}
            onClick={handleVerifyPending}
            className={`h-8 px-3 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {verifyingPending ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <RefreshCw size={13} />
            )}
            <span>Vérifier le paiement</span>
          </button>
        </div>
      )}

      {/* Pass & Formules (paiement unique, sans prélèvement automatique) */}
      <section
        aria-labelledby="subscriptions-heading"
        className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2
              id="subscriptions-heading"
              className="text-sm font-bold text-[#050A38] flex items-center gap-2"
            >
              <Sparkles size={16} className="text-[#0B56A4] shrink-0" />
              <span>Pass &amp; Formules (paiement unique)</span>
            </h2>
            <p className="text-xs text-[#64748B]">
              Aucun prélèvement automatique. Activez un Pass selon vos besoins : modèles de CV inclus, outils IA et CV en ligne.
            </p>
          </div>
          {user?.role === 'administrateur' && (
            <span className="text-[11px] font-semibold text-[#0B56A4] bg-[#E7F0FF] px-2.5 py-1 rounded-lg whitespace-nowrap">
              Accès complet administrateur
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {subscriptionPlans
            .filter((p) => p.isActive)
            .map((plan) => {
              const isAiPlan = plan.includesAi && !plan.includesOnlineCv;
              const isOnlinePlan = plan.includesOnlineCv && !plan.includesAi;
              const isHighlighted = Boolean(plan.isHighlighted);
              const tplCount = Array.isArray(plan.includedTemplateIds)
                ? plan.includedTemplateIds.length
                : 0;
              const fallbackSummaryParts = [
                tplCount > 0 ? `${tplCount} modèle${tplCount > 1 ? 's' : ''} de CV` : null,
                plan.includesAi ? 'Suite IA incluse' : null,
                plan.includesOnlineCv ? 'CV en ligne public' : null,
              ].filter(Boolean);
              const featureList =
                Array.isArray(plan.features) && plan.features.length > 0
                  ? plan.features
                  : fallbackSummaryParts;
              const exactActiveRecords = userSubscriptions.filter(
                (s) => s.planKey === plan.planKey && isSubscriptionRecordActive(s)
              );
              const latestExactExpiry = exactActiveRecords.reduce<string | null>((best, rec) => {
                if (!rec.expiresAt) return best;
                if (!best) return rec.expiresAt;
                return new Date(rec.expiresAt).getTime() > new Date(best).getTime()
                  ? rec.expiresAt
                  : best;
              }, null);
              const isActive = exactActiveRecords.length > 0;
              const expiry = latestExactExpiry;
              const remainingDays = computeRemainingDays(expiry);
              const isBusy = loadingPlanKey === plan.planKey;
              const isFree = plan.priceXof <= 0;
              const isFocused = focusedPlanKey === plan.planKey;

              return (
                <div
                  key={plan.planKey}
                  id={`plan-card-${plan.planKey}`}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-shadow ${
                    isFocused ? 'ring-2 ring-[#0B56A4] ring-offset-2' : ''
                  } ${
                    isHighlighted
                      ? 'bg-gradient-to-b from-[#0B56A4] to-[#082A73] border-[#082A73] text-white'
                      : isActive
                        ? 'bg-[#F4F8FF] border-[#0B56A4]/40 text-[#050A38]'
                        : 'bg-[#F8FAFC] border-[#E1EAF8] text-[#050A38]'
                  }`}
                >
                  <div className="space-y-2.5">
                    {plan.badge && (
                      <div
                        className={`text-[10.5px] font-bold uppercase tracking-[0.04em] ${
                          isHighlighted ? 'text-[#BAE6FD]' : 'text-[#0B56A4]'
                        }`}
                      >
                        {plan.badge}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold">
                        {isAiPlan && (
                          <Sparkles size={15} className={isHighlighted ? 'text-white' : 'text-[#0B56A4]'} />
                        )}
                        {isOnlinePlan && (
                          <Globe size={15} className={isHighlighted ? 'text-white' : 'text-[#0B56A4]'} />
                        )}
                        {!isAiPlan && !isOnlinePlan && (
                          <Layers size={15} className={isHighlighted ? 'text-white' : 'text-[#0B56A4]'} />
                        )}
                        <span>{plan.name}</span>
                      </span>
                      {isActive && (
                        <span
                          className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap ${
                            isHighlighted ? 'bg-white text-[#0B56A4]' : 'bg-[#E7F0FF] text-[#0B56A4]'
                          }`}
                        >
                          Actif
                        </span>
                      )}
                    </div>

                    <div className="font-mono text-lg font-extrabold tabular-nums">
                      {formatSubscriptionPriceLabel(plan.priceXof, plan.durationDays)}
                    </div>

                    {plan.description && (
                      <p
                        className={`text-xs leading-relaxed ${
                          isHighlighted ? 'text-white/85' : 'text-[#64748B]'
                        }`}
                      >
                        {plan.description}
                      </p>
                    )}

                    {featureList.length > 0 && (
                      <ul
                        className={`space-y-1.5 pt-1 text-[11.5px] ${
                          isHighlighted ? 'text-white/95' : 'text-[#0F172A]'
                        }`}
                      >
                        {featureList.map((feat, i) => (
                          <li key={i} className="flex items-start gap-1.5 leading-snug">
                            <CheckCircle2
                              size={13}
                              className={`shrink-0 mt-0.5 ${
                                isHighlighted ? 'text-[#BAE6FD]' : 'text-[#0B56A4]'
                              }`}
                            />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {isActive && expiry && (
                      <div
                        className={`text-[11px] font-medium pt-1 ${
                          isHighlighted ? 'text-white/90' : 'text-[#0B56A4]'
                        }`}
                      >
                        Valide jusqu’au {formatExpiryDateFr(expiry)} ({remainingDays} j restant{remainingDays > 1 ? 's' : ''})
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isFree || Boolean(loadingPlanKey)}
                    onClick={() => void handleSubscribePlan(plan.planKey)}
                    className={`w-full h-9 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING} ${
                      isHighlighted
                        ? 'bg-white hover:bg-[#F4F8FF] text-[#0B56A4]'
                        : 'bg-[#0B56A4] hover:bg-[#082A73] text-white'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Smartphone size={13} />
                    )}
                    <span>
                      {isFree
                        ? 'Temporairement indisponible'
                        : isActive
                          ? 'Prolonger via FedaPay'
                          : 'Activer ce Pass'}
                    </span>
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      {/* Credit Packs Recharge Strip */}
      <section
        aria-labelledby="credit-packs-heading"
        className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-4"
      >
        <div className="space-y-0.5">
          <h2
            id="credit-packs-heading"
            className="text-sm font-bold text-[#050A38] flex items-center gap-2"
          >
            <Coins size={16} className="text-[#0B56A4] shrink-0" />
            <span>Recharger des crédits modèles (FedaPay)</span>
          </h2>
          <p className="text-xs text-[#64748B]">
            Utiles pour acheter un modèle de CV à l’unité (sans Pass) ou recharger un modèle au-delà de son quota.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {CREDIT_PACKS.map((pack) => {
            const isBusy = loadingPackId === pack.id;
            return (
              <div
                key={pack.id}
                className="rounded-xl border border-[#E1EAF8] bg-[#F8FAFC] p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#64748B]">{pack.label}</div>
                  <div className="font-mono text-lg font-extrabold text-[#050A38] tabular-nums leading-none">
                    {pack.credits} <span className="text-xs font-sans font-medium text-[#64748B]">cr.</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0B56A4] tabular-nums">
                    {pack.price.toLocaleString('fr-FR')} FCFA
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(loadingPackId || loadingPlanKey)}
                  onClick={() => void handleBuyCreditPack(pack.id)}
                  className={`w-full h-8 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#DCE9FD] text-[#0B56A4] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
                >
                  {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Smartphone size={12} />}
                  <span>Recharger</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Included AI features */}
        <div className="lg:col-span-5 space-y-5">
          {/* AI features included in monthly AI subscription */}
          <section
            aria-labelledby="credits-tariff-heading"
            className="bg-white p-5 rounded-2xl border border-[#E1EAF8] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="credits-tariff-heading"
                className="text-sm font-bold text-[#050A38] flex items-center gap-2"
              >
                <Sparkles size={15} className="text-[#0B56A4] shrink-0" />
                <span>Outils IA inclus</span>
              </h2>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                  hasActiveAiSubscription
                    ? 'bg-[#E7F0FF] text-[#0B56A4]'
                    : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                {hasActiveAiSubscription ? 'Actif' : 'Pass requis'}
              </span>
            </div>
            <ul className="divide-y divide-[#F1F5F9] text-xs">
              {AI_ACTION_DEFINITIONS.map((item) => (
                <li
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#050A38] truncate">{item.label}</div>
                    <div className="text-[11px] text-[#64748B]">{item.studio}</div>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap shrink-0 ${
                      hasActiveAiSubscription ? 'text-[#0B56A4]' : 'text-[#64748B]'
                    }`}
                  >
                    {hasActiveAiSubscription ? 'Inclus' : 'Avec Pass'}
                  </span>
                </li>
              ))}
            </ul>
            <div className="pt-1 flex items-start gap-1.5 text-[11px] text-[#64748B]">
              <CheckCircle2 size={13} className="text-[#0B56A4] shrink-0 mt-0.5" />
              <span>
                {hasActiveOnlineCvSubscription
                  ? 'Votre CV en ligne public et le Studio AI sont inclus pour créer, adapter et publier vos documents.'
                  : 'Le Studio AI est disponible directement dans votre tableau de bord pour vos CV, lettres, candidatures et analyses ATS.'}
              </span>
            </div>
          </section>
        </div>

        {/* Transaction Ledger */}
        <section
          aria-labelledby="credits-history-heading"
          className="lg:col-span-7 bg-white p-5 rounded-2xl border border-[#E1EAF8] space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2
                id="credits-history-heading"
                className="text-sm font-bold text-[#050A38]"
              >
                Historique des opérations
              </h2>
              <p className="text-xs text-[#64748B]">
                {filteredTx.length} opération{filteredTx.length > 1 ? 's' : ''} affichée
                {filteredTx.length > 1 ? 's' : ''}.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filtrer les opérations"
              className="inline-flex items-center p-1 bg-[#F4F8FF] border border-[#E1EAF8] rounded-lg self-start"
              onKeyDown={(e) => {
                const order: TxFilter[] = ['all', 'credit', 'debit'];
                const idx = order.indexOf(filterType);
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setFilterType(order[(idx + 1) % order.length]);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setFilterType(order[(idx - 1 + order.length) % order.length]);
                }
              }}
            >
              {filterOptions.map((opt) => {
                const active = filterType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setFilterType(opt.id)}
                    className={`h-7 px-3 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                      active
                        ? 'bg-white text-[#050A38] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#050A38]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredTx.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center text-xs text-[#64748B]">
              Aucune opération enregistrée dans cette catégorie pour le moment.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B]">
                      <th scope="col" className="py-2.5 pr-3">
                        Libellé
                      </th>
                      <th scope="col" className="py-2.5 px-3">
                        Date
                      </th>
                      <th scope="col" className="py-2.5 pl-3 text-right">
                        Montant
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
                    {filteredTx.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 pr-3 font-medium text-[#050A38]">
                          {tx.label}
                        </td>
                        <td className="py-3 px-3 text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                          {formatSafeDateFr(tx.createdAt)}
                        </td>
                        <td
                          className={`py-3 pl-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            tx.amount >= 0 ? 'text-[#0B56A4]' : 'text-[#050A38]'
                          }`}
                        >
                          {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr.
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked list */}
              <ul className="md:hidden divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
                {filteredTx.map((tx) => (
                  <li
                    key={tx.id}
                    className="px-3.5 py-3 flex items-center justify-between gap-3 bg-white"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[13px] font-medium text-[#050A38] truncate">
                        {tx.label}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        {formatSafeDateFr(tx.createdAt)}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        tx.amount >= 0 ? 'text-[#0B56A4]' : 'text-[#050A38]'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr.
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {/* FedaPay Payment History */}
      <section
        aria-labelledby="fedapay-payments-heading"
        className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2
              id="fedapay-payments-heading"
              className="text-sm font-bold text-[#050A38] flex items-center gap-2"
            >
              <CreditCard size={15} className="text-[#0B56A4] shrink-0" />
              <span>Paiements FedaPay</span>
            </h2>
            <p className="text-xs text-[#64748B]">
              Suivi de vos tentatives et paiements validés ({payments.length}).
            </p>
          </div>
          <button
            type="button"
            disabled={loadingPayments}
            onClick={() => void loadPayments()}
            className={`h-8 px-2.5 rounded-lg border border-[#E1EAF8] bg-white hover:bg-[#F8FAFC] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 ${FOCUS_RING}`}
          >
            <RefreshCw size={13} className={loadingPayments ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
        </div>

        {loadingPayments ? (
          <div className="py-8 flex items-center justify-center">
            <Loader2 size={20} className="text-[#0B56A4] animate-spin" />
          </div>
        ) : paymentsError ? (
          <div
            role="alert"
            className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2"
          >
            <span>{paymentsError}</span>
            <button
              type="button"
              onClick={() => void loadPayments()}
              className="font-semibold underline cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        ) : payments.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center text-xs text-[#64748B]">
            Aucun paiement FedaPay enregistré pour le moment.
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B]">
                    <th scope="col" className="py-2.5 pr-3">Transaction</th>
                    <th scope="col" className="py-2.5 px-3">Offre / Crédits</th>
                    <th scope="col" className="py-2.5 px-3">Mode</th>
                    <th scope="col" className="py-2.5 px-3">Statut</th>
                    <th scope="col" className="py-2.5 px-3">Date</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Montant</th>
                    <th scope="col" className="py-2.5 pl-3 text-right">Reçu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-xs">
                  {payments.map((p) => {
                    const badge = getPaymentStatusBadge(p.status);
                    const isPaid = ['approved', 'transferred', 'completed'].includes(
                      (p.status || '').toLowerCase()
                    );
                    const matchedPlan = subscriptionPlans.find(
                      (pl) => pl.planKey === p.packId || `sub_${pl.planKey}` === p.packId
                    );
                    return (
                      <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 pr-3 font-mono text-[#050A38] whitespace-nowrap">
                          #{p.fedapayTxId}
                        </td>
                        <td className="py-3 px-3 text-[#050A38] whitespace-nowrap">
                          <span className="font-semibold tabular-nums">
                            {matchedPlan
                              ? matchedPlan.name
                              : p.credits > 0
                                ? `${p.credits.toLocaleString('fr-FR')} cr.`
                                : p.packId || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#64748B] whitespace-nowrap">
                          {p.paymentMode || 'FedaPay'}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`text-[12px] font-semibold ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                          {formatSafeDateFr(p.paidAt || p.createdAt)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-[#050A38] whitespace-nowrap">
                          {p.amountXof.toLocaleString('fr-FR')} FCFA
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          {isPaid ? (
                            <button
                              type="button"
                              onClick={() => setReceiptTarget(p)}
                              className="h-7 px-2.5 rounded-lg border border-[#DCE9FD] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0B56A4] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <FileText size={12} />
                              <span>Reçu</span>
                            </button>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <ul className="md:hidden divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
              {payments.map((p) => {
                const badge = getPaymentStatusBadge(p.status);
                const isPaid = ['approved', 'transferred', 'completed'].includes(
                  (p.status || '').toLowerCase()
                );
                const matchedPlan = subscriptionPlans.find(
                  (pl) => pl.planKey === p.packId || `sub_${pl.planKey}` === p.packId
                );
                return (
                  <li key={p.id} className="p-3.5 bg-white space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-[#050A38] truncate">
                          {matchedPlan
                            ? matchedPlan.name
                            : p.credits > 0
                              ? `${p.credits.toLocaleString('fr-FR')} cr.`
                              : p.packId || '—'}
                        </div>
                        <div className="text-[11px] font-mono text-[#64748B]">
                          #{p.fedapayTxId} · {formatSafeDateFr(p.paidAt || p.createdAt)}
                        </div>
                      </div>
                      <span className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F1F5F9]">
                      <div className="text-xs font-mono font-bold text-[#050A38] tabular-nums">
                        {p.amountXof.toLocaleString('fr-FR')} FCFA
                        <span className="ml-1.5 font-sans font-normal text-[11px] text-[#64748B]">
                          ({p.paymentMode || 'FedaPay'})
                        </span>
                      </div>
                      {isPaid && (
                        <button
                          type="button"
                          onClick={() => setReceiptTarget(p)}
                          className="h-8 px-2.5 rounded-lg border border-[#DCE9FD] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0B56A4] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <FileText size={12} />
                          <span>Reçu</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {receiptTarget && (
        <PaymentReceiptModal
          payment={receiptTarget}
          user={user}
          onClose={() => setReceiptTarget(null)}
        />
      )}
    </div>
  );
}
