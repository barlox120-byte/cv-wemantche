import React, { useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw, Search, Tag } from 'lucide-react';
import { useWemantche } from '../../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../../data/cvTemplates';
import { CREDIT_VALUE_XOF } from '../../../utils/adminCredits';
import {
  formatTemplatePriceLabel,
  validateTemplatePriceInput,
} from '../../../utils/templatePricing';

type PricingUnit = 'xof' | 'credits';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

const QUICK_BULK_XOF = [0, 500, 1000, 2000];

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

export function AdminPricingPanel() {
  const {
    listAdminTemplatePrices,
    updateAdminTemplatePrice,
    bulkUpdateAdminTemplatePrices,
    notify,
  } = useWemantche();

  const [pricesMeta, setPricesMeta] = useState<
    Record<string, { priceCredits: number; updatedAt: string | null }>
  >({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [unit, setUnit] = useState<PricingUnit>('xof');
  const [search, setSearch] = useState('');
  const [bulkValue, setBulkValue] = useState('500');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingBulk, setSavingBulk] = useState(false);
  const [error, setError] = useState('');

  const syncDraftsFromMeta = (
    nextMeta: Record<string, { priceCredits: number; updatedAt: string | null }>,
    nextUnit: PricingUnit
  ) => {
    const nextDrafts: Record<string, string> = {};
    for (const tpl of CV_TEMPLATES) {
      const credits = nextMeta[tpl.id]?.priceCredits ?? 0;
      nextDrafts[tpl.id] = toInputString(credits, nextUnit);
    }
    setDrafts(nextDrafts);
  };

  const loadPrices = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAdminTemplatePrices();
      setPricesMeta(data);
      syncDraftsFromMeta(data, unit);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Impossible de charger la grille tarifaire.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPrices();
  }, []);

  const handleUnitChange = (nextUnit: PricingUnit) => {
    if (nextUnit === unit) return;
    setUnit(nextUnit);
    syncDraftsFromMeta(pricesMeta, nextUnit);
    setBulkValue((prev) => {
      const check = validateTemplatePriceInput({ unit, rawValue: prev });
      if (!check.ok) return nextUnit === 'xof' ? '500' : '50';
      return toInputString(check.priceCredits, nextUnit);
    });
  };

  const handleSaveOne = async (templateId: string, templateName: string, overrideCredits?: number) => {
    let targetCredits: number;
    if (typeof overrideCredits === 'number') {
      targetCredits = Math.max(0, Math.floor(overrideCredits));
    } else {
      const check = validateTemplatePriceInput({
        unit,
        rawValue: drafts[templateId] ?? '0',
      });
      if (!check.ok) {
        notify(check.error, 'error');
        return;
      }
      targetCredits = check.priceCredits;
    }

    setSavingId(templateId);
    try {
      const updated = await updateAdminTemplatePrice(templateId, targetCredits);
      setPricesMeta(updated);
      setDrafts((prev) => ({
        ...prev,
        [templateId]: toInputString(updated[templateId]?.priceCredits ?? targetCredits, unit),
      }));
      notify(
        `${templateName} : ${formatTemplatePriceLabel(targetCredits)}.`,
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible d’enregistrer ce tarif.',
        'error'
      );
    } finally {
      setSavingId(null);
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
      const items = CV_TEMPLATES.map((tpl) => ({
        templateId: tpl.id,
        priceCredits: targetCredits,
      }));
      const updated = await bulkUpdateAdminTemplatePrices(items);
      setPricesMeta(updated);
      syncDraftsFromMeta(updated, unit);
      setBulkValue(toInputString(targetCredits, unit));
      notify(
        `Tarif appliqué aux ${CV_TEMPLATES.length} modèles : ${formatTemplatePriceLabel(targetCredits)}.`,
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible d’appliquer le tarif global.',
        'error'
      );
    } finally {
      setSavingBulk(false);
    }
  };

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CV_TEMPLATES;
    return CV_TEMPLATES.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        tpl.style.toLowerCase().includes(q) ||
        tpl.group.toLowerCase().includes(q) ||
        tpl.id.toLowerCase().includes(q)
    );
  }, [search]);

  const paidCount = useMemo(
    () =>
      CV_TEMPLATES.filter((tpl) => (pricesMeta[tpl.id]?.priceCredits ?? 0) > 0).length,
    [pricesMeta]
  );

  const freeCount = CV_TEMPLATES.length - paidCount;

  const bulkPreview = validateTemplatePriceInput({ unit, rawValue: bulkValue });

  return (
    <div className="space-y-4">
      {/* Compact Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B]">Modèles au catalogue</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A] mt-1">
            {CV_TEMPLATES.length}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">1 crédit = {CREDIT_VALUE_XOF} FCFA</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B]">Modèles payants</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#1D4ED8] mt-1">
            {paidCount}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Déblocage unique par compte</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs font-medium text-[#64748B]">Modèles gratuits</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A] mt-1">
            {freeCount}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Accès libre sans débit</div>
        </div>
      </div>

      {/* Bulk Price Card */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-[#0F172A] inline-flex items-center gap-2">
              <Tag size={15} className="text-[#1D4ED8]" />
              <span>Tarif unique pour tout le catalogue</span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Appliquez un même prix fixe aux {CV_TEMPLATES.length} modèles en une seule opération.
            </p>
          </div>

          <div
            className="inline-flex p-0.5 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] self-start sm:self-auto"
            role="group"
            aria-label="Unité de saisie des tarifs"
          >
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
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="bulk-price-input" className="sr-only">
              Prix fixe global
            </label>
            <input
              id="bulk-price-input"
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
                : `Appliquer aux ${CV_TEMPLATES.length} modèles`}
            </span>
          </button>

          <div className="text-xs text-[#64748B] font-mono tabular-nums md:ml-2">
            {bulkPreview.ok ? (
              <span>Aperçu : {formatTemplatePriceLabel(bulkPreview.priceCredits)}</span>
            ) : (
              <span className="text-[#B91C1C] font-sans">{bulkPreview.error}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#F1F5F9]">
          <span className="text-[11px] font-medium text-[#64748B]">Raccourcis :</span>
          {QUICK_BULK_XOF.map((xof) => {
            const credits = xof === 0 ? 0 : Math.floor(xof / CREDIT_VALUE_XOF);
            return (
              <button
                key={xof}
                type="button"
                disabled={savingBulk}
                onClick={() => void handleApplyBulk(credits)}
                className={`h-7 px-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] font-mono tabular-nums cursor-pointer disabled:opacity-60 ${FOCUS_RING}`}
              >
                {xof === 0 ? 'Tout gratuit' : `${xof.toLocaleString('fr-FR')} F`}
              </button>
            );
          })}
        </div>
      </section>

      {/* Per-Template Pricing Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un modèle..."
              className={`h-9 w-full pl-9 pr-3 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0F172A] placeholder:text-[#94A3B8] ${FOCUS_RING}`}
            />
          </div>

          <button
            type="button"
            onClick={() => void loadPrices()}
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
                  <th className="py-2.5 px-5 font-medium">Modèle CV</th>
                  <th className="py-2.5 px-3 font-medium">Catégorie</th>
                  <th className="py-2.5 px-3 font-medium">Statut</th>
                  <th className="py-2.5 px-3 font-medium">
                    Prix ({unit === 'xof' ? 'FCFA' : 'crédits'})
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
                      Chargement des tarifs...
                    </td>
                  </tr>
                ) : filteredTemplates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#64748B]">
                      Aucun modèle ne correspond à « {search} ».
                    </td>
                  </tr>
                ) : (
                  filteredTemplates.map((tpl) => {
                    const currentCredits = pricesMeta[tpl.id]?.priceCredits ?? 0;
                    const draftRaw = drafts[tpl.id] ?? toInputString(currentCredits, unit);
                    const check = validateTemplatePriceInput({ unit, rawValue: draftRaw });
                    const isDirty = check.ok && check.priceCredits !== currentCredits;
                    const isSaving = savingId === tpl.id;

                    return (
                      <tr key={tpl.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                              style={{ backgroundColor: tpl.color.hex }}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-[#0F172A] truncate">
                                {tpl.name}
                              </div>
                              <div className="text-[11px] font-mono text-[#64748B] truncate">
                                {tpl.id}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap">
                          {tpl.style}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              currentCredits > 0 ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                            }`}
                          >
                            {currentCredits > 0 ? 'Payant' : 'Gratuit'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <input
                            type="number"
                            min={0}
                            step={unit === 'xof' ? 10 : 1}
                            aria-label={`Prix pour ${tpl.name}`}
                            value={draftRaw}
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [tpl.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && isDirty && !isSaving) {
                                void handleSaveOne(tpl.id, tpl.name);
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
                        <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap">
                          {check.ok ? (
                            <span className="text-[#475569]">
                              {formatTemplatePriceLabel(check.priceCredits)}
                            </span>
                          ) : (
                            <span className="text-[#B91C1C] font-sans">{check.error}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                          {fmtShortDate(pricesMeta[tpl.id]?.updatedAt)}
                        </td>
                        <td className="py-2.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isSaving || !check.ok || !isDirty}
                              onClick={() => void handleSaveOne(tpl.id, tpl.name)}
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
                                onClick={() => void handleSaveOne(tpl.id, tpl.name, 0)}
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
