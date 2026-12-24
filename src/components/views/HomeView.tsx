import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileUp,
  Layers,
  MessageSquare,
  ShieldCheck,
  Target,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import { CVRenderer } from '../renderers/CVRenderer';
import { McpEcosystemSection } from '../sections/McpEcosystemSection';
import { PricingSection } from '../sections/PricingSection';
import type { CVDocument, CVTemplate } from '../../types/wemantche';

const AVATAR_1 = '/src/assets/images/avatar_candidat_1_1797681449391.jpg';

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
      'Oui. L’import analyse le texte de votre fichier PDF ou Word, répartit les informations dans les 13 rubriques et ouvre votre brouillon directement dans l’aperçu A4.',
  },
  {
    question: 'Où sont enregistrés mes CV et mes informations personnelles ?',
    answer:
      'Lorsque vous êtes connecté, vos documents sont enregistrés sur votre compte et synchronisés avec le serveur. Vous pouvez consulter, dupliquer ou supprimer vos fichiers à tout moment depuis « Mon espace ».',
  },
  {
    question: 'Le format A4 est-il compatible avec les logiciels de recrutement (ATS) ?',
    answer:
      'Oui. Chaque modèle suit une structure lisible au format A4. L’analyseur ATS permet de comparer votre CV à une offre précise pour repérer les mots-clés absents.',
  },
  {
    question: 'Comment fonctionne l’export en PDF A4 ?',
    answer:
      'Le studio utilise une mise en page d’impression A4 dédiée qui masque l’interface d’édition lors de l’export afin de produire un PDF fidèle à l’aperçu.',
  },
  {
    question: 'Puis-je rédiger une lettre de motivation assortie à mon CV ?',
    answer:
      'Oui. Le Studio Lettre reprend vos coordonnées et votre style de CV, propose 12 en-têtes A4 assortis et permet de rédiger par structure type ou avec assistance avant export PDF.',
  },
  {
    question: 'Comment fonctionnent les crédits et les Pass ?',
    answer:
      'La prévisualisation et l’édition manuelle sont libres. Vous réglez uniquement lorsque vous débloquez un modèle (4 utilisations CV et 4 exports PDF par modèle, jusqu’à 16 exports), activez un Pass ou publiez un portfolio en ligne.',
  },
];

const USE_CASES = [
  {
    label: 'Premier emploi et stage',
    title: 'Structurer un parcours court sans le vider de son sens',
    detail:
      'Les 13 rubriques optionnelles masquent automatiquement les blocs vides pour valoriser vos projets académiques, stages, langues et compétences techniques.',
  },
  {
    label: 'Candidature ciblée',
    title: 'Adapter le CV et la lettre à une offre précise',
    detail:
      'Dupliquez une base, comparez-la au texte de l’annonce avec l’analyseur ATS et exportez une lettre de motivation reprenant le même en-tête A4.',
  },
  {
    label: 'Profil expérimenté',
    title: 'Présenter un dossier complet en PDF et en ligne',
    detail:
      'Associez un CV A4 imprimable à une page web publique avec adresse personnalisée, formulaire de contact recruteur et suivi des candidatures.',
  },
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

const PRO_EASE = [0.22, 1, 0.36, 1] as const;

export function HomeView() {
  const {
    user,
    openStudioTab,
    openDashboardTab,
    openImportModal,
    setRoute,
    openTemplateInStudio,
  } = useWemantche();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [carouselOffset, setCarouselOffset] = useState(0);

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

  const visibleCount = 4;
  const maxOffset = Math.max(0, showcaseTemplates.length - visibleCount);

  const handleOpenTemplate = (tpl: CVTemplate) => {
    openTemplateInStudio(tpl.id);
  };

  const featuresList = [
    {
      Icon: FileUp,
      title: 'Import PDF et Word',
      desc: 'Importez votre ancien CV et laissez l’outil ranger vos expériences et formations dans les rubriques structurées.',
      onClick: openImportModal,
    },
    {
      Icon: Target,
      title: 'Analyseur ATS par offre',
      desc: 'Comparez votre document à une offre d’emploi réelle pour repérer les mots-clés attendus avant d’envoyer.',
      onClick: () => openDashboardTab('ats'),
    },
    {
      Icon: FileText,
      title: 'Lettres assorties',
      desc: '12 en-têtes A4 reprenant vos coordonnées et la mise en forme de votre CV, prêts à exporter en PDF.',
      onClick: () => openDashboardTab('letter'),
    },
    {
      Icon: ShieldCheck,
      title: 'Compte synchronisé',
      desc: 'Vos CV et candidatures sont sauvegardés sur votre compte. Dupliquez ou supprimez vos documents librement.',
      onClick: () =>
        openDashboardTab(user?.role === 'administrateur' ? 'admin' : 'overview'),
    },
  ];

  return (
    <div className="bg-white text-[#050A38] pt-[66px]">
      {/* 1. EDITORIAL SPLIT HERO */}
      <section
        id="accueil"
        className="border-b border-[#DCE5F2] bg-white"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Clear Editorial Pitch */}
          <div className="lg:col-span-6 space-y-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
              Studio de candidature · Format A4
            </p>

            <h1 className="font-display text-[2.15rem] sm:text-[2.9rem] lg:text-[3.25rem] font-extrabold tracking-[-0.03em] leading-[1.08] text-[#050A38] text-balance">
              Préparez un CV A4 clair et prêt pour les recruteurs.
            </h1>

            <p className="text-[15px] sm:text-[16px] text-[#475569] leading-[1.65] max-w-[52ch]">
              Rédigez ou importez votre ancien fichier PDF ou Word, structurez
              vos rubriques, vérifiez la lisibilité ATS et exportez un document
              imprimable accompagné d’une lettre assortie.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => openStudioTab('editor')}
                className="h-11 px-6 rounded-lg bg-[#050A38] hover:bg-[#0B56A4] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
              >
                <FileText size={16} strokeWidth={1.75} />
                <span>Créer mon CV</span>
              </button>

              <button
                type="button"
                onClick={openImportModal}
                className="h-11 px-5 rounded-lg bg-white hover:bg-[#F6F8FC] border border-[#DCE5F2] text-[#050A38] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4]"
              >
                <Upload size={15} strokeWidth={1.75} className="text-[#0B56A4]" />
                <span>Importer PDF ou Word</span>
              </button>
            </div>

            <dl className="pt-5 border-t border-[#DCE5F2] grid grid-cols-3 gap-4 max-w-[460px]">
              <div>
                <dt className="text-[11.5px] text-[#64748B]">Modèles CV</dt>
                <dd className="font-mono text-[18px] font-bold text-[#050A38] tabular-nums">
                  {CV_TEMPLATES.length}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#64748B]">En-têtes lettre</dt>
                <dd className="font-mono text-[18px] font-bold text-[#050A38] tabular-nums">
                  12
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#64748B]">Format natif</dt>
                <dd className="font-mono text-[18px] font-bold text-[#050A38] tabular-nums">
                  210×297
                </dd>
              </div>
            </dl>
          </div>

          {/* Right: Real A4 Sheet Showcase on Tinted Paper Desk */}
          <div className="lg:col-span-6">
            <div className="bg-[#F6F8FC] border border-[#DCE5F2] rounded-2xl p-6 sm:p-8 flex items-end justify-center gap-4 overflow-hidden">
              <button
                type="button"
                onClick={() => openTemplateInStudio(mathewTemplate.id)}
                aria-label={`Ouvrir le modèle ${mathewTemplate.name} dans le studio`}
                className="group relative bg-white border border-[#DCE5F2] rounded-md overflow-hidden shadow-[0_12px_32px_-12px_rgba(5,10,56,0.18)] cursor-pointer transition-transform duration-200 hover:-translate-y-1 shrink-0"
              >
                <MiniA4Preview
                  doc={demoDoc}
                  template={mathewTemplate}
                  widthPx={248}
                />
              </button>

              <button
                type="button"
                onClick={() => openTemplateInStudio(jonathanTemplate.id)}
                aria-label={`Ouvrir le modèle ${jonathanTemplate.name} dans le studio`}
                className="hidden sm:block group relative bg-white border border-[#DCE5F2] rounded-md overflow-hidden shadow-[0_10px_28px_-12px_rgba(5,10,56,0.14)] cursor-pointer transition-transform duration-200 hover:-translate-y-1 shrink-0 mb-4"
              >
                <MiniA4Preview
                  doc={demoDoc}
                  template={jonathanTemplate}
                  widthPx={172}
                />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px] text-[#64748B]">
              <span>Aperçu réel généré par le moteur A4 · Données d’exemple</span>
              <button
                type="button"
                onClick={() => {
                  setRoute('templates');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="font-semibold text-[#0B56A4] hover:text-[#050A38] whitespace-nowrap cursor-pointer"
              >
                Voir le catalogue
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ASYMMETRIC FEATURES SECTION */}
      <section
        id="fonctionnalites"
        className="py-16 sm:py-24 bg-white border-b border-[#DCE5F2] scroll-mt-16"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Structured Editorial Index */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-3 max-w-[54ch]">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
                Fonctionnalités
              </p>
              <h2 className="font-display text-[1.95rem] sm:text-[2.45rem] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#050A38]">
                L’essentiel pour rédiger et suivre vos candidatures
              </h2>
              <p className="text-[15px] text-[#475569] leading-[1.6]">
                Chaque outil répond à une étape précise : récupérer l’existant,
                adapter le contenu à une offre et exporter un fichier propre.
              </p>
            </div>

            <div className="divide-y divide-[#DCE5F2] border-y border-[#DCE5F2]">
              {featuresList.map(({ Icon, title, desc, onClick }) => (
                <button
                  key={title}
                  type="button"
                  onClick={onClick}
                  className="group w-full py-5 flex items-start gap-4 text-left hover:bg-[#F6F8FC]/60 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#F6F8FC] border border-[#DCE5F2] text-[#0B56A4] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon size={17} strokeWidth={1.75} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <h3 className="text-[15.5px] font-bold text-[#050A38] flex items-center gap-2">
                      <span>{title}</span>
                      <ArrowRight
                        size={14}
                        strokeWidth={1.75}
                        className="text-[#64748B] opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                    </h3>
                    <p className="text-[13.5px] text-[#475569] leading-relaxed">
                      {desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Solid Ink Studio Preview Anchor */}
          <div className="lg:col-span-5">
            <div
              onClick={() => openStudioTab('editor')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') openStudioTab('editor');
              }}
              className="rounded-2xl bg-[#050A38] text-white p-6 sm:p-7 pb-0 flex flex-col justify-between gap-6 cursor-pointer group overflow-hidden"
            >
              <div className="space-y-2">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#9EC5FF]">
                  Rendu direct
                </p>
                <h3 className="font-display text-[21px] font-bold tracking-[-0.02em]">
                  Édition par rubriques avec aperçu A4
                </h3>
                <p className="text-[13.5px] text-white/75 leading-relaxed">
                  Vos modifications apparaissent immédiatement sur la feuille à
                  droite, aux proportions exactes de l’impression.
                </p>
              </div>

              <div className="flex justify-center pt-1">
                <div className="bg-white rounded-t-md border border-b-0 border-white/20 overflow-hidden transition-transform duration-200 group-hover:-translate-y-1">
                  <MiniA4Preview
                    doc={demoDoc}
                    template={cobaltTemplate}
                    widthPx={260}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. NUMBERED 3-STEP WORKFLOW LEDGER (not 3 identical floating cards) */}
      <section className="py-16 sm:py-24 bg-[#F6F8FC] border-b border-[#DCE5F2]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
              Méthode
            </p>
            <h2 className="font-display text-[1.9rem] sm:text-[2.35rem] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#050A38]">
              De vos notes brutes à un dossier prêt à envoyer
            </h2>
          </div>

          <div className="bg-white border border-[#DCE5F2] rounded-2xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#DCE5F2]">
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              className="p-6 sm:p-7 text-left space-y-4 hover:bg-[#F6F8FC]/60 transition-colors cursor-pointer"
            >
              <span className="font-mono text-[12px] font-semibold text-[#0B56A4]">
                01
              </span>
              <div className="space-y-2">
                <h3 className="text-[17px] font-bold text-[#050A38]">
                  Choisissez un modèle et remplissez vos rubriques
                </h3>
                <p className="text-[13.5px] text-[#475569] leading-relaxed">
                  Importez un fichier existant ou saisissez vos expériences.
                  Seules les rubriques renseignées s’affichent sur le CV.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0B56A4]">
                <span>Ouvrir le studio</span>
                <ArrowRight size={13} strokeWidth={1.75} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openStudioTab('interview')}
              className="p-6 sm:p-7 text-left space-y-4 hover:bg-[#F6F8FC]/60 transition-colors cursor-pointer"
            >
              <span className="font-mono text-[12px] font-semibold text-[#0B56A4]">
                02
              </span>
              <div className="space-y-2">
                <h3 className="text-[17px] font-bold text-[#050A38]">
                  Affinez votre texte et préparez l’entretien
                </h3>
                <p className="text-[13.5px] text-[#475569] leading-relaxed">
                  Reformulez vos réalisations, rédigez une lettre assortie et
                  travaillez vos réponses aux questions probables.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0B56A4]">
                <MessageSquare size={13} strokeWidth={1.75} />
                <span>Préparer un entretien</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => openDashboardTab('applications')}
              className="p-6 sm:p-7 text-left space-y-4 hover:bg-[#F6F8FC]/60 transition-colors cursor-pointer"
            >
              <span className="font-mono text-[12px] font-semibold text-[#0B56A4]">
                03
              </span>
              <div className="space-y-2">
                <h3 className="text-[17px] font-bold text-[#050A38]">
                  Exportez en PDF et suivez chaque candidature
                </h3>
                <p className="text-[13.5px] text-[#475569] leading-relaxed">
                  Téléchargez votre PDF A4 net et centralisez vos envois,
                  relances et retours recruteurs dans votre tableau de bord.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0B56A4]">
                <Layers size={13} strokeWidth={1.75} />
                <span>Voir le suivi</span>
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 3.5. MCP & AI ASSISTANTS ECOSYSTEM SECTION */}
      <McpEcosystemSection />

      {/* 4. REAL A4 TEMPLATES SHOWCASE CAROUSEL */}
      <section
        id="modeles"
        className="py-16 sm:py-24 bg-white border-b border-[#DCE5F2] scroll-mt-16"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
                Catalogue A4
              </p>
              <h2 className="font-display text-[1.9rem] sm:text-[2.35rem] font-extrabold tracking-[-0.025em] text-[#050A38]">
                {CV_TEMPLATES.length} modèles de CV et 12 en-têtes de lettres
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCarouselOffset((prev) => Math.max(0, prev - 1))}
                disabled={carouselOffset === 0}
                aria-label="Modèles précédents"
                className="w-9 h-9 rounded-lg border border-[#DCE5F2] bg-white text-[#050A38] hover:bg-[#F6F8FC] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => setCarouselOffset((prev) => Math.min(maxOffset, prev + 1))}
                disabled={carouselOffset >= maxOffset}
                aria-label="Modèles suivants"
                className="w-9 h-9 rounded-lg border border-[#DCE5F2] bg-white text-[#050A38] hover:bg-[#F6F8FC] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight size={16} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoute('templates');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="ml-1 h-9 px-3.5 rounded-lg border border-[#DCE5F2] bg-[#F6F8FC] hover:bg-[#050A38] text-[#050A38] hover:text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Tout voir
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={carouselOffset}
              initial={prefersReducedMotion ? false : { opacity: 0.7 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0.7 }}
              transition={{ duration: 0.16, ease: PRO_EASE }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 justify-items-center"
            >
              {showcaseTemplates
                .slice(carouselOffset, carouselOffset + visibleCount)
                .map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleOpenTemplate(tpl)}
                    className="group w-full max-w-[270px] bg-[#F6F8FC] border border-[#DCE5F2] hover:border-[#0B56A4] rounded-xl p-3.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="rounded-md overflow-hidden border border-[#DCE5F2] flex justify-center bg-white shadow-[0_8px_20px_-12px_rgba(5,10,56,0.18)]">
                      <MiniA4Preview
                        doc={demoDoc}
                        template={tpl}
                        widthPx={228}
                      />
                    </div>
                    <div className="pt-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#050A38] truncate">
                          {tpl.name}
                        </p>
                        <p className="text-[11.5px] text-[#64748B] truncate">
                          {tpl.style}
                        </p>
                      </div>
                      <ArrowRight
                        size={14}
                        strokeWidth={1.75}
                        className="text-[#64748B] group-hover:text-[#0B56A4] shrink-0 transition-colors"
                      />
                    </div>
                  </button>
                ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 5. PRICING / SUBSCRIPTIONS SECTION */}
      <PricingSection />

      {/* 6. USE CASES (replaces invented demo testimonials & star ratings) */}
      <section className="py-16 sm:py-24 bg-[#F6F8FC] border-b border-[#DCE5F2]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-xl space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
              Cas d’usage
            </p>
            <h2 className="font-display text-[1.9rem] sm:text-[2.35rem] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#050A38]">
              Conçu pour les réalités de la recherche d’emploi
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {USE_CASES.map((item) => (
              <article
                key={item.label}
                className="bg-white border border-[#DCE5F2] rounded-xl p-6 space-y-3"
              >
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0B56A4]">
                  {item.label}
                </p>
                <h3 className="text-[16.5px] font-bold text-[#050A38] leading-snug">
                  {item.title}
                </h3>
                <p className="text-[13.5px] text-[#475569] leading-relaxed">
                  {item.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FAQ ACCORDÉON */}
      <section id="faq" className="py-16 sm:py-24 bg-white scroll-mt-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-9">
          <div className="space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
              FAQ
            </p>
            <h2 className="font-display text-[1.9rem] sm:text-[2.3rem] font-extrabold tracking-[-0.025em] text-[#050A38]">
              Questions fréquentes
            </h2>
          </div>

          <div className="divide-y divide-[#DCE5F2] border-y border-[#DCE5F2]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const btnId = `faq-trigger-${idx}`;
              const panelId = `faq-panel-${idx}`;

              return (
                <div key={item.question}>
                  <h3>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-[15px] font-semibold text-[#050A38] leading-snug">
                        {item.question}
                      </span>
                      <ChevronDown
                        size={17}
                        strokeWidth={1.75}
                        className={`shrink-0 text-[#64748B] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-[#0B56A4]' : ''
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
                        initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.16, ease: PRO_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="pb-5 text-[14px] text-[#475569] leading-[1.65] max-w-[64ch]">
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

      {/* 8. QUIET EDITORIAL CTA BAND (zero 3D stickers, zero staccato slogans) */}
      <section className="py-14 sm:py-20 bg-[#0B56A4] text-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-2.5 max-w-xl">
            <h2 className="font-display text-[1.75rem] sm:text-[2.25rem] font-extrabold tracking-[-0.025em] leading-[1.15]">
              Prêt à mettre votre candidature à jour ?
            </h2>
            <p className="text-[14.5px] sm:text-[15px] text-white/85 leading-relaxed">
              Ouvrez le studio pour tester un modèle A4, importer un ancien CV
              ou préparer une lettre assortie.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              className="h-11 px-6 rounded-lg bg-white hover:bg-[#F6F8FC] text-[#050A38] text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText size={15} strokeWidth={1.75} />
              <span>Créer mon CV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRoute('templates');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="h-11 px-5 rounded-lg border border-white/40 hover:border-white text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Voir les modèles</span>
              <ArrowRight size={14} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
