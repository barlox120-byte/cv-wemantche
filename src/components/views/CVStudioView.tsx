import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Braces,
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
  Sparkles,
  Upload,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CVRenderer } from '../renderers/CVRenderer';
import { CVSectionKey } from '../../types/wemantche';
import { StudioSectionsEditor } from '../studio/StudioSectionsEditor';
import { StudioStructureManager } from '../studio/StudioStructureManager';
import { StudioTemplatePicker } from '../studio/StudioTemplatePicker';
import { StudioAIJsonPanel } from '../studio/StudioAIJsonPanel';
import { computeCvCompleteness } from '../../utils/cvJsonHelpers';
import { apiUrl, parseApiJson } from '../../utils/api';

type StudioMode = 'simple' | 'ai' | 'interview';
type SimpleSubTab = 'content' | 'templates' | 'structure';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

export function CVStudioView({ embedded = false }: { embedded?: boolean }) {
  const {
    activeCv,
    setActiveCv,
    cvList,
    selectCv,
    createNewCv,
    duplicateCv,
    notify,
    studioSubTab,
    setStudioSubTab,
    openImportModal,
    openCoverLetterForCv,
  } = useWemantche();

  const [studioMode, setStudioMode] = useState<StudioMode>(
    studioSubTab === 'interview' ? 'interview' : 'simple'
  );
  const [simpleTab, setSimpleTab] = useState<SimpleSubTab>('content');
  const [activeSection, setActiveSection] = useState<CVSectionKey | 'all'>('all');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [previewZoom, setPreviewZoom] = useState<0.75 | 0.9 | 1>(0.9);
  const [cvPageCount, setCvPageCount] = useState(1);

  // Interview IA state
  const [interviewJob, setInterviewJob] = useState(
    activeCv.personal.title || 'Développeur Full-Stack'
  );
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [interviewResult, setInterviewResult] = useState<{
    questions: { question: string; intention: string; advice: string }[];
  } | null>(null);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (studioSubTab === 'interview') {
      setStudioMode('interview');
    } else if (studioMode === 'interview') {
      setStudioMode('simple');
    }
  }, [studioSubTab]);

  useEffect(() => {
    if (activeCv.personal.title) {
      setInterviewJob(activeCv.personal.title);
    }
  }, [activeCv.id, activeCv.personal.title]);

  const completeness = useMemo(() => computeCvCompleteness(activeCv), [activeCv]);

  const activeTemplate = useMemo(
    () =>
      CV_TEMPLATES.find((t) => t.id === activeCv.templateId) || CV_TEMPLATES[0],
    [activeCv.templateId]
  );

  const switchMode = (next: StudioMode) => {
    setStudioMode(next);
    setStudioSubTab(next === 'interview' ? 'interview' : 'editor');
    setMobilePane('edit');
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
    e.target.value = '';
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-4'
          : 'max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 space-y-4'
      }
    >
      {/* CLEAN SINGLE-ROW STUDIO TOOLBAR */}
      <div className="no-print bg-white border border-[#DCE7F0] rounded-2xl px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Left: Document Selector & Title */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <select
            aria-label="Sélectionner un document CV"
            value={activeCv.id}
            onChange={(e) => selectCv(e.target.value)}
            className={`h-9 px-2.5 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg min-w-0 flex-1 sm:flex-none sm:max-w-[185px] truncate cursor-pointer ${FOCUS_RING}`}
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
            className={`hidden sm:block h-9 px-2.5 text-xs font-medium text-[#0B1F33] bg-white border border-[#DCE7F0] rounded-lg w-40 2xl:w-48 focus:border-[#0057B8] ${FOCUS_RING}`}
          />

          <button
            type="button"
            onClick={() => createNewCv(activeCv.templateId)}
            title="Nouveau CV"
            aria-label="Nouveau CV"
            className={`h-9 w-9 text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Plus size={15} />
          </button>

          <button
            type="button"
            onClick={() => duplicateCv(activeCv.id)}
            title="Dupliquer ce CV"
            aria-label="Dupliquer ce CV"
            className={`h-9 w-9 text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Copy size={13} />
          </button>
        </div>

        {/* Center: Primary Dual-Studio Switch (Simple vs IA JSON) */}
        <div
          role="tablist"
          aria-label="Choisir le Studio CV"
          className="flex items-center p-1 bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl w-full sm:w-auto sm:self-start xl:self-center shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === 'simple'}
            onClick={() => switchMode('simple')}
            className={`flex-1 sm:flex-none h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
              studioMode === 'simple'
                ? 'bg-white text-[#0057B8] shadow-xs'
                : 'text-[#5B7083] hover:text-[#0B1F33]'
            }`}
          >
            <FileEdit size={13} />
            <span>Studio Simple</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === 'ai'}
            onClick={() => switchMode('ai')}
            className={`flex-1 sm:flex-none h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
              studioMode === 'ai'
                ? 'bg-white text-[#0057B8] shadow-xs'
                : 'text-[#5B7083] hover:text-[#0B1F33]'
            }`}
          >
            <Sparkles size={13} />
            <span>Studio IA (JSON)</span>
          </button>
        </div>

        {/* Right: Concise Utility & Export Actions */}
        <div className="flex items-center justify-between sm:justify-start gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openCoverLetterForCv(activeCv.id)}
              title="Ouvrir une lettre assortie à ce CV"
              className={`h-9 px-2.5 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Mail size={13} className="text-[#0057B8]" />
              <span>Lettre</span>
            </button>

            <button
              type="button"
              onClick={openImportModal}
              title="Importer un CV PDF ou Word"
              className={`h-9 px-2.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <FileUp size={13} />
              <span className="hidden sm:inline">Importer</span>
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
              title="Importer un fichier JSON"
              aria-label="Importer un fichier JSON"
              className={`hidden sm:flex h-9 w-9 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Upload size={14} />
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              title="Exporter en JSON"
              aria-label="Exporter en JSON"
              className={`hidden sm:flex h-9 w-9 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Download size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className={`h-9 px-3.5 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Printer size={14} />
            <span>PDF A4</span>
          </button>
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
          {studioMode === 'ai' ? 'Studio IA' : studioMode === 'interview' ? 'Entretien' : 'Éditeur'}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mobilePane === 'preview' ? 'bg-white text-[#0057B8] shadow-xs' : 'text-[#5B7083]'
          }`}
        >
          Aperçu A4
        </button>
      </div>

      {/* CLEAN 2-PANE WORKSPACE (EDITOR + LIVE A4) */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* LEFT PANE: EDITOR / AI JSON / INTERVIEW */}
        <section
          aria-label="Zone d'édition du Studio CV"
          className={`no-print flex-1 min-w-0 w-full bg-white border border-[#DCE7F0] rounded-2xl overflow-hidden ${
            mobilePane === 'preview' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Quiet Contextual Sub-Bar */}
          {studioMode === 'simple' && (
            <div className="px-4 sm:px-5 border-b border-[#DCE7F0] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'content', label: 'Contenu', icon: FileEdit },
                    { id: 'templates', label: `Modèles (${CV_TEMPLATES.length})`, icon: Palette },
                    { id: 'structure', label: 'Structure', icon: Layers },
                  ] as {
                    id: SimpleSubTab;
                    label: string;
                    icon: React.ComponentType<{ size?: number; className?: string }>;
                  }[]
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = simpleTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSimpleTab(tab.id)}
                      className={`relative h-12 px-3 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING} ${
                        active ? 'text-[#0057B8]' : 'text-[#5B7083] hover:text-[#0B1F33]'
                      }`}
                    >
                      <Icon size={14} />
                      <span>{tab.label}</span>
                      {active && (
                        <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#0057B8]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:flex items-center gap-2 shrink-0 text-[11px] text-[#5B7083]">
                <span>Complétude</span>
                <span className="font-mono font-bold tabular-nums text-[#0B1F33]">
                  {completeness}%
                </span>
              </div>
            </div>
          )}

          {studioMode === 'ai' && (
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#DCE7F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Braces size={15} className="text-[#0057B8] shrink-0" />
                <span className="text-xs font-bold text-[#0B1F33] truncate">
                  Studio IA · JSON structuré
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#5B7083] whitespace-nowrap shrink-0">
                {completeness}% complet
              </span>
            </div>
          )}

          {studioMode === 'interview' && (
            <div className="px-5 py-3.5 border-b border-[#DCE7F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare size={15} className="text-[#0057B8] shrink-0" />
                <span className="text-xs font-bold text-[#0B1F33] truncate">
                  Préparation aux entretiens
                </span>
              </div>
              <button
                type="button"
                onClick={() => switchMode('simple')}
                className="text-xs font-semibold text-[#0057B8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Retour au Studio
              </button>
            </div>
          )}

          {/* Pane Body */}
          <div className="p-4 sm:p-6 lg:max-h-[calc(100vh-190px)] lg:overflow-y-auto">
            {studioMode === 'simple' && simpleTab === 'content' && (
              <StudioSectionsEditor
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                activeSection={activeSection}
                onSelectSection={setActiveSection}
                notify={notify}
              />
            )}

            {studioMode === 'simple' && simpleTab === 'templates' && (
              <StudioTemplatePicker
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                notify={notify}
              />
            )}

            {studioMode === 'simple' && simpleTab === 'structure' && (
              <StudioStructureManager
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                notify={notify}
              />
            )}

            {studioMode === 'ai' && (
              <StudioAIJsonPanel
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                notify={notify}
              />
            )}

            {studioMode === 'interview' && (
              <div className="space-y-5 max-w-2xl">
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
                    className={`w-full h-10 px-3.5 text-sm border border-[#DCE7F0] rounded-xl focus:border-[#0057B8] ${FOCUS_RING}`}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleInterviewPrep}
                  disabled={interviewLoading}
                  className={`h-10 px-5 bg-[#0057B8] hover:bg-[#063B73] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
                >
                  {interviewLoading ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <MessageSquare size={15} />
                  )}
                  <span>
                    {interviewLoading ? 'Préparation…' : 'Générer 5 questions ciblées'}
                  </span>
                </button>

                {interviewResult?.questions && (
                  <div className="space-y-3 pt-1">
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

        {/* RIGHT PANE: STICKY LIVE A4 PREVIEW */}
        <aside
          aria-label="Aperçu A4 en direct"
          className={`w-full lg:w-[440px] xl:w-[510px] shrink-0 space-y-3 lg:sticky lg:top-[72px] ${
            mobilePane === 'edit' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Compact Preview Toolbar */}
          <div className="no-print bg-white px-3.5 py-2.5 rounded-2xl border border-[#DCE7F0] flex items-center justify-between gap-2">
            <div className="min-w-0 text-xs text-[#5B7083] truncate">
              <strong className="text-[#0B1F33]">{activeTemplate.name}</strong>
              {' · '}
              <span className="font-mono tabular-nums">
                {cvPageCount} {cvPageCount > 1 ? 'pages' : 'page'} A4
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setStudioMode('simple');
                  setSimpleTab('templates');
                  setMobilePane('edit');
                }}
                className={`h-7 px-2.5 text-[11px] font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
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
                    className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded-md cursor-pointer transition-colors ${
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
          <div className="bg-[#EAF2F8] p-3 rounded-2xl border border-[#DCE7F0] overflow-auto">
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
