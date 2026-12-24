import React from 'react';
import { Check, Crown, LayoutGrid, Sparkles, X } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';

export function PurchaseGateModal() {
  const {
    purchaseGateTarget,
    closePurchaseGate,
    setRoute,
    openDashboardTab,
  } = useWemantche();

  if (!purchaseGateTarget) return null;

  const isLetter = purchaseGateTarget === 'letter';

  const handleChooseTemplate = () => {
    closePurchaseGate();
    setRoute('templates');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleChoosePass = () => {
    closePurchaseGate();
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
          <div className="space-y-1 min-w-0">
            <h2
              id="purchase-gate-title"
              className="text-lg font-bold text-[#050A38] tracking-tight"
            >
              {isLetter
                ? 'Activez un accès pour créer votre lettre'
                : 'Activez un accès pour créer votre premier CV'}
            </h2>
            <p className="text-xs sm:text-[13px] text-[#64748B] leading-relaxed">
              {isLetter
                ? 'Achetez un modèle de CV (avec 1 modèle de lettre au choix inclus) ou activez un Pass (5 ou 13 modèles de CV + 12 en-têtes).'
                : 'Choisissez un modèle de CV à l’unité (avec 1 modèle de lettre au choix inclus) ou activez un Pass 30j / 90j (5 ou 13 modèles inclus).'}
            </p>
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
          {/* Option 1: Single CV Template + 1 Cover Letter model of choice */}
          <div className="rounded-xl border border-[#DCE7F0] bg-[#F8FAFF] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#050A38]">
                  <LayoutGrid size={15} className="text-[#0B56A4]" />
                  <span>Modèle à l’unité</span>
                </span>
                <span className="text-[11px] font-semibold text-[#0B56A4]">À vie</span>
              </div>

              <div>
                <div className="text-2xl font-extrabold text-[#050A38] font-mono tabular-nums">
                  1 000 FCFA
                </div>
                <div className="text-[11px] text-[#64748B]">
                  100 crédits · Paiement unique
                </div>
              </div>

              <ul className="space-y-2 text-xs text-[#334155]">
                <li className="flex items-start gap-2">
                  <Check size={14} className="text-[#0B56A4] shrink-0 mt-0.5" />
                  <span>1 modèle de CV A4 au choix</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={14} className="text-[#0B56A4] shrink-0 mt-0.5" />
                  <span className="font-semibold text-[#050A38]">
                    1 modèle de lettre (en-tête) au choix inclus
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={14} className="text-[#0B56A4] shrink-0 mt-0.5" />
                  <span>Téléchargement PDF illimité à vie</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={handleChooseTemplate}
              className="w-full h-10 rounded-xl bg-white hover:bg-[#EFF6FF] border border-[#0B56A4]/35 text-[#0B56A4] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <LayoutGrid size={14} />
              <span>Choisir mon modèle CV</span>
            </button>
          </div>

          {/* Option 2: Paid Pass (30j / 90j) */}
          <div className="rounded-xl border border-[#082A73] bg-gradient-to-b from-[#0B56A4] to-[#082A73] text-white p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                  <Crown size={15} />
                  <span>Pass 30j / 90j</span>
                </span>
                <span className="text-[11px] font-semibold text-white/85">Tout inclus</span>
              </div>

              <div>
                <div className="text-2xl font-extrabold font-mono tabular-nums">
                  dès 3 000 FCFA
                </div>
                <div className="text-[11px] text-white/80">
                  Paiement unique · Sans engagement
                </div>
              </div>

              <ul className="space-y-2 text-xs text-white/90">
                <li className="flex items-start gap-2">
                  <Check size={14} className="text-white shrink-0 mt-0.5" />
                  <span>5 modèles CV (Sprint 30j) ou 13 (Recherche 90j) + 12 en-têtes</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={14} className="text-white shrink-0 mt-0.5" />
                  <span>Export PDF illimité + tous les outils IA</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={14} className="text-white shrink-0 mt-0.5" />
                  <span>CV en ligne public inclus (Pass Recherche 90j)</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={handleChoosePass}
              className="w-full h-10 rounded-xl bg-white hover:bg-[#F4F8FF] text-[#0B56A4] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Sparkles size={14} />
              <span>Voir les Pass</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
