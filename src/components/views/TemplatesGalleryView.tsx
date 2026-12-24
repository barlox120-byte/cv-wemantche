import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Coins, Eye, Heart, Loader2, Lock, Smartphone, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_GALLERY_GROUPS, CV_TEMPLATES } from '../../data/cvTemplates';
import { CREDIT_PACKS, CV_SECTION_META, INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import { CVTemplate } from '../../types/wemantche';
import { CREDIT_VALUE_XOF } from '../../utils/adminCredits';
import {
  formatTemplatePriceShort,
  getEffectiveTemplatePriceCredits,
  isTemplateUnlockedForUser,
  recommendCreditPackForShortfall,
} from '../../utils/templatePricing';
import {
  PASS_RESEARCH_TEMPLATE_IDS,
  PASS_SPRINT_TEMPLATE_IDS,
} from '../../utils/subscriptions';
import { CVRenderer } from '../renderers/CVRenderer';

export function TemplatesGalleryView() {
  const {
    user,
    creditsBalance,
    activeCv,
    favoriteTemplateIds,
    templatePrices,
    unlockedTemplateIds,
    hasActivePass,
    subscriptionEntitlements,
    toggleFavoriteTemplate,
    openTemplateInStudio,
    openImportModal,
    unlockTemplate,
    startFedapayCheckout,
    setDashboardTab,
    setRoute,
    notify,
  } = useWemantche();

  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [previewSource, setPreviewSource] = useState<'active' | 'sample'>('sample');
  const [modalTemplate, setModalTemplate] = useState<CVTemplate | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<CVTemplate | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [startingFedapay, setStartingFedapay] = useState(false);
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [unlockError, setUnlockError] = useState('');

  const isAdmin = user?.role === 'administrateur';

  const filteredTemplates = useMemo(() => {
    return CV_TEMPLATES.filter((tpl) => {
      if (selectedGroup !== 'all' && tpl.group !== selectedGroup) return false;
      if (onlyFavorites && !favoriteTemplateIds.includes(tpl.id)) return false;
      return true;
    });
  }, [selectedGroup, onlyFavorites, favoriteTemplateIds]);

  const baseDoc = previewSource === 'active' ? activeCv : INITIAL_CV_DOCUMENT;

  const getTemplateAccess = (tpl: CVTemplate) => {
    const priceCredits = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
    const passIncludedIds = subscriptionEntitlements.passIncludedTemplateIds;
    const unlocked = isTemplateUnlockedForUser({
      templateId: tpl.id,
      priceCredits,
      unlockedIds: unlockedTemplateIds,
      isAdmin,
      hasActivePass,
      passIncludedTemplateIds: passIncludedIds,
    });
    const ownedPaid = unlockedTemplateIds.includes(tpl.id);
    const unlockedByPass = !ownedPaid && !isAdmin && passIncludedIds.includes(tpl.id);
    const inSprintPass = (PASS_SPRINT_TEMPLATE_IDS as readonly string[]).includes(tpl.id);
    const inResearchPass = (PASS_RESEARCH_TEMPLATE_IDS as readonly string[]).includes(tpl.id);
    return { priceCredits, unlocked, ownedPaid, unlockedByPass, inSprintPass, inResearchPass };
  };

  const handleUseTemplate = (tpl: CVTemplate) => {
    const { priceCredits, unlocked } = getTemplateAccess(tpl);
    if (unlocked) {
      openTemplateInStudio(tpl.id);
      return;
    }
    if (!user) {
      notify(
        `Connectez-vous pour débloquer « ${tpl.name} » (${formatTemplatePriceShort(priceCredits)}).`,
        'info'
      );
      setRoute('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setUnlockError('');
    setSelectedPackId('');
    setUnlockTarget(tpl);
  };

  const handleConfirmUnlock = async () => {
    if (!unlockTarget) return;
    setUnlocking(true);
    setUnlockError('');
    const result = await unlockTemplate(unlockTarget.id, unlockTarget.name);
    setUnlocking(false);

    if (!result.ok) {
      setUnlockError(result.error || 'Impossible de débloquer ce modèle.');
      return;
    }

    const targetId = unlockTarget.id;
    const targetName = unlockTarget.name;
    setUnlockTarget(null);
    setModalTemplate(null);
    notify(
      result.alreadyUnlocked
        ? `« ${targetName} » est déjà disponible dans votre compte.`
        : `« ${targetName} » débloqué définitivement !`,
      'success'
    );
    openTemplateInStudio(targetId);
  };

  const unlockTargetPrice = unlockTarget
    ? getEffectiveTemplatePriceCredits(unlockTarget.id, templatePrices)
    : 0;
  const unlockTargetInsufficient = unlockTarget
    ? creditsBalance < unlockTargetPrice
    : false;
  const unlockMissingCredits = unlockTargetInsufficient
    ? Math.max(1, unlockTargetPrice - creditsBalance)
    : 0;
  const recommendedPack = unlockTargetInsufficient
    ? recommendCreditPackForShortfall(unlockMissingCredits, CREDIT_PACKS)
    : null;
  const activePack =
    CREDIT_PACKS.find((p) => p.id === selectedPackId) || recommendedPack || CREDIT_PACKS[0];

  const handlePayWithFedapay = async () => {
    if (!unlockTarget || !activePack || startingFedapay) return;
    setStartingFedapay(true);
    setUnlockError('');
    try {
      await startFedapayCheckout(activePack.id, {
        unlockTemplateId: unlockTarget.id,
        unlockTemplateName: unlockTarget.name,
      });
    } catch (err: unknown) {
      setUnlockError(
        err instanceof Error
          ? err.message
          : 'Impossible d’ouvrir la page de paiement FedaPay.'
      );
      setStartingFedapay(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 space-y-8">
      {/* Header */}
      <section className="pt-2 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0057B8]">
              Catalogue A4 · {CV_TEMPLATES.length} modèles fidèles
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0B1F33] tracking-tight text-balance leading-[1.12]">
              Choisissez votre architecture CV A4
            </h1>
            <p className="text-sm sm:text-base text-[#5B7083] leading-relaxed">
              Prévisualisez et personnalisez librement chaque modèle dans le studio, puis débloquez-le à vie (1 000 FCFA = 100 crédits) ou accédez à 5 modèles avec Pass Sprint 30j et 13 modèles avec Pass Recherche 90j.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openImportModal}
              className="px-4 py-2.5 bg-white hover:bg-[#F4F8FC] text-[#0B1F33] border border-[#DCE7F0] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Importer un CV PDF / Word
            </button>
          </div>
        </div>

        {/* Filter Bar & Preview Data Switch */}
        <div className="bg-white border border-[#DCE7F0] rounded-2xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrer par style">
            {CV_GALLERY_GROUPS.map((grp) => {
              const active = selectedGroup === grp.id && !onlyFavorites;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => {
                    setSelectedGroup(grp.id);
                    setOnlyFavorites(false);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0057B8] text-white'
                      : 'text-[#5B7083] hover:text-[#0B1F33] hover:bg-[#F4F8FC]'
                  }`}
                >
                  {grp.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setOnlyFavorites((prev) => !prev)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyFavorites
                  ? 'bg-[#0B1F33] text-white'
                  : 'text-[#5B7083] hover:text-[#0B1F33] hover:bg-[#F4F8FC]'
              }`}
            >
              <Heart size={13} className={onlyFavorites ? 'fill-white' : ''} />
              <span>Favoris ({favoriteTemplateIds.length})</span>
            </button>
          </div>

          {/* Preview Content Toggle */}
          <div className="flex items-center gap-1 p-1 bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl self-start md:self-auto">
            <button
              type="button"
              onClick={() => setPreviewSource('sample')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                previewSource === 'sample'
                  ? 'bg-white text-[#0057B8] shadow-xs'
                  : 'text-[#5B7083] hover:text-[#0B1F33]'
              }`}
            >
              Exemple complet
            </button>
            <button
              type="button"
              onClick={() => setPreviewSource('active')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                previewSource === 'active'
                  ? 'bg-white text-[#0057B8] shadow-xs'
                  : 'text-[#5B7083] hover:text-[#0B1F33]'
              }`}
            >
              Mon CV actif
            </button>
          </div>
        </div>
      </section>

      {/* Template Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="bg-white border border-[#DCE7F0] rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0B1F33]">
            Aucun modèle ne correspond à ce filtre.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedGroup('all');
              setOnlyFavorites(false);
            }}
            className="px-4 py-2 bg-[#0057B8] text-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            Afficher les {CV_TEMPLATES.length} modèles
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map((tpl) => {
            const isActive = activeCv.templateId === tpl.id;
            const isFav = favoriteTemplateIds.includes(tpl.id);
            const { priceCredits, unlocked, ownedPaid, unlockedByPass, inSprintPass, inResearchPass } = getTemplateAccess(tpl);
            const priceLabel = ownedPaid
              ? 'Acquis à vie'
              : unlockedByPass
                ? 'Inclus (Pass)'
                : isAdmin
                  ? 'Accès admin'
                  : inSprintPass
                    ? `${formatTemplatePriceShort(priceCredits)} · Sprint & Recherche`
                    : inResearchPass
                      ? `${formatTemplatePriceShort(priceCredits)} · Pass Recherche`
                      : `${formatTemplatePriceShort(priceCredits)} · À l’unité`;

            return (
              <article
                key={tpl.id}
                className={`group bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 ${
                  isActive
                    ? 'border-[#0057B8] shadow-[0_14px_34px_rgba(0,87,184,0.12)]'
                    : 'border-[#DCE7F0] hover:border-[#0057B8]/45 hover:shadow-[0_12px_30px_rgba(11,31,51,0.08)]'
                }`}
              >
                {/* Live A4 Miniature Stage */}
                <div className="relative bg-[#EAF2F8] p-4 sm:p-5 border-b border-[#DCE7F0] overflow-hidden">
                  <div className="relative mx-auto w-full max-w-[260px] aspect-[210/297] rounded-lg overflow-hidden shadow-[0_12px_28px_rgba(11,31,51,0.14)] bg-white pointer-events-none select-none">
                    <CVRenderer
                      doc={{
                        ...baseDoc,
                        templateId: tpl.id,
                        accentOverride: undefined,
                      }}
                      templateOverride={tpl}
                      maxPages={1}
                    />
                  </div>

                  {/* Top-Right Favorite & Quick Zoom Actions */}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleFavoriteTemplate(tpl.id)}
                      aria-label={
                        isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'
                      }
                      className="w-8 h-8 rounded-full bg-white/95 border border-[#DCE7F0] flex items-center justify-center text-[#0B1F33] hover:text-rose-600 shadow-xs cursor-pointer transition-colors"
                    >
                      <Heart
                        size={14}
                        className={isFav ? 'fill-rose-500 text-rose-500' : ''}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalTemplate(tpl)}
                      aria-label={`Agrandir ${tpl.name}`}
                      className="w-8 h-8 rounded-full bg-white/95 border border-[#DCE7F0] flex items-center justify-center text-[#0B1F33] hover:text-[#0057B8] shadow-xs cursor-pointer transition-colors"
                    >
                      <Eye size={14} />
                    </button>
                  </div>
                </div>

                {/* Card Details */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                          style={{ backgroundColor: tpl.color.hex }}
                        />
                        <h2 className="text-base font-bold text-[#0B1F33] truncate">
                          {tpl.name}
                        </h2>
                      </div>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0057B8] shrink-0">
                          <Check size={13} />
                          <span>Actif</span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#5B7083] flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                      <span>{tpl.style}</span>
                      <span aria-hidden="true">·</span>
                      <span>Jusqu&apos;à 13 rubriques</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          priceCredits > 0 && !ownedPaid && !isAdmin
                            ? 'font-semibold text-[#0B1F33]'
                            : ownedPaid
                              ? 'font-semibold text-[#0F766E]'
                              : ''
                        }
                      >
                        {priceLabel}
                      </span>
                    </div>

                    <p className="text-xs text-[#5B7083] leading-relaxed pt-1">
                      {tpl.desc}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleUseTemplate(tpl)}
                      className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                        unlocked
                          ? 'bg-[#0057B8] hover:bg-[#063B73] text-white'
                          : 'bg-[#0B1F33] hover:bg-[#163452] text-white'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <span>Utiliser ce modèle</span>
                          <ArrowRight size={14} />
                        </>
                      ) : (
                        <>
                          <Lock size={13} />
                          <span>Débloquer · {formatTemplatePriceShort(priceCredits)}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalTemplate(tpl)}
                      className="py-2.5 px-3 bg-[#F4F8FC] hover:bg-[#EAF2F8] text-[#0B1F33] border border-[#DCE7F0] text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Aperçu
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen A4 Lightbox Modal */}
      <AnimatePresence>
        {modalTemplate && (() => {
          const { priceCredits, unlocked, ownedPaid, unlockedByPass } = getTemplateAccess(modalTemplate);
          const modalPriceText = ownedPaid
            ? 'Acquis à vie pour votre compte'
            : unlockedByPass
              ? 'Inclus avec votre Pass actif'
              : isAdmin
                ? `Tarif : ${formatTemplatePriceShort(priceCredits)} = ${priceCredits} crédits (accès admin)`
                : `${formatTemplatePriceShort(priceCredits)} = ${priceCredits} crédits · achat unique`;

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalTemplate(null)}
              className="fixed inset-0 z-50 bg-[#0B1F33]/65 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={`Aperçu de ${modalTemplate.name}`}
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-2xl border border-[#DCE7F0] max-w-4xl w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col"
              >
                <div className="px-5 py-4 border-b border-[#DCE7F0] bg-[#F4F8FC] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-black/10"
                      style={{ backgroundColor: modalTemplate.color.hex }}
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-bold text-[#0B1F33] truncate">
                        {modalTemplate.name}
                      </h3>
                      <div className="text-xs text-[#5B7083] truncate font-mono tabular-nums">
                        {modalTemplate.style} · {modalTemplate.color.name} · {modalPriceText}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setModalTemplate(null)}
                    aria-label="Fermer l'aperçu"
                    className="p-2 rounded-xl text-[#5B7083] hover:text-[#0B1F33] hover:bg-white cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-[#EAF2F8] grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-8 flex justify-center">
                    <div className="w-full max-w-[520px]">
                      <CVRenderer
                        doc={{
                          ...baseDoc,
                          templateId: modalTemplate.id,
                          accentOverride: undefined,
                        }}
                        templateOverride={modalTemplate}
                        className="rounded-xl shadow-[0_20px_50px_rgba(11,31,51,0.18)]"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE7F0] p-5 space-y-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-[#0B1F33]">
                        Architecture &amp; blocs affichés
                      </div>
                      <p className="text-xs text-[#5B7083] leading-relaxed">
                        {modalTemplate.desc}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#DCE7F0] space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5B7083]">
                        Tarif à l&apos;unité
                      </div>
                      <div className="font-mono text-sm font-bold text-[#0B1F33] tabular-nums">
                        {formatTemplatePriceShort(priceCredits)} = {priceCredits} crédits
                      </div>
                      <p className="text-[11px] text-[#5B7083]">
                        {ownedPaid
                          ? 'Déjà acquis à vie pour votre compte.'
                          : unlockedByPass
                            ? 'Inclus pendant toute la durée de votre Pass actif.'
                            : isAdmin
                              ? 'Accès complet inclus pour votre rôle administrateur.'
                              : 'Achat unique (1 modèle CV + 1 modèle de lettre au choix). Inclus selon le modèle dans Pass Sprint 30j (5) ou Pass Recherche 90j (13).'}
                      </p>
                    </div>

                    {modalTemplate.supportedSections && (
                      <div className="space-y-1.5 pt-2 border-t border-[#DCE7F0]">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5B7083]">
                          13 rubriques adaptatives (optionnelles)
                        </div>
                        <p className="text-[11px] text-[#5B7083] leading-relaxed pb-1">
                          Seules les rubriques que vous renseignez apparaissent sur le CV.
                        </p>
                        <ul className="space-y-1 text-xs text-[#0B1F33] columns-2 gap-2">
                          {modalTemplate.supportedSections.map((key) => (
                            <li key={key} className="flex items-center gap-1.5 break-inside-avoid">
                              <Check size={11} className="text-[#0057B8] shrink-0" />
                              <span className="truncate">{CV_SECTION_META[key]?.short || key}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="pt-2 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          const target = modalTemplate;
                          if (unlocked) {
                            setModalTemplate(null);
                            openTemplateInStudio(target.id);
                          } else {
                            handleUseTemplate(target);
                          }
                        }}
                        className={`w-full py-2.5 px-4 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          unlocked
                            ? 'bg-[#0057B8] hover:bg-[#063B73]'
                            : 'bg-[#0B1F33] hover:bg-[#163452]'
                        }`}
                      >
                        {unlocked ? (
                          <>
                            <Sparkles size={14} />
                            <span>Ouvrir dans le Studio CV</span>
                          </>
                        ) : (
                          <>
                            <Lock size={13} />
                            <span>Débloquer · {formatTemplatePriceShort(priceCredits)}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Permanent Unlock Confirmation Modal */}
      <AnimatePresence>
        {unlockTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !unlocking && setUnlockTarget(null)}
            className="fixed inset-0 z-[60] bg-[#0B1F33]/65 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="unlock-modal-title"
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#DCE7F0] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2
                    id="unlock-modal-title"
                    className="text-base font-bold text-[#0B1F33]"
                  >
                    Débloquer « {unlockTarget.name} »
                  </h2>
                  <p className="text-xs text-[#5B7083] leading-relaxed">
                    Ce paiement unique débloque définitivement ce modèle pour votre compte.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={unlocking}
                  onClick={() => setUnlockTarget(null)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-lg text-[#5B7083] hover:text-[#0B1F33] hover:bg-[#F4F8FC] cursor-pointer disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>

              <dl className="divide-y divide-[#EEF3F7] border border-[#DCE7F0] rounded-xl text-xs">
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <dt className="text-[#5B7083]">Prix unique</dt>
                  <dd className="font-mono font-bold text-[#0B1F33] tabular-nums">
                    {formatTemplatePriceShort(unlockTargetPrice)} = {unlockTargetPrice} crédits
                  </dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <dt className="text-[#5B7083]">Votre solde actuel</dt>
                  <dd className="font-mono font-semibold text-[#0B1F33] tabular-nums">
                    {(creditsBalance * CREDIT_VALUE_XOF).toLocaleString('fr-FR')} FCFA ({creditsBalance} cr)
                  </dd>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <dt className="text-[#5B7083]">Solde après déblocage</dt>
                  <dd
                    className={`font-mono font-semibold tabular-nums ${
                      unlockTargetInsufficient ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                    }`}
                  >
                    {unlockTargetInsufficient
                      ? 'Solde insuffisant'
                      : `${((creditsBalance - unlockTargetPrice) * CREDIT_VALUE_XOF).toLocaleString('fr-FR')} FCFA (${creditsBalance - unlockTargetPrice} cr)`}
                  </dd>
                </div>
              </dl>

              {unlockTargetInsufficient && (
                <div className="rounded-xl border border-[#DCE7F0] bg-[#F4F8FC] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0B1F33]">
                      Recharger via FedaPay (Mobile Money / Carte)
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#B91C1C] tabular-nums">
                      Manque {unlockMissingCredits} cr ({(unlockMissingCredits * CREDIT_VALUE_XOF).toLocaleString('fr-FR')} F)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {CREDIT_PACKS.map((pack) => {
                      const isSelected = activePack?.id === pack.id;
                      const isRecommended = recommendedPack?.id === pack.id;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          disabled={startingFedapay}
                          onClick={() => setSelectedPackId(pack.id)}
                          className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                            isSelected
                              ? 'border-[#0057B8] bg-white ring-1 ring-[#0057B8]/30'
                              : 'border-[#DCE7F0] bg-white/75 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-bold text-[#0B1F33] tabular-nums">
                              {pack.price.toLocaleString('fr-FR')} F
                            </span>
                            {isRecommended && (
                              <span className="text-[9px] font-bold text-[#0057B8]">
                                Idéal
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[10px] text-[#5B7083] tabular-nums">
                            {pack.credits} cr.
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#5B7083] leading-relaxed">
                    Après validation sur FedaPay, ce modèle sera débloqué et ouvert automatiquement dans votre Studio CV.
                  </p>
                </div>
              )}

              {unlockError && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
                  {unlockError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {unlockTargetInsufficient && (
                  <button
                    type="button"
                    disabled={startingFedapay}
                    onClick={() => {
                      setUnlockTarget(null);
                      setModalTemplate(null);
                      setDashboardTab('credits');
                      setRoute('workspace');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="mr-auto text-[11px] font-semibold text-[#5B7083] hover:text-[#0057B8] hover:underline cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <Coins size={12} />
                    <span>Voir mon portefeuille</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={unlocking || startingFedapay}
                  onClick={() => setUnlockTarget(null)}
                  className="h-9 px-4 rounded-xl border border-[#DCE7F0] bg-white hover:bg-[#F4F8FC] text-xs font-semibold text-[#0B1F33] cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>

                {unlockTargetInsufficient ? (
                  <button
                    type="button"
                    disabled={startingFedapay || !activePack}
                    onClick={() => void handlePayWithFedapay()}
                    className="h-9 px-4 rounded-xl bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {startingFedapay ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Smartphone size={14} />
                    )}
                    <span>
                      {startingFedapay
                        ? 'Redirection...'
                        : `Payer ${activePack.price.toLocaleString('fr-FR')} FCFA via FedaPay`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={unlocking}
                    onClick={() => void handleConfirmUnlock()}
                    className="h-9 px-4 rounded-xl bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Lock size={13} />
                    <span>{unlocking ? 'Déblocage...' : 'Confirmer et débloquer'}</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
