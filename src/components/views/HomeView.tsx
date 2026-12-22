import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileUp,
  Layers,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CREDIT_PACKS, INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import { CVRenderer } from '../renderers/CVRenderer';
import { McpEcosystemSection } from '../sections/McpEcosystemSection';
import type { CVDocument, CVTemplate } from '../../types/wemantche';

const AVATAR_1 = '/src/assets/images/avatar_candidat_1_1797681449391.jpg';
const AVATAR_2 = '/src/assets/images/avatar_candidat_2_1797681449755.jpg';
const AVATAR_3 = '/src/assets/images/avatar_candidat_3_1797681450228.jpg';
const AVATAR_4 = '/src/assets/images/avatar_candidat_4_1797681450933.jpg';

const SHOWCASE_TEMPLATE_IDS = [
  'mathew-gold',
  'jonathan-navy',
  'cobalt-studio',
  'hanif-amber',
  'ethan-atelier',
  'crimson-tabs',
  'lime-bento',
  'executive-bandeau',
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
      'La rédaction manuelle, la gestion des 13 rubriques, l’import PDF/Word et l’export A4 sont accessibles directement. Les crédits servent uniquement aux actions d’assistance IA (réécriture ciblée, analyse ATS et préparation d’entretien).',
  },
];

const TESTIMONIAL_PAGES = [
  [
    {
      name: 'Koffi Mensah',
      role: 'Ingénieur Full-Stack · Cotonou',
      quote:
        'J’ai importé mon ancien PDF en 30 secondes. L’analyseur ATS m’a montré 4 mots-clés manquants avant mon entretien final.',
      avatar: AVATAR_1,
      stars: 5,
    },
    {
      name: 'Claire Moreau',
      role: 'Cheffe de Produit · Paris',
      quote:
        'Les modèles A4 s’impriment sans débordement ni coupe étrange. La lettre de motivation assortie fait vraiment la différence.',
      avatar: AVATAR_2,
      stars: 5,
    },
    {
      name: 'Amina Diallo',
      role: 'Responsable Marketing · Dakar',
      quote:
        'L’éditeur en onglets est limpide : j’ai adapté 3 versions de mon CV à des offres différentes en moins d’une heure.',
      avatar: AVATAR_3,
      stars: 5,
    },
    {
      name: 'Yannick Kossi',
      role: 'Analyste Données · Abidjan',
      quote:
        'Fini les heures perdues sur Word. Tout est structuré, lisible par les recruteurs et prêt à envoyer en PDF net.',
      avatar: AVATAR_4,
      stars: 5,
    },
  ],
  [
    {
      name: 'Nadine Hounnou',
      role: 'Architecte UX · Porto-Novo',
      quote:
        'Les 20 modèles gratuits couvrent aussi bien les profils créatifs que les candidatures très corporate compatibles ATS.',
      avatar: AVATAR_3,
      stars: 5,
    },
    {
      name: 'Lucas Bernard',
      role: 'Consultant Finance · Lyon',
      quote:
        'La simulation d’entretien basée directement sur mon CV m’a aidé à structurer des réponses chiffrées et précises.',
      avatar: AVATAR_4,
      stars: 5,
    },
    {
      name: 'Sébastien Agbo',
      role: 'Lead DevOps · Lomé',
      quote:
        'Le mode IA JSON est un gain de temps énorme pour garder toutes mes expériences propres et réorganiser les blocs.',
      avatar: AVATAR_1,
      stars: 5,
    },
    {
      name: 'Sophie Laurent',
      role: 'Directrice Conseil · Bordeaux',
      quote:
        'Je recommande la plateforme à mes étudiants : interface claire, export PDF fidèle et zéro prise de tête technique.',
      avatar: AVATAR_2,
      stars: 5,
    },
  ],
];

function MiniA4Preview({
  doc,
  template,
  widthPx = 210,
}: {
  doc: CVDocument;
  template: CVTemplate;
  widthPx?: number;
}) {
  const scale = widthPx / 794;
  const heightPx = Math.round(1123 * scale);
  return (
    <div
      className="relative overflow-hidden bg-white select-none pointer-events-none shrink-0"
      style={{ width: widthPx, height: heightPx }}
    >
      <div
        style={{
          width: 794,
          height: 1123,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <CVRenderer
          doc={{ ...doc, templateId: template.id }}
          templateOverride={template}
          maxPages={1}
        />
      </div>
    </div>
  );
}

const PRO_EASE = [0.16, 1, 0.3, 1] as const;
const REVEAL_VIEWPORT = { once: true, amount: 0.16 } as const;

export function HomeView() {
  const {
    user,
    openStudioTab,
    openDashboardTab,
    openImportModal,
    setRoute,
    openTemplateInStudio,
    subscriptionPlans,
  } = useWemantche();

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [carouselOffset, setCarouselOffset] = useState(0);
  const [carouselDir, setCarouselDir] = useState(1);
  const [testimonialPage, setTestimonialPage] = useState(0);
  const [testimonialDir, setTestimonialDir] = useState(1);

  const showcaseTemplates = useMemo(
    () =>
      SHOWCASE_TEMPLATE_IDS.map((id) =>
        CV_TEMPLATES.find((t) => t.id === id)
      ).filter((t): t is CVTemplate => Boolean(t)),
    []
  );

  const demoDoc = useMemo<CVDocument>(
    () => ({
      ...INITIAL_CV_DOCUMENT,
      personal: {
        ...INITIAL_CV_DOCUMENT.personal,
        photoDataUrl: AVATAR_1,
      },
    }),
    []
  );

  const mathewTemplate =
    CV_TEMPLATES.find((t) => t.id === 'mathew-gold') || CV_TEMPLATES[0];
  const jonathanTemplate =
    CV_TEMPLATES.find((t) => t.id === 'jonathan-navy') || CV_TEMPLATES[1];
  const cobaltTemplate =
    CV_TEMPLATES.find((t) => t.id === 'cobalt-studio') || CV_TEMPLATES[2];

  const aiMonthlyPlan = subscriptionPlans.find((p) => p.planKey === 'ai_monthly');
  const onlineCvMonthlyPlan = subscriptionPlans.find((p) => p.planKey === 'online_cv_monthly');
  const bundleMonthlyPlan = subscriptionPlans.find((p) => p.planKey === 'pro_bundle_monthly');

  const visibleCount = 4;
  const maxOffset = Math.max(0, showcaseTemplates.length - visibleCount);

  const handleOpenTemplate = (tpl: CVTemplate) => {
    openTemplateInStudio(tpl.id);
  };

  const currentTestimonials = TESTIMONIAL_PAGES[testimonialPage];

  return (
    <div className="bg-white text-[#050A38] pt-[84px] sm:pt-[108px]">
      {/* 1. FRAMED PASTEL GRADIENT HERO CARD */}
      <section
        id="accueil"
        className="max-w-[1360px] mx-auto px-3 sm:px-5 lg:px-8 pb-8 sm:pb-12"
      >
        <div
          className="relative overflow-hidden rounded-[22px] sm:rounded-[32px] border border-[#DCE9FD] pt-8 pb-8 sm:pt-14 sm:pb-0 lg:pt-16 px-4 sm:px-8 shadow-[0_24px_70px_-28px_rgba(11,86,164,0.14)]"
          style={{
            backgroundImage: [
              'radial-gradient(60% 80% at 12% 24%, rgba(147, 197, 253, 0.55) 0%, rgba(219, 234, 254, 0.32) 48%, transparent 78%)',
              'radial-gradient(56% 78% at 88% 30%, rgba(186, 230, 253, 0.58) 0%, rgba(219, 234, 254, 0.32) 50%, transparent 80%)',
              'radial-gradient(52% 48% at 50% 0%, rgba(255, 255, 255, 0.96) 0%, transparent 76%)',
              'linear-gradient(135deg, #DBEAFE 0%, #FFFFFF 50%, #E0F2FE 100%)',
            ].join(', '),
          }}
        >
          {/* Subtle architectural dot texture masked behind copy */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              backgroundImage:
                'radial-gradient(rgba(11, 86, 164, 0.10) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
              maskImage:
                'radial-gradient(ellipse 68% 54% at 50% 24%, black 20%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 54% at 50% 24%, black 20%, transparent 100%)',
            }}
          />

          {/* Subtle top specular rim highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
          />

          {/* Centered Hero Copy */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-w-3xl mx-auto text-center space-y-5"
          >
            {/* Refined kicker with softly rounded square corners */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/90 backdrop-blur-md border border-[#DCE9FD] shadow-[0_4px_14px_rgba(11,86,164,0.08)]">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#0B56A4]"
              />
              <span className="text-[11.5px] font-semibold text-[#0B56A4] tracking-[-0.01em]">
                20 modèles A4 gratuits · Analyseur ATS IA
              </span>
            </div>

            <h1 className="font-display text-[1.85rem] sm:text-[3.05rem] lg:text-[3.8rem] font-extrabold tracking-[-0.038em] leading-[1.09] sm:leading-[1.07] text-[#050A38] text-balance">
              Créez Votre CV Parfait,
              <br className="hidden sm:inline" /> À Tout Moment.
            </h1>

            <p className="text-[14px] sm:text-[15.5px] lg:text-[16px] text-[#475569] leading-[1.6] max-w-[560px] mx-auto">
              Concevez des CV A4 compatibles ATS, importez votre ancien PDF ou
              Word, adaptez vos expériences par IA et exportez en PDF fidèle.
            </p>

            {/* Refined Dual CTAs matching floating navbar aesthetic */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 max-w-[340px] sm:max-w-none mx-auto">
              <button
                type="button"
                onClick={() => openStudioTab('editor')}
                className="group h-[50px] px-5 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] border border-white/10 text-white w-full sm:w-auto inline-flex items-center justify-center gap-3 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] shadow-[0_14px_30px_-6px_rgba(5,10,56,0.34)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
              >
                <span className="w-7 h-7 rounded-lg bg-white/12 flex items-center justify-center shrink-0">
                  <FileText size={16} className="text-white" />
                </span>
                <span className="text-left leading-tight">
                  <span className="block text-[9.5px] text-white/65 font-medium tracking-[0.01em]">
                    Gratuit · Format A4
                  </span>
                  <span className="block text-[13.5px] font-bold">
                    Créer mon CV
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={openImportModal}
                className="group h-[50px] px-5 rounded-xl bg-white/92 hover:bg-white border border-[#CFE1FD] text-[#050A38] w-full sm:w-auto inline-flex items-center justify-center gap-3 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] shadow-[0_10px_26px_-8px_rgba(11,86,164,0.12)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
              >
                <span className="w-7 h-7 rounded-lg bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
                  <Upload size={15} strokeWidth={2.2} />
                </span>
                <span className="text-left leading-tight">
                  <span className="block text-[9.5px] text-[#64748B] font-medium tracking-[0.01em]">
                    PDF &amp; Word · IA
                  </span>
                  <span className="block text-[13.5px] font-bold">
                    Importer mon CV
                  </span>
                </span>
              </button>
            </div>
          </motion.div>

          {/* Overlapping 3-Panel Studio A4 Showcase Tray — sleek SaaS windows, zero clunky phone bezels */}
          <div className="hidden sm:flex relative z-10 mt-10 sm:mt-12 max-w-[1000px] mx-auto h-[322px] lg:h-[354px] items-end justify-center">
            {/* Soft luminous halo behind center showcase */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 w-[82%] h-[85%] rounded-full bg-white/65 blur-3xl"
            />

            {/* LEFT PANEL: Dark Coach Entretien IA Studio Card + Unclipped Social Proof Card */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="hidden md:block relative z-10 w-[262px] lg:w-[292px] -mr-8 lg:-mr-10 h-[238px] lg:h-[268px] shrink-0"
            >
              <div
                onClick={() => openStudioTab('interview')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') openStudioTab('interview');
                }}
                className="w-full h-full rounded-t-[20px] bg-gradient-to-br from-[#050A38] via-[#082A73] to-[#0B56A4] border border-b-0 border-white/15 shadow-[0_26px_60px_-14px_rgba(5,10,56,0.42)] overflow-hidden flex flex-col cursor-pointer group transition-transform duration-300 hover:-translate-y-1.5"
              >
                {/* Minimal window header */}
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between bg-white/[0.03]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white/20" />
                    <span className="w-2 h-2 rounded-full bg-white/20" />
                    <span className="w-2 h-2 rounded-full bg-white/20" />
                  </div>
                  <span className="text-[10px] font-medium text-white/55 tracking-wide">
                    Coach Entretien IA
                  </span>
                </div>

                <div className="p-4 lg:p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#93C5FD]">
                      <MessageSquare size={12} />
                      Simulation ciblée
                    </span>
                    <p className="font-display text-[17px] lg:text-[18.5px] font-bold leading-[1.22] tracking-[-0.02em] text-white">
                      Comment puis-je vous préparer ?
                    </p>
                  </div>

                  <div className="space-y-2 pb-2">
                    <div className="rounded-xl bg-white/[0.07] border border-white/10 px-3 py-2 text-[10.5px] text-white/80 leading-snug">
                      « Présentez un projet React où vous avez amélioré les performances. »
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#93C5FD] font-semibold">
                      <span>Questions techniques &amp; RH</span>
                      <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating White Social Proof Card (outside overflow-hidden — zero clipping) */}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, delay: 0.24, ease: PRO_EASE }}
                className="hidden lg:block absolute top-10 -left-16 xl:-left-22 z-30 w-[184px] rounded-2xl bg-white/95 backdrop-blur-md border border-[#E1EAF8] shadow-[0_18px_42px_-10px_rgba(5,10,56,0.16)] p-3.5 space-y-2"
              >
                <div className="flex -space-x-2">
                  {[AVATAR_1, AVATAR_2, AVATAR_3].map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt=""
                      width={26}
                      height={26}
                      className="w-6.5 h-6.5 rounded-full object-cover ring-2 ring-white"
                      referrerPolicy="no-referrer"
                    />
                  ))}
                </div>
                <div className="space-y-0.5">
                  <p className="text-[11px] font-bold text-[#050A38] leading-tight">
                    20+ Modèles A4 Gratuits
                  </p>
                  <p className="text-[10px] text-[#64748B] leading-tight">
                    Compatibles ATS &amp; PDF net
                  </p>
                </div>
              </motion.div>
            </motion.div>

            {/* CENTER DOMINANT PANEL: Wemantche Studio A4 Workbench Window */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-20 w-full max-w-[390px] sm:max-w-[440px] lg:max-w-[468px] h-[278px] sm:h-[322px] lg:h-[354px] shrink-0"
            >
              <div className="w-full h-full rounded-t-[22px] bg-white border border-b-0 border-[#CFE1FD] shadow-[0_32px_80px_-16px_rgba(5,10,56,0.24)] ring-1 ring-black/[0.03] overflow-hidden flex flex-col">
                {/* Sleek SaaS browser/workbench chrome */}
                <div className="px-4 py-2.5 bg-[#F8FBFF] border-b border-[#E1EAF8] flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]/85" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]/85" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]/85" />
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#E1EAF8] text-[10px] font-medium text-[#64748B] truncate">
                    <FileText size={10} className="text-[#0B56A4] shrink-0" />
                    <span className="truncate">CV_Koffi_Mensah_A4.pdf</span>
                  </div>
                  <span className="text-[10px] font-semibold text-[#0B56A4] bg-[#E7F0FF] px-2 py-0.5 rounded-md shrink-0">
                    A4 Prêt
                  </span>
                </div>

                {/* Inner Studio Split: ATS Insights Left + Real A4 Sheet Right */}
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-3.5 p-4 bg-gradient-to-b from-white to-[#F8FBFF] overflow-hidden">
                  {/* Left: Candidate + ATS Card */}
                  <div className="sm:col-span-6 flex flex-col gap-3 min-w-0">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={AVATAR_1}
                        alt="Koffi Mensah"
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded-xl object-cover ring-1 ring-[#E1EAF8] shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <p className="text-[12px] font-bold text-[#050A38] truncate">
                          Koffi Mensah
                        </p>
                        <p className="text-[10px] text-[#64748B] truncate">
                          Ingénieur Full-Stack
                        </p>
                      </div>
                    </div>

                    <div
                      onClick={() => openDashboardTab('ats')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') openDashboardTab('ats');
                      }}
                      className="rounded-xl bg-gradient-to-br from-[#050A38] via-[#082A73] to-[#0B56A4] p-3.5 text-white space-y-2.5 cursor-pointer hover:brightness-105 transition-all shadow-[0_14px_28px_-10px_rgba(5,10,56,0.38)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#BAE6FD]">
                          <Sparkles size={11} />
                          Analyseur ATS IA
                        </span>
                        <span className="text-[12.5px] font-mono tabular-nums font-extrabold text-white">
                          92 %
                        </span>
                      </div>
                      <p className="font-display text-[13px] font-bold leading-snug">
                        Optimisez votre CV pour chaque offre
                      </p>
                      <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.85, delay: 0.28, ease: PRO_EASE }}
                          style={{ transformOrigin: 'left' }}
                          className="h-full w-[92%] rounded-full bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#DBEAFE]"
                        />
                      </div>
                      <p className="text-[9.5px] text-white/75 font-medium truncate">
                        React · TypeScript · API REST · CI/CD
                      </p>
                    </div>

                    <div className="hidden sm:flex items-center justify-between pt-0.5 mt-auto border-t border-[#E1EAF8]">
                      <span className="text-[10.5px] font-semibold text-[#334155]">
                        Modèles populaires
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRoute('templates');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-[10.5px] font-semibold text-[#0B56A4] hover:underline cursor-pointer"
                      >
                        Voir tout
                      </button>
                    </div>
                  </div>

                  {/* Right: Live Scaled A4 CV Sheet */}
                  <div
                    onClick={() => openTemplateInStudio(mathewTemplate.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        openTemplateInStudio(mathewTemplate.id);
                      }
                    }}
                    aria-label={`Ouvrir le modèle ${mathewTemplate.name} dans le studio`}
                    className="hidden sm:flex sm:col-span-6 justify-center items-start rounded-t-xl border border-b-0 border-[#DCE9FD] bg-white shadow-[0_8px_24px_-8px_rgba(5,10,56,0.12)] overflow-hidden cursor-pointer hover:border-[#1D4ED8] transition-colors"
                  >
                    <MiniA4Preview
                      doc={demoDoc}
                      template={mathewTemplate}
                      widthPx={206}
                    />
                  </div>
                </div>
              </div>
            </motion.div>

            {/* RIGHT PANEL: Crisp Floating A4 Template Card + Unclipped Badges */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="hidden md:block relative z-10 w-[262px] lg:w-[292px] -ml-8 lg:-ml-10 h-[238px] lg:h-[268px] shrink-0"
            >
              <div
                onClick={() => openTemplateInStudio(jonathanTemplate.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    openTemplateInStudio(jonathanTemplate.id);
                  }
                }}
                className="w-full h-full rounded-t-[20px] bg-white border border-b-0 border-[#DCE9FD] shadow-[0_24px_56px_-14px_rgba(5,10,56,0.18)] overflow-hidden flex flex-col cursor-pointer group transition-transform duration-300 hover:-translate-y-1.5"
              >
                <div className="px-4 py-2.5 bg-[#F8FBFF] border-b border-[#E1EAF8] flex items-center justify-between shrink-0">
                  <span className="text-[11px] font-bold text-[#050A38]">
                    Aperçu A4
                  </span>
                  <span className="text-[9.5px] font-mono tabular-nums text-[#64748B]">
                    210×297 mm
                  </span>
                </div>
                <div className="flex-1 p-3 pb-0 bg-[#F4F8FF] flex justify-center overflow-hidden">
                  <div className="rounded-t-lg border border-b-0 border-[#DCE9FD] overflow-hidden shadow-xs bg-white">
                    <MiniA4Preview
                      doc={demoDoc}
                      template={jonathanTemplate}
                      widthPx={216}
                    />
                  </div>
                </div>
              </div>

              {/* Floating Chips on Right Edge (outside overflow-hidden — zero clipping) */}
              <motion.div
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, delay: 0.28, ease: PRO_EASE }}
                className="hidden lg:flex flex-col items-start gap-2 absolute top-11 -right-14 xl:-right-20 z-30"
              >
                <div className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] text-white text-[10.5px] font-semibold shadow-[0_14px_28px_-6px_rgba(11,86,164,0.36)] whitespace-nowrap flex items-center gap-1.5 border border-white/20">
                  <Check size={12} strokeWidth={2.8} />
                  <span>Format A4 vectoriel</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur-md border border-[#E1EAF8] text-[#050A38] text-[10.5px] font-semibold shadow-[0_14px_28px_-8px_rgba(5,10,56,0.14)] whitespace-nowrap flex items-center gap-1.5">
                  <Layers size={12} className="text-[#0B56A4]" />
                  <span>13 rubriques guidées</span>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. BENTO GRID: "Tout ce qu'il vous faut. Rien de superflu." */}
      <section
        id="fonctionnalites"
        className="py-12 sm:py-24 bg-white scroll-mt-16"
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 space-y-9 sm:space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.42, ease: PRO_EASE }}
            className="max-w-xl mx-auto text-center space-y-3"
          >
            <h2 className="font-display text-[1.75rem] sm:text-[2.6rem] font-extrabold tracking-[-0.03em] leading-[1.12] text-[#050A38] text-balance">
              Tout Ce Qu&apos;il Vous Faut.
              <br />
              Rien De Superflu.
            </h2>
            <p className="text-[14px] sm:text-[15px] text-[#64748B] leading-relaxed">
              Une suite complète de création de CV et de lettres pensée pour la
              clarté, la rapidité et la compatibilité ATS.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
            {/* Row 1 Left */}
            <motion.article
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.42, delay: 0.04, ease: PRO_EASE }}
              onClick={openImportModal}
              className="group rounded-[24px] bg-[#F4F8FF] hover:bg-[#EDF5FF] border border-[#E1EAF8] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-[transform,background-color] duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                  <FileUp size={20} strokeWidth={2} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-[17px] font-bold text-[#050A38]">
                    Import IA PDF &amp; Word
                  </h3>
                  <p className="text-[13.5px] text-[#64748B] leading-relaxed">
                    Importez votre ancien CV et laissez nos agents ranger chaque
                    expérience et formation dans les bonnes rubriques.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#050A38] group-hover:text-[#0B56A4] transition-colors">
                <span>En savoir plus</span>
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </motion.article>

            {/* Row 1 Center — Tall Blue Spotlight Card with REAL CVRenderer */}
            <motion.article
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.46, delay: 0.08, ease: PRO_EASE }}
              onClick={() => openStudioTab('editor')}
              className="md:row-span-2 relative overflow-hidden rounded-[26px] bg-gradient-to-b from-[#2563EB] via-[#1D4ED8] to-[#0B56A4] p-6 pb-0 flex flex-col items-center justify-between text-center gap-4 shadow-[0_20px_50px_rgba(11,86,164,0.22)] cursor-pointer group min-h-[340px]"
            >
              <div className="space-y-1.5 pt-2 text-white">
                <p className="text-xs font-semibold text-white/85">
                  Rendu A4 en direct
                </p>
                <h3 className="text-xl font-extrabold tracking-tight">
                  Studio CV Intuitif
                </h3>
              </div>

              <div className="relative w-[228px] max-w-full rounded-t-[28px] border-[7px] border-b-0 border-[#121318] bg-white shadow-[0_18px_40px_rgba(17,17,20,0.28)] overflow-hidden transition-transform duration-300 group-hover:-translate-y-1.5 flex justify-center">
                <MiniA4Preview
                  doc={demoDoc}
                  template={cobaltTemplate}
                  widthPx={214}
                />
              </div>
            </motion.article>

            {/* Row 1 Right */}
            <motion.article
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.42, delay: 0.12, ease: PRO_EASE }}
              onClick={() => openDashboardTab('ats')}
              className="group rounded-[24px] bg-[#F4F8FF] hover:bg-[#EDF5FF] border border-[#E1EAF8] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-[transform,background-color] duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                  <Target size={20} strokeWidth={2} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-[17px] font-bold text-[#050A38]">
                    Analyseur ATS ciblé
                  </h3>
                  <p className="text-[13.5px] text-[#64748B] leading-relaxed">
                    Comparez votre CV à une offre d&apos;emploi réelle pour
                    repérer immédiatement les mots-clés attendus.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#050A38] group-hover:text-[#0B56A4] transition-colors">
                <span>En savoir plus</span>
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </motion.article>

            {/* Row 2 Left */}
            <motion.article
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.42, delay: 0.14, ease: PRO_EASE }}
              onClick={() => openDashboardTab('letter')}
              className="group rounded-[24px] bg-[#F4F8FF] hover:bg-[#EDF5FF] border border-[#E1EAF8] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-[transform,background-color] duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                  <FileText size={20} strokeWidth={2} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-[17px] font-bold text-[#050A38]">
                    Lettre de motivation
                  </h3>
                  <p className="text-[13.5px] text-[#64748B] leading-relaxed">
                    Rédigez une lettre assortie à votre CV avec vos coordonnées
                    reprises automatiquement et export PDF.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#050A38] group-hover:text-[#0B56A4] transition-colors">
                <span>En savoir plus</span>
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </motion.article>

            {/* Row 2 Right */}
            <motion.article
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.42, delay: 0.18, ease: PRO_EASE }}
              onClick={() => openDashboardTab(user?.role === 'administrateur' ? 'admin' : 'overview')}
              className="group rounded-[24px] bg-[#F4F8FF] hover:bg-[#EDF5FF] border border-[#E1EAF8] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-[transform,background-color] duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                  <ShieldCheck size={20} strokeWidth={2} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-[17px] font-bold text-[#050A38]">
                    Données confidentielles
                  </h3>
                  <p className="text-[13.5px] text-[#64748B] leading-relaxed">
                    Sauvegarde locale sécurisée dans votre navigateur : dupliquez
                    ou supprimez vos CV à tout moment.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#050A38] group-hover:text-[#0B56A4] transition-colors">
                <span>En savoir plus</span>
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </motion.article>
          </div>

          {/* Centered Blue Pill CTA below Bento */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.38, delay: 0.1, ease: PRO_EASE }}
            className="flex justify-center pt-2"
          >
            <button
              type="button"
              onClick={() => {
                setRoute('templates');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="h-11 pl-5 sm:pl-6 pr-2 rounded-full bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#082A73] text-white text-[13px] sm:text-[13.5px] font-semibold inline-flex items-center gap-2.5 sm:gap-3 max-w-full shadow-[0_12px_28px_rgba(11,86,164,0.28)] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <span>Explorer les 20 modèles</span>
              <span className="w-7.5 h-7.5 rounded-full bg-white text-[#0B56A4] flex items-center justify-center shrink-0">
                <ArrowRight size={14} strokeWidth={2.5} />
              </span>
            </button>
          </motion.div>
        </div>
      </section>

      {/* 3. SOFT LAVENDER BAND: "Pourquoi les candidats choisissent Wemantche" */}
      <section className="py-12 sm:py-24 bg-[#F4F8FF] border-y border-[#DCE9FD]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 space-y-9 sm:space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.42, ease: PRO_EASE }}
            className="max-w-xl mx-auto text-center space-y-3"
          >
            <h2 className="font-display text-[1.75rem] sm:text-[2.6rem] font-extrabold tracking-[-0.03em] leading-[1.12] text-[#050A38] text-balance">
              Pourquoi Les Candidats
              <br />
              Choisissent Wemantche
            </h2>
            <p className="text-[14px] sm:text-[15px] text-[#64748B] leading-relaxed">
              Trois étapes fluides pour passer de vos notes brutes à un dossier
              de candidature prêt à envoyer.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Rédaction & Entretien IA */}
            <motion.article
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.42, delay: 0.04, ease: PRO_EASE }}
              onClick={() => openStudioTab('interview')}
              className="rounded-[26px] bg-white border border-[#E1EAF8] p-6 pb-0 flex flex-col justify-between gap-6 overflow-hidden shadow-[0_10px_30px_rgba(11,86,164,0.06)] hover:-translate-y-1 transition-transform duration-200 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                  <MessageSquare size={18} />
                </div>
                <h3 className="text-[17px] font-bold text-[#050A38]">
                  Rédaction Assistée par IA
                </h3>
                <p className="text-[13px] text-[#64748B] leading-relaxed">
                  Reformulez vos expériences avec des verbes d&apos;action et
                  préparez vos réponses d&apos;entretien en un clic.
                </p>
              </div>
              <div className="rounded-t-2xl border border-b-0 border-[#E1EAF8] bg-[#F4F8FF] p-3.5 space-y-2">
                <div className="rounded-xl bg-white border border-[#E1EAF8] p-2.5 text-[11px] text-[#334155]">
                  « Résume mon expérience React avec des résultats chiffrés »
                </div>
                <div className="rounded-xl bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] p-2.5 text-[11px] text-white font-medium">
                  Pilotage technique de 5 développeurs · −42 % de temps de chargement.
                </div>
              </div>
            </motion.article>

            {/* Card 2: Suivi candidatures */}
            <motion.article
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.42, delay: 0.1, ease: PRO_EASE }}
              onClick={() => openDashboardTab('applications')}
              className="rounded-[26px] bg-white border border-[#E1EAF8] p-6 pb-0 flex flex-col justify-between gap-6 overflow-hidden shadow-[0_10px_30px_rgba(11,86,164,0.06)] hover:-translate-y-1 transition-transform duration-200 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                  <Layers size={18} />
                </div>
                <h3 className="text-[17px] font-bold text-[#050A38]">
                  Suivi des Candidatures
                </h3>
                <p className="text-[13px] text-[#64748B] leading-relaxed">
                  Centralisez vos offres, relances et entretiens dans un tableau
                  de bord clair sans tableur compliqué.
                </p>
              </div>
              <div className="rounded-t-2xl border border-b-0 border-[#E1EAF8] bg-[#F4F8FF] p-3.5 space-y-2">
                {[
                  { co: 'AfriTech Solutions', status: 'Entretien', tone: 'bg-[#D1FAE5] text-[#059669]' },
                  { co: 'Atlantique Numérique', status: 'Envoyée', tone: 'bg-[#E1EAF8] text-[#334155]' },
                ].map((row) => (
                  <div
                    key={row.co}
                    className="rounded-xl bg-white border border-[#E1EAF8] px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-[11.5px] font-semibold text-[#050A38] truncate">
                      {row.co}
                    </span>
                    <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${row.tone}`}>
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </motion.article>

            {/* Card 3: Prêt en 3 étapes (Mini A4 Templates!) */}
            <motion.article
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.42, delay: 0.16, ease: PRO_EASE }}
              onClick={() => openStudioTab('editor')}
              className="rounded-[26px] bg-white border border-[#E1EAF8] p-6 pb-0 flex flex-col justify-between gap-6 overflow-hidden shadow-[0_10px_30px_rgba(11,86,164,0.06)] hover:-translate-y-1 transition-transform duration-200 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                  <Sparkles size={18} />
                </div>
                <h3 className="text-[17px] font-bold text-[#050A38]">
                  Prêt en 3 Étapes
                </h3>
                <p className="text-[13px] text-[#64748B] leading-relaxed">
                  Choisissez un modèle, complétez vos rubriques et téléchargez
                  immédiatement un PDF A4 prêt à envoyer.
                </p>
              </div>
              <div className="flex items-end justify-center gap-2 sm:gap-3 pt-1 max-w-full overflow-hidden">
                <div className="flex items-end justify-center gap-2 sm:gap-3 scale-[0.88] origin-bottom sm:scale-100">
                  <div className="rounded-t-xl border border-b-0 border-[#E1EAF8] overflow-hidden shadow-sm shrink-0">
                    <MiniA4Preview
                      doc={demoDoc}
                      template={mathewTemplate}
                      widthPx={116}
                    />
                  </div>
                  <div className="rounded-t-xl border border-b-0 border-[#E1EAF8] overflow-hidden shadow-sm shrink-0">
                    <MiniA4Preview
                      doc={demoDoc}
                      template={jonathanTemplate}
                      widthPx={116}
                    />
                  </div>
                </div>
              </div>
            </motion.article>
          </div>
        </div>
      </section>

      {/* 3.5. MCP & AI ASSISTANTS ECOSYSTEM SECTION */}
      <McpEcosystemSection />

      {/* 4. REAL A4 TEMPLATES SHOWCASE CAROUSEL */}
      <section
        id="modeles"
        className="py-12 sm:py-20 bg-gradient-to-b from-white via-[#F4F8FF] to-white scroll-mt-16"
      >
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.42, ease: PRO_EASE }}
            className="max-w-xl mx-auto text-center space-y-2.5"
          >
            <h2 className="font-display text-[1.75rem] sm:text-[2.45rem] font-extrabold tracking-[-0.03em] text-[#050A38] text-balance">
              20 Modèles A4 Fidèles et Gratuits
            </h2>
            <p className="text-[14px] text-[#64748B]">
              Cliquez sur un modèle pour l&apos;ouvrir instantanément dans le Studio CV.
            </p>
          </motion.div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={carouselOffset}
              initial={{ opacity: 0, x: carouselDir * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: carouselDir * -20 }}
              transition={{ duration: 0.24, ease: PRO_EASE }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 justify-items-center"
            >
              {showcaseTemplates
                .slice(carouselOffset, carouselOffset + visibleCount)
                .map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleOpenTemplate(tpl)}
                    className="group w-full max-w-[260px] rounded-[22px] bg-white border border-[#E1EAF8] p-3 shadow-[0_10px_28px_rgba(17,17,20,0.05)] hover:shadow-[0_18px_42px_rgba(11,86,164,0.16)] hover:-translate-y-1 active:scale-[0.99] transition-all text-left cursor-pointer"
                  >
                    <div className="rounded-xl overflow-hidden border border-[#E1EAF8] flex justify-center bg-white">
                      <MiniA4Preview
                        doc={demoDoc}
                        template={tpl}
                        widthPx={228}
                      />
                    </div>
                    <div className="pt-3 px-1 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-[#050A38] truncate">
                          {tpl.name}
                        </p>
                        <p className="text-[11px] text-[#64748B] truncate">
                          {tpl.style}
                        </p>
                      </div>
                      <span className="text-[10.5px] font-mono tabular-nums font-semibold text-[#0B56A4] bg-[#F4F8FF] px-2 py-0.5 rounded-full shrink-0">
                        ATS {tpl.ats}%
                      </span>
                    </div>
                  </button>
                ))}
            </motion.div>
          </AnimatePresence>

          {/* Circular pagination buttons matching reference */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setCarouselDir(-1);
                setCarouselOffset((prev) => Math.max(0, prev - 1));
              }}
              disabled={carouselOffset === 0}
              aria-label="Modèles précédents"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full border border-[#DCE9FD] bg-white text-[#050A38] hover:bg-[#F4F8FF] active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-[transform,background-color] cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setCarouselDir(1);
                setCarouselOffset((prev) => Math.min(maxOffset, prev + 1));
              }}
              disabled={carouselOffset >= maxOffset}
              aria-label="Modèles suivants"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full border border-[#DCE9FD] bg-white text-[#050A38] hover:bg-[#F4F8FF] active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-[transform,background-color] cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* 5. PRICING / CREDITS PLANS */}
      <section id="tarifs" className="py-12 sm:py-24 bg-white scroll-mt-16">
        <div className="max-w-[1080px] mx-auto px-4 sm:px-6 space-y-9 sm:space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.42, ease: PRO_EASE }}
            className="max-w-lg mx-auto text-center space-y-2.5"
          >
            <h2 className="font-display text-[1.75rem] sm:text-[2.6rem] font-extrabold tracking-[-0.03em] leading-[1.12] text-[#050A38] text-balance">
              Un Modèle Simple, Transparent Et Sans Surprise
            </h2>
            <p className="text-[14px] text-[#64748B]">
              Modèles de CV à prix fixe en achat unique. Abonnement mensuel pour les modifications IA
              et votre CV en ligne public.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
            {/* Pillar 1: Modèles CV à prix fixe */}
            <motion.article
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.44, delay: 0.04, ease: PRO_EASE }}
              className="rounded-[24px] bg-[#F4F8FF] border border-[#E1EAF8] p-5 sm:p-7 flex flex-col justify-between gap-7 sm:gap-8 hover:-translate-y-1 transition-transform duration-200"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                    <FileText size={15} />
                  </span>
                  <h3 className="text-[16px] font-bold text-[#050A38]">
                    Modèles de CV
                  </h3>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="font-display text-[1.85rem] sm:text-[2.2rem] font-extrabold tracking-tight tabular-nums text-[#050A38]">
                    Prix fixe
                  </span>
                  <span className="text-xs text-[#64748B]">achat unique</span>
                </div>
                <ul className="space-y-3 text-[13px] text-[#334155]">
                  {[
                    '20 modèles A4 professionnels',
                    'Payez une seule fois par modèle',
                    'Édition manuelle illimitée à vie',
                    'Lettre de motivation assortie',
                    'Export PDF A4 haute fidélité',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        size={15}
                        className="text-[#0B56A4] shrink-0 mt-0.5"
                        strokeWidth={2.5}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setRoute('templates')}
                className="w-full h-11 rounded-full bg-white hover:bg-[#F4F8FF] border border-[#CFE1FD] text-[#050A38] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Voir les modèles
              </button>
            </motion.article>

            {/* Pillar 2: Highlighted Blue Card (Pack IA Mensuel) */}
            <motion.article
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.44, delay: 0.1, ease: PRO_EASE }}
              className="rounded-[24px] bg-gradient-to-b from-[#0B56A4] via-[#1D4ED8] to-[#082A73] text-white p-5 sm:p-7 flex flex-col justify-between gap-7 sm:gap-8 shadow-[0_24px_56px_rgba(11,86,164,0.28)] hover:-translate-y-1 transition-transform duration-200"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center">
                      <Sparkles size={15} />
                    </span>
                    <h3 className="text-[16px] font-bold">
                      {aiMonthlyPlan?.name || 'Pack IA Mensuel'}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white text-[#0B56A4] text-[10.5px] font-bold whitespace-nowrap">
                    Populaire
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="font-display text-[1.85rem] sm:text-[2.2rem] font-extrabold tracking-tight tabular-nums text-white">
                    {(aiMonthlyPlan?.priceXof ?? 2000).toLocaleString('fr-FR')} FCFA
                  </span>
                  <span className="text-xs text-white/80">/ mois</span>
                </div>
                <ul className="space-y-3 text-[13px] text-white/92">
                  {[
                    'Modifications IA illimitées',
                    'Analyseur ATS ciblé par offre',
                    'Réécriture IA & import intelligent',
                    'Rédaction de lettres personnalisées',
                    'Simulation d’entretien IA',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        size={15}
                        className="text-white shrink-0 mt-0.5"
                        strokeWidth={2.5}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => openDashboardTab('credits')}
                className="w-full h-11 rounded-full bg-white hover:bg-[#F4F8FF] text-[#0B56A4] text-[13px] font-bold transition-colors cursor-pointer shadow-sm"
              >
                Activer l&apos;abonnement IA
              </button>
            </motion.article>

            {/* Pillar 3: CV en ligne Mensuel */}
            <motion.article
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.44, delay: 0.16, ease: PRO_EASE }}
              className="rounded-[24px] bg-[#F4F8FF] border border-[#E1EAF8] p-5 sm:p-7 flex flex-col justify-between gap-7 sm:gap-8 hover:-translate-y-1 transition-transform duration-200"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#DBEAFE] text-[#0B56A4] flex items-center justify-center">
                    <Layers size={15} />
                  </span>
                  <h3 className="text-[16px] font-bold text-[#050A38]">
                    {onlineCvMonthlyPlan?.name || 'CV en ligne Mensuel'}
                  </h3>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="font-display text-[1.85rem] sm:text-[2.2rem] font-extrabold tracking-tight tabular-nums text-[#050A38]">
                    {(onlineCvMonthlyPlan?.priceXof ?? 1500).toLocaleString('fr-FR')} FCFA
                  </span>
                  <span className="text-xs text-[#64748B]">/ mois</span>
                </div>
                <ul className="space-y-3 text-[13px] text-[#334155]">
                  {[
                    'Portfolio public hébergé 24/7',
                    'Lien personnalisé professionnel',
                    'Formulaire de contact recruteur',
                    'Statistiques de vues en temps réel',
                    `Pack Complet dispo : ${(bundleMonthlyPlan?.priceXof ?? 3000).toLocaleString('fr-FR')} FCFA/mois`,
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        size={15}
                        className="text-[#0B56A4] shrink-0 mt-0.5"
                        strokeWidth={2.5}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => openDashboardTab('credits')}
                className="w-full h-11 rounded-full bg-white hover:bg-[#F4F8FF] border border-[#CFE1FD] text-[#050A38] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Publier mon CV en ligne
              </button>
            </motion.article>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.38, delay: 0.1, ease: PRO_EASE }}
            className="flex justify-center pt-1"
          >
            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              className="h-10 pl-5 pr-1.5 rounded-full bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] text-white text-[13px] font-semibold inline-flex items-center gap-2.5 shadow-[0_10px_24px_rgba(11,86,164,0.24)] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>Voir toutes les formules</span>
              <span className="w-7 h-7 rounded-full bg-white text-[#0B56A4] flex items-center justify-center shrink-0">
                <ArrowRight size={13} strokeWidth={2.5} />
              </span>
            </button>
          </motion.div>
        </div>
      </section>

      {/* 6. LUMINOUS SKY-BLUE CTA BANNER */}
      <section className="py-8 sm:py-12 bg-white">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div
            className="relative overflow-hidden rounded-[24px] sm:rounded-[34px] px-5 py-12 sm:px-14 sm:py-22 text-center text-white shadow-[0_28px_68px_-18px_rgba(11,86,164,0.34)]"
            style={{
              backgroundImage: [
                'radial-gradient(56% 72% at 50% 108%, rgba(96, 165, 250, 0.45) 0%, transparent 72%)',
                'radial-gradient(40% 55% at 15% 18%, rgba(92, 165, 255, 0.55) 0%, transparent 75%)',
                'linear-gradient(135deg, #0B56A4 0%, #1D4ED8 52%, #082A73 100%)',
              ].join(', '),
            }}
          >
            {/* Top-left glossy 3D Heart */}
            <motion.svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              initial={{ rotate: -14, y: 0 }}
              animate={{ y: [-4, 4, -4] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:block pointer-events-none select-none absolute left-[7%] lg:left-[12%] top-[14%] w-18 h-18 lg:w-24 lg:h-24 drop-shadow-[0_18px_24px_rgba(180,35,62,0.34)] motion-reduce:animate-none"
            >
              <defs>
                <radialGradient id="ctaHeartBase" cx="35%" cy="28%" r="72%">
                  <stop offset="0%" stopColor="#FF9EA8" />
                  <stop offset="32%" stopColor="#FF4F66" />
                  <stop offset="76%" stopColor="#E12543" />
                  <stop offset="100%" stopColor="#A9122F" />
                </radialGradient>
                <radialGradient id="ctaHeartRim" cx="72%" cy="82%" r="55%">
                  <stop offset="0%" stopColor="#FFD2DA" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#FFD2DA" stopOpacity="0" />
                </radialGradient>
              </defs>
              <path
                d="M60 100 C54 95 16 69 16 40 C16 23 29 12 43 12 C51 12 57 16 60 22 C63 16 69 12 77 12 C91 12 104 23 104 40 C104 69 66 95 60 100 Z"
                fill="url(#ctaHeartBase)"
              />
              <path
                d="M60 100 C54 95 16 69 16 40 C16 23 29 12 43 12 C51 12 57 16 60 22 C63 16 69 12 77 12 C91 12 104 23 104 40 C104 69 66 95 60 100 Z"
                fill="url(#ctaHeartRim)"
              />
              <ellipse
                cx="39"
                cy="33"
                rx="13"
                ry="8"
                transform="rotate(-28 39 33)"
                fill="#FFFFFF"
                opacity="0.72"
              />
              <circle cx="77" cy="27" r="4.5" fill="#FFFFFF" opacity="0.55" />
            </motion.svg>

            {/* Bottom-left glossy pastel-pink % symbol (Score ATS) */}
            <motion.svg
              aria-hidden="true"
              viewBox="0 0 110 110"
              initial={{ rotate: 10 }}
              animate={{ y: [4, -4, 4] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:block pointer-events-none select-none absolute left-[4%] lg:left-[8%] bottom-[8%] w-16 h-16 lg:w-22 lg:h-22 drop-shadow-[0_14px_20px_rgba(37,99,235,0.28)] motion-reduce:animate-none"
            >
              <defs>
                <linearGradient id="ctaPctGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="48%" stopColor="#DBEAFE" />
                  <stop offset="100%" stopColor="#BAE6FD" />
                </linearGradient>
              </defs>
              <line
                x1="28"
                y1="82"
                x2="82"
                y2="28"
                stroke="url(#ctaPctGrad)"
                strokeWidth="15"
                strokeLinecap="round"
              />
              <circle
                cx="31"
                cy="34"
                r="14"
                fill="none"
                stroke="url(#ctaPctGrad)"
                strokeWidth="11"
              />
              <circle
                cx="79"
                cy="76"
                r="14"
                fill="none"
                stroke="url(#ctaPctGrad)"
                strokeWidth="11"
              />
            </motion.svg>

            {/* Top-right glossy 3D Paper Sailboat / Launch Icon */}
            <motion.svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              initial={{ rotate: 18 }}
              animate={{ y: [-5, 5, -5] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:block pointer-events-none select-none absolute right-[8%] lg:right-[13%] top-[10%] w-18 h-18 lg:w-24 lg:h-24 drop-shadow-[0_16px_22px_rgba(24,78,184,0.34)] motion-reduce:animate-none"
            >
              <defs>
                <linearGradient id="ctaSailLeft" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#BAE6FD" />
                </linearGradient>
                <linearGradient id="ctaSailRight" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F5F3FF" />
                  <stop offset="100%" stopColor="#93C5FD" />
                </linearGradient>
                <linearGradient id="ctaHull" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFE17D" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
              </defs>
              {/* Main sails */}
              <path d="M58 18 L58 76 L24 72 Z" fill="url(#ctaSailLeft)" />
              <path d="M62 24 L94 74 L62 76 Z" fill="url(#ctaSailRight)" />
              {/* Mast */}
              <rect x="57" y="16" width="5" height="62" rx="2.5" fill="#FBBF24" />
              {/* Golden hull */}
              <path
                d="M16 74 L104 74 C100 91 84 96 60 96 C36 96 20 91 16 74 Z"
                fill="url(#ctaHull)"
              />
              <path
                d="M24 78 L96 78"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.55"
              />
            </motion.svg>

            {/* Bottom-right glossy golden coin/medallion */}
            <motion.svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              initial={{ rotate: -12 }}
              animate={{ y: [5, -4, 5] }}
              transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:block pointer-events-none select-none absolute right-[5%] lg:right-[10%] -bottom-4 w-20 h-20 lg:w-26 lg:h-26 drop-shadow-[0_18px_24px_rgba(180,98,8,0.34)] motion-reduce:animate-none"
            >
              <defs>
                <radialGradient id="ctaCoinOuter" cx="35%" cy="28%" r="72%">
                  <stop offset="0%" stopColor="#FFF2B2" />
                  <stop offset="48%" stopColor="#FBBF24" />
                  <stop offset="100%" stopColor="#D97706" />
                </radialGradient>
                <radialGradient id="ctaCoinInner" cx="38%" cy="32%" r="65%">
                  <stop offset="0%" stopColor="#FFE58A" />
                  <stop offset="70%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#B45309" />
                </radialGradient>
              </defs>
              <circle cx="60" cy="60" r="48" fill="url(#ctaCoinOuter)" />
              <circle cx="60" cy="60" r="36" fill="url(#ctaCoinInner)" opacity="0.92" />
              <circle
                cx="60"
                cy="60"
                r="36"
                fill="none"
                stroke="#FFF7D6"
                strokeWidth="3"
                opacity="0.65"
              />
              {/* Crisp glossy checkmark inside medallion */}
              <path
                d="M44 61 L55 72 L78 48"
                fill="none"
                stroke="#FFFBEB"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </motion.svg>

            {/* Centered Punchy Stacked Headline + Subtitle + Actions */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.45, ease: PRO_EASE }}
              className="relative z-10 max-w-2xl mx-auto space-y-5"
            >
              <h2 className="font-display text-[1.95rem] sm:text-[3.4rem] lg:text-[4.1rem] font-extrabold tracking-[-0.04em] leading-[1.04] sm:leading-[0.98] text-white text-balance drop-shadow-[0_2px_12px_rgba(24,84,186,0.22)]">
                Créez. Optimisez.
                <br />
                Exportez. Et
                <br />
                Décrochez.
              </h2>

              <p className="text-[13.5px] sm:text-[15.5px] font-medium text-white/92 leading-relaxed max-w-lg mx-auto">
                La plateforme tout-en-un pour rédiger un CV A4 compatible ATS,
                l&apos;adapter à chaque offre et décrocher vos prochains entretiens.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 max-w-[300px] sm:max-w-none mx-auto">
                <button
                  type="button"
                  onClick={() => openStudioTab('editor')}
                  className="h-11 px-6 rounded-xl bg-white hover:bg-[#F4F8FF] text-[#0B56A4] text-[13.5px] font-bold w-full sm:w-auto inline-flex items-center justify-center gap-2 shadow-[0_12px_28px_-6px_rgba(16,58,138,0.28)] transition-all hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
                >
                  <FileText size={16} />
                  <span>Créer mon CV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoute('templates');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="h-11 px-6 rounded-xl bg-white/18 hover:bg-white/28 border border-white/35 backdrop-blur-xs text-white text-[13.5px] font-semibold w-full sm:w-auto inline-flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
                >
                  <span>Voir les modèles</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 7. FAQ ACCORDÉON */}
      <section id="faq" className="py-12 sm:py-20 bg-white scroll-mt-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.42, ease: PRO_EASE }}
            className="text-center space-y-2.5"
          >
            <h2 className="font-display text-[1.75rem] sm:text-[2.45rem] font-extrabold tracking-[-0.03em] text-[#050A38] text-balance">
              Questions Fréquentes
            </h2>
            <p className="text-[14px] text-[#64748B]">
              Tout savoir sur l&apos;import PDF/Word, l&apos;analyse ATS et vos
              données.
            </p>
          </motion.div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const btnId = `faq-trigger-${idx}`;
              const panelId = `faq-panel-${idx}`;

              return (
                <div
                  key={item.question}
                  className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-2xl overflow-hidden"
                >
                  <h3>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer hover:bg-[#EDF5FF] transition-colors"
                    >
                      <span className="text-[14px] sm:text-[15px] font-bold text-[#050A38] leading-snug">
                        {item.question}
                      </span>
                      <ChevronDown
                        size={18}
                        className={`shrink-0 text-[#0B56A4] transition-transform duration-200 ${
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
                        <div className="px-4 sm:px-6 pb-5 pt-1 text-[13.5px] text-[#475569] leading-relaxed border-t border-[#DCE9FD]/70">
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

      {/* 8. TESTIMONIALS 2x2 GRID: "De vrais parcours. De vrais résultats." */}
      <section className="pt-8 pb-14 sm:pb-24 bg-white">
        <div className="max-w-[980px] mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.42, ease: PRO_EASE }}
            className="text-center space-y-2"
          >
            <h2 className="font-display text-[1.75rem] sm:text-[2.5rem] font-extrabold tracking-[-0.03em] text-[#050A38] text-balance">
              De Vrais Parcours. De Vrais Résultats.
            </h2>
            <p className="text-[14px] text-[#64748B]">
              Des candidats satisfaits qui préparent leurs entretiens avec
              Wemantche.
            </p>
          </motion.div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={testimonialPage}
              initial={{ opacity: 0, x: testimonialDir * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: testimonialDir * -16 }}
              transition={{ duration: 0.24, ease: PRO_EASE }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5"
            >
              {currentTestimonials.map((t) => (
                <article
                  key={t.name}
                  className="rounded-[20px] bg-[#F4F8FF] border border-[#E1EAF8] p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={t.avatar}
                        alt={t.name}
                        width={40}
                        height={40}
                        loading="lazy"
                        className="w-10 h-10 rounded-full object-cover border border-white shadow-xs shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#050A38] truncate">
                          {t.name}
                        </p>
                        <p className="text-[11.5px] text-[#64748B] truncate">
                          {t.role}
                        </p>
                      </div>
                    </div>
                    <p className="text-[13px] text-[#334155] leading-relaxed">
                      « {t.quote} »
                    </p>
                  </div>

                  <div className="flex items-center gap-1" aria-label={`${t.stars} étoiles sur 5`}>
                    {Array.from({ length: t.stars }).map((_, sIdx) => (
                      <Star
                        key={sIdx}
                        size={14}
                        className="text-[#F5A623] fill-[#F5A623]"
                      />
                    ))}
                  </div>
                </article>
              ))}
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTestimonialDir(-1);
                setTestimonialPage((p) =>
                  p === 0 ? TESTIMONIAL_PAGES.length - 1 : p - 1
                );
              }}
              aria-label="Avis précédents"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full border border-[#DCE9FD] bg-white text-[#050A38] hover:bg-[#F4F8FF] active:scale-95 flex items-center justify-center transition-[transform,background-color] cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setTestimonialDir(1);
                setTestimonialPage((p) => (p + 1) % TESTIMONIAL_PAGES.length);
              }}
              aria-label="Avis suivants"
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full border border-[#DCE9FD] bg-white text-[#050A38] hover:bg-[#F4F8FF] active:scale-95 flex items-center justify-center transition-[transform,background-color] cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
