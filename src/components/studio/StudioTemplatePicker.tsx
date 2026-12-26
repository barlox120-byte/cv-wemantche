import React, { useState } from 'react';
import { Check, Lock, Palette, RotateCcw } from 'lucide-react';
import { CVDocument, CVTemplate } from '../../types/wemantche';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CV_SECTION_META } from '../../data/defaultData';
import { useWemantche } from '../../context/WemantcheContext';
import {
  formatTemplatePriceCredits,
  getEffectiveTemplatePriceCredits,
  isTemplateUnlockedForUser,
} from '../../utils/templatePricing';
import { UnlockTemplateModal } from '../modals/UnlockTemplateModal';
import {
  MAX_DISTINCT_TEMPLATES,
  MAX_DOWNLOADS_PER_TEMPLATE,
  MAX_TOTAL_CV_DOWNLOADS,
} from '../../utils/cvDownloadQuotas';

interface StudioTemplatePickerProps {
  activeCv: CVDocument;
  setActiveCv: (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => void;
  notify: (text: string, kind?: 'info' | 'success' | 'error') => void;
}

const ACCENT_PRESETS = [
  { label: 'Or Solaire', hex: '#F7C600' },
  { label: 'Or Bronze', hex: '#C9924A' },
  { label: 'Or Bordeaux', hex: '#D4A73A' },
  { label: 'Expresso', hex: '#3E2A1E' },
  { label: 'Bleu Direction', hex: '#12395B' },
  { label: 'Terracotta', hex: '#C84B24' },
  { label: 'Cyan Électrique', hex: '#00A8E8' },
  { label: 'Bleu Royal', hex: '#0B3C74' },
  { label: 'Bleu Marine', hex: '#1D3557' },
  { label: 'Bleu Nuit', hex: '#162447' },
  { label: 'Ambre Doré', hex: '#FBB03B' },
  { label: 'Framboise', hex: '#E61E50' },
  { label: 'Anthracite', hex: '#333333' },
  { label: 'Bleu Cobalt', hex: '#1B49DF' },
  { label: 'Vert Lime', hex: '#CEE021' },
  { label: 'Pervenche', hex: '#9EAFF9' },
  { label: 'Miel Doré', hex: '#D98218' },
  { label: 'Cobalt', hex: '#0057B8' },
];

export function StudioTemplatePicker({
  activeCv,
  setActiveCv,
  notify,
}: StudioTemplatePickerProps) {
  const {
    user,
    cvList,
    templatePrices,
    unlockedTemplateIds,
    hasActivePass,
    subscriptionEntitlements,
    getTemplateDownloadInfo,
  } = useWemantche();
  const isAdmin = user?.role === 'administrateur';
  const [unlockTarget, setUnlockTarget] = useState<CVTemplate | null>(null);
  const currentTemplate: CVTemplate =
    CV_TEMPLATES.find((t) => t.id === activeCv.templateId) || CV_TEMPLATES[0];

  const handleSelectTemplate = (tpl: CVTemplate) => {
    const priceCredits = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
    const unlocked = isTemplateUnlockedForUser({
      templateId: tpl.id,
      priceCredits,
      unlockedIds: unlockedTemplateIds,
      isAdmin,
      hasActivePass,
      passIncludedTemplateIds: subscriptionEntitlements.passIncludedTemplateIds,
    });
    if (unlocked) {
      const quota = getTemplateDownloadInfo(tpl.id);
      if (!isAdmin && !quota.ok) {
        if (quota.reason === 'total_limit') {
          notify(
            `Limite globale atteinte (${MAX_TOTAL_CV_DOWNLOADS}/${MAX_TOTAL_CV_DOWNLOADS} téléchargements utilisés).`,
            'error'
          );
          return;
        }
        if (quota.reason === 'template_limit') {
          notify(
            `Limite atteinte pour « ${tpl.name} » (${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE} téléchargements utilisés). Choisissez un autre modèle.`,
            'error'
          );
          return;
        }
        if (quota.reason === 'model_limit') {
          notify(
            `Limite de ${MAX_DISTINCT_TEMPLATES} modèles différents atteinte. Utilisez vos modèles déjà entamés.`,
            'error'
          );
          return;
        }
      }
      if (!isAdmin && tpl.id !== activeCv.templateId) {
        const otherUses = cvList.filter(
          (doc) => doc.id !== activeCv.id && doc.templateId === tpl.id
        ).length;
        if (otherUses >= MAX_DOWNLOADS_PER_TEMPLATE) {
          notify(
            `Ce modèle est déjà utilisé sur ${MAX_DOWNLOADS_PER_TEMPLATE} CV (maximum autorisé par modèle).`,
            'error'
          );
          return;
        }
      }
      setActiveCv((prev) => ({
        ...prev,
        templateId: tpl.id,
      }));
      notify(`Modèle « ${tpl.name} » appliqué à votre CV.`, 'success');
    } else {
      setUnlockTarget(tpl);
    }
  };

  const handleSelectAccent = (hex: string | undefined) => {
    setActiveCv((prev) => ({
      ...prev,
      accentOverride: hex,
    }));
    if (hex) {
      notify('Couleur d’accent personnalisée appliquée.', 'info');
    } else {
      notify('Couleur fidèle d’origine restaurée.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Accent Color Customizer */}
      <div className="p-4 rounded-2xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F33]">
            <Palette size={15} className="text-[#0057B8]" />
            <span>Couleur d&apos;accent du modèle</span>
          </div>

          {activeCv.accentOverride && (
            <button
              type="button"
              onClick={() => handleSelectAccent(undefined)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Couleur d&apos;origine ({currentTemplate.color.name})</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectAccent(undefined)}
            className={`px-3 h-8 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              !activeCv.accentOverride
                ? 'bg-[#0B1F33] text-white border-[#0B1F33]'
                : 'bg-white text-[#5B7083] border-[#DCE7F0] hover:text-[#0B1F33]'
            }`}
          >
            Origine
          </button>

          {ACCENT_PRESETS.map((sw) => {
            const isSelected = activeCv.accentOverride?.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.hex}
                type="button"
                onClick={() => handleSelectAccent(sw.hex)}
                title={sw.label}
                aria-label={`Appliquer la couleur ${sw.label}`}
                className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-transform cursor-pointer hover:scale-105 ${
                  isSelected
                    ? 'border-[#0B1F33] ring-2 ring-[#0057B8]/30 scale-105'
                    : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: sw.hex }}
              >
                {isSelected && <Check size={13} className="text-white drop-shadow-xs" />}
              </button>
            );
          })}

          <label
            title="Choisir une couleur libre"
            className="w-8 h-8 rounded-lg border border-[#DCE7F0] bg-white flex items-center justify-center cursor-pointer overflow-hidden relative"
          >
            <input
              type="color"
              aria-label="Couleur personnalisée"
              value={activeCv.accentOverride || currentTemplate.color.hex}
              onChange={(e) => handleSelectAccent(e.target.value)}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <span
              className="w-4 h-4 rounded-full border border-black/15"
              style={{ backgroundColor: activeCv.accentOverride || currentTemplate.color.hex }}
            />
          </label>
        </div>
      </div>

      {/* Template Selector Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#0B1F33]">
            Les {CV_TEMPLATES.length} modèles disponibles
          </span>
          <span className="text-[#5B7083] font-mono tabular-nums">
            Actif : {currentTemplate.name}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CV_TEMPLATES.map((tpl) => {
            const isSelected = activeCv.templateId === tpl.id;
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
            const priceLabel = unlockedTemplateIds.includes(tpl.id)
              ? 'Acquis'
              : unlockedByPass
                ? 'Inclus (Pass)'
                : isAdmin
                  ? 'Admin'
                  : formatTemplatePriceCredits(priceCredits);
            const quota = getTemplateDownloadInfo(tpl.id);
            const otherUses = cvList.filter(
              (doc) => doc.id !== activeCv.id && doc.templateId === tpl.id
            ).length;
            const isCvUsesBlocked =
              unlocked && !isAdmin && !isSelected && otherUses >= MAX_DOWNLOADS_PER_TEMPLATE;
            const isQuotaBlocked = unlocked && !isAdmin && !quota.ok;
            const isDisabled = !isSelected && (isQuotaBlocked || isCvUsesBlocked);
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={isDisabled}
                onClick={() => handleSelectTemplate(tpl)}
                className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 disabled:cursor-not-allowed ${
                  isSelected
                    ? 'border-[#0057B8] bg-[#EAF2F8]/55 shadow-[0_8px_20px_rgba(0,87,184,0.10)] cursor-pointer'
                    : isDisabled
                      ? 'border-[#DCE7F0] bg-[#F8FAFC] opacity-65'
                      : 'border-[#DCE7F0] bg-white hover:border-[#0057B8]/45 hover:bg-[#F4F8FC]/60 cursor-pointer'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 ring-1 ring-black/10"
                        style={{ backgroundColor: tpl.color.hex }}
                      />
                      <span className="text-xs sm:text-sm font-bold text-[#0B1F33] truncate">
                        {tpl.name}
                      </span>
                    </div>
                    {isSelected ? (
                      <span className="w-5 h-5 rounded-full bg-[#0057B8] text-white flex items-center justify-center shrink-0">
                        <Check size={12} />
                      </span>
                    ) : !unlocked || isDisabled ? (
                      <Lock size={14} className="text-[#5B7083] shrink-0" />
                    ) : null}
                  </div>

                  <div className="text-[11px] text-[#5B7083] font-mono tabular-nums">
                    {tpl.style} · {priceLabel}
                    {!isAdmin && unlocked ? ` · ${quota.templateRemaining}/${MAX_DOWNLOADS_PER_TEMPLATE} PDF` : ''}
                  </div>

                  <p className="text-xs text-[#5B7083] leading-relaxed">
                    {tpl.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Adaptive 13-Rubric Indicator */}
      <div className="p-4 rounded-xl bg-white border border-[#DCE7F0] space-y-2.5">
        <div className="text-xs font-bold text-[#0B1F33]">
          Affichage adaptatif des 13 rubriques
        </div>
        <p className="text-[11px] text-[#5B7083] leading-relaxed">
          « {currentTemplate.name} » prend en charge toutes les 13 rubriques du Studio. Seules les rubriques que vous remplissez (et qui ne sont pas masquées) s&apos;affichent sur votre CV A4.
        </p>
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {(Object.keys(CV_SECTION_META) as (keyof typeof CV_SECTION_META)[]).map((key) => {
            const isHidden = activeCv.hiddenSections.includes(key as never);
            const hasData =
              key === 'profile'
                ? Boolean(activeCv.personal.summary?.trim())
                : key === 'references'
                  ? Boolean(activeCv.references?.trim())
                  : Array.isArray(activeCv[key as keyof CVDocument]) &&
                    (activeCv[key as keyof CVDocument] as unknown[]).length > 0;
            const visible = hasData && !isHidden;

            return (
              <span
                key={key}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                  visible
                    ? 'bg-[#EAF2F8] border-[#0057B8]/30 text-[#0057B8]'
                    : 'bg-[#F4F8FC] border-[#DCE7F0] text-[#5B7083]/75'
                }`}
              >
                {CV_SECTION_META[key]?.short || key}
              </span>
            );
          })}
        </div>
      </div>

      <UnlockTemplateModal
        template={unlockTarget}
        onClose={() => setUnlockTarget(null)}
        onUnlocked={(templateId) => {
          setActiveCv((prev) => ({ ...prev, templateId }));
        }}
        onPreviewOnly={(tpl) => {
          const credits = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
          setActiveCv((prev) => ({ ...prev, templateId: tpl.id }));
          notify(
            `Aperçu « ${tpl.name} » appliqué. Export PDF débloqué dès achat (${formatTemplatePriceCredits(credits)}) ou avec un Pass actif.`,
            'info'
          );
        }}
      />
    </div>
  );
}
