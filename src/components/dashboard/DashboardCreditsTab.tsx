import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CREDIT_COST_ITEMS, CREDIT_PACKS } from '../../data/defaultData';
import { FedapayPaymentRecord } from '../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

type TxFilter = 'all' | 'credit' | 'debit';

function getPaymentStatusBadge(rawStatus: string): { label: string; className: string } {
  const s = (rawStatus || '').toLowerCase();
  if (s === 'approved' || s === 'transferred' || s === 'completed') {
    return { label: 'Validé', className: 'bg-[#EAF2F8] text-[#0057B8] border-[#BFDBFE]' };
  }
  if (s === 'pending' || s === 'created') {
    return { label: 'En attente', className: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  if (s === 'declined' || s === 'failed') {
    return { label: 'Refusé', className: 'bg-red-50 text-red-700 border-red-200' };
  }
  if (s === 'canceled' || s === 'cancelled') {
    return { label: 'Annulé', className: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
  if (s === 'refunded') {
    return { label: 'Remboursé', className: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  return { label: rawStatus || 'Inconnu', className: 'bg-slate-100 text-slate-600 border-slate-200' };
}

export function DashboardCreditsTab() {
  const {
    creditsBalance,
    transactions,
    startFedapayCheckout,
    verifyFedapayTransaction,
    listFedapayPayments,
    pendingFedapayTxId,
    notify,
  } = useWemantche();
  const [filterType, setFilterType] = useState<TxFilter>('all');
  const [loadingPackId, setLoadingPackId] = useState<string | null>(null);
  const [verifyingPending, setVerifyingPending] = useState(false);
  const [payments, setPayments] = useState<FedapayPaymentRecord[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(true);

  const listPaymentsRef = useRef(listFedapayPayments);
  listPaymentsRef.current = listFedapayPayments;

  const loadPayments = useCallback(async () => {
    setLoadingPayments(true);
    try {
      const items = await listPaymentsRef.current();
      setPayments(items);
    } catch {
      // Keep UI usable if history endpoint is temporarily unreachable
    } finally {
      setLoadingPayments(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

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

  const handleBuyPack = async (packId: string) => {
    if (loadingPackId) return;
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
      {/* Compact flat balance summary row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-medium text-[#5B7083]">Solde disponible</div>
            <div className="text-2xl font-bold text-[#0B1F33] font-mono tabular-nums">
              {creditsBalance}
              <span className="text-xs font-sans font-medium text-[#64748B] ml-1.5">
                crédits
              </span>
            </div>
            <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
              ≈ {(creditsBalance * 10).toLocaleString('fr-FR')} FCFA
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            <Coins size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex flex-col justify-center space-y-0.5">
          <div className="text-xs font-medium text-[#5B7083]">Total ajouté</div>
          <div className="text-2xl font-bold text-[#0057B8] font-mono tabular-nums">
            +{totalAdded}
          </div>
          <div className="text-[11px] text-[#64748B]">
            Crédits de bienvenue et recharges FedaPay
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex flex-col justify-center space-y-0.5">
          <div className="text-xs font-medium text-[#5B7083]">Total utilisé</div>
          <div className="text-2xl font-bold text-[#0B1F33] font-mono tabular-nums">
            -{totalSpent}
          </div>
          <div className="text-[11px] text-[#64748B]">
            Modèles de CV payants, Studio AI, Lettre et ATS
          </div>
        </div>
      </div>

      {pendingFedapayTxId && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#EAF2F8] border border-[#0057B8]/25 text-[#0B1F33]">
          <div className="text-xs leading-relaxed">
            <span className="font-semibold">Paiement FedaPay en cours de vérification</span>{' '}
            <span className="font-mono text-[#0057B8]">#{pendingFedapayTxId}</span>. Si vous avez
            validé sur Mobile Money, cliquez pour actualiser votre solde.
          </div>
          <button
            type="button"
            disabled={verifyingPending}
            onClick={handleVerifyPending}
            className={`h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Credit packs + task tariff */}
        <div className="lg:col-span-5 space-y-5">
          <section
            aria-labelledby="credits-packs-heading"
            className="bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4"
          >
            <div className="space-y-1">
              <h2
                id="credits-packs-heading"
                className="text-sm font-bold text-[#0B1F33] flex items-center gap-2"
              >
                <CreditCard size={16} className="text-[#0057B8] shrink-0" />
                <span>Recharger via FedaPay</span>
              </h2>
              <p className="text-xs text-[#5B7083] leading-relaxed">
                1 crédit = 10 FCFA. Rechargez par Mobile Money (MTN MoMo, Moov Money) ou carte
                bancaire pour débloquer vos modèles de CV et utiliser l&apos;IA.
              </p>
            </div>

            <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
              {CREDIT_PACKS.map((pack) => {
                const isBusy = loadingPackId === pack.id;
                return (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 bg-white hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0B1F33] font-mono tabular-nums">
                        {pack.credits} crédits
                      </div>
                      <div className="text-xs text-[#64748B] truncate">Pack {pack.label}</div>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(loadingPackId)}
                      onClick={() => handleBuyPack(pack.id)}
                      className={`h-9 px-3.5 bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-60 text-white text-xs font-semibold rounded-lg font-mono tabular-nums inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      {isBusy ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Smartphone size={13} />
                      )}
                      <span>{pack.price.toLocaleString('fr-FR')} FCFA</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#5B7083]">
              <ShieldCheck size={14} className="text-[#0057B8] shrink-0" />
              <span>Crédits ajoutés automatiquement dès validation FedaPay.</span>
            </div>
          </section>

          {/* Transparent credit tariff */}
          <section
            aria-labelledby="credits-tariff-heading"
            className="bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-3"
          >
            <h2
              id="credits-tariff-heading"
              className="text-sm font-bold text-[#0B1F33] flex items-center gap-2"
            >
              <Sparkles size={15} className="text-[#0057B8] shrink-0" />
              <span>Barème des tâches IA</span>
            </h2>
            <ul className="divide-y divide-[#F1F5F9] text-xs">
              {CREDIT_COST_ITEMS.map((item) => (
                <li
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#0B1F33] truncate">{item.label}</div>
                    <div className="text-[11px] text-[#64748B]">{item.studio}</div>
                  </div>
                  <span className="font-mono font-semibold text-[#0057B8] tabular-nums whitespace-nowrap shrink-0">
                    {item.cost} cr.
                  </span>
                </li>
              ))}
            </ul>
            <div className="pt-1 flex items-start gap-1.5 text-[11px] text-[#64748B]">
              <CheckCircle2 size={13} className="text-[#0057B8] shrink-0 mt-0.5" />
              <span>Aucun crédit n’est débité en cas d’erreur ou de clé API invalide.</span>
            </div>
          </section>
        </div>

        {/* Transaction Ledger */}
        <section
          aria-labelledby="credits-history-heading"
          className="lg:col-span-7 bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2
                id="credits-history-heading"
                className="text-sm font-bold text-[#0B1F33]"
              >
                Historique des opérations
              </h2>
              <p className="text-xs text-[#5B7083]">
                {filteredTx.length} opération{filteredTx.length > 1 ? 's' : ''} affichée
                {filteredTx.length > 1 ? 's' : ''}.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filtrer les opérations"
              className="inline-flex items-center p-1 bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg self-start"
            >
              {filterOptions.map((opt) => {
                const active = filterType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilterType(opt.id)}
                    className={`h-7 px-3 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                      active
                        ? 'bg-white text-[#0B1F33] shadow-2xs'
                        : 'text-[#5B7083] hover:text-[#0B1F33]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredTx.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center text-xs text-[#5B7083]">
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
                        <td className="py-3 pr-3 font-medium text-[#0B1F33]">
                          {tx.label}
                        </td>
                        <td className="py-3 px-3 text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString('fr-FR')}
                        </td>
                        <td
                          className={`py-3 pl-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            tx.amount >= 0 ? 'text-[#0057B8]' : 'text-[#0B1F33]'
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
                      <div className="text-[13px] font-medium text-[#0B1F33] truncate">
                        {tx.label}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        {new Date(tx.createdAt).toLocaleDateString('fr-FR')}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        tx.amount >= 0 ? 'text-[#0057B8]' : 'text-[#0B1F33]'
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
        className="bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2
              id="fedapay-payments-heading"
              className="text-sm font-bold text-[#0B1F33] flex items-center gap-2"
            >
              <CreditCard size={15} className="text-[#0057B8] shrink-0" />
              <span>Paiements FedaPay</span>
            </h2>
            <p className="text-xs text-[#5B7083]">
              Suivi de vos tentatives et paiements validés ({payments.length}).
            </p>
          </div>
          <button
            type="button"
            disabled={loadingPayments}
            onClick={() => void loadPayments()}
            className={`h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 ${FOCUS_RING}`}
          >
            <RefreshCw size={13} className={loadingPayments ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
        </div>

        {loadingPayments ? (
          <div className="py-8 flex items-center justify-center">
            <Loader2 size={20} className="text-[#0057B8] animate-spin" />
          </div>
        ) : payments.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center text-xs text-[#5B7083]">
            Aucun paiement FedaPay enregistré pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B]">
                  <th scope="col" className="py-2.5 pr-3">Transaction</th>
                  <th scope="col" className="py-2.5 px-3">Pack</th>
                  <th scope="col" className="py-2.5 px-3">Mode</th>
                  <th scope="col" className="py-2.5 px-3">Statut</th>
                  <th scope="col" className="py-2.5 px-3">Date</th>
                  <th scope="col" className="py-2.5 pl-3 text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {payments.map((p) => {
                  const badge = getPaymentStatusBadge(p.status);
                  return (
                    <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 pr-3 font-mono text-[#0B1F33] whitespace-nowrap">
                        #{p.fedapayTxId}
                      </td>
                      <td className="py-3 px-3 text-[#0B1F33] whitespace-nowrap">
                        <span className="font-semibold font-mono tabular-nums">
                          {p.credits} cr.
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#5B7083] whitespace-nowrap">
                        {p.paymentMode || 'FedaPay'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                        {new Date(p.paidAt || p.createdAt).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-semibold tabular-nums text-[#0B1F33] whitespace-nowrap">
                        {p.amountXof.toLocaleString('fr-FR')} {p.currency || 'XOF'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
