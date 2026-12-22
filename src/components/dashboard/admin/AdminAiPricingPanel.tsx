import React, { useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { useWemantche } from '../../../context/WemantcheContext';
import { CREDIT_VALUE_XOF } from '../../../utils/adminCredits';
import {
  AI_ACTION_DEFINITIONS,
  DEFAULT_AI_ACTION_COSTS,
  formatAiActionCostLabel,
  type AiActionKey,
  type AiActionPriceMetaMap,
} from '../../../utils/aiCreditPricing';
import { validateTemplatePriceInput } from '../../../utils/templatePricing';

type PricingUnit = 'credits' | 'xof';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

const QUICK_BULK_CREDITS = [0, 2, 5, 10];

function toInputString(priceCredits: number, unit: PricingUnit): string {
  const safe = Number.isFinite(priceCredits) && priceCredits > 0 ? Math.floor(priceCredits) : 0;
  return String(unit === 'xof' ? safe * CREDIT_VALUE_XOF : safe);
}

function fmtShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

export function AdminAiPricingPanel() {
  const {
    listAdminAiCreditCosts,
    updateAdminAiCreditCost,
    bulkUpdateAdminAiCreditCosts,
    notify,
  } = useWemantche();

  const [costsMeta, setCostsMeta] = useState<AiActionPriceMetaMap>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [unit, setUnit] = useState<PricingUnit>('credits');
  const [bulkValue, setBulkValue] = useState('5');
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<AiActionKey | null>(null);
  const [savingBulk, setSavingBulk] = useState(false);
  const [error, setError] = useState('');

  const syncDraftsFromMeta = (nextMeta: AiActionPriceMetaMap, nextUnit: PricingUnit) => {
    const nextDrafts: Record<string, string> = {};
    for (const def of AI_ACTION_DEFINITIONS) {
      const credits = nextMeta[def.id]?.priceCredits ?? def.defaultCredits;
      nextDrafts[def.id] = toInputString(credits, nextUnit);
    }
    setDrafts(nextDrafts);
  };

  const loadCosts = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAdminAiCreditCosts();
      setCostsMeta(data);
      syncDraftsFromMeta(data, unit);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les coûts en crédits IA.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCosts();
  }, []);

  const handleUnitChange = (nextUnit: PricingUnit) => {
    if (nextUnit === unit) return;
    setUnit(nextUnit);
    syncDraftsFromMeta(costsMeta, nextUnit);
    setBulkValue((prev) => {
      const check = validateTemplatePriceInput({ unit, rawValue: prev });
      if (!check.ok) return nextUnit === 'xof' ? '50' : '5';
      return toInputString(check.priceCredits, nextUnit);
    });
  };

  const handleSaveOne = async (
    actionKey: AiActionKey,
    label: string,
    overrideCredits?: number
  ) => {
    let targetCredits: number;
    if (typeof overrideCredits === 'number') {
      targetCredits = Math.max(0, Math.floor(overrideCredits));
    } else {
      const check = validateTemplatePriceInput({
        unit,
        rawValue: drafts[actionKey] ?? '0',
      });
      if (!check.ok) {
        notify(check.error, 'error');
        return;
      }
      targetCredits = check.priceCredits;
    }

    setSavingKey(actionKey);
    try {
      const updated = await updateAdminAiCreditCost(actionKey, targetCredits);
      setCostsMeta(updated);
      setDrafts((prev) => ({
        ...prev,
        [actionKey]: toInputString(updated[actionKey]?.priceCredits ?? targetCredits, unit),
      }));
      notify(`${label} : ${formatAiActionCostLabel(targetCredits)}.`, 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible d’enregistrer ce coût IA.',
        'error'
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleApplyBulk = async (overrideCredits?: number) => {
    let targetCredits: number;
    if (typeof overrideCredits === 'number') {
      targetCredits = Math.max(0, Math.floor(overrideCredits));
    } else {
      const check = validateTemplatePriceInput({ unit, rawValue: bulkValue });
      if (!check.ok) {
        notify(check.error, 'error');
        return;
      }
      targetCredits = check.priceCredits;
    }

    setSavingBulk(true);
    try {
      const items = AI_ACTION_DEFINITIONS.map((def) => ({
        actionKey: def.id,
        priceCredits: targetCredits,
      }));
      const updated = await bulkUpdateAdminAiCreditCosts(items);
      setCostsMeta(updated);
      syncDraftsFromMeta(updated, unit);
      setBulkValue(toInputString(targetCredits, unit));
      notify(
        `Coût appliqué aux ${AI_ACTION_DEFINITIONS.length} fonctionnalités IA : ${formatAiActionCostLabel(targetCredits)}.`,
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible d’appliquer le coût global.',
        'error'
      );
    } finally {
      setSavingBulk(false);
    }
  };

  const handleResetDefaults = async () => {
    setSavingBulk(true);
    try {
      const items = AI_ACTION_DEFINITIONS.map((def) => ({
        actionKey: def.id,
        priceCredits: DEFAULT_AI_ACTION_COSTS[def.id],
      }));
      const updated = await bulkUpdateAdminAiCreditCosts(items);
      setCostsMeta(updated);
      syncDraftsFromMeta(updated, unit);
      notify('Tarifs IA réinitialisés aux valeurs par défaut.', 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de réinitialiser les tarifs IA.',
        'error'
      );
    } finally {
      setSavingBulk(false);
    }
  };

  const paidCount = useMemo(
    () =>
      AI_ACTION_DEFINITIONS.filter(
        (def) => (costsMeta[def.id]?.priceCredits ?? def.defaultCredits) > 0
      ).length,
    [costsMeta]
  );

  const freeCount = AI_ACTION_DEFINITIONS.length - paidCount;

  const avgCost = useMemo(() => {
    const sum = AI_ACTION_DEFINITIONS.reduce(
      (acc, def) => acc + (costsMeta[def.id]?.priceCredits ?? def.defaultCredits),
      0
    );
    return Math.round((sum / AI_ACTION_DEFINITIONS.length) * 10) / 10;
  }, [costsMeta]);

  const bulkPreview = validateTemplatePriceInput({ unit, rawValue: bulkValue });

  return (
    <div className="space-y-4">
      {/* Compact Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B]">Fonctionnalités IA</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A] mt-1">
            {AI_ACTION_DEFINITIONS.length}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">1 crédit = {CREDIT_VALUE_XOF} FCFA</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B]">Actions payantes / gratuites</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#1D4ED8] mt-1">
            {paidCount}
            <span className="text-base font-normal text-[#94A3B8] mx-1.5">/</span>
            <span className="text-[#0F172A]">{freeCount}</span>
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Débit immédiat côté serveur</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B]">Coût moyen par action</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A] mt-1">
            {avgCost} <span className="text-sm font-medium text-[#64748B]">cr.</span>
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            Environ {Math.round(avgCost * CREDIT_VALUE_XOF)} FCFA par action IA
          </div>
        </div>
      </div>

      {/* Bulk Price Card */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-[#0F172A] inline-flex items-center gap-2">
              <Sparkles size={15} className="text-[#1D4ED8]" />
              <span>Tarif global des tâches IA</span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Les modifications s’appliquent immédiatement dans le Studio CV, le Studio Lettre et l’Analyseur ATS.
            </p>
          </div>

          <div
            className="inline-flex p-0.5 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] self-start sm:self-auto"
            role="group"
            aria-label="Unité de saisie des crédits IA"
          >
            <button
              type="button"
              onClick={() => handleUnitChange('credits')}
              className={`h-7 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
                unit === 'credits'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Points / Crédits
            </button>
            <button
              type="button"
              onClick={() => handleUnitChange('xof')}
              className={`h-7 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
                unit === 'xof'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Somme (FCFA)
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="bulk-ai-cost-input" className="sr-only">
              Coût global en crédits IA
            </label>
            <input
              id="bulk-ai-cost-input"
              type="number"
              min={0}
              step={unit === 'xof' ? 10 : 1}
              value={bulkValue}
              onChange={(e) => setBulkValue(e.target.value)}
              className={`h-9 w-36 px-3 rounded-lg border border-[#CBD5E1] bg-white font-mono text-sm text-[#0F172A] tabular-nums ${FOCUS_RING}`}
            />
            <span className="text-xs font-medium text-[#64748B] whitespace-nowrap">
              {unit === 'xof' ? 'FCFA' : 'crédits'}
            </span>
          </div>

          <button
            type="button"
            disabled={savingBulk}
            onClick={() => void handleApplyBulk()}
            className={`h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap ${FOCUS_RING}`}
          >
            <Check size={14} />
            <span>
              {savingBulk
                ? 'Application...'
                : `Appliquer aux ${AI_ACTION_DEFINITIONS.length} actions`}
            </span>
          </button>

          <button
            type="button"
            disabled={savingBulk}
            onClick={() => void handleResetDefaults()}
            className={`h-9 px-3.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap ${FOCUS_RING}`}
          >
            <RotateCcw size={13} />
            <span>Valeurs par défaut</span>
          </button>

          <div className="text-xs text-[#64748B] font-mono tabular-nums md:ml-1">
            {bulkPreview.ok ? (
              <span>Aperçu : {formatAiActionCostLabel(bulkPreview.priceCredits)}</span>
            ) : (
              <span className="text-[#B91C1C] font-sans">{bulkPreview.error}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#F1F5F9]">
          <span className="text-[11px] font-medium text-[#64748B]">Raccourcis :</span>
          {QUICK_BULK_CREDITS.map((cr) => (
            <button
              key={cr}
              type="button"
              disabled={savingBulk}
              onClick={() => void handleApplyBulk(cr)}
              className={`h-7 px-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] font-mono tabular-nums cursor-pointer disabled:opacity-60 ${FOCUS_RING}`}
            >
              {cr === 0 ? 'Tout gratuit' : `${cr} cr (${cr * CREDIT_VALUE_XOF} F)`}
            </button>
          ))}
        </div>
      </section>

      {/* Per-Action AI Pricing Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">
              Barème détaillé par fonctionnalité IA
            </h3>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Aucun crédit n’est débité si l’appel IA échoue ou si la fonctionnalité est définie à 0.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadCosts()}
            className={`h-8 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer ${FOCUS_RING}`}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Actualiser</span>
          </button>
        </div>

        {error ? (
          <div className="p-6 text-xs text-[#B91C1C]">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-5 font-medium">Fonctionnalité IA</th>
                  <th className="py-2.5 px-3 font-medium">Studio</th>
                  <th className="py-2.5 px-3 font-medium">Statut</th>
                  <th className="py-2.5 px-3 font-medium">
                    Coût ({unit === 'xof' ? 'FCFA' : 'crédits'})
                  </th>
                  <th className="py-2.5 px-3 font-medium">Équivalent</th>
                  <th className="py-2.5 px-3 font-medium text-right">Modifié</th>
                  <th className="py-2.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {loading && Object.keys(drafts).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#64748B]">
                      Chargement du barème IA...
                    </td>
                  </tr>
                ) : (
                  AI_ACTION_DEFINITIONS.map((def) => {
                    const currentCredits =
                      costsMeta[def.id]?.priceCredits ?? def.defaultCredits;
                    const draftRaw = drafts[def.id] ?? toInputString(currentCredits, unit);
                    const check = validateTemplatePriceInput({ unit, rawValue: draftRaw });
                    const isDirty = check.ok && check.priceCredits !== currentCredits;
                    const isSaving = savingKey === def.id;

                    return (
                      <tr key={def.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-5 max-w-[300px]">
                          <div className="font-semibold text-[#0F172A]">{def.label}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5 leading-snug">
                            {def.description}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#475569] whitespace-nowrap">
                          {def.studio}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              currentCredits > 0 ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                            }`}
                          >
                            {currentCredits > 0 ? 'Payant' : 'Gratuit'}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <input
                            type="number"
                            min={0}
                            step={unit === 'xof' ? 10 : 1}
                            aria-label={`Coût pour ${def.label}`}
                            value={draftRaw}
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [def.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && isDirty && !isSaving) {
                                void handleSaveOne(def.id, def.label);
                              }
                            }}
                            className={`h-8 w-28 px-2.5 rounded-lg border bg-white font-mono text-xs text-[#0F172A] tabular-nums ${FOCUS_RING} ${
                              !check.ok
                                ? 'border-[#DC2626]'
                                : isDirty
                                  ? 'border-[#1D4ED8]'
                                  : 'border-[#CBD5E1]'
                            }`}
                          />
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap">
                          {check.ok ? (
                            <span className="text-[#475569]">
                              {formatAiActionCostLabel(check.priceCredits)}
                            </span>
                          ) : (
                            <span className="text-[#B91C1C] font-sans">{check.error}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                          {fmtShortDate(costsMeta[def.id]?.updatedAt)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isSaving || !check.ok || !isDirty}
                              onClick={() => void handleSaveOne(def.id, def.label)}
                              className={`h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${FOCUS_RING} ${
                                isDirty
                                  ? 'bg-[#0F172A] hover:bg-[#1E293B] text-white'
                                  : 'bg-[#F1F5F9] text-[#64748B]'
                              }`}
                            >
                              {isSaving ? '...' : 'Enregistrer'}
                            </button>
                            {currentCredits > 0 && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void handleSaveOne(def.id, def.label, 0)}
                                className={`h-7 px-2 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[11px] font-medium text-[#475569] cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                              >
                                Gratuit
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
