import React, { Suspense, lazy, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  Layers,
  LayoutTemplate,
  Rocket,
  Target,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import type { Card3DVariant } from '../three/Card3DShape';
import { SilentErrorBoundary, lazyWithRetry } from '../SilentErrorBoundary';

const Card3DShape = lazyWithRetry(() =>
  import('../three/Card3DShape').then((m) => ({ default: m.Card3DShape }))
);
const FormatComparisonSection = lazyWithRetry(() =>
  import('../sections/FormatComparisonSection').then((m) => ({
    default: m.FormatComparisonSection,
  }))
);
const LiveA4PreviewSection = lazyWithRetry(() =>
  import('../sections/LiveA4PreviewSection').then((m) => ({
    default: m.LiveA4PreviewSection,
  }))
);
const DossierAdmissionSection = lazyWithRetry(() =>
  import('../sections/DossierAdmissionSection').then((m) => ({
    default: m.DossierAdmissionSection,
  }))
);

const WORKFLOW_STEPS = [
  {
    step: 1,
    title: 'Format A4 structuré',
    description:
      'Rédigez directement votre CV ou importez votre ancien document PDF/Word dans une mise en page A4 nette.',
    target: 'editor' as const,
    Icon: LayoutTemplate,
    iconColor: 'text-[#0057B8]',
    nodeBg: 'bg-[#0057B8]',
    medallionBg: 'bg-[#EAF2F8] border-[#DCE7F0]',
    phaseColor: 'text-[#0057B8]',
  },
  {
    step: 2,
    title: '13 blocs modulables',
    description:
      'Complétez profil, expériences, formations, compétences ou projets et réordonnez chaque rubrique.',
    target: 'editor' as const,
    Icon: Layers,
    iconColor: 'text-[#00B8D9]',
    nodeBg: 'bg-[#00B8D9]',
    medallionBg: 'bg-[#EAF2F8] border-[#DCE7F0]',
    phaseColor: 'text-[#0057B8]',
  },
  {
    step: 3,
    title: 'Analyse ATS ciblée',
    description:
      'Comparez votre CV à une offre réelle et identifiez immédiatement les mots-clés attendus.',
    target: 'ats' as const,
    Icon: Target,
    iconColor: 'text-[#6C4CE6]',
    nodeBg: 'bg-[#6C4CE6]',
    medallionBg: 'bg-[#F4F8FC] border-[#DCE7F0]',
    phaseColor: 'text-[#6C4CE6]',
  },
  {
    step: 4,
    title: 'Export PDF & entretien',
    description:
      'Imprimez un PDF A4 fidèle à l’aperçu et préparez vos réponses d’entretien avec le studio.',
    target: 'interview' as const,
    Icon: FileCheck2,
    iconColor: 'text-white',
    nodeBg: 'bg-gradient-to-r from-[#0057B8] to-[#063B73]',
    medallionBg: 'bg-[#063B73] border-white/40',
    phaseColor: 'text-white/90',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Puis-je importer mon ancien CV PDF ou Word sans tout retaper ?',
    answer:
      'Oui. Nos 3 agents IA extraient le texte de votre fichier PDF ou Word, rangent chaque information fidèlement dans les 13 rubriques et ouvrent votre nouveau CV directement dans l’aperçu A4.',
  },
  {
    question: 'Où sont enregistrés mes CV et mes informations personnelles ?',
    answer:
      'Vos documents CV sont sauvegardés localement dans votre navigateur. Vous gardez le contrôle total pour consulter, dupliquer ou supprimer vos données depuis « Mon espace ».',
  },
  {
    question: 'Le format A4 est-il compatible avec les logiciels de recrutement (ATS) ?',
    answer:
      'Oui. Chaque CV suit une hiérarchie structurée au format A4, et l’analyseur ATS intégré permet de comparer votre CV à une offre précise pour repérer les mots-clés manquants.',
  },
  {
    question: 'Comment fonctionne l’export en PDF A4 ?',
    answer:
      'Le studio dispose d’une feuille d’impression A4 dédiée qui masque l’interface d’édition au moment de l’export afin d’obtenir un PDF net et fidèle à l’aperçu.',
  },
  {
    question: 'Puis-je rédiger une lettre de motivation assortie à mon CV ?',
    answer:
      'Oui. Le Studio Lettre de motivation reprend automatiquement vos coordonnées et votre style de CV, propose 4 mises en page A4 et permet de rédiger par structure type ou par IA avant export PDF.',
  },
  {
    question: 'Comment fonctionnent les crédits d’assistance IA ?',
    answer:
      'La rédaction manuelle, la gestion des 13 rubriques, l’import PDF/Word et l’export A4 sont accessibles directement. Les crédits servent uniquement aux actions d’assistance IA (réécriture ciblée, analyse ATS et préparation d’entretien), avec des crédits de bienvenue offerts à l’ouverture de session.',
  },
];

export function HomeView() {
  const { openStudioTab, openImportModal, setRoute } = useWemantche();
  const [hoveredCard, setHoveredCard] = useState<Card3DVariant | null>(null);
  const [hoveredPhase, setHoveredPhase] = useState<number | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Shared preview & 3D dossier admission state
  const [previewTemplateId, setPreviewTemplateId] = useState<string>(DEFAULT_CV_TEMPLATE.id);
  const [previewAccent, setPreviewAccent] = useState<string | null>(null);
  const [scrollInsertion, setScrollInsertion] = useState(0);
  const [handoffArrived, setHandoffArrived] = useState(false);

  const handoffRef = useRef<HTMLDivElement>(null);
  const dossierSectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: handoffRef,
    offset: ['start 15%', 'end 90%'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const mapped = Math.min(1, Math.max(0, (latest - 0.36) / 0.52));
    setScrollInsertion(mapped);
    setHandoffArrived(latest >= 0.34);
  });

  const handleSendToDossier = () => {
    dossierSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="bg-white">
      {/* FRAMED LUMINOUS HERO */}
      <div className="bg-white px-3 pt-3 sm:px-5 sm:pt-4 pb-2">
        <section className="relative overflow-hidden rounded-[26px] sm:rounded-[34px] bg-white border border-[#DCE7F0]/75 min-h-[610px] sm:min-h-[680px] lg:min-h-[720px] flex flex-col justify-center">
          {/* Looping Video Backdrop & Bottom-Only Fade */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <img
              src="/assets/aistudio/image_ae1962b4.webp"
              alt=""
              width={960}
              height={640}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="absolute inset-0 w-full h-full object-cover object-[50%_62%] sm:object-bottom select-none"
            />
            <video
              src="/assets/aistudio/motionsites-background-0d05813f_f20b016b.mp4"
              poster="/assets/aistudio/image_ae1962b4.webp"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className="motion-reduce:hidden absolute inset-0 w-full h-full object-cover object-[50%_62%] sm:object-bottom select-none"
            />
            {/* Bottom-only fade into crisp white */}
            <div className="absolute inset-x-0 bottom-0 h-36 sm:h-48 bg-gradient-to-t from-white via-white/80 to-transparent" />
          </div>

          <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-26 pb-16 sm:pt-30 sm:pb-20 lg:pt-32 lg:pb-24">
            {/* Centered Editorial Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-4xl mx-auto text-center space-y-6 sm:space-y-7"
            >
              {/* Small Top Centered Brand Badge */}
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/95 border border-[#DCE7F0]/90 shadow-[0_4px_14px_rgba(11,31,51,0.06)]">
                <img
                  src="/images/wemantche-logo.jpg"
                  alt=""
                  width={20}
                  height={20}
                  loading="eager"
                  decoding="async"
                  className="w-4 h-4 sm:w-5 sm:h-5 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <span className="text-xs sm:text-sm font-semibold text-[#0B1F33]">
                  Studio CV &amp; Analyseur ATS
                </span>
              </div>

              {/* Large Two-Line Headline with Solid Highlighted Block */}
              <h1 className="text-[2.15rem] sm:text-[3.35rem] lg:text-[4.25rem] xl:text-[4.6rem] font-extrabold tracking-[-0.03em] text-[#0B1F33] leading-[1.12] text-balance">
                <span className="block">Transformez votre parcours en</span>
                <span className="mt-2 sm:mt-2.5 inline-flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-2">
                  <span>un</span>
                  <span className="inline-block px-4 sm:px-6 py-1 sm:py-2 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#0057B8] to-[#6C4CE6] text-white font-extrabold shadow-[0_12px_28px_rgba(0,87,184,0.28)]">
                    CV d&apos;exception
                  </span>
                </span>
              </h1>

              {/* Larger Concise Description */}
              <p className="text-base sm:text-lg lg:text-xl text-[#0B1F33] font-medium leading-relaxed max-w-xl sm:max-w-2xl mx-auto">
                Concevez des CV A4 et lettres de motivation compatibles ATS, importez votre CV PDF ou Word, optimisez vos expériences et exportez un PDF fidèle.
              </p>

              {/* Centered Dual Pill CTAs */}
              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 max-w-xs sm:max-w-none mx-auto">
                <button
                  type="button"
                  onClick={() => openStudioTab('editor')}
                  className="px-7 py-3.5 bg-gradient-to-r from-[#0057B8] to-[#6C4CE6] hover:from-[#063B73] hover:to-[#0057B8] text-white text-sm sm:text-base font-semibold rounded-full shadow-[0_10px_24px_rgba(0,87,184,0.26)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  <FileText size={17} />
                  <span>Créer mon CV</span>
                </button>

                <button
                  type="button"
                  onClick={openImportModal}
                  className="px-7 py-3.5 bg-white hover:bg-[#F4F8FC] text-[#0B1F33] border border-[#DCE7F0] text-sm sm:text-base font-semibold rounded-full shadow-[0_4px_14px_rgba(11,31,51,0.06)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Importer PDF / Word
                </button>
              </div>
            </motion.div>

            {/* Left & Right Interactive Floating Pointer Pills */}
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4 lg:mt-0 lg:block">
              <motion.button
                type="button"
                onClick={openImportModal}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="relative lg:absolute lg:left-2 xl:left-4 lg:top-[64%] inline-flex items-center px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-[#063B73] hover:bg-[#0057B8] text-white text-xs sm:text-sm font-semibold shadow-[0_10px_24px_rgba(6,59,115,0.24)] hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
              >
                <span>Import IA PDF &amp; Word</span>
                <span
                  aria-hidden="true"
                  className="hidden lg:flex absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#063B73] border-2 border-white items-center justify-center shadow-xs"
                >
                  <ArrowUpRight size={10} className="text-white" />
                </span>
              </motion.button>

              <motion.button
                type="button"
                onClick={() => openStudioTab('ats')}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="relative lg:absolute lg:right-2 xl:right-4 lg:top-[69%] inline-flex items-center px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-[#063B73] hover:bg-[#0057B8] text-white text-xs sm:text-sm font-semibold shadow-[0_10px_24px_rgba(6,59,115,0.24)] hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
              >
                <span
                  aria-hidden="true"
                  className="hidden lg:flex absolute -top-2.5 -left-2.5 w-5 h-5 rounded-full bg-[#063B73] border-2 border-white items-center justify-center shadow-xs"
                >
                  <ArrowUpLeft size={10} className="text-white" />
                </span>
                <span>13 Blocs &amp; ATS</span>
              </motion.button>
            </div>
          </div>
        </section>
      </div>

      {/* SECTION 2: 3 VISUAL-FIRST CV CARDS */}
      <section className="py-16 lg:py-24 bg-white border-b border-[#DCE7F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0057B8]">
              Studio Wemantche CV Go
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F33] leading-tight text-balance">
              Des Outils Conçus Pour Vos CV
            </h2>
            <p className="text-sm sm:text-base text-[#5B7083] leading-relaxed">
              Transformez votre parcours en un CV structuré, lisible par les logiciels de recrutement (ATS) et prêt à envoyer en PDF.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* CARD 1: Éditeur CV A4 & Import (Real Three.js 3D Ribbon) */}
            <article
              onClick={() => openStudioTab('editor')}
              onMouseEnter={() => setHoveredCard('ribbon')}
              onMouseLeave={() => setHoveredCard(null)}
              className="group relative overflow-hidden rounded-3xl min-h-[350px] sm:min-h-[380px] p-6 sm:p-7 flex flex-col justify-between bg-gradient-to-br from-[#0057B8] via-[#0057B8] to-[#063B73] shadow-lg shadow-[#0057B8]/20 cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              {/* Subtle luminous corner glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full bg-[#00B8D9]/25 blur-2xl"
              />

              {/* Real Three.js 3D Flowing Ribbon */}
              <SilentErrorBoundary>
                <Suspense fallback={null}>
                  <Card3DShape variant="ribbon" hovered={hoveredCard === 'ribbon'} />
                </Suspense>
              </SilentErrorBoundary>

              {/* Top Header */}
              <div className="relative z-10 space-y-2.5 max-w-[92%]">
                <h3 className="text-2xl font-bold text-white leading-[1.15] tracking-tight">
                  Éditeur CV A4
                  <br />
                  &amp; Import IA
                </h3>
                <p className="text-xs sm:text-[13px] text-white/85 leading-relaxed">
                  Importez votre ancien CV PDF ou Word, modifiez chaque champ sans perte de données et exportez un PDF fidèle à l&apos;aperçu.
                </p>
              </div>

              {/* Bottom Action Bar */}
              <div className="relative z-10 flex items-center justify-between gap-3 pt-6">
                <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white text-[#0B1F33] text-[11px] font-semibold shadow-xs">
                  Création guidée
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openStudioTab('editor');
                  }}
                  aria-label="Ouvrir l'éditeur de CV"
                  className="w-8 h-8 rounded-full bg-white text-[#0057B8] hover:bg-[#EAF2F8] flex items-center justify-center shadow-xs transition-transform duration-200 group-hover:scale-105 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>

            {/* CARD 2: Analyseur ATS & Entretien (Real Three.js 3D Gear) */}
            <article
              onClick={() => openStudioTab('ats')}
              onMouseEnter={() => setHoveredCard('gear')}
              onMouseLeave={() => setHoveredCard(null)}
              className="group relative overflow-hidden rounded-3xl min-h-[350px] sm:min-h-[380px] p-6 sm:p-7 flex flex-col justify-between bg-gradient-to-br from-[#0057B8] via-[#0057B8] to-[#063B73] shadow-lg shadow-[#0057B8]/20 cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full bg-[#00B8D9]/20 blur-2xl"
              />

              {/* Real Three.js 3D Extruded Gear */}
              <SilentErrorBoundary>
                <Suspense fallback={null}>
                  <Card3DShape variant="gear" hovered={hoveredCard === 'gear'} />
                </Suspense>
              </SilentErrorBoundary>

              {/* Top Header */}
              <div className="relative z-10 space-y-2.5 max-w-[92%]">
                <h3 className="text-2xl font-bold text-white leading-[1.15] tracking-tight">
                  Analyseur ATS
                  <br />
                  &amp; Entretien
                </h3>
                <p className="text-xs sm:text-[13px] text-white/85 leading-relaxed">
                  Comparez votre CV à une offre réelle, repérez les mots-clés manquants et préparez vos questions d&apos;entretien.
                </p>
              </div>

              {/* Bottom Action Bar */}
              <div className="relative z-10 flex items-center justify-between gap-3 pt-6">
                <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white text-[#0B1F33] text-[11px] font-semibold shadow-xs">
                  Compatibilité ATS
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openStudioTab('ats');
                  }}
                  aria-label="Tester mon CV avec l'ATS"
                  className="w-8 h-8 rounded-full bg-white text-[#0057B8] hover:bg-[#EAF2F8] flex items-center justify-center shadow-xs transition-transform duration-200 group-hover:scale-105 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>

            {/* CARD 3: 6 Modèles A4 Fidèles (Real Three.js 3D Concentric Rings) */}
            <article
              onClick={() => {
                setRoute('templates');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onMouseEnter={() => setHoveredCard('rings')}
              onMouseLeave={() => setHoveredCard(null)}
              className="group relative overflow-hidden rounded-3xl min-h-[350px] sm:min-h-[380px] p-6 sm:p-7 flex flex-col justify-between bg-gradient-to-br from-[#0057B8] via-[#0057B8] to-[#063B73] shadow-lg shadow-[#0057B8]/20 cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full bg-[#6C4CE6]/20 blur-2xl"
              />

              {/* Real Three.js 3D Concentric Rings */}
              <SilentErrorBoundary>
                <Suspense fallback={null}>
                  <Card3DShape variant="rings" hovered={hoveredCard === 'rings'} />
                </Suspense>
              </SilentErrorBoundary>

              {/* Top Header */}
              <div className="relative z-10 space-y-2.5 max-w-[92%]">
                <h3 className="text-2xl font-bold text-white leading-[1.15] tracking-tight">
                  20 Modèles A4
                  <br />
                  100 % Gratuits
                </h3>
                <p className="text-xs sm:text-[13px] text-white/85 leading-relaxed">
                  Explorez 20 designs fidèles avec fonds et couleurs personnalisables et 13 rubriques modulables prêtes à imprimer.
                </p>
              </div>

              {/* Bottom Action Bar */}
              <div className="relative z-10 flex items-center justify-between gap-3 pt-6">
                <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white text-[#0B1F33] text-[11px] font-semibold shadow-xs">
                  Galerie complète
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRoute('templates');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-label="Explorer les 20 modèles de CV"
                  className="w-8 h-8 rounded-full bg-white text-[#0057B8] hover:bg-[#EAF2F8] flex items-center justify-center shadow-xs transition-transform duration-200 group-hover:scale-105 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* SECTION 3: PARCOURS CV (4 ELEVATED CARDS + PROGRESS RAIL + PINCHING HAND) */}
      <section className="relative overflow-hidden py-16 lg:py-24 bg-gradient-to-br from-[#F4F8FC] via-white to-[#EAF2F8] border-b border-[#DCE7F0]">
        {/* Ambient Corner Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#0057B8]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -right-20 w-[440px] h-[440px] rounded-full bg-[#00B8D9]/12 blur-3xl"
        />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
          {/* Header Row */}
          <div className="mb-10 lg:mb-12">
            <div className="space-y-2">
              <h2 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-[-0.03em] leading-none text-[#0B1F33]">
                Parcours{' '}
                <span className="bg-gradient-to-r from-[#0057B8] to-[#6C4CE6] bg-clip-text text-transparent">
                  CV
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-[#5B7083] leading-relaxed max-w-md">
                Passez de l&apos;import ou de la saisie à l&apos;export PDF A4{' '}
                <strong className="font-semibold text-[#0B1F33]">
                  et préparez vos entretiens.
                </strong>
              </p>
              <div
                aria-hidden="true"
                className="w-14 h-1 rounded-full bg-gradient-to-r from-[#0057B8] to-[#00B8D9] pt-0.5"
              />
            </div>
          </div>

          {/* Workflow Track + 4 Elevated Cards */}
          <div className="relative w-full">
            {/* Desktop Horizontal Connector & Step Nodes */}
            <div className="hidden lg:grid grid-cols-4 gap-4 items-center relative mb-6">
              <div
                aria-hidden="true"
                className="absolute top-1/2 left-[12.5%] right-[12.5%] h-[2.5px] -translate-y-1/2 rounded-full bg-gradient-to-r from-[#0057B8] via-[#00B8D9] to-[#6C4CE6] overflow-hidden"
              >
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: '220%' }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.7 }}
                  className="h-full w-1/3 bg-gradient-to-r from-transparent via-white to-transparent opacity-85"
                />
              </div>

              {WORKFLOW_STEPS.map((phase) => {
                const isLast = phase.step === 4;
                const isActive = hoveredPhase === phase.step;
                return (
                  <div key={phase.step} className="flex justify-center relative z-10">
                    {isLast ? (
                      <div className="relative flex items-center justify-center">
                        {/* Celebratory Spark Marks above-left of final node */}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 28 24"
                          className="w-6 h-5 absolute -top-5 -left-6 text-[#0057B8]"
                          fill="none"
                        >
                          <path
                            d="M6 16 L2 9 M14 11 L13 3"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                          />
                        </svg>

                        <motion.span
                          animate={{ scale: isActive ? 1.12 : 1 }}
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="relative z-10 w-11 h-11 rounded-full bg-gradient-to-br from-[#0057B8] to-[#063B73] text-white text-sm font-bold font-mono tabular-nums flex items-center justify-center ring-4 ring-[#0057B8]/20 shadow-[0_0_24px_rgba(0,87,184,0.35)]"
                        >
                          {phase.step}
                        </motion.span>

                        {/* Hand pinching the right rim of Step 4 from the right viewport edge */}
                        <img
                          src="/assets/aistudio/Main_noire_en_geste_de_pincement_68f8345e.webp"
                          alt=""
                          aria-hidden="true"
                          width={760}
                          height={507}
                          loading="eager"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="hidden lg:block pointer-events-none select-none absolute z-20 max-w-none h-auto lg:w-[410px] lg:left-[28px] lg:top-[18px] xl:w-[475px] xl:left-[44px] xl:top-[16px] 2xl:w-[535px] 2xl:left-[38px] 2xl:top-[12px] drop-shadow-[0_18px_32px_rgba(11,31,51,0.18)]"
                        />
                      </div>
                    ) : (
                      <motion.span
                        animate={{ scale: isActive ? 1.18 : 1 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className={`w-7 h-7 rounded-full ${phase.nodeBg} text-white flex items-center justify-center shadow-[0_4px_12px_rgba(0,87,184,0.22)] ring-2 ring-white`}
                      >
                        <Check size={13} strokeWidth={2.8} />
                      </motion.span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 4 Step Cards with Floating Top Icon Medallions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-y-14 gap-x-5 lg:gap-4 items-stretch pt-2">
              {WORKFLOW_STEPS.map((phase, idx) => {
                const isLast = phase.step === 4;
                const StepIcon = phase.Icon;

                const handlePhaseAction = () => {
                  openStudioTab(phase.target);
                };

                return (
                  <motion.article
                    key={phase.step}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.35, delay: idx * 0.07, ease: [0.16, 1, 0.3, 1] }}
                    onMouseEnter={() => setHoveredPhase(phase.step)}
                    onMouseLeave={() => setHoveredPhase(null)}
                    onClick={handlePhaseAction}
                    className={`group relative rounded-[24px] px-5 pb-6 pt-13 text-center flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 cursor-pointer ${
                      isLast
                        ? 'bg-gradient-to-br from-[#0057B8] via-[#0057B8] to-[#063B73] text-white shadow-[0_22px_50px_rgba(6,59,115,0.28)]'
                        : 'bg-white border border-[#DCE7F0] text-[#0B1F33] shadow-[0_12px_32px_rgba(11,31,51,0.06)] hover:border-[#0057B8]/40 hover:shadow-[0_18px_40px_rgba(0,87,184,0.12)]'
                    }`}
                  >
                    {/* Overlapping Circular Icon Medallion */}
                    <div
                      className={`-mt-21 mx-auto mb-3 w-18 h-18 rounded-full border flex items-center justify-center relative transition-transform duration-200 group-hover:scale-105 ${
                        isLast
                          ? `${phase.medallionBg} shadow-[0_12px_28px_rgba(11,31,51,0.28)]`
                          : `${phase.medallionBg} shadow-[0_10px_26px_rgba(0,87,184,0.10)]`
                      }`}
                    >
                      <StepIcon size={26} strokeWidth={2} className={phase.iconColor} />
                    </div>

                    {/* Card Text Content (Preserving Existing Parcours CV Content) */}
                    <div className="space-y-2">
                      <div
                        className={`text-[11px] font-bold font-mono uppercase tracking-wider ${phase.phaseColor}`}
                      >
                        Phase {phase.step}
                      </div>

                      <h3
                        className={`text-sm font-extrabold leading-snug ${
                          isLast ? 'text-white' : 'text-[#0B1F33]'
                        }`}
                      >
                        {phase.title}
                      </h3>

                      <p
                        className={`text-xs leading-relaxed ${
                          isLast ? 'text-white/90' : 'text-[#5B7083]'
                        }`}
                      >
                        {phase.description}
                      </p>
                    </div>

                    {/* Card Footer Action */}
                    <div className="pt-5">
                      {isLast ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePhaseAction();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#EAF2F8] text-[#063B73] text-xs font-bold shadow-[0_8px_20px_rgba(11,31,51,0.22)] whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                          <Rocket size={13} className="text-[#0057B8]" />
                          <span>Commencer</span>
                          <ArrowRight size={13} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePhaseAction();
                          }}
                          className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0057B8] group-hover:text-[#063B73] transition-colors cursor-pointer"
                        >
                          <CheckCircle2 size={14} className="text-[#0057B8] shrink-0" />
                          <span>Inclus</span>
                          <ArrowRight
                            size={12}
                            className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200"
                          />
                        </button>
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 & 4B: LIVE A4 ENGINE -> ADMISSION DOSSIER 3D HANDOFF */}
      <div ref={handoffRef} className="relative overflow-x-clip">
        <SilentErrorBoundary fallback={<div className="min-h-[680px] bg-white" />}>
          <Suspense fallback={<div className="min-h-[680px] bg-white" />}>
            <LiveA4PreviewSection
              selectedTemplateId={previewTemplateId}
              onSelectTemplateId={(id) => {
                setPreviewTemplateId(id);
                setPreviewAccent(null);
              }}
              selectedAccent={previewAccent}
              onSelectAccent={setPreviewAccent}
              handoffProgress={scrollYProgress}
              onSendToDossier={handleSendToDossier}
            />
          </Suspense>
        </SilentErrorBoundary>

        <SilentErrorBoundary fallback={<div className="min-h-[540px] bg-[#F4F8FC]" />}>
          <Suspense fallback={<div className="min-h-[540px] bg-[#F4F8FC]" />}>
            <DossierAdmissionSection
              selectedTemplateId={previewTemplateId}
              selectedAccent={previewAccent}
              insertionProgress={scrollInsertion}
              cvPresent={handoffArrived}
              sectionRef={dossierSectionRef}
            />
          </Suspense>
        </SilentErrorBoundary>
      </div>

      {/* SECTION 5: CV PDF VS CV EN LIGNE */}
      <SilentErrorBoundary fallback={<div className="min-h-[480px] bg-white" />}>
        <Suspense fallback={<div className="min-h-[480px] bg-white" />}>
          <FormatComparisonSection />
        </Suspense>
      </SilentErrorBoundary>

      {/* SECTION 6: QUESTIONS FRÉQUENTES (FAQ) */}
      <section className="py-16 lg:py-24 bg-[#F4F8FC] border-b border-[#DCE7F0]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0057B8]">
              Questions fréquentes
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B1F33] leading-tight text-balance">
              Tout Savoir Avant de Commencer
            </h2>
            <p className="text-sm sm:text-base text-[#5B7083] leading-relaxed">
              Retrouvez les réponses essentielles sur l&apos;import PDF/Word, l&apos;analyse ATS et la sauvegarde de vos documents.
            </p>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const btnId = `faq-trigger-${idx}`;
              const panelId = `faq-panel-${idx}`;

              return (
                <div
                  key={item.question}
                  className="bg-white border border-[#DCE7F0] rounded-2xl overflow-hidden transition-colors"
                >
                  <h3>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#F4F8FC]/60 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0057B8]"
                    >
                      <span className="text-sm sm:text-base font-bold text-[#0B1F33] leading-snug">
                        {item.question}
                      </span>
                      <ChevronDown
                        size={18}
                        className={`shrink-0 text-[#0057B8] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={btnId}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 sm:px-6 pb-5 pt-1 text-sm text-[#5B7083] leading-relaxed border-t border-[#DCE7F0]/60">
                          {item.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 6: BANDEAU FINAL D'APPEL À L'ACTION */}
      <section className="py-16 lg:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div
            className="relative overflow-hidden rounded-[22px] sm:rounded-[30px] px-6 py-14 sm:px-14 sm:py-20 text-center text-white border border-white/60 shadow-[0_28px_72px_rgba(0,87,184,0.22)]"
            style={{
              backgroundColor: '#0057B8',
              backgroundImage: [
                'radial-gradient(45% 75% at 8% 14%, rgba(255, 255, 255, 0.50) 0%, rgba(108, 76, 230, 0.28) 46%, transparent 78%)',
                'radial-gradient(50% 65% at 92% 12%, rgba(108, 76, 230, 0.45) 0%, rgba(0, 184, 217, 0.16) 52%, transparent 82%)',
                'radial-gradient(60% 70% at 50% 100%, rgba(0, 87, 184, 0.90) 0%, rgba(6, 59, 115, 0.65) 100%)',
                'linear-gradient(135deg, #6C4CE6 0%, #0057B8 55%, #063B73 100%)',
              ].join(', '),
            }}
          >
            {/* Left Sculpted White Tilted Element */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute -bottom-16 -left-16 sm:-bottom-14 sm:-left-10 lg:-bottom-12 lg:-left-6 w-40 h-28 sm:w-64 sm:h-44 lg:w-80 lg:h-54 rotate-[11deg] opacity-90 sm:opacity-100"
            >
              <svg viewBox="0 0 320 220" className="w-full h-full drop-shadow-[0_14px_30px_rgba(6,59,115,0.22)]" fill="none">
                <rect x="4" y="4" width="312" height="212" rx="18" fill="#FFFFFF" />
                <path d="M12 204 L160 104 L308 204" fill="#F4F8FC" />
                <path d="M8 18 L148 118 C155 123 165 123 172 118 L312 18" stroke="#DCE7F0" strokeWidth="2.5" />
                <path d="M10 14 L150 112 C156 116 164 116 170 112 L310 14 C306 7 299 4 290 4 L30 4 C21 4 14 7 10 14 Z" fill="#FFFFFF" />
                <path d="M16 196 L112 116 M304 196 L208 116" stroke="#EAF2F8" strokeWidth="2" />
              </svg>
            </div>

            {/* Right Sculpted White Tilted Element */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute -bottom-16 -right-16 sm:-bottom-14 sm:-right-10 lg:-bottom-12 lg:-right-6 w-40 h-28 sm:w-64 sm:h-44 lg:w-80 lg:h-54 -rotate-[11deg] opacity-90 sm:opacity-100"
            >
              <svg viewBox="0 0 320 220" className="w-full h-full drop-shadow-[0_14px_30px_rgba(6,59,115,0.22)]" fill="none">
                <rect x="4" y="4" width="312" height="212" rx="18" fill="#FFFFFF" />
                <path d="M12 204 L160 104 L308 204" fill="#F4F8FC" />
                <path d="M8 18 L148 118 C155 123 165 123 172 118 L312 18" stroke="#DCE7F0" strokeWidth="2.5" />
                <path d="M10 14 L150 112 C156 116 164 116 170 112 L310 14 C306 7 299 4 290 4 L30 4 C21 4 14 7 10 14 Z" fill="#FFFFFF" />
                <path d="M16 196 L112 116 M304 196 L208 116" stroke="#EAF2F8" strokeWidth="2" />
              </svg>
            </div>

            <div className="relative z-10 max-w-xl mx-auto space-y-4 sm:space-y-5">
              <h2 className="text-[1.85rem] sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.025em] text-white leading-[1.12] text-balance">
                <span className="block">Créez votre prochain CV</span>
                <span className="block mt-1">
                  et passez à{' '}
                  <span className="font-editorial italic font-normal tracking-normal px-0.5">
                    l&apos;action
                  </span>
                </span>
              </h2>

              <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-sm sm:max-w-md mx-auto">
                Ouvrez l&apos;éditeur guidé ou importez votre CV existant (PDF/Word) pour optimiser votre profil et exporter votre PDF A4.
              </p>

              <div className="pt-2 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => openStudioTab('editor')}
                  className="px-6 py-3 bg-[#0B1F33] hover:bg-[#063B73] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-[0_12px_28px_rgba(11,31,51,0.30)] hover:-translate-y-0.5 transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>Créer mon CV</span>
                  <ArrowUpRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
