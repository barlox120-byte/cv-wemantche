import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Coins, Crown, Eye, Loader2, Lock, Smartphone, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { CREDIT_PACKS } from '../../data/defaultData';
import type { CVTemplate } from '../../types/wemantche';
import {
  formatTemplatePriceCredits,
  getEffectiveTemplatePriceCredits,
  recommendCreditPackForShortfall,
} from '../../utils/templatePricing';

interface UnlockTemplateModalProps {
  template: CVTemplate | null;
  onClose: () => void;
  onUnlocked: (templateId: string) => void;
  onPreviewOnly?: (template: CVTemplate) => void;
  mode?: 'cv' | 'online-cv';
}

export function UnlockTemplateModal({
  template,
  onClose,
  onUnlocked,
  onPreviewOnly,
  mode = 'cv',
}: UnlockTemplateModalProps) {
  const {
    user,
    creditsBalance,
    templatePrices,
    unlockTemplate,
    startFedapayCheckout,
    setDashboardTab,
    setRoute,
    notify,
  } = useWemantche();

  const [unlocking, setUnlocking] = useState(false);
  const [startingFedapay, setStartingFedapay] = useState(false);
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setSelectedPackId('');
    setUnlocking(false);
    setStartingFedapay(false);
  }, [template?.id]);

  const priceCredits = template
    ? getEffectiveTemplatePriceCredits(template.id, templatePrices)
    : 0;
  const insufficient = template ? creditsBalance < priceCredits : false;
  const missingCredits = insufficient ? Math.max(1, priceCredits - creditsBalance) : 0;
  const recommendedPack = insufficient
    ? recommendCreditPackForShortfall(missingCredits, CREDIT_PACKS)
    : null;
  const activePack =
    CREDIT_PACKS.find((p) => p.id === selectedPackId) || recommendedPack || CREDIT_PACKS[0];

  const handleConfirmUnlock = async () => {
    if (!template) return;
    if (!user) {
      onClose();
      notify(
        `Connectez-vous pour débloquer « ${template.name} » (${formatTemplatePriceCredits(priceCredits)}).`,
        'info'
      );
      setRoute('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setUnlocking(true);
    setError('');
    const result = await unlockTemplate(template.id, template.name);
    setUnlocking(false);

    if (!result.ok) {
      setError(result.error || 'Impossible de débloquer ce modèle.');
      return;
    }

    notify(
      result.alreadyUnlocked
        ? `« ${template.name} » est déjà disponible dans votre compte.`
        : `« ${template.name} » débloqué définitivement !`,
      'success'
    );
    const unlockedId = template.id;
    onClose();
    onUnlocked(unlockedId);
  };

  const handlePayWithFedapay = async () => {
    if (!template || !activePack || startingFedapay) return;
    if (!user) {
      onClose();
      notify(
        `Connectez-vous pour recharger vos crédits et débloquer « ${template.name} ».`,
        'info'
      );
      setRoute('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setStartingFedapay(true);
    setError('');
    try {
      await startFedapayCheckout(activePack.id, {
        unlockTemplateId: template.id,
        unlockTemplateName: template.name,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’ouvrir la page de paiement FedaPay.'
      );
      setStartingFedapay(false);
    }
  };

  const goToCredits = () => {
    onClose();
    setDashboardTab('credits');
    setRoute('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const modalContent = (
    <AnimatePresence>
      {template && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !unlocking && !startingFedapay && onClose()}
          className="fixed inset-0 z-[140] bg-[#0B1F33]/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unlock-template-modal-title"
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#DCE7F0] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 ring-1 ring-black/10"
                    style={{ backgroundColor: template.color.hex }}
                  />
                  <h2
                    id="unlock-template-modal-title"
                    className="text-base font-bold text-[#0B1F33] truncate"
                  >
                    Acheter « {template.name} »
                  </h2>
                </div>
                <p className="text-xs text-[#5B7083] leading-relaxed">
                  {mode === 'online-cv'
                    ? 'Ce modèle de CV en ligne n’est pas encore débloqué. Payez en crédits pour l’acheter (utilisable 1 fois sur un CV en ligne) ou activez un Pass Portfolio.'
                    : 'Ce modèle n’est pas encore débloqué. Payez en crédits pour l’acheter définitivement (1 modèle de lettre inclus) ou activez un Pass.'}
                </p>
              </div>
              <button
                type="button"
                disabled={unlocking || startingFedapay}
                onClick={onClose}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-[#5B7083] hover:text-[#0B1F33] hover:bg-[#F4F8FC] cursor-pointer disabled:opacity-50 shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <dl className="divide-y divide-[#EEF3F7] border border-[#DCE7F0] rounded-xl text-xs">
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <dt className="text-[#5B7083]">Prix du modèle</dt>
                <dd className="font-mono font-bold text-[#0B1F33] tabular-nums">
                  {formatTemplatePriceCredits(priceCredits)}
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <dt className="text-[#5B7083]">Votre solde actuel</dt>
                <dd className="font-mono font-semibold text-[#0B1F33] tabular-nums">
                  {formatTemplatePriceCredits(creditsBalance) === 'Gratuit'
                    ? '0 crédit'
                    : formatTemplatePriceCredits(creditsBalance)}
                </dd>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <dt className="text-[#5B7083]">Solde après achat</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    insufficient ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                  }`}
                >
                  {insufficient
                    ? 'Solde insuffisant'
                    : creditsBalance - priceCredits === 0
                      ? '0 crédit'
                      : formatTemplatePriceCredits(creditsBalance - priceCredits)}
                </dd>
              </div>
            </dl>

            {insufficient && (
              <div className="rounded-xl border border-[#DCE7F0] bg-[#F4F8FC] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0B1F33]">
                    Recharger vos crédits (FedaPay)
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#B91C1C] tabular-nums">
                    Manque {formatTemplatePriceCredits(missingCredits)}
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
                            {pack.credits} cr.
                          </span>
                          {isRecommended && (
                            <span className="text-[9px] font-bold text-[#0057B8]">
                              Idéal
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-[#5B7083] tabular-nums">
                          {pack.price.toLocaleString('fr-FR')} F
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#5B7083] leading-relaxed">
                  {mode === 'online-cv'
                    ? `Après paiement, « ${template.name} » sera débloqué et prêt pour votre nouveau CV en ligne.`
                    : `Après paiement, « ${template.name} » sera débloqué et appliqué automatiquement à votre CV.`}
                </p>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
                {error}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-end gap-2">
                {onPreviewOnly && (
                  <button
                    type="button"
                    disabled={unlocking || startingFedapay}
                    onClick={() => {
                      const target = template;
                      onClose();
                      onPreviewOnly(target);
                    }}
                    className="mr-auto h-9 px-3 rounded-xl border border-[#DCE7F0] bg-white hover:bg-[#F4F8FC] text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Eye size={13} />
                    <span>Aperçu</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={unlocking || startingFedapay}
                  onClick={onClose}
                  className="h-9 px-4 rounded-xl border border-[#DCE7F0] bg-white hover:bg-[#F4F8FC] text-xs font-semibold text-[#0B1F33] cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>

                {insufficient ? (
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
                        : `Recharger ${activePack.credits} crédits`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={unlocking}
                    onClick={() => void handleConfirmUnlock()}
                    className="h-9 px-4 rounded-xl bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {unlocking ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Lock size={13} />
                    )}
                    <span>
                      {unlocking
                        ? 'Achat...'
                        : `Acheter · ${formatTemplatePriceCredits(priceCredits)}`}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EEF3F7] text-[11px]">
                <button
                  type="button"
                  disabled={unlocking || startingFedapay}
                  onClick={goToCredits}
                  className="font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Crown size={12} />
                  <span>
                    {mode === 'online-cv'
                      ? 'Voir les Pass Portfolio'
                      : 'Voir les Pass (5 ou 13 modèles inclus)'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={unlocking || startingFedapay}
                  onClick={goToCredits}
                  className="font-medium text-[#5B7083] hover:text-[#0B1F33] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Coins size={12} />
                  <span>Portefeuille</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
}
