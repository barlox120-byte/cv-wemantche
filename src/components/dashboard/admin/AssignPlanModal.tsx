import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CalendarPlus,
  Check,
  Globe,
  Layers,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useWemantche,
  type AdminUserSubscriptionRow,
} from '../../../context/WemantcheContext';
import type { AdminUserRow } from '../../../types/wemantche';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  formatExpiryDateFr,
  isSubscriptionRecordActive,
  type SubscriptionPlan,
  type SubscriptionPlanKey,
} from '../../../utils/subscriptions';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

const DURATION_PRESETS = [7, 30, 90, 365];

function getPlanIcon(plan: Pick<SubscriptionPlan, 'includesAi' | 'includesOnlineCv'>) {
  if (plan.includesAi && plan.includesOnlineCv) return <Layers size={15} className="text-[#1D4ED8]" />;
  if (plan.includesOnlineCv) return <Globe size={15} className="text-[#1D4ED8]" />;
  return <Sparkles size={15} className="text-[#1D4ED8]" />;
}

interface AssignPlanModalProps {
  targetUser: AdminUserRow;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AssignPlanModal({ targetUser, onClose, onSuccess }: AssignPlanModalProps) {
  const {
    listAdminSubscriptionPlans,
    listAdminUserSubscriptions,
    grantAdminSubscription,
    revokeAdminSubscription,
    notify,
  } = useWemantche();

  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [userSubs, setUserSubs] = useState<AdminUserSubscriptionRow[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(true);
  const [selectedPlanKey, setSelectedPlanKey] = useState<SubscriptionPlanKey>('pro_bundle_monthly');
  const [durationDays, setDurationDays] = useState('90');
  const [saving, setSaving] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const loadUserSubs = useCallback(async () => {
    setLoadingSubs(true);
    try {
      const rows = await listAdminUserSubscriptions({ q: targetUser.email });
      setUserSubs(rows.filter((r) => r.userId === targetUser.id));
    } catch {
      setUserSubs([]);
    } finally {
      setLoadingSubs(false);
    }
  }, [listAdminUserSubscriptions, targetUser.email, targetUser.id]);

  useEffect(() => {
    void listAdminSubscriptionPlans()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setPlans(list);
          const matched = list.find((p) => p.planKey === selectedPlanKey) || list[0];
          if (matched) {
            setSelectedPlanKey(matched.planKey);
            setDurationDays(String(matched.durationDays));
          }
        }
      })
      .catch(() => {
        // fallback to DEFAULT_SUBSCRIPTION_PLANS
      });
    void loadUserSubs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listAdminSubscriptionPlans, loadUserSubs]);

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    setSelectedPlanKey(plan.planKey);
    setDurationDays(String(plan.durationDays));
    setFormError('');
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const days = Number(durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setFormError('La durée doit être un entier compris entre 1 et 365 jours.');
      return;
    }

    setSaving(true);
    try {
      await grantAdminSubscription({
        userId: targetUser.id,
        planKey: selectedPlanKey,
        durationDays: days,
      });
      const planLabel = plans.find((p) => p.planKey === selectedPlanKey)?.name || selectedPlanKey;
      notify(`Plan « ${planLabel} » assigné à ${targetUser.fullName} (+${days} j).`, 'success');
      await loadUserSubs();
      onSuccess?.();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Impossible d’assigner ce plan.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (subId: string) => {
    setRevokingId(subId);
    try {
      await revokeAdminSubscription(subId);
      notify('Plan révoqué pour cet utilisateur.', 'info');
      await loadUserSubs();
      onSuccess?.();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de révoquer ce plan.',
        'error'
      );
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Assigner un plan à ${targetUser.fullName}`}
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-[#020617]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <CalendarPlus size={18} className="text-[#1D4ED8] shrink-0" />
              <span>Assigner un plan</span>
            </h3>
            <p className="text-xs text-[#64748B] truncate mt-0.5">
              {targetUser.fullName} · {targetUser.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className={`w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#475569] cursor-pointer shrink-0 ${FOCUS_RING}`}
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Existing plans for this user */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Plans actuels &amp; historique
            </div>
            {loadingSubs ? (
              <div className="py-4 text-center text-xs text-[#64748B] flex items-center justify-center gap-2">
                <Loader2 size={14} className="animate-spin text-[#1D4ED8]" />
                <span>Chargement…</span>
              </div>
            ) : userSubs.length === 0 ? (
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B]">
                Aucun plan actif ou passé pour cet utilisateur.
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-xl overflow-hidden text-xs">
                {userSubs.slice(0, 6).map((sub) => {
                  const active = isSubscriptionRecordActive(sub);
                  return (
                    <div
                      key={sub.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0F172A] truncate">
                          {sub.planName || sub.planKey}
                        </div>
                        <div className="text-[11px] text-[#64748B] tabular-nums">
                          {active
                            ? `Actif jusqu’au ${formatExpiryDateFr(sub.expiresAt)}`
                            : sub.status === 'revoked'
                              ? 'Révoqué'
                              : `Expiré le ${formatExpiryDateFr(sub.expiresAt)}`}
                        </div>
                      </div>
                      {active ? (
                        <button
                          type="button"
                          disabled={revokingId === sub.id}
                          onClick={() => void handleRevoke(sub.id)}
                          className={`h-7 px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                        >
                          {revokingId === sub.id ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <Ban size={11} />
                          )}
                          <span>Révoquer</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-[#94A3B8] shrink-0">
                          {sub.status === 'revoked' ? 'Révoqué' : 'Expiré'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Assign / Extend form */}
          <form onSubmit={(e) => void handleAssign(e)} className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Choisir un plan à attribuer (ou prolonger)
              </div>
              <div className="grid grid-cols-1 gap-2">
                {plans.map((plan) => {
                  const selected = selectedPlanKey === plan.planKey;
                  const tplCount = Array.isArray(plan.includedTemplateIds)
                    ? plan.includedTemplateIds.length
                    : 0;
                  const perks = [
                    tplCount > 0 ? `${tplCount} modèle${tplCount > 1 ? 's' : ''}` : null,
                    plan.includesAi ? 'IA' : null,
                    plan.includesOnlineCv ? 'CV en ligne' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <button
                      key={plan.planKey}
                      type="button"
                      onClick={() => handleSelectPlan(plan)}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${FOCUS_RING} ${
                        selected
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]/75 ring-1 ring-[#1D4ED8]/30'
                          : 'border-[#E2E8F0] bg-white hover:border-[#93C5FD]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0 mt-0.5">
                          {getPlanIcon(plan)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0F172A] truncate">
                            {plan.name}{plan.isActive ? '' : ' (inactive)'}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">
                            {perks || plan.description}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] font-semibold text-[#0F172A] tabular-nums">
                          {plan.priceXof.toLocaleString('fr-FR')} FCFA · {plan.durationDays}j
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                            selected
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                              : 'border-[#CBD5E1] bg-white'
                          }`}
                        >
                          {selected && <Check size={11} strokeWidth={3} />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="assign-plan-days"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]"
              >
                Durée à ajouter (jours)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="assign-plan-days"
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className={`w-28 h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono font-semibold text-[#0F172A] tabular-nums ${FOCUS_RING}`}
                />
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDurationDays(String(preset))}
                    className={`h-9 px-3 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${FOCUS_RING} ${
                      Number(durationDays) === preset
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {preset}j
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#64748B]">
                Si l’utilisateur possède déjà ce plan actif, la durée est automatiquement ajoutée à sa date d’expiration.
              </p>
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={onClose}
                className={`h-9 px-4 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] cursor-pointer ${FOCUS_RING}`}
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {saving ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <CalendarPlus size={13} />
                )}
                <span>Assigner / prolonger</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
