import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  Eye,
  Lock,
  Search,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import type { CVTemplate } from '../../types/wemantche';
import {
  MAX_DISTINCT_TEMPLATES,
  MAX_DOWNLOADS_PER_TEMPLATE,
  MAX_TOTAL_CV_DOWNLOADS,
  getTotalDownloadsRemaining,
  getTotalDownloadsUsed,
} from '../../utils/cvDownloadQuotas';
import {
  formatTemplatePriceCredits,
  getEffectiveTemplatePriceCredits,
  isTemplateUnlockedForUser,
} from '../../utils/templatePricing';
import { CVRenderer } from '../renderers/CVRenderer';
import { UnlockTemplateModal } from './UnlockTemplateModal';

interface CreateCvTemplateModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTemplate: (templateId: string, opts?: { allowLockedPreview?: boolean }) => void;
}

type FilterTab = 'all' | 'unlocked' | 'locked';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

const A4_PREVIEW_W = 794;

function ResponsivePreviewSheet({ children }: { children: React.ReactNode }) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.65);
  const [scaledHeight, setScaledHeight] = useState<number>(Math.round(1123 * 0.65));

  useEffect(() => {
    const el = frameRef.current;
    const inner = contentRef.current;
    if (!el || !inner) return;
    const update = () => {
      const w = el.clientWidth;
      if (w <= 0) return;
      const nextScale = Math.min(1, w / A4_PREVIEW_W);
      setScale(nextScale);
      const rawH = Math.max(1123, inner.scrollHeight);
      setScaledHeight(Math.ceil(rawH * nextScale));
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={frameRef}
      style={{ height: `${scaledHeight}px` }}
      className="relative w-full max-w-[540px] bg-white shadow-lg rounded-xs overflow-hidden shrink-0"
    >
      <div
        ref={contentRef}
        className="absolute top-0 left-0 origin-top-left pointer-events-none select-none"
        style={{
          width: `${A4_PREVIEW_W}px`,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65;
}

/**
 * Lightweight A4 schematic thumbnail driven by the template's real colors and layout.
 * Avoids mounting 20 full CVRenderer sheets inside the picker modal for instant rendering.
 */
function TemplateSchematicThumbnail({ template }: { template: CVTemplate }) {
  const accent = template.vars.accent || template.color.hex;
  const accent2 = template.vars.accent2 || '#E7F0FF';
  const side = template.vars.side || '#1E293B';
  const page = template.vars.page || '#FFFFFF';
  const rule = template.vars.rule || '#E2E8F0';
  const asideW = Math.min(42, Math.max(28, template.vars.asideW || 34));
  const isTopHeader = template.headerPos === 'top' || template.layout === 'executive-bandeau';
  const isDarkPage = !isLightHexColor(page);
  const isLightAside = isLightHexColor(side);

  const inkMuted = isDarkPage ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.18)';
  const inkSoft = isDarkPage ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.09)';
  const asideBarPrimary = isLightAside ? 'rgba(15,23,42,0.24)' : 'rgba(255,255,255,0.34)';
  const asideBarSecondary = isLightAside ? 'rgba(15,23,42,0.13)' : 'rgba(255,255,255,0.20)';

  if (isTopHeader) {
    return (
      <div
        className="w-full aspect-[210/297] rounded-md overflow-hidden border border-[#DCE7F0] flex flex-col p-2.5 gap-2"
        style={{ backgroundColor: page }}
      >
        <div
          className="rounded-xs p-2 flex items-center gap-2"
          style={{ backgroundColor: accent2, borderBottom: `2px solid ${accent}` }}
        >
          {template.photo && (
            <div
              className="w-5 h-5 rounded-full shrink-0"
              style={{ backgroundColor: accent, opacity: 0.85 }}
            />
          )}
          <div className="flex-1 space-y-1">
            <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-1 w-1/2 rounded-full" style={{ backgroundColor: inkMuted }} />
          </div>
        </div>
        <div className="flex-1 space-y-2 pt-0.5">
          {[0, 1, 2].map((section) => (
            <div key={section} className="space-y-1">
              <div className="h-1 w-1/3 rounded-full" style={{ backgroundColor: accent }} />
              <div className="h-px w-full" style={{ backgroundColor: rule }} />
              <div className="h-1 w-full rounded-full" style={{ backgroundColor: inkSoft }} />
              <div className="h-1 w-5/6 rounded-full" style={{ backgroundColor: inkSoft }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full aspect-[210/297] rounded-md overflow-hidden border border-[#DCE7F0] flex"
      style={{ backgroundColor: page }}
    >
      {/* Aside Column */}
      <div
        className="h-full p-2 flex flex-col gap-2 shrink-0"
        style={{
          width: `${asideW}%`,
          backgroundColor: side,
          borderRight: isLightAside ? `1px solid ${rule}` : undefined,
        }}
      >
        {template.photo && (
          <div
            className="w-6 h-6 rounded-full mx-auto shrink-0 border-2"
            style={{
              backgroundColor: accent,
              borderColor: isLightAside ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.72)',
            }}
          />
        )}
        <div className="space-y-1 pt-0.5">
          <div
            className="h-1 w-3/4 rounded-full"
            style={{ backgroundColor: accent, opacity: 0.95 }}
          />
          <div className="h-1 w-full rounded-full" style={{ backgroundColor: asideBarPrimary }} />
          <div className="h-1 w-5/6 rounded-full" style={{ backgroundColor: asideBarSecondary }} />
        </div>
        <div className="space-y-1 pt-1">
          <div className="h-1 w-2/3 rounded-full" style={{ backgroundColor: accent }} />
          <div className="h-1 w-full rounded-full" style={{ backgroundColor: asideBarPrimary }} />
          <div className="h-1 w-4/5 rounded-full" style={{ backgroundColor: asideBarSecondary }} />
          <div className="h-1 w-2/3 rounded-full" style={{ backgroundColor: asideBarSecondary }} />
        </div>
        <div className="mt-auto space-y-1">
          <div className="h-1 w-1/2 rounded-full" style={{ backgroundColor: accent }} />
          <div className="flex gap-1">
            <span className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: asideBarPrimary }} />
            <span className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: asideBarSecondary }} />
          </div>
        </div>
      </div>

      {/* Main Column */}
      <div className="flex-1 p-2.5 flex flex-col gap-2 min-w-0">
        <div className="space-y-1 pb-1" style={{ borderBottom: `1.5px solid ${accent}` }}>
          <div className="h-2 w-4/5 rounded-xs" style={{ backgroundColor: isDarkPage ? '#FFF' : '#0B1F33', opacity: 0.85 }} />
          <div className="h-1 w-3/5 rounded-full" style={{ backgroundColor: accent }} />
        </div>

        {[0, 1, 2].map((section) => (
          <div key={section} className="space-y-1">
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-xs shrink-0" style={{ backgroundColor: accent }} />
              <div className="h-1 w-2/5 rounded-full" style={{ backgroundColor: inkMuted }} />
            </div>
            <div className="h-1 w-full rounded-full" style={{ backgroundColor: inkSoft }} />
            <div className="h-1 w-11/12 rounded-full" style={{ backgroundColor: inkSoft }} />
            {section < 2 && (
              <div className="h-1 w-3/4 rounded-full" style={{ backgroundColor: inkSoft }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CreateCvTemplateModal({
  open,
  onClose,
  onSelectTemplate,
}: CreateCvTemplateModalProps) {
  const {
    user,
    cvList,
    templatePrices,
    unlockedTemplateIds,
    hasActivePass,
    subscriptionEntitlements,
    cvDownloadQuotas,
    getTemplateDownloadInfo,
    notify,
  } = useWemantche();

  const isAdmin = user?.role === 'administrateur';
  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [unlockTarget, setUnlockTarget] = useState<CVTemplate | null>(null);
  const [previewTarget, setPreviewTarget] = useState<CVTemplate | null>(null);

  useEffect(() => {
    if (!open) {
      setSearch('');
      setFilter('all');
      setPreviewTarget(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewTarget) {
          setPreviewTarget(null);
        } else if (!unlockTarget) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, previewTarget, unlockTarget, onClose]);

  const totalUsed = useMemo(() => getTotalDownloadsUsed(cvDownloadQuotas), [cvDownloadQuotas]);
  const totalRemaining = useMemo(
    () => getTotalDownloadsRemaining(cvDownloadQuotas),
    [cvDownloadQuotas]
  );
  const globalLimitReached = !isAdmin && totalRemaining <= 0;

  const enrichedTemplates = useMemo(() => {
    return CV_TEMPLATES.map((tpl) => {
      const priceCredits = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
      const unlocked = isTemplateUnlockedForUser({
        templateId: tpl.id,
        priceCredits,
        unlockedIds: unlockedTemplateIds,
        isAdmin,
        hasActivePass,
        passIncludedTemplateIds: subscriptionEntitlements.passIncludedTemplateIds,
      });
      const unlockedByPass =
        !unlockedTemplateIds.includes(tpl.id) &&
        !isAdmin &&
        subscriptionEntitlements.passIncludedTemplateIds.includes(tpl.id);
      const quota = getTemplateDownloadInfo(tpl.id);
      const cvUsesCount = cvList.filter((doc) => doc.templateId === tpl.id).length;
      return {
        tpl,
        priceCredits,
        unlocked,
        unlockedByPass,
        quota,
        cvUsesCount,
      };
    });
  }, [
    cvList,
    templatePrices,
    unlockedTemplateIds,
    isAdmin,
    hasActivePass,
    subscriptionEntitlements.passIncludedTemplateIds,
    getTemplateDownloadInfo,
  ]);

  const unlockedCount = useMemo(
    () => enrichedTemplates.filter((item) => item.unlocked).length,
    [enrichedTemplates]
  );
  const lockedCount = enrichedTemplates.length - unlockedCount;

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedTemplates.filter(({ tpl, unlocked }) => {
      if (filter === 'unlocked' && !unlocked) return false;
      if (filter === 'locked' && unlocked) return false;
      if (!q) return true;
      return `${tpl.name} ${tpl.style} ${tpl.family} ${tpl.category}`.toLowerCase().includes(q);
    });
  }, [enrichedTemplates, filter, search]);

  const handleCardPrimaryAction = (entry: (typeof enrichedTemplates)[number]) => {
    const { tpl, unlocked, quota } = entry;

    if (!unlocked) {
      setUnlockTarget(tpl);
      return;
    }

    if (globalLimitReached) {
      notify(
        `Limite globale atteinte (${MAX_TOTAL_CV_DOWNLOADS}/${MAX_TOTAL_CV_DOWNLOADS} téléchargements utilisés).`,
        'error'
      );
      return;
    }

    if (!quota.ok && quota.reason === 'template_limit') {
      notify(
        `Limite atteinte pour « ${tpl.name} » (${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE} téléchargements utilisés). Choisissez un autre modèle.`,
        'error'
      );
      return;
    }

    if (!quota.ok && quota.reason === 'model_limit') {
      notify(
        `Limite de ${MAX_DISTINCT_TEMPLATES} modèles différents atteinte. Utilisez vos modèles déjà entamés (${MAX_DOWNLOADS_PER_TEMPLATE} téléchargements max. chacun).`,
        'error'
      );
      return;
    }

    if (entry.cvUsesCount >= MAX_DOWNLOADS_PER_TEMPLATE && !isAdmin) {
      return;
    }

    onClose();
    onSelectTemplate(tpl.id);
  };

  if (typeof document === 'undefined') return null;

  const progressPct = isAdmin
    ? 0
    : Math.min(100, Math.round((totalUsed / MAX_TOTAL_CV_DOWNLOADS) * 100));

  return (
    <>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="create-cv-template-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-[120] bg-[#050A38]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
              onClick={onClose}
            >
              <motion.div
                key="create-cv-template-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-cv-template-title"
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-5xl max-h-[90vh] bg-[#F4F8FF] border border-[#DCE7F0] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              >
                {/* Header */}
                <div className="shrink-0 bg-white border-b border-[#E1EAF8] px-4 sm:px-6 py-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <h2
                        id="create-cv-template-title"
                        className="text-lg sm:text-xl font-bold text-[#050A38] tracking-tight"
                      >
                        Choisir un modèle pour votre nouveau CV
                      </h2>
                      <p className="text-xs sm:text-[13px] text-[#64748B]">
                        Sélectionnez un modèle débloqué ({MAX_DOWNLOADS_PER_TEMPLATE} téléchargements max. par modèle · {MAX_TOTAL_CV_DOWNLOADS} au total) ou débloquez-en un nouveau.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Fermer la sélection de modèle"
                      className={`w-8 h-8 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#64748B] hover:text-[#050A38] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* Quota Summary & Filter Toolbar */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                    {/* Quota Meter */}
                    <div className="flex items-center gap-3 bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl px-3 py-2 min-w-0">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-3 text-[11.5px]">
                          <span className="font-semibold text-[#050A38] whitespace-nowrap">
                            {isAdmin
                              ? 'Accès administrateur (illimité)'
                              : `Téléchargements restants : ${totalRemaining} / ${MAX_TOTAL_CV_DOWNLOADS}`}
                          </span>
                          {!isAdmin && (
                            <span className="font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                              {MAX_DOWNLOADS_PER_TEMPLATE}/modèle max.
                            </span>
                          )}
                        </div>
                        {!isAdmin && (
                          <div className="h-1.5 w-full rounded-full bg-[#E1EAF8] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                globalLimitReached
                                  ? 'bg-red-500'
                                  : totalRemaining <= 4
                                    ? 'bg-amber-500'
                                    : 'bg-[#0B56A4]'
                              }`}
                              style={{ width: `${100 - progressPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Filters + Search */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center bg-[#F4F8FF] border border-[#E1EAF8] rounded-lg p-0.5 text-[11.5px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setFilter('all')}
                          className={`px-2.5 h-7 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                            filter === 'all'
                              ? 'bg-white text-[#0B56A4] shadow-2xs'
                              : 'text-[#64748B] hover:text-[#050A38]'
                          }`}
                        >
                          Tous ({enrichedTemplates.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilter('unlocked')}
                          className={`px-2.5 h-7 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                            filter === 'unlocked'
                              ? 'bg-white text-[#0B56A4] shadow-2xs'
                              : 'text-[#64748B] hover:text-[#050A38]'
                          }`}
                        >
                          Débloqués ({unlockedCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilter('locked')}
                          className={`px-2.5 h-7 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                            filter === 'locked'
                              ? 'bg-white text-[#0B56A4] shadow-2xs'
                              : 'text-[#64748B] hover:text-[#050A38]'
                          }`}
                        >
                          À débloquer ({lockedCount})
                        </button>
                      </div>

                      <div className="relative flex-1 sm:w-48 sm:flex-none min-w-[150px]">
                        <Search
                          size={13}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
                        />
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Filtrer un modèle…"
                          aria-label="Filtrer un modèle"
                          className={`w-full h-8 pl-8 pr-2.5 text-xs bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] placeholder:text-[#94A3B8] focus:border-[#0B56A4] ${FOCUS_RING}`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Global Limit Alert */}
                  {globalLimitReached && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-red-800">
                      <AlertTriangle size={15} className="shrink-0 mt-0.5 text-red-600" />
                      <span>
                        Vous avez atteint le plafond de{' '}
                        <strong>{MAX_TOTAL_CV_DOWNLOADS} téléchargements CV</strong> sur votre quota actuel.
                        Vous pouvez consulter les modèles existants ou débloquer un nouveau modèle pour renouveler vos droits.
                      </span>
                    </div>
                  )}
                </div>

                {/* Grid Body */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
                  {filteredTemplates.length === 0 ? (
                    <div className="bg-white border border-[#E1EAF8] rounded-xl p-10 text-center space-y-2">
                      <p className="text-sm font-semibold text-[#050A38]">
                        Aucun modèle ne correspond à votre filtre.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setFilter('all');
                          setSearch('');
                        }}
                        className="h-8 px-3 rounded-lg bg-[#E7F0FF] hover:bg-[#DCE7F8] text-[#0B56A4] text-xs font-semibold cursor-pointer"
                      >
                        Voir tous les modèles
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                      {filteredTemplates.map((entry) => {
                        const { tpl, priceCredits, unlocked, unlockedByPass, quota, cvUsesCount } = entry;
                        const templateExhausted =
                          unlocked && !isAdmin && quota.templateRemaining <= 0;
                        const cvUsesExhausted =
                          unlocked && !isAdmin && cvUsesCount >= MAX_DOWNLOADS_PER_TEMPLATE;
                        const modelLimitBlocked =
                          unlocked && !isAdmin && quota.reason === 'model_limit';
                        const isBlocked =
                          templateExhausted ||
                          cvUsesExhausted ||
                          modelLimitBlocked ||
                          (unlocked && globalLimitReached);
                        const lowQuota =
                          unlocked && !isAdmin && quota.templateRemaining === 1;

                        const accessText = isAdmin
                          ? 'Admin'
                          : unlockedByPass
                            ? 'Inclus (Pass)'
                            : unlocked
                              ? 'Débloqué'
                              : formatTemplatePriceCredits(priceCredits);

                        return (
                          <article
                            key={tpl.id}
                            className={`group bg-white rounded-xl border p-2.5 flex flex-col gap-2.5 transition-all ${
                              isBlocked
                                ? 'border-[#E1EAF8] opacity-80'
                                : unlocked
                                  ? 'border-[#DCE7F0] hover:border-[#0B56A4] hover:shadow-md hover:shadow-[#050A38]/6'
                                  : 'border-[#E1EAF8] hover:border-[#050A38]/40 hover:shadow-sm'
                            }`}
                          >
                            {/* Schematic Thumbnail + Quick Preview Trigger */}
                            <div className="relative">
                              <TemplateSchematicThumbnail template={tpl} />

                              <button
                                type="button"
                                onClick={() => setPreviewTarget(tpl)}
                                title={`Aperçu réel de ${tpl.name}`}
                                aria-label={`Aperçu réel de ${tpl.name}`}
                                className={`absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-white/95 hover:bg-white text-[#050A38] border border-[#DCE7F0] shadow-xs flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer ${FOCUS_RING}`}
                              >
                                <Eye size={13} />
                              </button>

                              {/* Subtle Corner Lock Overlay for locked templates */}
                              {!unlocked && (
                                <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#050A38]/85 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                                  <Lock size={10} />
                                  <span>Verrouillé</span>
                                </div>
                              )}
                            </div>

                            {/* Metadata */}
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                                  style={{ backgroundColor: tpl.color.hex }}
                                  aria-hidden="true"
                                />
                                <h3 className="text-[13px] font-bold text-[#050A38] truncate">
                                  {tpl.name}
                                </h3>
                              </div>

                              <div className="flex items-center justify-between gap-1 text-[11px]">
                                <span
                                  className={`font-medium truncate ${
                                    unlocked ? 'text-[#0B56A4]' : 'text-[#64748B]'
                                  }`}
                                >
                                  {accessText}
                                </span>

                                {!isAdmin && (
                                  <span
                                    className={`font-mono tabular-nums font-semibold shrink-0 ${
                                      templateExhausted || cvUsesExhausted
                                        ? 'text-red-600'
                                        : lowQuota
                                          ? 'text-amber-600'
                                          : 'text-[#334155]'
                                    }`}
                                    title={
                                      cvUsesExhausted
                                        ? `${cvUsesCount}/${MAX_DOWNLOADS_PER_TEMPLATE} CV créés avec ce modèle (maximum atteint)`
                                        : `${quota.templateRemaining} téléchargement(s) restant(s) sur ${MAX_DOWNLOADS_PER_TEMPLATE}`
                                    }
                                  >
                                    {cvUsesExhausted
                                      ? `${cvUsesCount}/${MAX_DOWNLOADS_PER_TEMPLATE} CV`
                                      : `${quota.templateRemaining}/${MAX_DOWNLOADS_PER_TEMPLATE}`}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Primary Action Button */}
                            <button
                              type="button"
                              disabled={isBlocked}
                              onClick={() => handleCardPrimaryAction(entry)}
                              className={`w-full h-8 px-2.5 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed ${FOCUS_RING} ${
                                isBlocked
                                  ? 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                                  : unlocked
                                    ? 'bg-[#0B56A4] hover:bg-[#082A73] text-white'
                                    : 'bg-[#050A38] hover:bg-[#0B56A4] text-white'
                              }`}
                            >
                              {templateExhausted ? (
                                <>
                                  <AlertTriangle size={12} />
                                  <span>Limite {MAX_DOWNLOADS_PER_TEMPLATE}/{MAX_DOWNLOADS_PER_TEMPLATE} atteinte</span>
                                </>
                              ) : cvUsesExhausted ? (
                                <>
                                  <Lock size={12} />
                                  <span>Limite {MAX_DOWNLOADS_PER_TEMPLATE}/{MAX_DOWNLOADS_PER_TEMPLATE} CV</span>
                                </>
                              ) : modelLimitBlocked ? (
                                <>
                                  <Lock size={12} />
                                  <span>Max {MAX_DISTINCT_TEMPLATES} modèles utilisés</span>
                                </>
                              ) : globalLimitReached && unlocked ? (
                                <>
                                  <Lock size={12} />
                                  <span>Quota {MAX_TOTAL_CV_DOWNLOADS}/{MAX_TOTAL_CV_DOWNLOADS}</span>
                                </>
                              ) : unlocked ? (
                                <>
                                  <Check size={12} />
                                  <span>Choisir</span>
                                </>
                              ) : (
                                <>
                                  <Unlock size={12} />
                                  <span>Débloquer</span>
                                </>
                              )}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Footer Hint */}
                <div className="shrink-0 bg-white border-t border-[#E1EAF8] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles size={13} className="text-[#0B56A4]" />
                    <span>
                      Chaque téléchargement PDF décompte 1 utilisation sur le modèle choisi (max {MAX_DOWNLOADS_PER_TEMPLATE}/modèle, {MAX_DISTINCT_TEMPLATES} modèles max., {MAX_TOTAL_CV_DOWNLOADS} au total).
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="font-semibold text-[#050A38] hover:text-[#0B56A4] cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Full Live Preview Modal */}
      {previewTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[130] bg-[#050A38]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
            onClick={() => setPreviewTarget(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Aperçu du modèle ${previewTarget.name}`}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl border border-[#DCE7F0] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3 border-b border-[#E1EAF8] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#050A38] truncate">
                    Aperçu — {previewTarget.name}
                  </div>
                  <div className="text-xs text-[#64748B] truncate">
                    {previewTarget.style} · {previewTarget.family}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewTarget(null)}
                  aria-label="Fermer l’aperçu"
                  className="w-8 h-8 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#64748B] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-[#EBF2FB] p-3 sm:p-5 flex justify-center">
                <ResponsivePreviewSheet>
                  <CVRenderer
                    doc={{ ...INITIAL_CV_DOCUMENT, templateId: previewTarget.id }}
                    maxPages={1}
                  />
                </ResponsivePreviewSheet>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Unlock Modal Reuse */}
      <UnlockTemplateModal
        template={unlockTarget}
        onClose={() => setUnlockTarget(null)}
        onUnlocked={(templateId) => {
          setUnlockTarget(null);
          onClose();
          onSelectTemplate(templateId);
        }}
        onPreviewOnly={(tpl) => {
          setUnlockTarget(null);
          onClose();
          onSelectTemplate(tpl.id, { allowLockedPreview: true });
          notify(
            `Aperçu « ${tpl.name} » ouvert. Débloquez le modèle pour exporter le PDF.`,
            'info'
          );
        }}
      />
    </>
  );
}
