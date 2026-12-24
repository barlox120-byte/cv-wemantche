import React, { useEffect, useMemo } from 'react';
import { Check, Crown, Globe, LayoutGrid, Sparkles, X } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CREDIT_VALUE_XOF } from '../../utils/adminCredits';
import { getEffectiveTemplatePriceCredits } from '../../utils/templatePricing';
import { buildPurchaseGateConfig } from '../../utils/accessGates';

export function PurchaseGateModal() {
  const {
    user,
    purchaseGateTarget,
    closePurchaseGate,
    setRoute,
    openDashboardTab,
    subscriptionPlans,
    templatePrices,
    unlockedTemplateIds,
    hasActiveAiSubscription,
    hasActiveOnlineCvSubscription,
    hasAnyPaidAccess,
  } = useWemantche();

  const minUnitPriceXof = useMemo(() => {
    const prices = CV_TEMPLATES.map(
      (tpl) => getEffectiveTemplatePriceCredits(tpl.id, templatePrices) * CREDIT_VALUE_XOF
    );
    return prices.length > 0 ? Math.min(...prices) : 1000;
  }, [templatePrices]);

  useEffect(() => {
    if (!purchaseGateTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePurchaseGate();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [purchaseGateTarget, closePurchaseGate]);

  if (!purchaseGateTarget) return null;

  const config = buildPurchaseGateConfig(
    purchaseGateTarget,
    subscriptionPlans,
    {
      isAdmin: user?.role === 'administrateur',
      hasActiveAiSubscription,
      hasActiveOnlineCvSubscription,
      hasAnyPaidAccess,
      unlockedTemplateCount: unlockedTemplateIds.length,
    },
    minUnitPriceXof
  );

  const handleOfferAction = (action: 'templates' | 'credits', offerId?: string) => {
    closePurchaseGate();
    if (action === 'templates') {
      setRoute('templates');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (typeof window !== 'undefined' && offerId && offerId !== 'unit') {
      try {
        window.sessionStorage.setItem('wemantche_focus_plan', offerId);
      } catch {
        // Ignore storage errors
      }
    }
    openDashboardTab('credits');
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#050A38]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-gate-title"
      onClick={closePurchaseGate}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-2xl border border-[#DCE7F0] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[#E6EEF5] flex items-start justify-between gap-4 bg-[#F8FAFF]">
          <div className="space-y-1.5 min-w-0">
            <h2
              id="purchase-gate-title"
              className="text-lg font-bold text-[#050A38] tracking-tight"
            >
              {config.title}
            </h2>
            <p className="text-xs sm:text-[13px] text-[#64748B] leading-relaxed">
              {config.subtitle}
            </p>
            {config.contextNote && (
              <p className="text-[11.5px] font-medium text-[#0B56A4] bg-[#E7F0FF] border border-[#0B56A4]/15 rounded-lg px-3 py-1.5">
                {config.contextNote}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={closePurchaseGate}
            aria-label="Fermer"
            className="w-8 h-8 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#64748B] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
          {config.offers.map((offer) => {
            const OfferIcon =
              offer.id === 'unit'
                ? LayoutGrid
                : offer.id === 'online_cv_monthly'
                  ? Globe
                  : offer.highlighted
                    ? Crown
                    : Sparkles;

            if (offer.highlighted) {
              return (
                <div
                  key={offer.id}
                  className="rounded-xl border border-[#082A73] bg-gradient-to-b from-[#0B56A4] to-[#082A73] text-white p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                        <OfferIcon size={15} />
                        <span>{offer.title}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-white/85">
                        {offer.badge}
                      </span>
                    </div>

                    <div>
                      <div className="text-2xl font-extrabold font-mono tabular-nums">
                        {offer.priceLabel}
                      </div>
                      <div className="text-[11px] text-white/80">{offer.subLabel}</div>
                    </div>

                    <ul className="space-y-2 text-xs text-white/90">
                      {offer.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check size={14} className="text-white shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOfferAction(offer.action, offer.id)}
                    className="w-full h-10 rounded-xl bg-white hover:bg-[#F4F8FF] text-[#0B56A4] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <OfferIcon size={14} />
                    <span>{offer.ctaLabel}</span>
                  </button>
                </div>
              );
            }

            return (
              <div
                key={offer.id}
                className="rounded-xl border border-[#DCE7F0] bg-[#F8FAFF] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#050A38]">
                      <OfferIcon size={15} className="text-[#0B56A4]" />
                      <span>{offer.title}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#0B56A4]">
                      {offer.badge}
                    </span>
                  </div>

                  <div>
                    <div className="text-2xl font-extrabold text-[#050A38] font-mono tabular-nums">
                      {offer.priceLabel}
                    </div>
                    <div className="text-[11px] text-[#64748B]">{offer.subLabel}</div>
                  </div>

                  <ul className="space-y-2 text-xs text-[#334155]">
                    {offer.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check size={14} className="text-[#0B56A4] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleOfferAction(offer.action, offer.id)}
                  className="w-full h-10 rounded-xl bg-white hover:bg-[#EFF6FF] border border-[#0B56A4]/35 text-[#0B56A4] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <OfferIcon size={14} />
                  <span>{offer.ctaLabel}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
