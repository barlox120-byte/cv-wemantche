import React from 'react';
import { ArrowRight, Check, FileText } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import { ChemiseDossier3D } from '../three/ChemiseDossier3D';

interface DossierAdmissionSectionProps {
  selectedTemplateId: string;
  selectedAccent: string | null;
  insertionProgress: number;
  cvPresent?: boolean;
  sectionRef?: React.RefObject<HTMLElement | null>;
}

export function DossierAdmissionSection({
  selectedTemplateId,
  selectedAccent,
  insertionProgress,
  cvPresent = true,
  sectionRef,
}: DossierAdmissionSectionProps) {
  const { cvList, activeCv, selectCv, openDashboardTab } = useWemantche();

  const currentTemplate =
    CV_TEMPLATES.find((t) => t.id === selectedTemplateId) || DEFAULT_CV_TEMPLATE;
  const accentColor = selectedAccent || currentTemplate.vars.accent || '#0057B8';

  const previewDoc = {
    ...INITIAL_CV_DOCUMENT,
    ...activeCv,
    templateId: currentTemplate.id,
    accentOverride: selectedAccent || undefined,
  };

  return (
    <section
      ref={sectionRef}
      id="admission-dossier"
      className="relative z-10 py-14 lg:py-20 bg-[#F4F8FC] border-b border-[#DCE7F0]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left Column: 3D Portfolio Folder Directly on the Page */}
        <div className="lg:col-span-6">
          <div className="relative h-[460px] sm:h-[540px] w-full">
            <ChemiseDossier3D
              doc={previewDoc}
              template={currentTemplate}
              accentColor={accentColor}
              insertionProgress={insertionProgress}
              cvPresent={cvPresent}
            />
          </div>
        </div>

        {/* Right Column: Copywriting & Saved CVs */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0057B8]">
              Dossier de candidature
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F33] leading-[1.15] tracking-tight text-balance">
              Centralisez vos versions et{' '}
              <span className="bg-gradient-to-r from-[#0057B8] to-[#6C4CE6] bg-clip-text text-transparent">
                présentez un dossier irréprochable.
              </span>
            </h2>
            <p className="text-sm text-[#5B7083] leading-relaxed">
              Passez d&apos;un simple brouillon à une candidature aboutie. Choisissez la version et le modèle adaptés à l&apos;offre, contrôlez sa lisibilité ATS et rassemblez vos pièces prêtes à être transmises aux recruteurs.
            </p>
          </div>

          {/* Saved CVs List */}
          <div className="space-y-2">
            {cvList.slice(0, 3).map((cv) => {
              const isSelected = cv.id === activeCv.id;
              const tpl =
                CV_TEMPLATES.find((t) => t.id === cv.templateId) || DEFAULT_CV_TEMPLATE;
              return (
                <button
                  key={cv.id}
                  type="button"
                  onClick={() => selectCv(cv.id)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-all duration-150 flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8] ${
                    isSelected
                      ? 'bg-white border-[#0057B8] shadow-[0_8px_22px_rgba(0,87,184,0.08)]'
                      : 'bg-white/80 border-[#DCE7F0] hover:bg-white hover:border-[#0057B8]/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#0057B8] border-[#0057B8] text-white'
                          : 'bg-[#F4F8FC] border-[#DCE7F0] text-[#0057B8]'
                      }`}
                    >
                      <FileText size={16} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#0B1F33] truncate">
                        {cv.docTitle}
                      </div>
                      <div className="text-[11px] text-[#5B7083] flex items-center gap-1.5 font-mono tabular-nums truncate">
                        <span>{tpl.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cv.experiences.length} exp.</span>
                        <span aria-hidden="true">·</span>
                        <span>{cv.skills.length} comp.</span>
                      </div>
                    </div>
                  </div>

                  {isSelected && (
                    <Check size={15} className="text-[#0057B8] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Primary Action */}
          <div className="pt-1 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openDashboardTab('applications')}
              className="px-5 py-3 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0B1F33] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-[0_10px_24px_rgba(0,87,184,0.22)] hover:-translate-y-0.5 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
            >
              <span>Suivre mes candidatures</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
