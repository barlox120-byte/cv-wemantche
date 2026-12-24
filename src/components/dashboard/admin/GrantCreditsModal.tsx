import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Coins, Minus, Plus, Search, X } from 'lucide-react';
import { useWemantche } from '../../../context/WemantcheContext';
import type { AdminUserRow } from '../../../types/wemantche';
import {
  buildCreditAdjustmentLabel,
  computeCreditDelta,
  CREDIT_VALUE_XOF,
  type CreditAdjustMode,
  type CreditAdjustUnit,
  projectCreditBalance,
} from '../../../utils/adminCredits';

const CREDIT_PRESETS = [50, 100, 200, 500, 1000];
const XOF_PRESETS = [500, 1000, 2000, 5000, 10000];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

interface GrantCreditsModalProps {
  /** If provided, the modal targets this user immediately. If omitted, admin picks any account. */
  targetUser?: AdminUserRow | null;
  onClose: () => void;
  onSuccess: (updated: { user: AdminUserRow; balanceAfter: number }) => void;
}

export function GrantCreditsModal({ targetUser, onClose, onSuccess }: GrantCreditsModalProps) {
  const { listAdminUsers, adjustAdminUserCredits, notify } = useWemantche();

  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(targetUser ?? null);
  const [userSearch, setUserSearch] = useState('');
  const [candidates, setCandidates] = useState<AdminUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [mode, setMode] = useState<CreditAdjustMode>('add');
  const [unit, setUnit] = useState<CreditAdjustUnit>('credits');
  const [rawAmount, setRawAmount] = useState('100');
  const [label, setLabel] = useState('Dotation administrateur');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setSelectedUser(targetUser ?? null);
  }, [targetUser]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (targetUser) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingUsers(true);
      try {
        const list = await listAdminUsers({ search: userSearch, role: 'all', status: 'all' });
        if (active) setCandidates(list.slice(0, 8));
      } catch {
        if (active) setCandidates([]);
      } finally {
        if (active) setLoadingUsers(false);
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [targetUser, userSearch, listAdminUsers]);

  const computation = useMemo(
    () => computeCreditDelta({ mode, unit, rawInput: rawAmount }),
    [mode, unit, rawAmount]
  );

  const currentBalance = selectedUser?.creditsBalance ?? 0;
  const projectedBalance = computation.ok
    ? projectCreditBalance(currentBalance, computation.delta)
    : currentBalance;

  const switchUnit = (nextUnit: CreditAdjustUnit) => {
    if (nextUnit === unit) return;
    setUnit(nextUnit);
    setFormError('');
    setRawAmount(nextUnit === 'xof' ? '1000' : '100');
  };

  const switchMode = (nextMode: CreditAdjustMode) => {
    setMode(nextMode);
    setFormError('');
    if (label === 'Dotation administrateur' && nextMode === 'remove') {
      setLabel('Retrait administrateur');
    } else if (label === 'Retrait administrateur' && nextMode === 'add') {
      setLabel('Dotation administrateur');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedUser) {
      setFormError('Veuillez sélectionner un compte utilisateur.');
      return;
    }
    if (!computation.ok) {
      setFormError(computation.error);
      return;
    }

    setSaving(true);
    try {
      const auditLabel = buildCreditAdjustmentLabel({
        mode,
        unit,
        credits: computation.credits,
        amountXof: computation.amountXof,
        customLabel: label,
      });
      const res = await adjustAdminUserCredits(selectedUser.id, computation.delta, auditLabel);
      const actionText = mode === 'add'
        ? computation.credits > 1 ? 'ajoutés à' : 'ajouté à'
        : computation.credits > 1 ? 'retirés de' : 'retiré de';
      const creditUnit = computation.credits > 1 ? 'crédits' : 'crédit';
      notify(
        `${computation.credits.toLocaleString('fr-FR')} ${creditUnit} (${computation.amountXof.toLocaleString('fr-FR')} FCFA) ${actionText} ${selectedUser.fullName}. Nouveau solde : ${res.balanceAfter}.`,
        'success'
      );
      onSuccess({ user: res.user, balanceAfter: res.balanceAfter });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Impossible d’ajuster les crédits.'
      );
    } finally {
      setSaving(false);
    }
  };

  const presets = unit === 'xof' ? XOF_PRESETS : CREDIT_PRESETS;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Créditer ou débiter un compte utilisateur"
      className="fixed inset-0 z-[60] bg-[#020617]/60 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-lg p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Coins size={18} />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] leading-tight">
                {mode === 'add' ? 'Attribuer des crédits' : 'Retirer des crédits'}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Conversion directe : 1 point (crédit) = {CREDIT_VALUE_XOF} FCFA.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className={`w-8 h-8 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Account Selection (when opened globally) */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#334155]">Compte bénéficiaire</span>

          {selectedUser ? (
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0F172A] truncate">
                  {selectedUser.fullName}
                </div>
                <div className="text-[11px] text-[#64748B] truncate">{selectedUser.email}</div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                  {selectedUser.creditsBalance.toLocaleString('fr-FR')} cr
                </span>
                {!targetUser && (
                  <button
                    type="button"
                    onClick={() => setSelectedUser(null)}
                    className={`text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer ${FOCUS_RING}`}
                  >
                    Changer
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Rechercher par nom, e-mail ou identifiant…"
                  aria-label="Rechercher un compte bénéficiaire"
                  autoFocus
                  className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:border-[#1D4ED8] ${FOCUS_RING}`}
                />
              </div>

              <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#F1F5F9] max-h-40 overflow-y-auto bg-white">
                {loadingUsers ? (
                  <div className="p-4 text-center text-xs text-[#64748B]">Chargement…</div>
                ) : candidates.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#64748B]">
                    Aucun utilisateur trouvé.
                  </div>
                ) : (
                  candidates.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUser(u);
                        setFormError('');
                      }}
                      className={`w-full px-3 py-2 text-left hover:bg-[#EFF6FF] flex items-center justify-between gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0F172A] truncate">
                          {u.fullName}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate">{u.email}</div>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#475569] tabular-nums shrink-0">
                        {u.creditsBalance} cr
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Operation Mode & Input Unit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#334155]">Opération</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
              <button
                type="button"
                onClick={() => switchMode('add')}
                className={`h-8 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${FOCUS_RING} ${
                  mode === 'add'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Plus size={13} />
                <span>Ajouter</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('remove')}
                className={`h-8 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${FOCUS_RING} ${
                  mode === 'remove'
                    ? 'bg-white text-[#B91C1C] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Minus size={13} />
                <span>Retirer</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#334155]">Saisir en</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
              <button
                type="button"
                onClick={() => switchUnit('credits')}
                className={`h-8 rounded-md text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
                  unit === 'credits'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Points / Crédits
              </button>
              <button
                type="button"
                onClick={() => switchUnit('xof')}
                className={`h-8 rounded-md text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
                  unit === 'xof'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Somme (FCFA)
              </button>
            </div>
          </div>
        </div>

        {/* Amount Input + Quick Presets */}
        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#334155]">
              {unit === 'xof' ? 'Somme en FCFA' : 'Nombre de points (crédits)'}
            </span>
            <div className="relative">
              <input
                required
                type="number"
                min={unit === 'xof' ? CREDIT_VALUE_XOF : 1}
                step={unit === 'xof' ? 10 : 1}
                value={rawAmount}
                onChange={(e) => {
                  setRawAmount(e.target.value);
                  setFormError('');
                }}
                className={`w-full h-11 pl-3.5 pr-20 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] focus:bg-white focus:border-[#1D4ED8] font-mono text-base font-bold text-[#0F172A] tabular-nums outline-none ${FOCUS_RING}`}
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#64748B] pointer-events-none">
                {unit === 'xof' ? 'FCFA' : 'crédits'}
              </span>
            </div>
          </label>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((val) => {
              const active = Number(rawAmount) === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setRawAmount(String(val));
                    setFormError('');
                  }}
                  className={`h-7 px-2.5 rounded-md border text-[11px] font-mono font-semibold tabular-nums cursor-pointer transition-colors ${FOCUS_RING} ${
                    active
                      ? 'bg-[#0F172A] border-[#0F172A] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {mode === 'add' ? '+' : '-'}
                  {val.toLocaleString('fr-FR')}
                  {unit === 'xof' ? ' F' : ' cr'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Balance Preview */}
        {selectedUser && (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span className="text-[#64748B]">{currentBalance.toLocaleString('fr-FR')} cr</span>
              <ArrowRight size={13} className="text-[#94A3B8]" />
              <span
                className={`text-sm font-bold ${
                  mode === 'add' ? 'text-[#1D4ED8]' : 'text-[#B91C1C]'
                }`}
              >
                {projectedBalance.toLocaleString('fr-FR')} cr
              </span>
            </div>
            {computation.ok && (
              <div className="text-[11px] font-mono text-[#475569] tabular-nums">
                {mode === 'add' ? '+' : '-'}
                {computation.credits.toLocaleString('fr-FR')} cr ·{' '}
                {computation.amountXof.toLocaleString('fr-FR')} FCFA
                {computation.remainderXof > 0 && ` (reste ${computation.remainderXof} F ignoré)`}
              </div>
            )}
          </div>
        )}

        {/* Reason / Audit Note */}
        <label className="block space-y-1.5 text-xs">
          <span className="font-semibold text-[#334155]">Motif (enregistré dans le journal)</span>
          <input
            required
            maxLength={120}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Ex. : Paiement mobile money reçu, bonus bienvenue…"
            className={`w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] focus:bg-white focus:border-[#1D4ED8] text-[#0F172A] outline-none ${FOCUS_RING}`}
          />
        </label>

        {formError && (
          <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
            {formError}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`h-9 px-4 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] cursor-pointer ${FOCUS_RING}`}
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={saving || !selectedUser || !computation.ok}
            className={`h-9 px-5 rounded-lg text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${FOCUS_RING} ${
              mode === 'add'
                ? 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                : 'bg-[#B91C1C] hover:bg-[#991B1B]'
            }`}
          >
            {saving
              ? 'Application…'
              : mode === 'add'
                ? 'Créditer le compte'
                : 'Retirer les crédits'}
          </button>
        </div>
      </form>
    </div>
  );
}
