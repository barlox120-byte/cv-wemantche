import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CalendarPlus,
  Check,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Layers,
  AlertCircle,
} from 'lucide-react';
import {
  useWemantche,
  type AdminUserSubscriptionRow,
} from '../../../context/WemantcheContext';
import type { AdminUserRow } from '../../../types/wemantche';
import {
  formatExpiryDateFr,
  formatSubscriptionPriceLabel,
  isSubscriptionRecordActive,
  type SubscriptionPlan,
  type SubscriptionPlanKey,
} from '../../../utils/subscriptions';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

type PlanDraft = {
  name: string;
  description: string;
  priceXof: string;
  durationDays: string;
  isActive: boolean;
};

function getPlanIcon(planKey: SubscriptionPlanKey) {
  if (planKey === 'ai_monthly') return <Sparkles size={15} className="text-[#1D4ED8]" />;
  if (planKey === 'online_cv_monthly') return <Globe size={15} className="text-[#1D4ED8]" />;
  return <Layers size={15} className="text-[#1D4ED8]" />;
}

export function AdminSubscriptionsPanel() {
  const {
    listAdminSubscriptionPlans,
    updateAdminSubscriptionPlan,
    listAdminUserSubscriptions,
    grantAdminSubscription,
    revokeAdminSubscription,
    listAdminUsers,
    notify,
  } = useWemantche();

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PlanDraft>>({});
  const [savingPlan, setSavingPlan] = useState<SubscriptionPlanKey | null>(null);
  const [loadingPlans, setLoadingPlans] = useState(true);

  const [subs, setSubs] = useState<AdminUserSubscriptionRow[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired' | 'revoked'>('all');
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [grantUserId, setGrantUserId] = useState('');
  const [grantPlanKey, setGrantPlanKey] = useState<SubscriptionPlanKey>('ai_monthly');
  const [grantDays, setGrantDays] = useState('30');
  const [granting, setGranting] = useState(false);

  const hydrateDrafts = (list: SubscriptionPlan[]) => {
    const next: Record<string, PlanDraft> = {};
    for (const p of list) {
      next[p.planKey] = {
        name: p.name,
        description: p.description,
        priceXof: String(p.priceXof),
        durationDays: String(p.durationDays),
        isActive: p.isActive,
      };
    }
    setDrafts(next);
  };

  const loadPlans = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const list = await listAdminSubscriptionPlans();
      setPlans(list);
      hydrateDrafts(list);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de charger les formules.',
        'error'
      );
    } finally {
      setLoadingPlans(false);
    }
  }, [listAdminSubscriptionPlans, notify]);

  const loadSubs = useCallback(async () => {
    setLoadingSubs(true);
    try {
      const rows = await listAdminUserSubscriptions({
        q: searchQuery,
        status: statusFilter === 'all' ? '' : statusFilter,
      });
      setSubs(rows);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de charger les abonnements.',
        'error'
      );
    } finally {
      setLoadingSubs(false);
    }
  }, [listAdminUserSubscriptions, searchQuery, statusFilter, notify]);

  useEffect(() => {
    void loadPlans();
    void listAdminUsers()
      .then((list) => setUsers(Array.isArray(list) ? list : []))
      .catch(() => setUsers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSubs();
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, searchQuery]);

  const handleSavePlan = async (planKey: SubscriptionPlanKey) => {
    const draft = drafts[planKey];
    if (!draft) return;
    const price = Number(draft.priceXof);
    const days = Number(draft.durationDays);
    if (!Number.isInteger(price) || price <= 0) {
      notify('Le tarif du Pass doit être un entier strictement positif (FCFA).', 'error');
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      notify('La durée doit être comprise entre 1 et 365 jours.', 'error');
      return;
    }
    setSavingPlan(planKey);
    try {
      const updated = await updateAdminSubscriptionPlan(planKey, {
        name: draft.name,
        description: draft.description,
        priceXof: price,
        durationDays: days,
        isActive: draft.isActive,
      });
      setPlans(updated);
      hydrateDrafts(updated);
      notify('Formule d’abonnement mise à jour.', 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible d’enregistrer cette formule.',
        'error'
      );
    } finally {
      setSavingPlan(null);
    }
  };

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantUserId) {
      notify('Sélectionnez un utilisateur.', 'error');
      return;
    }
    const days = Number(grantDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      notify('La durée doit être un entier entre 1 et 365 jours.', 'error');
      return;
    }
    setGranting(true);
    try {
      await grantAdminSubscription({
        userId: grantUserId,
        planKey: grantPlanKey,
        durationDays: days,
      });
      notify('Abonnement accordé / prolongé avec succès.', 'success');
      await loadSubs();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible d’accorder cet abonnement.',
        'error'
      );
    } finally {
      setGranting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    try {
      await revokeAdminSubscription(id);
      setConfirmRevokeId(null);
      notify('Abonnement révoqué.', 'info');
      await loadSubs();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de révoquer cet abonnement.',
        'error'
      );
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Plan Configuration */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">Pass &amp; Formules (sans prélèvement auto)</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Configurez les tarifs FedaPay et durées en jours : Pass Sprint 30j (5 modèles + IA),
              Portfolio 30j (CV en ligne) et Pass Recherche 90j (13 modèles + IA + portfolio).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadPlans()}
            disabled={loadingPlans}
            className={`h-8 px-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
          >
            <RefreshCw size={13} className={loadingPlans ? 'animate-spin' : ''} />
            <span>Actualiser</span>
          </button>
        </div>

        {loadingPlans && plans.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Chargement des formules…</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
            {plans.map((plan) => {
              const draft = drafts[plan.planKey] || {
                name: plan.name,
                description: plan.description,
                priceXof: String(plan.priceXof),
                durationDays: String(plan.durationDays),
                isActive: plan.isActive,
              };
              const isSaving = savingPlan === plan.planKey;
              return (
                <div key={plan.planKey} className="p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0">
                          {getPlanIcon(plan.planKey)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-[#64748B] truncate">
                            {plan.planKey}
                          </div>
                          <div className="text-xs font-semibold text-[#0F172A] truncate">
                            {formatSubscriptionPriceLabel(plan.priceXof, plan.durationDays)}
                          </div>
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={draft.isActive}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [plan.planKey]: { ...draft, isActive: e.target.checked },
                            }))
                          }
                          className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                        />
                        <span>Active</span>
                      </label>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#64748B]">
                        Nom de la formule
                      </label>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [plan.planKey]: { ...draft, name: e.target.value },
                          }))
                        }
                        className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] ${FOCUS_RING}`}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#64748B]">
                          Prix (FCFA)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10000000}
                          step={1}
                          value={draft.priceXof}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [plan.planKey]: { ...draft, priceXof: e.target.value },
                            }))
                          }
                          className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#64748B]">
                          Durée (jours)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          step={1}
                          value={draft.durationDays}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [plan.planKey]: { ...draft, durationDays: e.target.value },
                            }))
                          }
                          className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#64748B]">
                        Description affichée aux utilisateurs
                      </label>
                      <textarea
                        rows={2}
                        value={draft.description}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [plan.planKey]: { ...draft, description: e.target.value },
                          }))
                        }
                        className={`w-full p-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] resize-none ${FOCUS_RING}`}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleSavePlan(plan.planKey)}
                    className={`w-full h-9 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                    <span>Enregistrer</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Manual Grant / Extend Subscription */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <CalendarPlus size={15} className="text-[#1D4ED8]" />
            <span>Accorder ou prolonger un abonnement</span>
          </h2>
          <p className="text-xs text-[#64748B]">
            Activez manuellement un Pass pour un utilisateur (prolongation automatique si déjà actif).
          </p>
        </div>

        <form onSubmit={(e) => void handleGrant(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1">
            <label className="block text-[11px] font-medium text-[#64748B]">Utilisateur</label>
            <select
              value={grantUserId}
              onChange={(e) => setGrantUserId(e.target.value)}
              className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] ${FOCUS_RING}`}
            >
              <option value="">Sélectionner un compte…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 space-y-1">
            <label className="block text-[11px] font-medium text-[#64748B]">Formule</label>
            <select
              value={grantPlanKey}
              onChange={(e) => {
                const nextKey = e.target.value as SubscriptionPlanKey;
                setGrantPlanKey(nextKey);
                const found = plans.find((p) => p.planKey === nextKey);
                if (found) setGrantDays(String(found.durationDays));
              }}
              className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] ${FOCUS_RING}`}
            >
              {plans.map((p) => (
                <option key={p.planKey} value={p.planKey}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 space-y-1">
            <label className="block text-[11px] font-medium text-[#64748B]">Durée (jours)</label>
            <input
              type="number"
              min={1}
              max={365}
              value={grantDays}
              onChange={(e) => setGrantDays(e.target.value)}
              className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={granting || !grantUserId}
              className={`w-full h-9 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {granting ? <Loader2 size={13} className="animate-spin" /> : <CalendarPlus size={13} />}
              <span>Activer</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Active & Historical Subscriptions Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#0F172A]">Abonnements utilisateurs</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Nom, e-mail, formule…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadSubs();
                }}
                className={`h-8 pl-8 pr-3 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] w-52 ${FOCUS_RING}`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'expired' | 'revoked')
              }
              className={`h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] ${FOCUS_RING}`}
            >
              <option value="all">Tous statuts</option>
              <option value="active">Actifs</option>
              <option value="expired">Expirés</option>
              <option value="revoked">Révoqués</option>
            </select>
            <button
              type="button"
              onClick={() => void loadSubs()}
              className={`h-8 px-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
            >
              <RefreshCw size={12} className={loadingSubs ? 'animate-spin' : ''} />
              <span>Filtrer</span>
            </button>
          </div>
        </div>

        {loadingSubs ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Chargement des abonnements…</div>
        ) : subs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B] flex flex-col items-center gap-2">
            <AlertCircle size={18} className="text-[#94A3B8]" />
            <span>Aucun abonnement enregistré pour ce filtre.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B]">
                  <th className="py-2.5 px-4">Utilisateur</th>
                  <th className="py-2.5 px-4">Formule</th>
                  <th className="py-2.5 px-4">Statut</th>
                  <th className="py-2.5 px-4">Expire le</th>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {subs.map((sub) => {
                  const active = isSubscriptionRecordActive(sub);
                  const statusLabel =
                    sub.status === 'revoked' ? 'Révoqué' : active ? 'Actif' : 'Expiré';
                  const statusClass =
                    sub.status === 'revoked'
                      ? 'text-red-700 bg-red-50'
                      : active
                        ? 'text-[#1D4ED8] bg-[#EFF6FF]'
                        : 'text-[#64748B] bg-[#F1F5F9]';
                  return (
                    <tr key={sub.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0F172A]">{sub.userName || '—'}</div>
                        <div className="text-[11px] text-[#64748B]">{sub.userEmail}</div>
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A]">
                        {sub.planName || sub.planKey}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#334155] tabular-nums">
                        {formatExpiryDateFr(sub.expiresAt)}
                      </td>
                      <td className="py-3 px-4 text-[#64748B]">
                        {sub.fedapayTxId
                          ? `FedaPay #${sub.fedapayTxId}`
                          : sub.grantedBy
                            ? 'Admin'
                            : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {active ? (
                          confirmRevokeId === sub.id ? (
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                disabled={revokingId === sub.id}
                                onClick={() => void handleRevoke(sub.id)}
                                className={`h-7 px-2.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${FOCUS_RING}`}
                              >
                                {revokingId === sub.id && <Loader2 size={11} className="animate-spin" />}
                                <span>Confirmer</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeId(null)}
                                className={`h-7 px-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-[11px] font-medium cursor-pointer ${FOCUS_RING}`}
                              >
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={revokingId === sub.id}
                              onClick={() => setConfirmRevokeId(sub.id)}
                              className={`h-7 px-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${FOCUS_RING}`}
                            >
                              <Ban size={11} />
                              <span>Révoquer</span>
                            </button>
                          )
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
        )}
      </section>
    </div>
  );
}
