import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, Check, ChevronLeft, ChevronRight, LayoutGrid, Lock } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  MotionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import { CVRenderer } from '../renderers/CVRenderer';
import { BlurText } from '../bits/BlurText';
import { SpotlightCard } from '../bits/SpotlightCard';
import { TiltedA4Stage } from '../bits/TiltedA4Stage';
import {
  formatTemplatePriceShort,
  getEffectiveTemplatePriceCredits,
  isTemplateUnlockedForUser,
} from '../../utils/templatePricing';

const PREVIEW_ACCENTS = [
  { label: 'Cobalt', hex: '#0057B8' },
  { label: 'Or Solaire', hex: '#F7C600' },
  { label: 'Or Bronze', hex: '#C9924A' },
  { label: 'Bordeaux Or', hex: '#D4A73A' },
  { label: 'Terracotta', hex: '#C84B24' },
  { label: 'Cyan Électrique', hex: '#00A8E8' },
  { label: 'Bleu Royal', hex: '#0B3C74' },
  { label: 'Bleu Marine', hex: '#1D3557' },
  { label: 'Ambre', hex: '#FBB03B' },
  { label: 'Framboise', hex: '#E61E50' },
  { label: 'Anthracite', hex: '#333333' },
  { label: 'Vert Lime', hex: '#CEE021' },
];

interface LiveA4PreviewSectionProps {
  selectedTemplateId: string;
  onSelectTemplateId: (id: string) => void;
  selectedAccent: string | null;
  onSelectAccent: (hex: string | null) => void;
  handoffProgress?: MotionValue<number>;
  onSendToDossier?: () => void;
}

export function LiveA4PreviewSection({
  selectedTemplateId,
  onSelectTemplateId,
  selectedAccent,
  onSelectAccent,
  handoffProgress,
  onSendToDossier,
}: LiveA4PreviewSectionProps) {
  const {
    user,
    openStudioTab,
    activeCv,
    setActiveCv,
    setRoute,
    notify,
    templatePrices,
    unlockedTemplateIds,
    hasActivePass,
    subscriptionEntitlements,
  } = useWemantche();
  const isAdmin = user?.role === 'administrateur';
  const shouldReduceMotion = useReducedMotion();
  const fallbackProgress = useMotionValue(0);
  const rawProgress = handoffProgress || fallbackProgress;
  const progressSource = useSpring(rawProgress, {
    stiffness: 165,
    damping: 26,
    mass: 0.55,
  });
  const [previewPageCount, setPreviewPageCount] = useState(1);
  const [previewPageIndex, setPreviewPageIndex] = useState(0);

  useEffect(() => {
    setPreviewPageIndex(0);
  }, [selectedTemplateId]);

  useEffect(() => {
    if (previewPageIndex >= previewPageCount) {
      setPreviewPageIndex(Math.max(0, previewPageCount - 1));
    }
  }, [previewPageCount, previewPageIndex]);

  // Smooth full-scale descent guiding the live A4 sheet cleanly into the open 3D folder pocket below
  const exitX = useTransform(
    progressSource,
    [0.20, 0.34, 0.44, 0.52],
    ['0vw', '1.5vw', '2vw', '0vw'],
  );
  const exitY = useTransform(
    progressSource,
    [0.20, 0.34, 0.44, 0.52],
    [0, 90, 210, 320],
  );
  const exitRotateZ = useTransform(
    progressSource,
    [0.20, 0.34, 0.44, 0.52],
    [0, 1.8, 0.8, -1],
  );
  const exitRotateY = useTransform(
    progressSource,
    [0.20, 0.34, 0.44, 0.52],
    [0, -4, -4, 1.5],
  );
  const exitScale = useTransform(
    progressSource,
    [0.20, 0.34, 0.44, 0.52],
    [1, 0.99, 0.98, 0.96],
  );
  const exitOpacity = useTransform(
    progressSource,
    [0.20, 0.38, 0.49],
    [1, 0.65, 0],
  );

  const previewAccent = selectedAccent;
  const currentPreviewTpl =
    CV_TEMPLATES.find((t) => t.id === selectedTemplateId) || DEFAULT_CV_TEMPLATE;

  const previewPriceCredits = getEffectiveTemplatePriceCredits(currentPreviewTpl.id, templatePrices);
  const isPreviewUnlocked = isTemplateUnlockedForUser({
    templateId: currentPreviewTpl.id,
    priceCredits: previewPriceCredits,
    unlockedIds: unlockedTemplateIds,
    isAdmin,
    hasActivePass,
    passIncludedTemplateIds: subscriptionEntitlements.passIncludedTemplateIds,
  });

  const handleOpenPreviewedInStudio = () => {
    setActiveCv((prev) => ({
      ...prev,
      templateId: currentPreviewTpl.id,
      accentOverride: previewAccent || undefined,
    }));
    if (isPreviewUnlocked) {
      notify(`Modèle « ${currentPreviewTpl.name} » chargé dans le studio.`, 'success');
    } else {
      notify(
        `Aperçu « ${currentPreviewTpl.name} » chargé. Export PDF dès ${formatTemplatePriceShort(previewPriceCredits)} ou avec un Pass.`,
        'info'
      );
    }
    openStudioTab('editor');
  };

  return (
    <section className="relative z-20 py-16 lg:py-24 bg-white border-b border-[#DCE7F0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Right Column (Desktop): Live Studio Controls & 20 Templates */}
        <div className="lg:col-span-5 order-1 lg:order-2 space-y-5">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0057B8]">
              Moteur A4 en direct · {CV_TEMPLATES.length} modèles
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F33] leading-[1.15] tracking-tight text-balance">
              <BlurText text={`Testez les ${CV_TEMPLATES.length} modèles`} />{' '}
              <span className="bg-gradient-to-r from-[#0057B8] to-[#6C4CE6] bg-clip-text text-transparent">
                en format A4 réel.
              </span>
            </h2>
            <p className="text-sm text-[#5B7083] leading-relaxed">
              Changez de mise en page ou ajustez la couleur d&apos;accent en direct : chaque modèle reproduit fidèlement sa structure et son fond d&apos;origine.
            </p>
          </div>

          {/* 20-Template Interactive Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0B1F33]">Modèle sélectionné</span>
              <button
                type="button"
                onClick={() => {
                  setRoute('templates');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#0057B8] hover:underline cursor-pointer"
              >
                <LayoutGrid size={12} />
                <span>Galerie complète ({CV_TEMPLATES.length})</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[268px] overflow-y-auto pr-1">
              {CV_TEMPLATES.map((tpl) => {
                const isSelected = tpl.id === currentPreviewTpl.id;
                const priceCredits = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
                const unlocked = isTemplateUnlockedForUser({
                  templateId: tpl.id,
                  priceCredits,
                  unlockedIds: unlockedTemplateIds,
                  isAdmin,
                  hasActivePass,
                  passIncludedTemplateIds: subscriptionEntitlements.passIncludedTemplateIds,
                });
                return (
                  <SpotlightCard
                    key={tpl.id}
                    onClick={() => onSelectTemplateId(tpl.id)}
                    spotlightColor={`${tpl.color.hex}22`}
                    className={`rounded-xl border p-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#F4F8FC] border-[#0057B8] shadow-[0_6px_18px_rgba(0,87,184,0.10)]'
                        : 'bg-white border-[#DCE7F0] hover:border-[#0057B8]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: tpl.color.hex }}
                        />
                        <span className="text-[11px] font-bold text-[#0B1F33] truncate">
                          {tpl.name}
                        </span>
                      </div>
                      {isSelected ? (
                        <Check size={12} className="text-[#0057B8] shrink-0" />
                      ) : !unlocked ? (
                        <Lock size={11} className="text-[#5B7083] shrink-0" />
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-[9.5px] text-[#5B7083]">
                      <span className="truncate">{tpl.style}</span>
                      {priceCredits > 0 && !unlocked && (
                        <span className="font-mono font-semibold text-[#0B1F33] shrink-0 tabular-nums">
                          {formatTemplatePriceShort(priceCredits).replace(' FCFA', 'F')}
                        </span>
                      )}
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          </div>

          {/* Live Accent Color Switcher */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0B1F33]">Couleur d&apos;accent</span>
              <span className="text-[#5B7083]">
                {previewAccent
                  ? PREVIEW_ACCENTS.find((a) => a.hex === previewAccent)?.label || 'Personnalisée'
                  : `Origine (${currentPreviewTpl.color.name})`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectAccent(null)}
                className={`px-3 h-8 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8] ${
                  previewAccent === null
                    ? 'bg-[#0B1F33] text-white border-[#0B1F33]'
                    : 'bg-white text-[#5B7083] border-[#DCE7F0] hover:text-[#0B1F33] hover:bg-[#F4F8FC]'
                }`}
              >
                Origine
              </button>
              {PREVIEW_ACCENTS.map((sw) => {
                const isSelected = previewAccent === sw.hex;
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() => onSelectAccent(sw.hex)}
                    aria-label={`Appliquer la couleur ${sw.label}`}
                    aria-pressed={isSelected}
                    title={sw.label}
                    className={`relative w-8 h-8 rounded-lg flex items-center justify-center border transition-transform duration-150 cursor-pointer hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8] ${
                      isSelected
                        ? 'border-[#0B1F33] ring-2 ring-[#0057B8]/30 scale-105'
                        : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  >
                    {isSelected && <Check size={13} className="text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary & Secondary Actions */}
          <div className="pt-1 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleOpenPreviewedInStudio}
              className="px-5 py-3 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0B1F33] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-[0_10px_24px_rgba(0,87,184,0.22)] hover:-translate-y-0.5 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
            >
              {isPreviewUnlocked ? (
                <>
                  <span>Personnaliser « {currentPreviewTpl.name} »</span>
                  <ArrowRight size={15} />
                </>
              ) : (
                <>
                  <Lock size={14} />
                  <span>
                    Débloquer « {currentPreviewTpl.name} » · {formatTemplatePriceShort(previewPriceCredits)}
                  </span>
                </>
              )}
            </button>
            {onSendToDossier && (
              <button
                type="button"
                onClick={onSendToDossier}
                className="px-4 py-3 bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#063B73] border border-[#DCE7F0] text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
              >
                <span>Chemise 3D</span>
                <ArrowDown size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Left Column (Desktop): Full A4 CV Directly on the Page — sweeps right, down, and into 3D folder */}
        <div className="lg:col-span-7 order-2 lg:order-1 flex justify-center relative z-30">
          <motion.div
            style={
              shouldReduceMotion
                ? undefined
                : {
                    x: exitX,
                    y: exitY,
                    rotateZ: exitRotateZ,
                    rotateY: exitRotateY,
                    scale: exitScale,
                    opacity: exitOpacity,
                    transformPerspective: 1200,
                  }
            }
            className="w-full flex justify-center"
          >
            <TiltedA4Stage enabled className="w-full flex justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${currentPreviewTpl.id}-${previewAccent || 'default'}`}
                  initial={{ opacity: 0, y: 8, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.985 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full max-w-[540px] rounded-xl overflow-hidden bg-white border border-[#DCE7F0] shadow-[0_24px_60px_rgba(11,31,51,0.14)]"
                >
                  <CVRenderer
                    doc={{
                      ...INITIAL_CV_DOCUMENT,
                      ...activeCv,
                      templateId: currentPreviewTpl.id,
                      accentOverride: previewAccent || undefined,
                    }}
                    templateOverride={currentPreviewTpl}
                    pageIndex={previewPageIndex}
                    onPageCountChange={setPreviewPageCount}
                    className="!border-0 !shadow-none"
                  />
                  {previewPageCount > 1 && (
                    <div className="px-3 py-1.5 bg-[#F4F8FC] border-t border-[#DCE7F0] flex items-center justify-between text-[11px] font-mono tabular-nums text-[#0B1F33]">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPageIndex((p) => Math.max(0, p - 1))
                        }
                        disabled={previewPageIndex <= 0}
                        aria-label="Page précédente"
                        className="p-1 rounded-md hover:bg-white disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span>
                        Page {previewPageIndex + 1} / {previewPageCount}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPageIndex((p) =>
                            Math.min(previewPageCount - 1, p + 1)
                          )
                        }
                        disabled={previewPageIndex >= previewPageCount - 1}
                        aria-label="Page suivante"
                        className="p-1 rounded-md hover:bg-white disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </TiltedA4Stage>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
