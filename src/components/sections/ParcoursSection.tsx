import React, { useState } from 'react';
import {
  ArrowRight,
  FileCheck2,
  Layers,
  LayoutTemplate,
  Target,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const PARCOURS_STEPS = [
  {
    step: 1,
    num: '01',
    tag: 'Structure',
    title: 'Format A4 structuré',
    description:
      'Composez ou importez votre CV existant dans une mise en page A4 professionnelle lisible par les recruteurs.',
    spec: '210 × 297 mm · A4',
    cta: 'Ouvrir',
    target: 'editor' as const,
    Icon: LayoutTemplate,
  },
  {
    step: 2,
    num: '02',
    tag: 'Contenu',
    title: '13 blocs modulables',
    description:
      'Complétez profil, expériences, formations, compétences ou projets et réordonnez librement chaque rubrique.',
    spec: 'Sauvegarde locale',
    cta: 'Éditer',
    target: 'editor' as const,
    Icon: Layers,
  },
  {
    step: 3,
    num: '03',
    tag: 'Ciblage',
    title: 'Analyse ATS ciblée',
    description:
      'Comparez votre CV à une offre réelle pour mesurer votre adéquation et repérer les mots-clés attendus.',
    spec: 'Mots-clés & score',
    cta: 'Analyser',
    target: 'ats' as const,
    Icon: Target,
  },
  {
    step: 4,
    num: '04',
    tag: 'Diffusion',
    title: 'Export PDF & entretien',
    description:
      'Imprimez un PDF A4 fidèle à l’aperçu et préparez vos réponses d’entretien directement dans le studio.',
    spec: '210 × 297 mm · A4',
    cta: 'Exporter',
    target: 'interview' as const,
    Icon: FileCheck2,
  },
];

export function ParcoursSection() {
  const { openStudioTab, activeCv } = useWemantche();
  const [activeStep, setActiveStep] = useState<number>(1);

  const filledBlocksCount = [
    Boolean(activeCv.personal.summary?.trim()),
    activeCv.experiences.length > 0,
    activeCv.education.length > 0,
    activeCv.skills.length > 0,
    activeCv.languages.length > 0,
    activeCv.certifications.length > 0,
    activeCv.projects.length > 0,
    activeCv.internships.length > 0,
    activeCv.volunteering.length > 0,
    activeCv.publications.length > 0,
    activeCv.achievements.length > 0,
    activeCv.interests.length > 0,
    Boolean(activeCv.references?.trim()),
  ].filter(Boolean).length;

  const handleStepAction = (
    target: (typeof PARCOURS_STEPS)[number]['target'],
  ) => {
    openStudioTab(target);
  };

  return (
    <section className="py-16 lg:py-24 bg-[#F4F8FC] border-b border-[#DCE7F0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10 lg:space-y-12">
        {/* Editorial Header Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0057B8]">
              Méthode en 4 étapes
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F33] leading-[1.15] tracking-tight text-balance">
              Votre Parcours CV, de la trame à l&apos;entretien
            </h2>
            <p className="text-sm sm:text-base text-[#5B7083] leading-relaxed">
              Passez de la saisie guidée ou de l&apos;import PDF/Word à l&apos;export PDF A4 sans ressaisie, puis ajustez votre candidature face aux offres visées.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openStudioTab('editor')}
            className="self-start md:self-auto px-5 py-2.5 bg-white hover:bg-[#0B1F33] text-[#0B1F33] hover:text-white border border-[#DCE7F0] hover:border-[#0B1F33] text-xs sm:text-sm font-semibold rounded-xl transition-colors duration-200 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
          >
            <span>Démarrer mon CV</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {/* Desktop Progression Rail */}
        <div className="space-y-5">
          <div
            aria-hidden="true"
            className="hidden lg:grid grid-cols-4 gap-5 items-center relative"
          >
            <div className="absolute top-1/2 left-[12.5%] right-[12.5%] h-px -translate-y-1/2 bg-[#DCE7F0]" />
            {PARCOURS_STEPS.map((step) => {
              const isHighlighted = activeStep === step.step;
              return (
                <div key={step.step} className="relative z-10 flex justify-center">
                  <span
                    className={`w-9 h-9 rounded-full font-mono text-xs font-bold tabular-nums flex items-center justify-center border transition-all duration-200 ${
                      isHighlighted
                        ? 'bg-[#0057B8] text-white border-[#0057B8] shadow-[0_6px_18px_rgba(0,87,184,0.22)]'
                        : 'bg-white text-[#0B1F33] border-[#DCE7F0]'
                    }`}
                  >
                    {step.num}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 4 Architectural Step Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {PARCOURS_STEPS.map((step, idx) => {
              const StepIcon = step.Icon;
              const isHighlighted = activeStep === step.step;

              return (
                <motion.article
                  key={step.step}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.28,
                    delay: idx * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  onMouseEnter={() => setActiveStep(step.step)}
                  onFocus={() => setActiveStep(step.step)}
                  onClick={() => handleStepAction(step.target)}
                  className={`group rounded-2xl bg-white border p-6 flex flex-col justify-between transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                    isHighlighted
                      ? 'border-[#0057B8]/45 shadow-[0_12px_30px_rgba(0,87,184,0.08)]'
                      : 'border-[#DCE7F0] hover:border-[#0057B8]/45 hover:shadow-[0_12px_30px_rgba(0,87,184,0.08)]'
                  }`}
                >
                  <div>
                    {/* Top Row: Clean Icon Container + Unboxed Step Metadata */}
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors duration-200 ${
                          isHighlighted
                            ? 'bg-[#0057B8] border-[#0057B8] text-white'
                            : 'bg-[#F4F8FC] border-[#DCE7F0] text-[#0057B8] group-hover:bg-[#0057B8] group-hover:border-[#0057B8] group-hover:text-white'
                        }`}
                      >
                        <StepIcon size={18} strokeWidth={2} />
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-[#5B7083]">
                        <span className="font-mono font-semibold tabular-nums text-[#0B1F33]">
                          {step.num}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{step.tag}</span>
                      </div>
                    </div>

                    {/* Step Title & Description */}
                    <div className="mt-5 space-y-2">
                      <h3 className="text-base font-bold text-[#0B1F33] leading-snug">
                        {step.title}
                      </h3>
                      <p className="text-[13px] text-[#5B7083] leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Concrete Spec + Single-Line Action */}
                  <div className="mt-6 pt-4 border-t border-[#DCE7F0]/80 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#5B7083] font-mono tabular-nums truncate">
                      {step.spec}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStepAction(step.target);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0057B8] group-hover:text-[#063B73] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                    >
                      <span>{step.cta}</span>
                      <ArrowRight
                        size={13}
                        className="transition-transform duration-150 group-hover:translate-x-0.5"
                      />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>

        {/* Quiet Live Readiness Footer Row */}
        <div className="pt-5 border-t border-[#DCE7F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#5B7083]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>
              Document actif :{' '}
              <strong className="font-semibold text-[#0B1F33]">
                {activeCv.docTitle}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#0B1F33]">
              {filledBlocksCount}/13 rubriques renseignées
            </span>
          </div>

          <button
            type="button"
            onClick={() => openStudioTab('editor')}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 font-semibold text-[#0057B8] hover:text-[#063B73] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
          >
            <span>Continuer dans le Studio CV</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </section>
  );
}
