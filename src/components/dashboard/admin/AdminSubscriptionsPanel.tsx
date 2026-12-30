import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Ban,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  useWemantche,
  type AdminUserSubscriptionRow,
} from '../../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../../data/cvTemplates';
import type { AdminUserRow } from '../../../types/wemantche';
import {
  MAX_SUBSCRIPTION_FEATURES,
  MAX_SUBSCRIPTION_FEATURE_LENGTH,
  PASS_RESEARCH_TEMPLATE_IDS,
  PASS_SPRINT_TEMPLATE_IDS,
  formatExpiryDateFr,
  formatSubscriptionPriceLabel,
  isCoreSubscriptionPlanKey,
  isSubscriptionRecordActive,
  slugifyPlanKey,
  type SubscriptionPlan,
  type SubscriptionPlanKey,
} from '../../../utils/subscriptions';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1';

const ALL_TEMPLATE_IDS = CV_TEMPLATES.map((t) => t.id);

type PlanDraft = {
  name: string;
  badge: string;
  description: string;
  priceXof: string;
  durationDays: string;
  sortOrder: string;
  includesAi: boolean;
  includesOnlineCv: boolean;
  isActive: boolean;
  isHighlighted: boolean;
  features: string[];
  includedTemplateIds: string[];
};

function draftFromPlan(p: SubscriptionPlan): PlanDraft {
  return {
    name: p.name,
    badge: p.badge || '',
    description: p.description,
    priceXof: String(p.priceXof),
    durationDays: String(p.durationDays),
    sortOrder: String(p.sortOrder ?? 100),
    includesAi: Boolean(p.includesAi),
    includesOnlineCv: Boolean(p.includesOnlineCv),
    isActive: Boolean(p.isActive),
    isHighlighted: Boolean(p.isHighlighted),
    features: Array.isArray(p.features) ? [...p.features] : [],
    includedTemplateIds: Array.isArray(p.includedTemplateIds)
      ? [...p.includedTemplateIds]
      : [],
  };
}

function emptyNewPlanDraft(nextSortOrder: number): PlanDraft & { planKey: string } {
  return {
    planKey: '',
    name: '',
    badge: 'Nouvelle offre',
    description: '',
    priceXof: '2500',
    durationDays: '30',
    sortOrder: String(nextSortOrder),
    includesAi: true,
    includesOnlineCv: false,
    isActive: true,
    isHighlighted: false,
    features: ['Accès à une sélection de modèles de CV'],
    includedTemplateIds: [],
  };
}

function getPlanIcon(plan: Pick<SubscriptionPlan, 'includesAi' | 'includesOnlineCv'>) {
  if (plan.includesAi && plan.includesOnlineCv) {
    return <Layers size={15} className="text-[#1D4ED8]" />;
  }
  if (plan.includesOnlineCv) {
    return <Globe size={15} className="text-[#1D4ED8]" />;
  }
  return <Sparkles size={15} className="text-[#1D4ED8]" />;
}

interface FeatureListEditorProps {
  features: string[];
  onChange: (next: string[]) => void;
}

function FeatureListEditor({ features, onChange }: FeatureListEditorProps) {
  const [newLine, setNewLine] = useState('');

  const addFeature = () => {
    const cleaned = newLine.replace(/\s+/g, ' ').trim().slice(0, MAX_SUBSCRIPTION_FEATURE_LENGTH);
    if (!cleaned) return;
    if (features.length >= MAX_SUBSCRIPTION_FEATURES) return;
    onChange([...features, cleaned]);
    setNewLine('');
  };

  const updateAt = (index: number, value: string) => {
    const next = [...features];
    next[index] = value.slice(0, MAX_SUBSCRIPTION_FEATURE_LENGTH);
    onChange(next);
  };

  const removeAt = (index: number) => {
    onChange(features.filter((_, i) => i !== index));
  };

  const moveAt = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= features.length) return;
    const next = [...features];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-semibold text-[#475569]">
          Offres &amp; conditions affichées ({features.length}/{MAX_SUBSCRIPTION_FEATURES})
        </label>
      </div>

      {features.length === 0 ? (
        <div className="px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] text-[11px] text-[#64748B]">
          Aucune ligne d’offre. Ajoutez des conditions ci-dessous.
        </div>
      ) : (
        <div className="space-y-1.5">
          {features.map((feat, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                type="text"
                value={feat}
                onChange={(e) => updateAt(idx, e.target.value)}
                maxLength={MAX_SUBSCRIPTION_FEATURE_LENGTH}
                placeholder="Ex. : 5 modèles de CV & 12 en-têtes"
                className={`flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] ${FOCUS_RING}`}
              />
              <button
                type="button"
                onClick={() => moveAt(idx, -1)}
                disabled={idx === 0}
                aria-label="Monter"
                title="Monter"
                className={`w-7 h-8 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] disabled:opacity-35 text-[#475569] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
              >
                <ArrowUp size={12} />
              </button>
              <button
                type="button"
                onClick={() => moveAt(idx, 1)}
                disabled={idx === features.length - 1}
                aria-label="Descendre"
                title="Descendre"
                className={`w-7 h-8 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] disabled:opacity-35 text-[#475569] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
              >
                <ArrowDown size={12} />
              </button>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label="Retirer cette offre"
                title="Retirer cette offre"
                className={`w-7 h-8 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {features.length < MAX_SUBSCRIPTION_FEATURES && (
        <div className="flex items-center gap-1.5 pt-0.5">
          <input
            type="text"
            value={newLine}
            onChange={(e) => setNewLine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addFeature();
              }
            }}
            maxLength={MAX_SUBSCRIPTION_FEATURE_LENGTH}
            placeholder="Ajouter une nouvelle condition ou un avantage…"
            className={`flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A] ${FOCUS_RING}`}
          />
          <button
            type="button"
            onClick={addFeature}
            disabled={!newLine.trim()}
            className={`h-8 px-2.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] disabled:opacity-45 border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${FOCUS_RING}`}
          >
            <Plus size={13} />
            <span>Ajouter</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface TemplateSelectorProps {
  selectedIds: string[];
  onChange: (next: string[]) => void;
  defaultOpen?: boolean;
}

function TemplateSelector({ selectedIds, onChange, defaultOpen = false }: TemplateSelectorProps) {
  const [open, setOpen] = useState(defaultOpen);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleId = (id: string) => {
    const next = new Set(selectedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(ALL_TEMPLATE_IDS.filter((tid) => next.has(tid)));
  };

  return (
    <div className="border border-[#E2E8F0] rounded-lg overflow-hidden bg-[#F8FAFC]/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer ${FOCUS_RING}`}
      >
        <span>
          Modèles de CV inclus :{' '}
          <span className="font-mono text-[#1D4ED8]">
            {selectedIds.length}/{CV_TEMPLATES.length}
          </span>
        </span>
        {open ? <ChevronUp size={14} className="text-[#64748B]" /> : <ChevronDown size={14} className="text-[#64748B]" />}
      </button>

      {open && (
        <div className="p-3 border-t border-[#E2E8F0] bg-white space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange([])}
              className={`h-6 px-2 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[11px] font-medium text-[#475569] cursor-pointer ${FOCUS_RING}`}
            >
              Aucun (0)
            </button>
            <button
              type="button"
              onClick={() => onChange([...PASS_SPRINT_TEMPLATE_IDS])}
              className={`h-6 px-2 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[11px] font-medium text-[#475569] cursor-pointer ${FOCUS_RING}`}
            >
              Sprint ({PASS_SPRINT_TEMPLATE_IDS.length})
            </button>
            <button
              type="button"
              onClick={() => onChange([...PASS_RESEARCH_TEMPLATE_IDS])}
              className={`h-6 px-2 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[11px] font-medium text-[#475569] cursor-pointer ${FOCUS_RING}`}
            >
              Recherche ({PASS_RESEARCH_TEMPLATE_IDS.length})
            </button>
            <button
              type="button"
              onClick={() => onChange([...ALL_TEMPLATE_IDS])}
              className={`h-6 px-2 rounded border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[11px] font-semibold text-[#1D4ED8] cursor-pointer ${FOCUS_RING}`}
            >
              Tous ({ALL_TEMPLATE_IDS.length})
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
            {CV_TEMPLATES.map((tpl) => {
              const checked = selectedSet.has(tpl.id);
              return (
                <label
                  key={tpl.id}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-md border text-[11px] cursor-pointer select-none transition-colors ${
                    checked
                      ? 'border-[#93C5FD] bg-[#EFF6FF]/70 text-[#0F172A]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleId(tpl.id)}
                    className="rounded border-[#CBD5E1] accent-[#1D4ED8] shrink-0"
                  />
                  <span className="truncate font-medium">{tpl.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminSubscriptionsPanel() {
  const {
    listAdminSubscriptionPlans,
    createAdminSubscriptionPlan,
    updateAdminSubscriptionPlan,
    deleteAdminSubscriptionPlan,
    listAdminUserSubscriptions,
    grantAdminSubscription,
    revokeAdminSubscription,
    listAdminUsers,
    notify,
  } = useWemantche();

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PlanDraft>>({});
  const [savingPlan, setSavingPlan] = useState<SubscriptionPlanKey | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<SubscriptionPlanKey | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<SubscriptionPlanKey | null>(null);
  const [loadingPlans, setLoadingPlans] = useState(true);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newPlan, setNewPlan] = useState<PlanDraft & { planKey: string }>(() =>
    emptyNewPlanDraft(40)
  );
  const [creatingPlan, setCreatingPlan] = useState(false);
  const [createError, setCreateError] = useState('');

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
      next[p.planKey] = draftFromPlan(p);
    }
    setDrafts(next);
  };

  const loadPlans = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const list = await listAdminSubscriptionPlans();
      setPlans(list);
      hydrateDrafts(list);
      if (list.length > 0 && !list.some((p) => p.planKey === grantPlanKey)) {
        setGrantPlanKey(list[0].planKey);
        setGrantDays(String(list[0].durationDays));
      }
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de charger les formules.',
        'error'
      );
    } finally {
      setLoadingPlans(false);
    }
  }, [listAdminSubscriptionPlans, notify, grantPlanKey]);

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

  useEffect(() => {
    if (!isCreateOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCreateOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCreateOpen]);

  const updateDraft = (planKey: string, patch: Partial<PlanDraft>, fallback: SubscriptionPlan) => {
    setDrafts((prev) => {
      const base = prev[planKey] ?? draftFromPlan(fallback);
      return {
        ...prev,
        [planKey]: { ...base, ...patch },
      };
    });
  };

  const handleOpenCreate = () => {
    const maxOrder = plans.reduce((max, p) => Math.max(max, p.sortOrder ?? 0), 30);
    setNewPlan(emptyNewPlanDraft(Math.min(9999, maxOrder + 10)));
    setCreateError('');
    setIsCreateOpen(true);
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const trimmedName = newPlan.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setCreateError('Le nom de la formule doit contenir entre 2 et 80 caractères.');
      return;
    }
    const price = Number(newPlan.priceXof);
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
      setCreateError('Le prix doit être un entier compris entre 0 et 10 000 000 FCFA.');
      return;
    }
    const days = Number(newPlan.durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setCreateError('La durée doit être comprise entre 1 et 365 jours.');
      return;
    }
    const sortOrder = Number(newPlan.sortOrder || 100);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      setCreateError('L’ordre d’affichage doit être un entier entre 0 et 9999.');
      return;
    }

    setCreatingPlan(true);
    try {
      const res = await createAdminSubscriptionPlan({
        planKey: newPlan.planKey.trim() || undefined,
        name: trimmedName,
        badge: newPlan.badge.trim(),
        description: newPlan.description.trim(),
        priceXof: price,
        durationDays: days,
        sortOrder,
        includesAi: newPlan.includesAi,
        includesOnlineCv: newPlan.includesOnlineCv,
        isActive: newPlan.isActive,
        isHighlighted: newPlan.isHighlighted,
        features: newPlan.features.map((f) => f.trim()).filter(Boolean),
        includedTemplateIds: newPlan.includedTemplateIds,
      });
      setPlans(res.plans);
      hydrateDrafts(res.plans);
      setIsCreateOpen(false);
      notify(`Nouvelle formule « ${trimmedName} » créée.`, 'success');
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Impossible de créer cette formule.'
      );
    } finally {
      setCreatingPlan(false);
    }
  };

  const handleSavePlan = async (planKey: SubscriptionPlanKey) => {
    const draft = drafts[planKey];
    if (!draft) return;
    const trimmedName = draft.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      notify('Le nom de la formule doit contenir entre 2 et 80 caractères.', 'error');
      return;
    }
    const price = Number(draft.priceXof);
    const days = Number(draft.durationDays);
    const sortOrder = Number(draft.sortOrder || 100);
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
      notify('Le tarif du Pass doit être un entier entre 0 et 10 000 000 FCFA.', 'error');
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      notify('La durée doit être comprise entre 1 et 365 jours.', 'error');
      return;
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      notify('L’ordre d’affichage doit être un entier entre 0 et 9999.', 'error');
      return;
    }
    setSavingPlan(planKey);
    try {
      const updated = await updateAdminSubscriptionPlan(planKey, {
        name: trimmedName,
        badge: draft.badge.trim(),
        description: draft.description.trim(),
        priceXof: price,
        durationDays: days,
        sortOrder,
        includesAi: draft.includesAi,
        includesOnlineCv: draft.includesOnlineCv,
        isActive: draft.isActive,
        isHighlighted: draft.isHighlighted,
        features: draft.features.map((f) => f.trim()).filter(Boolean),
        includedTemplateIds: draft.includedTemplateIds,
      });
      setPlans(updated);
      hydrateDrafts(updated);
      notify('Conditions de la formule mises à jour.', 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible d’enregistrer cette formule.',
        'error'
      );
    } finally {
      setSavingPlan(null);
    }
  };

  const handleDeletePlan = async (planKey: SubscriptionPlanKey) => {
    setDeletingPlan(planKey);
    try {
      const updated = await deleteAdminSubscriptionPlan(planKey);
      setPlans(updated);
      hydrateDrafts(updated);
      setConfirmDeleteKey(null);
      notify('Formule personnalisée supprimée.', 'info');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de supprimer cette formule.',
        'error'
      );
    } finally {
      setDeletingPlan(null);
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
            <h2 className="text-sm font-bold text-[#0F172A]">
              Pass &amp; Formules ({plans.length}) — sans prélèvement auto
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Modifiez les tarifs, durées, droits inclus (IA, CV en ligne), modèles de CV et
              lignes d’offre de chaque abonnement, ou créez de nouvelles formules personnalisées.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenCreate}
              className={`h-8 px-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={14} />
              <span>Nouvelle formule</span>
            </button>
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
        </div>

        {loadingPlans && plans.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Chargement des formules…</div>
        ) : (
          <div className="p-4 grid grid-cols-1 xl:grid-cols-2 gap-4 bg-[#F8FAFC]/50">
            {plans.map((plan) => {
              const draft = drafts[plan.planKey] || draftFromPlan(plan);
              const isSaving = savingPlan === plan.planKey;
              const isDeleting = deletingPlan === plan.planKey;
              const isCore = isCoreSubscriptionPlanKey(plan.planKey);

              return (
                <article
                  key={plan.planKey}
                  className={`bg-white border rounded-xl p-5 space-y-4 flex flex-col justify-between transition-colors ${
                    draft.isHighlighted
                      ? 'border-[#1D4ED8]/60 ring-1 ring-[#1D4ED8]/15'
                      : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="space-y-3.5">
                    {/* Card Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0">
                          {getPlanIcon({
                            includesAi: draft.includesAi,
                            includesOnlineCv: draft.includesOnlineCv,
                          })}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] font-mono text-[#64748B] truncate">
                              {plan.planKey}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                isCore
                                  ? 'bg-[#F1F5F9] text-[#475569]'
                                  : 'bg-[#EFF6FF] text-[#1D4ED8]'
                              }`}
                            >
                              {isCore ? 'Principale' : 'Personnalisée'}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[#0F172A] truncate">
                            {formatSubscriptionPriceLabel(plan.priceXof, plan.durationDays)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={draft.isHighlighted}
                            onChange={(e) =>
                              updateDraft(plan.planKey, { isHighlighted: e.target.checked }, plan)
                            }
                            className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                          />
                          <Star size={11} className={draft.isHighlighted ? 'text-[#1D4ED8] fill-[#1D4ED8]' : 'text-[#94A3B8]'} />
                          <span>En avant</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={draft.isActive}
                            onChange={(e) =>
                              updateDraft(plan.planKey, { isActive: e.target.checked }, plan)
                            }
                            className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                          />
                          <span>Active</span>
                        </label>
                      </div>
                    </div>

                    {/* Name & Badge */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#64748B]">
                          Nom de la formule
                        </label>
                        <input
                          type="text"
                          value={draft.name}
                          maxLength={80}
                          onChange={(e) =>
                            updateDraft(plan.planKey, { name: e.target.value }, plan)
                          }
                          className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] ${FOCUS_RING}`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#64748B]">
                          Badge / étiquette
                        </label>
                        <input
                          type="text"
                          value={draft.badge}
                          maxLength={40}
                          placeholder="Ex. : Recommandé, Promo…"
                          onChange={(e) =>
                            updateDraft(plan.planKey, { badge: e.target.value }, plan)
                          }
                          className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] ${FOCUS_RING}`}
                        />
                      </div>
                    </div>

                    {/* Price, Duration & Order */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#64748B]">
                          Prix (FCFA)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10000000}
                          step={1}
                          value={draft.priceXof}
                          onChange={(e) =>
                            updateDraft(plan.planKey, { priceXof: e.target.value }, plan)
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
                            updateDraft(plan.planKey, { durationDays: e.target.value }, plan)
                          }
                          className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#64748B]">
                          Ordre
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={9999}
                          step={1}
                          value={draft.sortOrder}
                          onChange={(e) =>
                            updateDraft(plan.planKey, { sortOrder: e.target.value }, plan)
                          }
                          className={`w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                        />
                      </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-[#64748B]">
                        Description affichée aux utilisateurs
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={draft.description}
                        onChange={(e) =>
                          updateDraft(plan.planKey, { description: e.target.value }, plan)
                        }
                        className={`w-full p-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] resize-none ${FOCUS_RING}`}
                      />
                    </div>

                    {/* Entitlement Toggles */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer select-none transition-colors ${
                          draft.includesAi
                            ? 'border-[#93C5FD] bg-[#EFF6FF]/60 text-[#0F172A]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={draft.includesAi}
                          onChange={(e) =>
                            updateDraft(plan.planKey, { includesAi: e.target.checked }, plan)
                          }
                          className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                        />
                        <Sparkles size={13} className={draft.includesAi ? 'text-[#1D4ED8]' : 'text-[#94A3B8]'} />
                        <span>Outils IA inclus</span>
                      </label>

                      <label
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer select-none transition-colors ${
                          draft.includesOnlineCv
                            ? 'border-[#93C5FD] bg-[#EFF6FF]/60 text-[#0F172A]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={draft.includesOnlineCv}
                          onChange={(e) =>
                            updateDraft(plan.planKey, { includesOnlineCv: e.target.checked }, plan)
                          }
                          className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                        />
                        <Globe size={13} className={draft.includesOnlineCv ? 'text-[#1D4ED8]' : 'text-[#94A3B8]'} />
                        <span>CV en ligne / Portfolio</span>
                      </label>
                    </div>

                    {/* Included CV Templates Selector */}
                    <TemplateSelector
                      selectedIds={draft.includedTemplateIds}
                      onChange={(ids) =>
                        updateDraft(plan.planKey, { includedTemplateIds: ids }, plan)
                      }
                    />

                    {/* Offer/Condition Bullets Editor */}
                    <FeatureListEditor
                      features={draft.features}
                      onChange={(features) =>
                        updateDraft(plan.planKey, { features }, plan)
                      }
                    />
                  </div>

                  {/* Card Actions */}
                  <div className="pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
                    {!isCore ? (
                      confirmDeleteKey === plan.planKey ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeletePlan(plan.planKey)}
                            className={`h-8 px-2.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${FOCUS_RING}`}
                          >
                            {isDeleting && <Loader2 size={12} className="animate-spin" />}
                            <span>Confirmer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className={`h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[11px] font-medium text-[#334155] cursor-pointer ${FOCUS_RING}`}
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(plan.planKey)}
                          className={`h-8 px-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${FOCUS_RING}`}
                        >
                          <Trash2 size={13} />
                          <span>Supprimer</span>
                        </button>
                      )
                    ) : (
                      <span className="text-[11px] text-[#94A3B8]">
                        Désactivable uniquement
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleSavePlan(plan.planKey)}
                      className={`h-9 px-4 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                      <span>Enregistrer</span>
                    </button>
                  </div>
                </article>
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
                  {p.name}{p.isActive ? '' : ' (inactive)'}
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

      {/* 4. Create New Plan Modal */}
      {isCreateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Créer une nouvelle formule d’abonnement"
          onClick={() => setIsCreateOpen(false)}
          className="fixed inset-0 z-[60] bg-[#020617]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3 sticky top-0 bg-white z-10">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Nouvelle formule d’abonnement
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Cette formule sera immédiatement disponible au paiement FedaPay et à l’attribution manuelle.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Fermer"
                className={`w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#475569] cursor-pointer shrink-0 ${FOCUS_RING}`}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreatePlan(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#475569]">
                    Nom de la formule *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={newPlan.name}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Ex. : Pass Étudiant 14j"
                    className={`w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A] ${FOCUS_RING}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#475569]">
                    Identifiant technique (optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={48}
                    value={newPlan.planKey}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, planKey: e.target.value }))}
                    placeholder={
                      newPlan.name.trim() ? slugifyPlanKey(newPlan.name) : 'auto-généré'
                    }
                    className={`w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] font-semibold text-[#475569]">
                    Badge / étiquette
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={newPlan.badge}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, badge: e.target.value }))}
                    placeholder="Ex. : Promo, Populaire…"
                    className={`w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A] ${FOCUS_RING}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#475569]">
                    Prix (FCFA) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={10000000}
                    step={1}
                    value={newPlan.priceXof}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, priceXof: e.target.value }))}
                    className={`w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#475569]">
                    Durée (jours) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    step={1}
                    value={newPlan.durationDays}
                    onChange={(e) =>
                      setNewPlan((prev) => ({ ...prev, durationDays: e.target.value }))
                    }
                    className={`w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#475569]">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={newPlan.description}
                  onChange={(e) =>
                    setNewPlan((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Décrivez brièvement ce que débloque cette formule…"
                  className={`w-full p-2.5 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A] resize-none ${FOCUS_RING}`}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newPlan.includesAi}
                    onChange={(e) =>
                      setNewPlan((prev) => ({ ...prev, includesAi: e.target.checked }))
                    }
                    className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                  />
                  <span>Outils IA</span>
                </label>
                <label className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newPlan.includesOnlineCv}
                    onChange={(e) =>
                      setNewPlan((prev) => ({ ...prev, includesOnlineCv: e.target.checked }))
                    }
                    className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                  />
                  <span>CV en ligne</span>
                </label>
                <label className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newPlan.isHighlighted}
                    onChange={(e) =>
                      setNewPlan((prev) => ({ ...prev, isHighlighted: e.target.checked }))
                    }
                    className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                  />
                  <span>En avant</span>
                </label>
                <label className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newPlan.isActive}
                    onChange={(e) =>
                      setNewPlan((prev) => ({ ...prev, isActive: e.target.checked }))
                    }
                    className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                  />
                  <span>Active</span>
                </label>
              </div>

              <div className="space-y-1 max-w-[140px]">
                <label className="block text-[11px] font-semibold text-[#475569]">
                  Ordre d’affichage
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  step={1}
                  value={newPlan.sortOrder}
                  onChange={(e) => setNewPlan((prev) => ({ ...prev, sortOrder: e.target.value }))}
                  className={`w-full h-8 px-2.5 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A] ${FOCUS_RING}`}
                />
              </div>

              <TemplateSelector
                selectedIds={newPlan.includedTemplateIds}
                onChange={(ids) =>
                  setNewPlan((prev) => ({ ...prev, includedTemplateIds: ids }))
                }
              />

              <FeatureListEditor
                features={newPlan.features}
                onChange={(features) => setNewPlan((prev) => ({ ...prev, features }))}
              />

              {createError && (
                <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                  {createError}
                </div>
              )}

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className={`h-9 px-4 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] cursor-pointer ${FOCUS_RING}`}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creatingPlan}
                  className={`h-9 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  {creatingPlan ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Plus size={14} />
                  )}
                  <span>Créer la formule</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
