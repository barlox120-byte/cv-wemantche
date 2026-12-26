import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Copy,
  Download,
  Eye,
  FileEdit,
  FileUp,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Minus,
  MoreHorizontal,
  Palette,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { formatAiActionDelta } from '../../utils/aiCreditPricing';
import { CVRenderer } from '../renderers/CVRenderer';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { CVTemplate } from '../../types/wemantche';
import {
  StudioWorkbenchTabs,
  WorkbenchTab,
} from '../studio/StudioWorkbenchTabs';
import { StudioAIJsonPanel } from '../studio/StudioAIJsonPanel';
import { UnlockTemplateModal } from '../modals/UnlockTemplateModal';
import { CreateCvTemplateModal } from '../modals/CreateCvTemplateModal';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';
import { exportCvDocx } from '../../utils/docxExport';
import { exportContainersToPdf, sanitizePdfFilename } from '../../utils/pdfExport';
import {
  MAX_DISTINCT_TEMPLATES,
  MAX_DOWNLOADS_PER_TEMPLATE,
  MAX_TOTAL_CV_DOWNLOADS,
} from '../../utils/cvDownloadQuotas';
import { getEffectiveTemplatePriceCredits } from '../../utils/templatePricing';

type ActivePanelTab = WorkbenchTab | 'ia' | 'interview';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';

const A4_BASE_PX = 794;

const WORKBENCH_TABS: {
  id: WorkbenchTab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { id: 'profil', label: 'Profil', icon: User },
  { id: 'experiences', label: 'Expériences', icon: Briefcase },
  { id: 'formation', label: 'Formation', icon: GraduationCap },
  { id: 'competences', label: 'Compétences', icon: Star },
  { id: 'plus', label: 'Plus', icon: Layers },
  { id: 'design', label: 'Design', icon: Palette },
];

export function CVStudioView({
  embedded = false,
  onBackToHub,
}: {
  embedded?: boolean;
  onBackToHub?: () => void;
}) {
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
    ensureCredits,
    spendCredits,
    getAiActionCost,
    canExportTemplate,
    getTemplateDownloadInfo,
    consumeCvDownload,
    templatePrices,
  } = useWemantche();

  const safeTemplateId = activeCv?.templateId || CV_TEMPLATES[0].id;
  const canExportCurrentCv = canExportTemplate(safeTemplateId);
  const currentQuota = getTemplateDownloadInfo(safeTemplateId);
  const currentTemplate =
    CV_TEMPLATES.find((t) => t.id === safeTemplateId) || CV_TEMPLATES[0];
  const currentTemplateUnitCredits = getEffectiveTemplatePriceCredits(
    currentTemplate.id,
    templatePrices
  );
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [unlockModalTemplate, setUnlockModalTemplate] = useState<CVTemplate | null>(null);
  const [createPickerOpen, setCreatePickerOpen] = useState(false);
  const pdfCaptureRef = useRef<HTMLDivElement | null>(null);

  const handlePrintPdf = async () => {
    if (!activeCv?.id) {
      notify('Créez ou sélectionnez un CV avant de télécharger le PDF.', 'error');
      return;
    }
    if (!canExportCurrentCv) {
      setUnlockModalTemplate(currentTemplate);
      return;
    }
    if (!currentQuota.ok) {
      if (currentQuota.reason === 'total_limit') {
        notify(
          `Limite globale atteinte (${MAX_TOTAL_CV_DOWNLOADS}/${MAX_TOTAL_CV_DOWNLOADS} téléchargements utilisés).`,
          'error'
        );
      } else if (currentQuota.reason === 'model_limit') {
        notify(
          `Limite de ${MAX_DISTINCT_TEMPLATES} modèles différents atteinte. Utilisez vos modèles déjà entamés (${MAX_DOWNLOADS_PER_TEMPLATE} téléchargements max. chacun).`,
          'error'
        );
      } else {
        notify(
          `Limite atteinte pour « ${currentTemplate.name} » (${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE}). Choisissez un autre modèle.`,
          'error'
        );
        setCreatePickerOpen(true);
      }
      return;
    }
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const consumeResult = await consumeCvDownload(safeTemplateId);
      if (!consumeResult.ok) {
        notify(
          consumeResult.error ||
            (consumeResult.status.reason === 'total_limit'
              ? `Limite globale atteinte (${MAX_TOTAL_CV_DOWNLOADS}/${MAX_TOTAL_CV_DOWNLOADS} téléchargements utilisés).`
              : consumeResult.status.reason === 'model_limit'
                ? `Limite de ${MAX_DISTINCT_TEMPLATES} modèles différents atteinte.`
                : `Limite atteinte pour « ${currentTemplate.name} » (${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE}).`),
          'error'
        );
        if (consumeResult.status.reason === 'template_limit') {
          setCreatePickerOpen(true);
        }
        return;
      }

      const filename = sanitizePdfFilename(
        `CV-${activeCv.docTitle || activeCv.personal.fullName || 'mon-cv'}`,
        'CV-Wemantche'
      );
      await exportContainersToPdf([pdfCaptureRef.current], { filename });
      const updated = consumeResult.status;
      if (updated.bypassed) {
        notify(`PDF téléchargé : ${filename}`, 'success');
      } else {
        notify(
          `PDF téléchargé : ${filename} · ${updated.templateRemaining}/${MAX_DOWNLOADS_PER_TEMPLATE} restant(s) pour ce modèle (${updated.totalRemaining}/${MAX_TOTAL_CV_DOWNLOADS} au total).`,
          'success'
        );
      }
    } catch (err) {
      console.error('CV PDF export failed:', err);
      notify('Impossible de générer le PDF pour le moment.', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const [activeTab, setActiveTab] = useState<ActivePanelTab>(
    studioSubTab === 'interview' ? 'interview' : 'profil'
  );
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [actionsOpen, setActionsOpen] = useState(false);

  // Preview auto-zoom state (null = auto-fit preview stage width)
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [autoZoom, setAutoZoom] = useState<number>(68);
  const [cvPageCount, setCvPageCount] = useState(1);

  // Interview IA state
  const [interviewJob, setInterviewJob] = useState(
    activeCv.personal.title || 'Développeur Full-Stack'
  );
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [interviewResult, setInterviewResult] = useState<{
    questions: { question: string; intention: string; advice: string }[];
  } | null>(null);

  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveZoom = manualZoom ?? autoZoom;

  const recalcAutoZoom = useCallback(() => {
    const el = previewScrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const isNarrow = el.clientWidth < 520;
    const horizontalPad = isNarrow ? 28 : 72;
    const widthFit = Math.round(((el.clientWidth - horizontalPad) / A4_BASE_PX) * 100);
    if (isNarrow) {
      setAutoZoom(Math.min(100, Math.max(42, widthFit)));
      return;
    }
    const availableHeight = Math.max(520, el.clientHeight - 92);
    const heightFit = Math.round((availableHeight / 1123) * 100);
    setAutoZoom(Math.min(82, Math.max(48, Math.min(widthFit, heightFit + 12))));
  }, []);

  useEffect(() => {
    recalcAutoZoom();
    const el = previewScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', recalcAutoZoom);
      return () => window.removeEventListener('resize', recalcAutoZoom);
    }
    const ro = new ResizeObserver(recalcAutoZoom);
    ro.observe(el);
    return () => ro.disconnect();
  }, [recalcAutoZoom, mobileView]);

  useEffect(() => {
    if (studioSubTab === 'interview') {
      setActiveTab('interview');
    } else if (activeTab === 'interview') {
      setActiveTab('profil');
    }
  }, [studioSubTab]);

  useEffect(() => {
    if (activeCv.personal.title) {
      setInterviewJob(activeCv.personal.title);
    }
  }, [activeCv.id, activeCv.personal.title]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActionsOpen(false);
      }
    };
    if (actionsOpen) {
      document.addEventListener('mousedown', onOutside);
      return () => document.removeEventListener('mousedown', onOutside);
    }
  }, [actionsOpen]);

  const selectPanelTab = (next: ActivePanelTab) => {
    setActiveTab(next);
    setStudioSubTab(next === 'interview' ? 'interview' : 'editor');
    setMobileView('editor');
  };

  const changeZoom = (delta: number) => {
    const next = Math.min(120, Math.max(40, effectiveZoom + delta));
    setManualZoom(next);
  };

  const handleInterviewPrep = async () => {
    if (!interviewJob.trim()) {
      notify('Précisez l’intitulé du poste visé.', 'error');
      return;
    }
    const interviewCost = getAiActionCost('ai_interview_prep');
    if (!ensureCredits(interviewCost, 'Préparation d’entretien IA')) {
      return;
    }
    setInterviewLoading(true);
    try {
      const res = await fetch(apiUrl('/api/ai/interview-prep'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          targetJob: interviewJob,
          cvSummary: `${activeCv.personal.title}. ${activeCv.personal.summary}`,
        }),
      });
      const data = await parseApiJson<any>(
        res,
        'Erreur lors de la génération'
      );
      spendCredits(interviewCost, 'Studio simple · Préparation d’entretien IA', 'ai_interview_prep');
      setInterviewResult(data);
      notify(`Questions d’entretien générées (${formatAiActionDelta(interviewCost)}).`, 'success');
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Erreur simulateur',
        'error'
      );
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
    setActionsOpen(false);
  };

  const handleExportDocx = async () => {
    if (!canExportCurrentCv) {
      setUnlockModalTemplate(currentTemplate);
      setActionsOpen(false);
      return;
    }
    try {
      await exportCvDocx(activeCv);
      notify('CV exporté au format Word (.docx).', 'success');
    } catch {
      notify('Impossible de générer le fichier Word (.docx).', 'error');
    } finally {
      setActionsOpen(false);
    }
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
    setActionsOpen(false);
  };

  const handleClearAll = () => {
    if (!window.confirm('Voulez-vous vraiment effacer tout le contenu de ce CV ?')) return;
    setActiveCv((prev) => ({
      ...prev,
      personal: {
        fullName: '',
        title: '',
        email: '',
        phone: '',
        location: '',
        linkedin: '',
        website: '',
        summary: '',
      },
      experiences: [],
      education: [],
      skills: [],
      languages: [],
      certifications: [],
      projects: [],
      internships: [],
      volunteering: [],
      publications: [],
      achievements: [],
      interests: [],
      referencesText: '',
    }));
    notify('CV réinitialisé (tout effacé).', 'success');
    setActionsOpen(false);
  };

  const previewSheetWidth = Math.round(A4_BASE_PX * (effectiveZoom / 100));

  return (
    <div
      className={`flex flex-col overflow-hidden bg-[#F4F8FC] ${
        embedded
          ? 'h-[calc(100vh-56px)]'
          : 'h-[calc(100vh-64px)] border-t border-[#DCE7F0]'
      }`}
    >
      {/* Hidden JSON file input */}
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json"
        onChange={handleImportJson}
        className="hidden"
      />

      {/* Mobile View Switcher (mirrors cv.wema-ai.site) */}
      <div className="no-print lg:hidden flex items-center gap-1.5 px-3 py-2 bg-white border-b border-[#DCE7F0] shrink-0">
        <button
          type="button"
          onClick={() => setMobileView('editor')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${FOCUS_RING} ${
            mobileView === 'editor'
              ? 'bg-[#EAF2F8] border-[#0057B8]/40 text-[#0057B8]'
              : 'bg-transparent border-[#DCE7F0] text-[#5B7083]'
          }`}
        >
          <FileEdit size={13} />
          <span>Éditeur</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileView('preview')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${FOCUS_RING} ${
            mobileView === 'preview'
              ? 'bg-[#EAF2F8] border-[#0057B8]/40 text-[#0057B8]'
              : 'bg-transparent border-[#DCE7F0] text-[#5B7083]'
          }`}
        >
          <Eye size={13} />
          <span>Aperçu A4</span>
        </button>
      </div>

      {/* EDGE-TO-EDGE SPLIT WORKBENCH (LEFT PANEL + RIGHT LIVE A4 DESK) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[372px_1fr] xl:grid-cols-[396px_1fr] overflow-hidden">
        {/* ──── LEFT PANEL : EDITOR ──── */}
        <aside
          aria-label="Panneau d'édition du Studio CV"
          className={`no-print flex flex-col bg-white border-r border-[#DCE7F0] min-h-0 overflow-hidden ${
            mobileView === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* 1. Panel Topbar (Éditeur + Télécharger PDF) */}
          <div className="shrink-0 px-3.5 py-2.5 bg-[#F4F8FC] border-b border-[#DCE7F0] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {onBackToHub && (
                <button
                  type="button"
                  onClick={onBackToHub}
                  title="Retour à Mes CV"
                  aria-label="Retour à Mes CV"
                  className={`h-7 px-2 rounded-md bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#0057B8] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
                >
                  <ArrowLeft size={12} />
                  <span>Mes CV</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0B1F33] whitespace-nowrap">
                <SlidersHorizontal size={14} className="text-[#0057B8]" />
                <span>Éditeur</span>
              </span>
            </div>

            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handlePrintPdf()}
              title={
                !canExportCurrentCv
                  ? `Modèle acheté (${currentTemplateUnitCredits} crédit${currentTemplateUnitCredits > 1 ? 's' : ''}) ou Pass actif requis pour exporter en PDF`
                  : currentQuota.bypassed
                    ? 'Télécharger ce CV au format PDF A4'
                    : currentQuota.ok
                      ? `Télécharger ce CV (${currentQuota.templateRemaining}/${MAX_DOWNLOADS_PER_TEMPLATE} restants pour ce modèle · ${currentQuota.totalRemaining}/${MAX_TOTAL_CV_DOWNLOADS} au total)`
                      : currentQuota.reason === 'total_limit'
                        ? `Limite globale de ${MAX_TOTAL_CV_DOWNLOADS} téléchargements atteinte`
                        : currentQuota.reason === 'model_limit'
                          ? `Limite de ${MAX_DISTINCT_TEMPLATES} modèles différents atteinte`
                          : `Limite de ${MAX_DOWNLOADS_PER_TEMPLATE} téléchargements atteinte pour ce modèle`
              }
              className={`h-8 px-3 rounded-lg disabled:opacity-65 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-xs ${FOCUS_RING} ${
                !canExportCurrentCv
                  ? 'bg-[#050A38] hover:bg-[#0B56A4]'
                  : !currentQuota.ok
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#0057B8] hover:bg-[#063B73]'
              }`}
            >
              {downloadingPdf ? (
                <Loader2 size={13} className="animate-spin" />
              ) : !canExportCurrentCv || !currentQuota.ok ? (
                <Lock size={13} />
              ) : (
                <Download size={13} />
              )}
              <span>
                {downloadingPdf
                  ? 'Génération…'
                  : !canExportCurrentCv
                    ? 'Exporter PDF'
                    : !currentQuota.ok
                      ? currentQuota.reason === 'total_limit'
                        ? `Limite ${MAX_TOTAL_CV_DOWNLOADS}/${MAX_TOTAL_CV_DOWNLOADS}`
                        : currentQuota.reason === 'model_limit'
                          ? `Max ${MAX_DISTINCT_TEMPLATES} modèles`
                          : `Limite ${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE}`
                      : currentQuota.bypassed
                        ? 'Télécharger PDF'
                        : `PDF (${currentQuota.templateRemaining}/${MAX_DOWNLOADS_PER_TEMPLATE})`}
              </span>
            </button>
          </div>

          {/* 2. Slim Document Strip (Select + New + Actions Menu) */}
          <div className="shrink-0 px-3 py-2 bg-white border-b border-[#E6EEF5] flex items-center gap-1.5">
            <select
              aria-label="Sélectionner un document CV"
              value={activeCv.id}
              onChange={(e) => selectCv(e.target.value)}
              className={`flex-1 min-w-0 h-8 px-2 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg truncate cursor-pointer ${FOCUS_RING}`}
            >
              {cvList.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.docTitle || doc.personal.fullName || 'CV sans titre'}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setCreatePickerOpen(true)}
              title="Nouveau CV (choisir un modèle)"
              aria-label="Nouveau CV"
              className={`w-8 h-8 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={14} />
            </button>

            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-label="Plus d'actions sur ce CV"
                aria-expanded={actionsOpen}
                className={`w-8 h-8 rounded-lg bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#5B7083] hover:text-[#0B1F33] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <MoreHorizontal size={15} />
              </button>

              {actionsOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-[#DCE7F0] rounded-xl shadow-lg shadow-[#0B1F33]/10 p-2 z-40 space-y-1">
                  <div className="px-2 py-1.5 space-y-1 border-b border-[#E6EEF5] mb-1">
                    <label
                      htmlFor="cv-doc-title-input"
                      className="block text-[10px] font-semibold text-[#5B7083]"
                    >
                      Nom du fichier CV
                    </label>
                    <input
                      id="cv-doc-title-input"
                      type="text"
                      value={activeCv.docTitle}
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          docTitle: e.target.value,
                        }))
                      }
                      className="w-full h-7 px-2 text-xs text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-md focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      duplicateCv(activeCv.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                  >
                    <Copy size={13} className="text-[#5B7083]" />
                    <span>Dupliquer ce CV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openCoverLetterForCv(activeCv.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                  >
                    <Mail size={13} className="text-[#0057B8]" />
                    <span>Lettre assortie à ce CV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openImportModal();
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                  >
                    <FileUp size={13} className="text-[#0057B8]" />
                    <span>Importer PDF / Word</span>
                  </button>
                  <div className="border-t border-[#E6EEF5] pt-1 mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => jsonInputRef.current?.click()}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                    >
                      <Upload size={13} className="text-[#5B7083]" />
                      <span>Importer un JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportDocx()}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                    >
                      <Download size={13} className="text-[#0B56A4]" />
                      <span>Exporter en Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                    >
                      <Download size={13} className="text-[#5B7083]" />
                      <span>Exporter en JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 size={13} className="text-red-500" />
                      <span>Effacer tout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Signature 3-Column Icon+Label Tab Grid + Full-Width Studio IA Row */}
          <div
            role="tablist"
            aria-label="Sections de l'éditeur CV"
            className="shrink-0 grid grid-cols-3 bg-[#F4F8FC] border-b border-[#DCE7F0]"
          >
            {WORKBENCH_TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectPanelTab(t.id)}
                  className={`py-2 px-1 flex flex-col items-center justify-center gap-1 text-[10.5px] font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                    isActive
                      ? 'text-[#0057B8] border-[#0057B8] bg-[#EAF2F8]/80'
                      : 'text-[#5B7083] border-transparent hover:text-[#0B1F33] hover:bg-white/60'
                  }`}
                >
                  <Icon size={14} />
                  <span>{t.label}</span>
                </button>
              );
            })}

            {/* Full-width Studio IA (JSON) bar — mirrors cv.wema-ai.site Assistant IA */}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ia'}
              onClick={() => selectPanelTab('ia')}
              className={`col-span-3 py-2 px-3 border-t border-[#DCE7F0] border-b-2 flex items-center justify-center gap-1.5 text-[11.5px] font-bold cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'ia'
                  ? 'bg-[#0057B8] text-white border-b-[#063B73]'
                  : 'bg-[#EAF2F8] hover:bg-[#DCE7F0]/80 text-[#0057B8] border-b-transparent'
              }`}
            >
              <Sparkles size={13} />
              <span>Studio IA · Remplissage JSON</span>
            </button>
          </div>

          {/* 4. Scrollable Tab Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-white">
            {activeTab !== 'ia' && activeTab !== 'interview' && (
              <StudioWorkbenchTabs
                tab={activeTab}
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                notify={notify}
              />
            )}

            {activeTab === 'ia' && (
              <StudioAIJsonPanel
                activeCv={activeCv}
                setActiveCv={setActiveCv}
                notify={notify}
              />
            )}

            {activeTab === 'interview' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCE7F0]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                    <MessageSquare size={14} className="text-[#0057B8]" />
                    <span>Préparation aux entretiens</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => selectPanelTab('profil')}
                    className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
                  >
                    Retour
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="interview-job"
                    className="block text-[11px] font-medium text-[#5B7083] mb-1"
                  >
                    Poste ciblé
                  </label>
                  <input
                    id="interview-job"
                    type="text"
                    value={interviewJob}
                    onChange={(e) => setInterviewJob(e.target.value)}
                    className={`w-full h-9 px-3 text-[13px] bg-white border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8] ${FOCUS_RING}`}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleInterviewPrep}
                  disabled={interviewLoading}
                  className={`w-full h-9 px-4 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
                >
                  {interviewLoading ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <MessageSquare size={14} />
                  )}
                  <span>
                    {interviewLoading
                      ? 'Préparation…'
                      : 'Générer 5 questions ciblées'}
                  </span>
                </button>

                {interviewResult?.questions && (
                  <div className="space-y-2.5 pt-1">
                    {interviewResult.questions.map((q, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-1.5 text-xs"
                      >
                        <div className="font-bold text-[#0B1F33]">
                          <span className="font-mono tabular-nums">
                            {i + 1}.
                          </span>{' '}
                          {q.question}
                        </div>
                        <p className="text-[#5B7083] leading-relaxed">
                          <strong className="text-[#0B1F33]">
                            Objectif :
                          </strong>{' '}
                          {q.intention}
                        </p>
                        <p className="text-[#063B73] bg-white p-2 rounded-lg border border-[#DCE7F0] leading-relaxed">
                          <strong>Conseil :</strong> {q.advice}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* ──── RIGHT PANEL : FULL-HEIGHT A4 DRAFTING CANVAS ──── */}
        <section
          aria-label="Aperçu A4 en direct"
          className={`relative bg-[#D5E2EE] min-h-0 flex flex-col overflow-hidden ${
            mobileView === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Floating Top-Right Translucent Zoom Bar (mirrors cv.wema-ai.site) */}
          <div
            className="no-print absolute top-3 right-3.5 z-20 flex items-center gap-1.5 bg-[#0B1F33]/82 backdrop-blur-md text-white rounded-lg px-2 py-1 shadow-md"
            role="group"
            aria-label="Contrôle du zoom A4"
          >
            <button
              type="button"
              onClick={() => changeZoom(-10)}
              aria-label="Réduire le zoom"
              className="w-6 h-6 rounded-md bg-white/12 hover:bg-white/24 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Minus size={11} />
            </button>
            <button
              type="button"
              onClick={() => setManualZoom(null)}
              title="Ajuster automatiquement à la fenêtre"
              className="min-w-[40px] px-1 text-[11px] font-mono tabular-nums text-white/90 hover:text-white cursor-pointer"
            >
              {effectiveZoom}%
            </button>
            <button
              type="button"
              onClick={() => changeZoom(10)}
              aria-label="Agrandir le zoom"
              className="w-6 h-6 rounded-md bg-white/12 hover:bg-white/24 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Plus size={11} />
            </button>
            <span className="text-white/30 text-[10px]" aria-hidden="true">
              |
            </span>
            <span className="text-[10.5px] font-mono tabular-nums text-white/80 pr-0.5 whitespace-nowrap">
              A4{cvPageCount > 1 ? ` · ${cvPageCount}p` : ''}
            </span>
          </div>

          {/* Scrollable Centered Sheet Stage */}
          <div
            ref={previewScrollRef}
            className="flex-1 min-h-0 overflow-auto px-3 sm:px-6 pt-14 pb-10 flex justify-center items-start"
          >
            <div
              ref={pdfCaptureRef}
              className="print-reset-transform shrink-0"
              style={{ width: `${previewSheetWidth}px` }}
            >
              <CVRenderer
                doc={activeCv}
                onPageCountChange={setCvPageCount}
              />
            </div>
          </div>
        </section>
      </div>
      <UnlockTemplateModal
        template={unlockModalTemplate}
        onClose={() => setUnlockModalTemplate(null)}
        onUnlocked={(templateId) => {
          setActiveCv((prev) => ({ ...prev, templateId }));
        }}
      />
      <CreateCvTemplateModal
        open={createPickerOpen}
        onClose={() => setCreatePickerOpen(false)}
        onSelectTemplate={(templateId, opts) => {
          createNewCv(templateId, {
            allowLockedPreview: opts?.allowLockedPreview,
            bypassGate: Boolean(opts?.allowLockedPreview),
          });
        }}
      />
    </div>
  );
}
