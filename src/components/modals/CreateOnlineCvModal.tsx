import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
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
import { INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import {
  PORTFOLIO_TEMPLATES,
  PortfolioTemplateMeta,
} from '../../data/portfolioTemplates';
import type {
  CVDocument,
  CVTemplate,
  OnlineCVRecord,
  PortfolioThemeId,
} from '../../types/wemantche';
import {
  MAX_ONLINE_CVS_PER_THEME,
  PASS_INCLUDED_ONLINE_THEME_IDS,
  getOnlineThemePriceCredits,
  getOnlineThemeUnlockId,
  getOnlineThemeUsageMap,
  isOnlineThemeUnlockedForUser,
  toUnlockableOnlineTemplate,
} from '../../utils/onlineCvTemplates';
import { formatTemplatePriceCredits } from '../../utils/templatePricing';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { CVRenderer } from '../renderers/CVRenderer';
import { UnlockTemplateModal } from './UnlockTemplateModal';

interface CreateOnlineCvModalProps {
  open: boolean;
  onClose: () => void;
  cvList: CVDocument[];
  onlineByCvId: Map<string, OnlineCVRecord>;
  onSelectTheme: (themeId: PortfolioThemeId) => void;
  onOpenExistingCv?: (cvId: string) => void;
}

type FilterTab = 'all' | 'unlocked' | 'locked';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

function ThemeSchematicPreview({ meta }: { meta: PortfolioTemplateMeta }) {
  const isDark = meta.isDark;
  const line = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)';
  const muted = isDark ? 'rgba(248,250,252,0.34)' : 'rgba(15,23,42,0.22)';
  const soft = isDark ? 'rgba(248,250,252,0.14)' : 'rgba(15,23,42,0.09)';

  if (meta.id === 'classic-a4') {
    return (
      <div
        className="w-full aspect-[16/11] rounded-md overflow-hidden border border-[#DCE7F0] flex flex-col"
        style={{ backgroundColor: meta.canvasBg }}
      >
        <div className="h-4 px-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center gap-1 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
        </div>
        <div className="flex-1 flex items-center justify-center p-2.5">
          <div className="w-[62%] h-full bg-white border border-[#CBD5E1] rounded-[3px] shadow-xs flex overflow-hidden">
            <div className="w-[34%] bg-[#0F2740] p-1.5 flex flex-col items-center gap-1">
              <div className="w-4 h-4 rounded-full bg-white/25" />
              <div className="w-full h-1 rounded-full bg-white/45" />
              <div className="w-4/5 h-1 rounded-full bg-white/30" />
              <div className="w-full h-1 rounded-full bg-white/20" />
            </div>
            <div className="flex-1 p-1.5 flex flex-col gap-1">
              <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: meta.defaultAccent }} />
              <div className="h-1 w-1/2 rounded-full bg-[#CBD5E1]" />
              <div className="h-1 w-full rounded-full bg-[#E2E8F0] mt-1" />
              <div className="h-1 w-11/12 rounded-full bg-[#E2E8F0]" />
              <div className="h-1 w-2/3 rounded-full bg-[#E2E8F0]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full aspect-[16/11] rounded-md overflow-hidden border border-[#DCE7F0] flex flex-col"
      style={{ backgroundColor: meta.canvasBg }}
    >
      {/* Mini browser header */}
      <div
        className="h-4 px-2 flex items-center justify-between border-b shrink-0"
        style={{
          backgroundColor: isDark ? '#151715' : '#F8FAFC',
          borderColor: line,
        }}
      >
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
        </div>
        <span className="w-12 h-1 rounded-full" style={{ backgroundColor: muted }} />
      </div>

      {/* Mini body */}
      <div className="flex-1 p-2.5 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between pb-1 border-b" style={{ borderColor: line }}>
          <div className="h-1.5 w-10 rounded-full" style={{ backgroundColor: muted }} />
          <div className="flex items-center gap-1">
            <span className="w-3 h-1 rounded-full" style={{ backgroundColor: soft }} />
            <span className="w-4 h-1.5 rounded-full" style={{ backgroundColor: meta.defaultAccent }} />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-1">
          <div className="flex-1 space-y-1.5">
            <div className="h-2.5 w-4/5 rounded-xs" style={{ backgroundColor: meta.inkColor, opacity: 0.85 }} />
            <div className="h-1.5 w-3/5 rounded-full" style={{ backgroundColor: meta.defaultAccent }} />
            <div className="h-1 w-full rounded-full" style={{ backgroundColor: soft }} />
            <div className="h-1 w-2/3 rounded-full" style={{ backgroundColor: soft }} />
          </div>
          <div
            className="w-10 h-12 rounded-md shrink-0 border"
            style={{ backgroundColor: meta.surfaceBg, borderColor: meta.defaultAccent }}
          />
        </div>

        <div className="grid grid-cols-3 gap-1 pt-1 border-t" style={{ borderColor: line }}>
          <span className="h-2 rounded-xs" style={{ backgroundColor: meta.surfaceBg, border: `1px solid ${line}` }} />
          <span className="h-2 rounded-xs" style={{ backgroundColor: meta.surfaceBg, border: `1px solid ${line}` }} />
          <span className="h-2 rounded-xs" style={{ backgroundColor: meta.surfaceBg, border: `1px solid ${line}` }} />
        </div>
      </div>
    </div>
  );
}

export function CreateOnlineCvModal({
  open,
  onClose,
  cvList,
  onlineByCvId,
  onSelectTheme,
  onOpenExistingCv,
}: CreateOnlineCvModalProps) {
  const {
    user,
    templatePrices,
    unlockedTemplateIds,
    hasActiveOnlineCvSubscription,
    notify,
  } = useWemantche();

  const isAdmin = user?.role === 'administrateur';
  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [unlockTarget, setUnlockTarget] = useState<{
    meta: PortfolioTemplateMeta;
    virtualTemplate: CVTemplate;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PortfolioTemplateMeta | null>(null);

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

  const usageMap = useMemo(
    () => getOnlineThemeUsageMap(cvList, onlineByCvId),
    [cvList, onlineByCvId]
  );

  const enrichedThemes = useMemo(() => {
    return PORTFOLIO_TEMPLATES.map((meta) => {
      const unlockId = getOnlineThemeUnlockId(meta.id);
      const priceCredits = getOnlineThemePriceCredits(meta.id, templatePrices);
      const unlocked = isOnlineThemeUnlockedForUser({
        themeId: meta.id,
        priceCredits,
        unlockedIds: unlockedTemplateIds,
        isAdmin,
        hasActiveOnlineCvPass: hasActiveOnlineCvSubscription,
      });
      const unlockedByPass =
        !isAdmin &&
        !unlockedTemplateIds.includes(unlockId) &&
        hasActiveOnlineCvSubscription &&
        PASS_INCLUDED_ONLINE_THEME_IDS.includes(meta.id);
      const usedBy = usageMap.get(meta.id) || [];
      const alreadyUsed = !isAdmin && usedBy.length >= MAX_ONLINE_CVS_PER_THEME;
      return {
        meta,
        unlockId,
        priceCredits,
        unlocked,
        unlockedByPass,
        usedBy,
        alreadyUsed,
      };
    });
  }, [
    templatePrices,
    unlockedTemplateIds,
    isAdmin,
    hasActiveOnlineCvSubscription,
    usageMap,
  ]);

  const usedThemesCount = useMemo(
    () => enrichedThemes.filter((t) => t.usedBy.length > 0).length,
    [enrichedThemes]
  );
  const unlockedCount = useMemo(
    () => enrichedThemes.filter((t) => t.unlocked).length,
    [enrichedThemes]
  );
  const lockedCount = enrichedThemes.length - unlockedCount;

  const filteredThemes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedThemes.filter(({ meta, unlocked }) => {
      if (filter === 'unlocked' && !unlocked) return false;
      if (filter === 'locked' && unlocked) return false;
      if (!q) return true;
      return `${meta.name} ${meta.tagline} ${meta.audience} ${meta.description}`
        .toLowerCase()
        .includes(q);
    });
  }, [enrichedThemes, filter, search]);

  const handleCardAction = (entry: (typeof enrichedThemes)[number]) => {
    const { meta, priceCredits, unlocked, alreadyUsed, usedBy } = entry;
    if (alreadyUsed) {
      notify(
        `Le modèle « ${meta.name} » est déjà utilisé sur « ${usedBy[0]?.docTitle || 'un CV en ligne'} » (1 utilisation max. par modèle).`,
        'error'
      );
      return;
    }
    if (!unlocked) {
      setUnlockTarget({
        meta,
        virtualTemplate: toUnlockableOnlineTemplate(meta, priceCredits),
      });
      return;
    }
    onClose();
    onSelectTheme(meta.id);
  };

  if (typeof document === 'undefined') return null;

  const progressPct = isAdmin
    ? 0
    : Math.min(100, Math.round((usedThemesCount / PORTFOLIO_TEMPLATES.length) * 100));

  return (
    <>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="create-online-cv-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-[120] bg-[#050A38]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
              onClick={onClose}
            >
              <motion.div
                key="create-online-cv-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-online-cv-title"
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
                        id="create-online-cv-title"
                        className="text-lg sm:text-xl font-bold text-[#050A38] tracking-tight"
                      >
                        Choisir un modèle pour votre nouveau CV en ligne
                      </h2>
                      <p className="text-xs sm:text-[13px] text-[#64748B]">
                        Sélectionnez un modèle débloqué ou achetez-en un nouveau. Chaque modèle ne peut être utilisé qu’<strong>une seule fois</strong> (1 CV en ligne par modèle).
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

                  {/* Usage meter & filters */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3 bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl px-3 py-2 min-w-0">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-3 text-[11.5px]">
                          <span className="font-semibold text-[#050A38] whitespace-nowrap">
                            {isAdmin
                              ? 'Accès administrateur (illimité)'
                              : `Modèles utilisés : ${usedThemesCount} / ${PORTFOLIO_TEMPLATES.length}`}
                          </span>
                          {!isAdmin && (
                            <span className="font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                              1 CV max./modèle
                            </span>
                          )}
                        </div>
                        {!isAdmin && (
                          <div className="h-1.5 w-full rounded-full bg-[#E1EAF8] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                usedThemesCount >= PORTFOLIO_TEMPLATES.length
                                  ? 'bg-red-500'
                                  : 'bg-[#0B56A4]'
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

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
                          Tous ({enrichedThemes.length})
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
                </div>

                {/* Grid Body */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
                  {filteredThemes.length === 0 ? (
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredThemes.map((entry) => {
                        const { meta, priceCredits, unlocked, unlockedByPass, usedBy, alreadyUsed } = entry;
                        const accessText = isAdmin
                          ? 'Admin'
                          : unlockedByPass
                            ? 'Inclus (Pass)'
                            : unlocked
                              ? 'Débloqué'
                              : formatTemplatePriceCredits(priceCredits);

                        return (
                          <article
                            key={meta.id}
                            className={`group bg-white rounded-xl border p-3 flex flex-col gap-3 transition-all ${
                              alreadyUsed
                                ? 'border-[#E1EAF8] opacity-85'
                                : unlocked
                                  ? 'border-[#DCE7F0] hover:border-[#0B56A4] hover:shadow-md hover:shadow-[#050A38]/6'
                                  : 'border-[#E1EAF8] hover:border-[#050A38]/40 hover:shadow-sm'
                            }`}
                          >
                            {/* Schematic Thumbnail + Quick Preview */}
                            <div className="relative">
                              <ThemeSchematicPreview meta={meta} />
                              <button
                                type="button"
                                onClick={() => setPreviewTarget(meta)}
                                title={`Aperçu réel de ${meta.name}`}
                                aria-label={`Aperçu réel de ${meta.name}`}
                                className={`absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-white/95 hover:bg-white text-[#050A38] border border-[#DCE7F0] shadow-xs flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer ${FOCUS_RING}`}
                              >
                                <Eye size={13} />
                              </button>

                              {!unlocked && !alreadyUsed && (
                                <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#050A38]/85 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                                  <Lock size={10} />
                                  <span>Verrouillé</span>
                                </div>
                              )}
                              {alreadyUsed && (
                                <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-amber-600/92 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                                  <Check size={10} />
                                  <span>Déjà utilisé (1/1)</span>
                                </div>
                              )}
                            </div>

                            {/* Metadata */}
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                                  style={{ backgroundColor: meta.defaultAccent }}
                                  aria-hidden="true"
                                />
                                <h3 className="text-[13.5px] font-bold text-[#050A38] truncate">
                                  {meta.name}
                                </h3>
                              </div>

                              <p className="text-[11px] text-[#64748B] line-clamp-2 leading-relaxed">
                                {meta.tagline} — {meta.audience}
                              </p>

                              <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                                <span
                                  className={`font-semibold truncate ${
                                    unlocked ? 'text-[#0B56A4]' : 'text-[#64748B]'
                                  }`}
                                >
                                  {accessText}
                                </span>
                                {!isAdmin && (
                                  <span
                                    className={`font-mono tabular-nums font-semibold shrink-0 ${
                                      alreadyUsed ? 'text-amber-700' : 'text-[#334155]'
                                    }`}
                                  >
                                    {usedBy.length}/{MAX_ONLINE_CVS_PER_THEME}
                                  </span>
                                )}
                              </div>

                              {alreadyUsed && usedBy[0] && (
                                <div className="text-[10.5px] text-[#64748B] truncate">
                                  Utilisé sur :{' '}
                                  {onOpenExistingCv ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onClose();
                                        onOpenExistingCv(usedBy[0].id);
                                      }}
                                      className="font-semibold text-[#0B56A4] hover:underline cursor-pointer"
                                    >
                                      {usedBy[0].docTitle || 'CV en ligne'}
                                    </button>
                                  ) : (
                                    <span className="font-semibold text-[#334155]">
                                      {usedBy[0].docTitle || 'CV en ligne'}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Action Button */}
                            <button
                              type="button"
                              disabled={alreadyUsed}
                              onClick={() => handleCardAction(entry)}
                              className={`w-full h-8.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed ${FOCUS_RING} ${
                                alreadyUsed
                                  ? 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                                  : unlocked
                                    ? 'bg-[#0B56A4] hover:bg-[#082A73] text-white'
                                    : 'bg-[#050A38] hover:bg-[#0B56A4] text-white'
                              }`}
                            >
                              {alreadyUsed ? (
                                <>
                                  <Lock size={12} />
                                  <span>Utilisé (1/1 max.)</span>
                                </>
                              ) : unlocked ? (
                                <>
                                  <Check size={12} />
                                  <span>Choisir ce modèle</span>
                                </>
                              ) : (
                                <>
                                  <Unlock size={12} />
                                  <span>Acheter · {formatTemplatePriceCredits(priceCredits)}</span>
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
                      Chaque modèle de CV en ligne ne peut être utilisé qu’une seule fois par compte.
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
              className="w-full max-w-5xl max-h-[92vh] bg-white rounded-2xl border border-[#DCE7F0] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3 border-b border-[#E1EAF8] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#050A38] truncate">
                    Aperçu — {previewTarget.name}
                  </div>
                  <div className="text-xs text-[#64748B] truncate">
                    {previewTarget.tagline} · {previewTarget.audience}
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
              <div className="flex-1 overflow-auto bg-[#EBF2FB] p-2 sm:p-4">
                <div className="bg-white rounded-lg shadow-lg border border-[#DCE7F0] overflow-hidden">
                  {previewTarget.id === 'classic-a4' ? (
                    <div className="p-4 flex justify-center bg-[#EFF4FA]">
                      <div className="w-full max-w-[210mm]">
                        <CVRenderer doc={INITIAL_CV_DOCUMENT} maxPages={1} />
                      </div>
                    </div>
                  ) : (
                    <PortfolioRenderer
                      doc={{ ...INITIAL_CV_DOCUMENT, portfolioTheme: previewTarget.id }}
                      themeId={previewTarget.id}
                      showContact={true}
                      editMode={false}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Unlock Modal Reuse */}
      <UnlockTemplateModal
        mode="online-cv"
        template={unlockTarget?.virtualTemplate || null}
        onClose={() => setUnlockTarget(null)}
        onUnlocked={() => {
          const targetThemeId = unlockTarget?.meta.id;
          setUnlockTarget(null);
          if (!targetThemeId) return;
          const check = getOnlineThemeUsageMap(cvList, onlineByCvId).get(targetThemeId) || [];
          if (!isAdmin && check.length >= MAX_ONLINE_CVS_PER_THEME) {
            return;
          }
          onClose();
          onSelectTheme(targetThemeId);
        }}
      />
    </>
  );
}
