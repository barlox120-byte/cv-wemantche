import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileEdit,
  FileUp,
  Layers,
  Mail,
  MessageSquare,
  Palette,
  Plus,
  Printer,
  RefreshCw,
  Target,
  Upload,
  User,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CV_SECTION_META } from '../../data/defaultData';
import { CVRenderer } from '../renderers/CVRenderer';
import { CVDocument, CVSectionKey } from '../../types/wemantche';
import { StudioSectionsEditor } from '../studio/StudioSectionsEditor';
import { StudioStructureManager } from '../studio/StudioStructureManager';
import { StudioTemplatePicker } from '../studio/StudioTemplatePicker';
import { apiUrl, parseApiJson } from '../../utils/api';

type StudioWorkspaceTool =
  | 'editor'
  | 'structure'
  | 'templates'
  | 'ats'
  | 'interview';

function computeCompleteness(doc: CVDocument): number {
  const checks = [
    Boolean(doc.personal.fullName.trim()),
    Boolean(doc.personal.title.trim()),
    Boolean(doc.personal.email.trim()),
    Boolean(doc.personal.phone.trim() || doc.personal.location.trim()),
    doc.personal.summary.trim().length >= 30,
    doc.experiences.length >= 1,
    doc.education.length >= 1,
    doc.skills.length >= 3,
    doc.languages.length >= 1,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

export function CVStudioView({ embedded = false }: { embedded?: boolean }) {
  const {
    activeCv,
    setActiveCv,
    cvList,
    selectCv,
    createNewCv,
    duplicateCv,
    user,
    creditsBalance,
    setRoute,
    openDashboardTab,
    notify,
    studioSubTab,
    setStudioSubTab,
    openImportModal,
    openCoverLetterForCv,
  } = useWemantche();

  const [studioTool, setStudioTool] = useState<StudioWorkspaceTool>(studioSubTab);
  const [activeSection, setActiveSection] = useState<CVSectionKey | 'all'>('all');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [previewZoom, setPreviewZoom] = useState<0.75 | 0.9 | 1>(1);
  const [cvPageCount, setCvPageCount] = useState(1);

  // AI states
  const [atsJobDesc, setAtsJobDesc] = useState('');
  const [atsLoading, setAtsLoading] = useState(false);
  const [atsResult, setAtsResult] = useState<{
    atsScore: number;
    summary: string;
    strengths: string[];
    weaknesses: string[];
    missingKeywords: string[];
    recommendations: string[];
  } | null>(null);

  const [interviewJob, setInterviewJob] = useState(
    activeCv.personal.title || 'Développeur Full-Stack'
  );
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [interviewResult, setInterviewResult] = useState<{
    questions: { question: string; intention: string; advice: string }[];
  } | null>(null);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  // Keep studioTool aligned when Navbar/Footer navigates directly to editor / ats / interview
  useEffect(() => {
    setStudioTool(studioSubTab);
  }, [studioSubTab]);

  // Keep default interview job aligned if user switches active CV
  useEffect(() => {
    if (activeCv.personal.title) {
      setInterviewJob(activeCv.personal.title);
    }
  }, [activeCv.id, activeCv.personal.title]);

  const completeness = useMemo(() => computeCompleteness(activeCv), [activeCv]);

  const activeTemplate = useMemo(
    () =>
      CV_TEMPLATES.find((t) => t.id === activeCv.templateId) || CV_TEMPLATES[0],
    [activeCv.templateId]
  );

  const activeVisibleSectionCount = useMemo(
    () =>
      activeCv.sectionOrder.filter((s) => !activeCv.hiddenSections.includes(s)).length,
    [activeCv.sectionOrder, activeCv.hiddenSections]
  );

  const switchTool = (next: StudioWorkspaceTool) => {
    setStudioTool(next);
    if (next === 'editor' || next === 'ats' || next === 'interview') {
      setStudioSubTab(next);
    }
    setMobilePane('edit');
  };

  const handleRunAts = async () => {
    if (!atsJobDesc.trim()) {
      notify('Collez d’abord le texte de l’offre d’emploi.', 'error');
      return;
    }
    setAtsLoading(true);
    try {
      const res = await fetch(apiUrl('/api/ai/ats-analysis'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cvData: activeCv, jobDescription: atsJobDesc }),
      });
      const data = await parseApiJson<any>(res, 'Erreur lors de l’analyse ATS');
      setAtsResult(data);
      notify('Analyse ATS terminée.', 'success');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur ATS';
      notify(message, 'error');
    } finally {
      setAtsLoading(false);
    }
  };

  const handleInterviewPrep = async () => {
    if (!interviewJob.trim()) {
      notify('Précisez l’intitulé du poste visé.', 'error');
      return;
    }
    setInterviewLoading(true);
    try {
      const res = await fetch(apiUrl('/api/ai/interview-prep'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetJob: interviewJob,
          cvSummary: `${activeCv.personal.title}. ${activeCv.personal.summary}`,
        }),
      });
      const data = await parseApiJson<any>(res, 'Erreur lors de la génération');
      setInterviewResult(data);
      notify('Questions d’entretien générées.', 'success');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur simulateur';
      notify(message, 'error');
    } finally {
      setInterviewLoading(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeCv, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeCv.personal.fullName || 'cv-wemantche')
      .toLowerCase()
      .replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Sauvegarde JSON téléchargée.', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && parsed.personal) {
          setActiveCv((prev) => ({
            ...prev,
            ...parsed,
            id: prev.id,
          }));
          notify('CV importé dans l’éditeur.', 'success');
        } else {
          notify('Format JSON non reconnu.', 'error');
        }
      } catch {
        notify('Impossible de lire le fichier JSON.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const sidebarNavItems: {
    id: StudioWorkspaceTool;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    meta?: string;
  }[] = [
    {
      id: 'editor',
      label: 'Contenu du CV',
      icon: FileEdit,
      meta: `${activeVisibleSectionCount}/13`,
    },
    {
      id: 'templates',
      label: 'Modèles & Couleur',
      icon: Palette,
      meta: `${CV_TEMPLATES.length}`,
    },
    {
      id: 'structure',
      label: 'Rubriques & Ordre',
      icon: Layers,
      meta: `${activeCv.sectionOrder.length}`,
    },
    {
      id: 'ats',
      label: 'Analyseur ATS',
      icon: Target,
      meta: atsResult ? `${atsResult.atsScore}%` : undefined,
    },
    {
      id: 'interview',
      label: 'Entretien IA',
      icon: MessageSquare,
    },
  ];

  const sectionCountMap: Partial<Record<CVSectionKey, number>> = {
    experiences: activeCv.experiences.length,
    education: activeCv.education.length,
    skills: activeCv.skills.length,
    languages: activeCv.languages.length,
    certifications: activeCv.certifications.length,
    projects: activeCv.projects.length,
    internships: activeCv.internships.length,
    volunteering: activeCv.volunteering.length,
    achievements: activeCv.achievements.length,
    publications: activeCv.publications.length,
    interests: activeCv.interests.length,
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-4'
          : 'max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 space-y-4'
      }
    >
      {/* TOP STUDIO WORKSPACE HEADER */}
      <div className="no-print bg-white border border-[#DCE7F0] rounded-2xl px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Breadcrumb, Document Switcher & Title */}
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-xs font-semibold text-[#5B7083] whitespace-nowrap">
            Studio CV
          </span>
          <span className="text-[#DCE7F0]" aria-hidden="true">
            /
          </span>

          <select
            aria-label="Sélectionner un document CV"
            value={activeCv.id}
            onChange={(e) => selectCv(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg max-w-[200px] truncate cursor-pointer focus:outline-none focus:border-[#0057B8]"
          >
            {cvList.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.docTitle || doc.personal.fullName}
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Nom du document CV"
            value={activeCv.docTitle}
            onChange={(e) =>
              setActiveCv((prev) => ({ ...prev, docTitle: e.target.value }))
            }
            placeholder="Nom du CV"
            className="px-2.5 py-1.5 text-xs font-medium text-[#0B1F33] bg-white border border-[#DCE7F0] rounded-lg w-44 sm:w-56 focus:outline-none focus:border-[#0057B8]"
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => createNewCv(activeCv.templateId)}
              className="px-2.5 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus size={13} />
              <span>Nouveau</span>
            </button>
            <button
              type="button"
              onClick={() => duplicateCv(activeCv.id)}
              title="Dupliquer ce CV"
              className="px-2.5 py-1.5 text-xs font-medium text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Copy size={12} />
              <span className="hidden sm:inline">Dupliquer</span>
            </button>
          </div>
        </div>

        {/* Right: Completeness, JSON Backup & Primary PDF Export */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
          <div className="flex items-center gap-2.5 pr-1">
            <div className="text-right">
              <div className="text-[11px] text-[#5B7083]">
                Complétude{' '}
                <span className="font-mono font-bold tabular-nums text-[#0B1F33]">
                  {completeness}%
                </span>
              </div>
              <div className="w-24 h-1.5 bg-[#EAF2F8] rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full bg-[#0057B8] rounded-full transition-all duration-200"
                  style={{ width: `${completeness}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openCoverLetterForCv(activeCv.id)}
              title="Rédiger une lettre de motivation assortie à ce CV"
              className="px-2.5 py-1.5 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Mail size={13} className="text-[#0057B8]" />
              <span>Lettre assortie</span>
            </button>
            <button
              type="button"
              onClick={openImportModal}
              title="Importer un CV PDF ou Word via les 3 agents IA"
              className="px-2.5 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <FileUp size={13} />
              <span>PDF / Word</span>
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              title="Importer un CV JSON"
              className="p-2 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
            >
              <Upload size={14} />
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              title="Exporter en JSON"
              className="p-2 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
            >
              <Download size={14} />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Printer size={14} />
              <span>Exporter PDF A4</span>
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE PANE SWITCHER */}
      <div className="no-print lg:hidden flex p-1 bg-[#EAF2F8] rounded-xl border border-[#DCE7F0]">
        <button
          type="button"
          onClick={() => setMobilePane('edit')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mobilePane === 'edit' ? 'bg-white text-[#0057B8] shadow-xs' : 'text-[#5B7083]'
          }`}
        >
          Atelier &amp; Outils
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mobilePane === 'preview' ? 'bg-white text-[#0057B8] shadow-xs' : 'text-[#5B7083]'
          }`}
        >
          Aperçu A4 en direct
        </button>
      </div>

      {/* 3-COLUMN STUDIO DASHBOARD WORKSPACE */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* COLUMN 1: LEFT STUDIO SIDEBAR */}
        <aside
          aria-label="Navigation du Studio CV"
          className={`no-print w-full lg:w-60 xl:w-64 shrink-0 bg-white border border-[#DCE7F0] rounded-2xl p-3.5 space-y-5 ${
            mobilePane === 'preview' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Main Studio Modules */}
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#5B7083]">
              Outils du studio
            </div>
            {sidebarNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = studioTool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTool(item.id)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#EAF2F8] text-[#0057B8]'
                      : 'text-[#5B7083] hover:text-[#0B1F33] hover:bg-[#F4F8FC]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon size={15} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.meta && (
                    <span className="font-mono text-[11px] tabular-nums shrink-0 opacity-80">
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Quick Section Jump (when in Editor mode on Desktop) */}
          {studioTool === 'editor' && (
            <div className="hidden lg:block pt-4 border-t border-[#DCE7F0] space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#5B7083]">
                Accès rapide rubriques
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('all')}
                className={`w-full px-2.5 py-1.5 rounded-lg text-xs text-left flex items-center justify-between cursor-pointer transition-colors ${
                  activeSection === 'all'
                    ? 'bg-[#F4F8FC] text-[#0057B8] font-semibold'
                    : 'text-[#5B7083] hover:text-[#0B1F33]'
                }`}
              >
                <span>Tout afficher</span>
                <span className="font-mono text-[11px] tabular-nums">13</span>
              </button>
              {(Object.keys(CV_SECTION_META) as CVSectionKey[]).map((key) => {
                const count = sectionCountMap[key];
                const isHidden = activeCv.hiddenSections.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveSection(key)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-xs text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      activeSection === key
                        ? 'bg-[#F4F8FC] text-[#0057B8] font-semibold'
                        : 'text-[#5B7083] hover:text-[#0B1F33]'
                    }`}
                  >
                    <span className={isHidden ? 'line-through opacity-60 truncate' : 'truncate'}>
                      {CV_SECTION_META[key]?.short || key}
                    </span>
                    {typeof count === 'number' && (
                      <span className="font-mono text-[11px] tabular-nums shrink-0">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Account & Credits Summary */}
          <div className="pt-4 border-t border-[#DCE7F0] space-y-2.5">
            {user ? (
              <>
                <div className="flex items-center gap-2.5 px-1">
                  <div className="w-8 h-8 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
                    <User size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0B1F33] truncate">
                      {user.fullName}
                    </div>
                    <div className="text-[11px] text-[#5B7083] font-mono tabular-nums">
                      {creditsBalance} crédits disponibles
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openDashboardTab('documents')}
                  className="w-full py-2 px-3 rounded-lg bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] text-xs font-semibold text-[#0B1F33] cursor-pointer transition-colors"
                >
                  Gérer mes CV &amp; crédits
                </button>
              </>
            ) : (
              <div className="space-y-2 px-1">
                <div className="text-xs font-bold text-[#0B1F33]">
                  Sauvegarde locale active
                </div>
                <p className="text-[11px] text-[#5B7083] leading-relaxed">
                  Connectez-vous pour ouvrir votre espace et recevoir 50 crédits offerts.
                </p>
                <button
                  type="button"
                  onClick={() => setRoute('login')}
                  className="w-full py-2 px-3 rounded-lg bg-[#063B73] hover:bg-[#0057B8] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Se connecter
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* COLUMN 2: CENTER STUDIO WORKSPACE PANE */}
        <section
          aria-label="Espace d'édition du Studio CV"
          className={`no-print flex-1 min-w-0 w-full bg-white border border-[#DCE7F0] rounded-2xl overflow-hidden ${
            mobilePane === 'preview' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Mobile / Tablet Quick Tool Switcher */}
          <div className="px-5 py-3.5 border-b border-[#DCE7F0] bg-[#F4F8FC] flex items-center justify-between gap-3">
            <div>
              <h1 className="text-sm font-bold text-[#0B1F33]">
                {studioTool === 'editor' && 'Édition du contenu'}
                {studioTool === 'templates' && 'Modèles & couleur d’accent'}
                {studioTool === 'structure' && 'Structure & ordre des 13 rubriques'}
                {studioTool === 'ats' && 'Analyseur de compatibilité ATS'}
                {studioTool === 'interview' && 'Préparation aux entretiens'}
              </h1>
              <p className="text-xs text-[#5B7083]">
                {studioTool === 'editor' &&
                  'Modifiez vos informations : l’aperçu A4 se met à jour instantanément.'}
                {studioTool === 'templates' &&
                  'Passez librement d’un modèle à l’autre et ajustez la couleur d’accent.'}
                {studioTool === 'structure' &&
                  'Activez, masquez ou réordonnez chaque rubrique sur la page.'}
                {studioTool === 'ats' &&
                  'Comparez votre CV avec une offre pour identifier les mots-clés attendus.'}
                {studioTool === 'interview' &&
                  'Entraînez-vous avec 5 questions adaptées à votre profil et au poste.'}
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 lg:max-h-[calc(100vh-195px)] lg:overflow-y-auto">
            {studioTool === 'editor' && (
              <StudioSectionsEditor
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                activeSection={activeSection}
                onSelectSection={setActiveSection}
                notify={notify}
              />
            )}

            {studioTool === 'templates' && (
              <StudioTemplatePicker
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                notify={notify}
              />
            )}

            {studioTool === 'structure' && (
              <StudioStructureManager
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                notify={notify}
              />
            )}

            {studioTool === 'ats' && (
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="ats-job-desc"
                    className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                  >
                    Texte de l&apos;offre d&apos;emploi
                  </label>
                  <textarea
                    id="ats-job-desc"
                    rows={7}
                    value={atsJobDesc}
                    onChange={(e) => setAtsJobDesc(e.target.value)}
                    placeholder="Collez ici les missions, responsabilités et compétences demandées dans l'annonce..."
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleRunAts}
                  disabled={atsLoading}
                  className="w-full py-2.5 px-4 bg-[#0057B8] hover:bg-[#063B73] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {atsLoading ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <Target size={16} />
                  )}
                  <span>
                    {atsLoading ? 'Analyse en cours…' : 'Calculer mon score ATS'}
                  </span>
                </button>

                {atsResult && (
                  <div className="p-5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-4">
                    <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#DCE7F0]">
                      <div>
                        <h3 className="text-sm font-bold text-[#0B1F33]">
                          Résultat de l&apos;analyse
                        </h3>
                        <p className="text-xs text-[#5B7083] mt-0.5">
                          {atsResult.summary}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-2xl font-extrabold text-[#0057B8] font-mono tabular-nums">
                          {atsResult.atsScore}%
                        </div>
                        <div className="text-[11px] text-[#5B7083]">Score ATS</div>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <h4 className="font-bold text-emerald-700 mb-1">
                          Points forts identifiés
                        </h4>
                        <ul className="space-y-1">
                          {atsResult.strengths?.map((s, i) => (
                            <li key={i} className="flex items-start gap-1.5 text-[#0B1F33]">
                              <CheckCircle2
                                size={14}
                                className="text-emerald-600 shrink-0 mt-0.5"
                              />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {atsResult.missingKeywords?.length > 0 && (
                        <div>
                          <h4 className="font-bold text-amber-800 mb-1">
                            Mots-clés absents du CV
                          </h4>
                          <p className="text-[#5B7083]">
                            {atsResult.missingKeywords.join(' · ')}
                          </p>
                        </div>
                      )}

                      {atsResult.recommendations?.length > 0 && (
                        <div>
                          <h4 className="font-bold text-[#0B1F33] mb-1">
                            Recommandations
                          </h4>
                          <ul className="space-y-1 text-[#5B7083]">
                            {atsResult.recommendations.map((r, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <AlertTriangle
                                  size={13}
                                  className="text-[#0057B8] shrink-0 mt-0.5"
                                />
                                <span>{r}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {studioTool === 'interview' && (
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="interview-job"
                    className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                  >
                    Poste ciblé
                  </label>
                  <input
                    id="interview-job"
                    type="text"
                    value={interviewJob}
                    onChange={(e) => setInterviewJob(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleInterviewPrep}
                  disabled={interviewLoading}
                  className="w-full py-2.5 px-4 bg-[#0057B8] hover:bg-[#063B73] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {interviewLoading ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <MessageSquare size={16} />
                  )}
                  <span>
                    {interviewLoading ? 'Préparation…' : 'Générer mes questions'}
                  </span>
                </button>

                {interviewResult?.questions && (
                  <div className="space-y-3">
                    {interviewResult.questions.map((q, i) => (
                      <div
                        key={i}
                        className="p-4 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-2 text-xs"
                      >
                        <div className="font-bold text-[#0B1F33]">
                          <span className="font-mono tabular-nums">{i + 1}.</span>{' '}
                          {q.question}
                        </div>
                        <p className="text-[#5B7083]">
                          <strong className="text-[#0B1F33]">Objectif recruteur :</strong>{' '}
                          {q.intention}
                        </p>
                        <p className="text-[#063B73] bg-white p-2.5 rounded-lg border border-[#DCE7F0]">
                          <strong>Conseil de réponse :</strong> {q.advice}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* COLUMN 3: LIVE A4 DRAFTING ARTBOARD */}
        <aside
          aria-label="Aperçu A4 en direct"
          className={`w-full lg:w-[430px] xl:w-[495px] shrink-0 space-y-3 lg:sticky lg:top-22 ${
            mobilePane === 'edit' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Artboard Controls */}
          <div className="no-print bg-white px-4 py-2.5 rounded-2xl border border-[#DCE7F0] flex items-center justify-between gap-3">
            <div className="min-w-0 text-xs text-[#5B7083] truncate">
              <strong className="text-[#0B1F33]">{activeTemplate.name}</strong>
              {' · '}
              <span className="font-mono tabular-nums">
                A4 · {cvPageCount} {cvPageCount > 1 ? 'pages' : 'page'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => switchTool('templates')}
                className="px-2.5 py-1 text-[11px] font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Palette size={12} />
                <span>Modèles</span>
              </button>
              <div
                className="flex items-center p-0.5 bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg"
                role="group"
                aria-label="Zoom de l'aperçu A4"
              >
                {([0.75, 0.9, 1] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded-md cursor-pointer transition-colors ${
                      previewZoom === z
                        ? 'bg-white text-[#0057B8] font-bold shadow-xs'
                        : 'text-[#5B7083] hover:text-[#0B1F33]'
                    }`}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* A4 Drafting Surface */}
          <div className="bg-[#EAF2F8] p-3 sm:p-4 rounded-2xl border border-[#DCE7F0] overflow-auto">
            <div
              className="print-reset-transform mx-auto transition-transform duration-150 origin-top"
              style={{
                transform: previewZoom !== 1 ? `scale(${previewZoom})` : undefined,
                marginBottom:
                  previewZoom !== 1 ? `${(previewZoom - 1) * 100}%` : undefined,
              }}
            >
              <CVRenderer doc={activeCv} onPageCountChange={setCvPageCount} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
