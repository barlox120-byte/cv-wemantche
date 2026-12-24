import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileEdit,
  FileText,
  FileUp,
  KeyRound,
  Loader2,
  Lock,
  Minus,
  PanelLeftOpen,
  Paperclip,
  Plus,
  RotateCcw,
  SquarePen,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  StudioAgentPanel,
  type AgentMessage,
} from '../studio/StudioAgentPanel';
import { StudioHistorySidebar } from '../studio/StudioHistorySidebar';
import {
  createThreadId,
  deriveThreadTitle,
  loadSidebarOpenPreference,
  loadThreads,
  saveSidebarOpenPreference,
  saveThreads,
  type StudioThread,
} from '../studio/studioThreads';
import {
  StudioToolsDrawer,
  type StudioDrawerTab,
  type StudioPromptItem,
  type StudioResourceItem,
  type StudioToolCatalogItem,
  type StudioToolCategory,
} from '../studio/StudioToolsDrawer';
import { useWemantche } from '../../context/WemantcheContext';
import { CVDocument, ImportedStructuredCvPayload, OnlineCVRecord } from '../../types/wemantche';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { CVRenderer } from '../renderers/CVRenderer';
import {
  applyStructuredJsonToCv,
  cvDocumentToStructuredJson,
} from '../../utils/cvJsonHelpers';
import {
  apiUrl,
  clearUserGroqApiKey,
  getUserGroqApiKey,
  parseApiJson,
  setUserGroqApiKey,
  withUserGroqHeaders,
} from '../../utils/api';
import { exportContainersToPdf, sanitizePdfFilename } from '../../utils/pdfExport';

type StudioAIMode = 'create' | 'enrich' | 'tailor';
type StepStatus = 'idle' | 'running' | 'done' | 'error';

interface ExtractResponse {
  extractedText: string;
  fileName: string;
  sourceFormat: string;
  charCount: number;
  lineCount: number;
}

interface FillResponse {
  structuredCv: ImportedStructuredCvPayload;
  filledSections: string[];
  summary?: string;
  changesApplied?: string[];
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/35 focus-visible:ring-offset-1';

const MODE_LABELS: Record<StudioAIMode, string> = {
  create: 'Créer',
  enrich: 'Enrichir',
  tailor: 'Adapter à une offre',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function StudioAIView() {
  const {
    user,
    sessionToken,
    refreshWorkspace,
    cvList,
    coverLetters,
    listOnlineCvs,
    activeCv,
    activeLetter,
    updateCvById,
    importStructuredCv,
    selectCv,
    selectLetter,
    ensureCredits,
    spendCredits,
    getAiActionCost,
    canExportTemplate,
    openDashboardTab,
    notify,
  } = useWemantche();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);

  const userScope = useMemo(
    () => user?.id || user?.email || 'guest',
    [user?.id, user?.email]
  );

  const [workspaceMode, setWorkspaceMode] = useState<'agent' | 'cv'>('agent');
  const [threads, setThreads] = useState<StudioThread[]>(() => loadThreads(userScope));
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => loadSidebarOpenPreference());
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [agentPrompt, setAgentPrompt] = useState('');
  const [toolsDrawerOpen, setToolsDrawerOpen] = useState(false);
  const [toolsDrawerTab, setToolsDrawerTab] = useState<StudioDrawerTab>('tools');
  const [toolsLoading, setToolsLoading] = useState(false);
  const [toolsCount, setToolsCount] = useState<number>(87);
  const [toolCategories, setToolCategories] = useState<StudioToolCategory[]>([]);
  const [toolCatalog, setToolCatalog] = useState<StudioToolCatalogItem[]>([]);
  const [resourceCatalog, setResourceCatalog] = useState<StudioResourceItem[]>([]);
  const [promptCatalog, setPromptCatalog] = useState<StudioPromptItem[]>([]);
  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [agentCvId, setAgentCvId] = useState<string>(activeCv?.id || '');
  const [agentLetterId, setAgentLetterId] = useState<string>(activeLetter?.id || '');
  const [agentPortfolioId, setAgentPortfolioId] = useState<string>('');

  // Keep thread list synchronized when active user changes
  useEffect(() => {
    setThreads(loadThreads(userScope));
    setActiveThreadId(null);
  }, [userScope]);

  // Persist threads locally for instant ChatGPT-style history
  useEffect(() => {
    saveThreads(userScope, threads);
  }, [userScope, threads]);

  // Persist desktop sidebar open preference
  useEffect(() => {
    saveSidebarOpenPreference(sidebarOpen);
  }, [sidebarOpen]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  const handleNewChat = () => {
    setWorkspaceMode('agent');
    setActiveThreadId(null);
    setAgentPrompt('');
  };

  const handleSelectThread = (threadId: string) => {
    const found = threads.find((t) => t.id === threadId);
    if (!found) return;
    setWorkspaceMode('agent');
    setActiveThreadId(threadId);
    if (found.context?.cvId) setAgentCvId(found.context.cvId);
    if (found.context?.letterId) setAgentLetterId(found.context.letterId);
    if (found.context?.portfolioId) setAgentPortfolioId(found.context.portfolioId);
  };

  const handleRenameThread = (threadId: string, newTitle: string) => {
    const clean = newTitle.trim();
    if (!clean) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, title: clean } : t))
    );
  };

  const handleTogglePinThread = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, pinned: !t.pinned } : t))
    );
  };

  const handleDeleteThread = (threadId: string) => {
    setThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (activeThreadId === threadId) {
      setActiveThreadId(null);
    }
    notify('Conversation supprimée.', 'info');
  };

  const handleCommitMessage = (msg: AgentMessage, threadHint?: string): string => {
    const nowIso = new Date().toISOString();
    if (activeThreadId && threads.some((t) => t.id === activeThreadId)) {
      const targetId = activeThreadId;
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetId
            ? {
                ...t,
                updatedAt: nowIso,
                messages: [...t.messages, msg],
                context: {
                  cvId: agentCvId || t.context?.cvId,
                  letterId: agentLetterId || t.context?.letterId,
                  portfolioId: agentPortfolioId || t.context?.portfolioId,
                },
              }
            : t
        )
      );
      return targetId;
    }

    const newId = createThreadId();
    const newThread: StudioThread = {
      id: newId,
      title: deriveThreadTitle(threadHint || msg.content),
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: [msg],
      context: {
        cvId: agentCvId || undefined,
        letterId: agentLetterId || undefined,
        portfolioId: agentPortfolioId || undefined,
      },
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newId);
    return newId;
  };

  const handleUpdateThreadMessages = (
    threadId: string,
    updater: (prev: AgentMessage[]) => AgentMessage[]
  ) => {
    const nowIso = new Date().toISOString();
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? { ...t, updatedAt: nowIso, messages: updater(t.messages) }
          : t
      )
    );
  };

  const [mode, setMode] = useState<StudioAIMode>('create');
  const [prompt, setPrompt] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [showJobOffer, setShowJobOffer] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    activeCv?.templateId || DEFAULT_CV_TEMPLATE.id
  );
  const [isDragging, setIsDragging] = useState(false);

  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [groqKeyDraft, setGroqKeyDraft] = useState(() => getUserGroqApiKey());
  const [hasSavedKey, setHasSavedKey] = useState(() => Boolean(getUserGroqApiKey()));
  const [showGroqKey, setShowGroqKey] = useState(false);

  // Pipeline state
  const [isProcessing, setIsProcessing] = useState(false);
  const [step1Status, setStep1Status] = useState<StepStatus>('idle');
  const [step2Status, setStep2Status] = useState<StepStatus>('idle');
  const [step3Status, setStep3Status] = useState<StepStatus>('idle');
  const [stepDetails, setStepDetails] = useState({
    s1: 'En attente de fichier ou de texte',
    s2: 'Structuration de vos rubriques',
    s3: 'Mise en page et aperçu A4',
  });

  // Result state
  const [resultCv, setResultCv] = useState<CVDocument | null>(null);
  const [resultSummary, setResultSummary] = useState<string>('');
  const [resultChanges, setResultChanges] = useState<string[]>([]);
  const [previewZoom, setPreviewZoom] = useState<number>(88);
  const [pageCount, setPageCount] = useState<number>(1);
  const [refinePrompt, setRefinePrompt] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const pdfCaptureRef = useRef<HTMLDivElement | null>(null);

  const firstName = useMemo(() => {
    const raw = user?.fullName?.trim();
    if (!raw) return 'Utilisateur';
    return raw.split(/\s+/)[0];
  }, [user?.fullName]);

  const activeTemplate = useMemo(
    () =>
      CV_TEMPLATES.find((t) => t.id === (resultCv?.templateId || selectedTemplateId)) ||
      DEFAULT_CV_TEMPLATE,
    [resultCv?.templateId, selectedTemplateId]
  );

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        templateMenuRef.current &&
        !templateMenuRef.current.contains(e.target as Node)
      ) {
        setTemplateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const availableCvOptions = useMemo(
    () => cvList.map((c) => ({ id: c.id, label: c.docTitle || c.personal.fullName || c.id })),
    [cvList]
  );
  const availableLetterOptions = useMemo(
    () => coverLetters.map((l) => ({ id: l.id, label: l.docTitle || l.recipient.company || l.id })),
    [coverLetters]
  );
  const availablePortfolioOptions = useMemo(
    () => onlineCvs.map((p) => ({ id: p.id, label: p.title || p.slug || p.id })),
    [onlineCvs]
  );

  const refreshOnlineCvsList = async () => {
    try {
      const list = await listOnlineCvs();
      setOnlineCvs(list);
      setAgentPortfolioId((prev) =>
        prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || ''
      );
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;
    setToolsLoading(true);
    void (async () => {
      try {
        const res = await fetch(apiUrl('/api/ai/tools'), {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          toolsCount?: number;
          categories?: StudioToolCategory[];
          tools?: StudioToolCatalogItem[];
          resources?: StudioResourceItem[];
          prompts?: StudioPromptItem[];
        };
        if (cancelled) return;
        if (typeof data.toolsCount === 'number' && data.toolsCount > 0) {
          setToolsCount(data.toolsCount);
        }
        if (Array.isArray(data.categories)) setToolCategories(data.categories);
        if (Array.isArray(data.tools)) setToolCatalog(data.tools);
        if (Array.isArray(data.resources)) setResourceCatalog(data.resources);
        if (Array.isArray(data.prompts)) setPromptCatalog(data.prompts);
      } catch {
        // ignore transient network error
      } finally {
        if (!cancelled) setToolsLoading(false);
      }
    })();
    void refreshOnlineCvsList();
    return () => {
      cancelled = true;
    };
  }, [sessionToken]);

  const handlePreviewCvById = (cvId: string) => {
    const found = cvList.find((c) => c.id === cvId);
    if (found) {
      setResultCv(found);
      setResultSummary('Aperçu A4 synchronisé depuis Studio AI.');
      setResultChanges([]);
      return;
    }
    selectCv(cvId);
  };

  const resetProgress = () => {
    setStep1Status('idle');
    setStep2Status('idle');
    setStep3Status('idle');
    setErrorMessage(null);
  };

  const validateAndAttachFile = (file: File | null | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.doc')) {
      setErrorMessage(
        'Le format Word ancien (.doc) n’est pas pris en charge directement. Enregistrez votre CV en .docx ou .pdf.'
      );
      return;
    }
    if (
      !lower.endsWith('.pdf') &&
      !lower.endsWith('.docx') &&
      !lower.endsWith('.txt')
    ) {
      setErrorMessage(
        'Format non pris en charge. Importez un fichier PDF (.pdf), Word (.docx) ou texte (.txt).'
      );
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMessage(
        `Le fichier (${formatBytes(file.size)}) dépasse la limite de 10 Mo.`
      );
      return;
    }
    setSelectedFile(file);
    notify(`Fichier « ${file.name} » prêt à analyser.`, 'info');
  };

  const handleTemplateSwitch = (templateId: string) => {
    setSelectedTemplateId(templateId);
    setTemplateMenuOpen(false);
    if (resultCv) {
      const updated: CVDocument = {
        ...resultCv,
        templateId,
        updatedAt: new Date().toISOString(),
      };
      setResultCv(updated);
      updateCvById(resultCv.id, (prev) => ({ ...prev, templateId }));
    }
  };

  const handleRunGeneration = async (opts?: { isRefinement?: boolean }) => {
    const isRefinement = Boolean(opts?.isRefinement && resultCv);
    const activePrompt = (isRefinement ? refinePrompt : prompt).trim();
    const activeOffer = jobDescription.trim();

    if (!isRefinement && !selectedFile) {
      if (mode === 'create' && activePrompt.length < 15) {
        setErrorMessage(
          'Décrivez votre parcours (au moins 15 caractères) ou importez un ancien CV (.pdf, .docx, .txt).'
        );
        textareaRef.current?.focus();
        return;
      }
      if (mode === 'tailor' && activeOffer.length < 15 && activePrompt.length < 10) {
        setErrorMessage('Collez l’offre d’emploi cible ou précisez vos consignes.');
        return;
      }
      if (mode === 'enrich' && activePrompt.length < 10) {
        setErrorMessage('Précisez les améliorations souhaitées pour votre CV actuel.');
        return;
      }
    }

    if (isRefinement && activePrompt.length < 6) {
      setErrorMessage('Écrivez une consigne d’amélioration (ex. « Rends le résumé plus percutant »).');
      return;
    }

    const actionKey = isRefinement ? 'ai_studio_refine' : 'ai_studio_generate';
    const creditCost = getAiActionCost(actionKey);
    const creditLabel = isRefinement
      ? 'Studio AI · Retouche ciblée du CV'
      : selectedFile
        ? `Studio AI · Import & refonte (${selectedFile.name})`
        : 'Studio AI · Génération complète de CV';

    if (!ensureCredits(creditCost, creditLabel)) {
      return;
    }

    resetProgress();
    setIsProcessing(true);
    let activeStep: 1 | 2 | 3 = 1;

    try {
      let structured: ImportedStructuredCvPayload;
      let summaryText = '';
      let changes: string[] = [];

      if (selectedFile && !isRefinement) {
        setStep1Status('running');
        setStepDetails({
          s1: `Lecture de « ${selectedFile.name} »…`,
          s2: 'Structuration de vos rubriques',
          s3: 'Mise en page et aperçu A4',
        });

        const formData = new FormData();
        formData.append('file', selectedFile);
        const extractRes = await fetch(apiUrl('/api/ai/cv-import/extract'), {
          method: 'POST',
          body: formData,
        });
        const extracted = await parseApiJson<ExtractResponse>(
          extractRes,
          'Impossible d’extraire le texte de ce fichier.'
        );
        setStep1Status('done');
        setStepDetails((prev) => ({
          ...prev,
          s1: `${extracted.charCount.toLocaleString('fr-FR')} caractères extraits (${extracted.sourceFormat})`,
          s2:
            activePrompt || activeOffer
              ? 'Structuration et adaptation au poste…'
              : 'Classement fidèle dans les rubriques…',
        }));

        activeStep = 2;
        setStep2Status('running');
        if (activePrompt || activeOffer) {
          const fillRes = await fetch(apiUrl('/api/ai/fill-cv-json'), {
            method: 'POST',
            headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              mode: activeOffer ? 'tailor' : 'create',
              prompt: `${activePrompt ? `Consignes candidat : ${activePrompt}\n\n` : ''}Contenu intégral de l'ancien CV (${extracted.fileName}) :\n${extracted.extractedText}`,
              jobDescription: activeOffer,
            }),
          });
          const data = await parseApiJson<FillResponse>(
            fillRes,
            'Échec de la génération avec Groq Qwen 3.8 27B.'
          );
          structured = data.structuredCv;
          summaryText =
            data.summary ||
            'Ancien CV importé, restructuré et mis en forme A4.';
          changes = Array.isArray(data.changesApplied) ? data.changesApplied : [];
        } else {
          const fillRes = await fetch(apiUrl('/api/ai/cv-import/fill'), {
            method: 'POST',
            headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              extractedText: extracted.extractedText,
              fileName: extracted.fileName,
            }),
          });
          const data = await parseApiJson<FillResponse>(
            fillRes,
            'Échec du classement JSON.'
          );
          structured = data.structuredCv;
          summaryText = `Ancien CV importé (${data.filledSections.length} rubrique(s) classée(s), sans ajout fictif).`;
          changes = [
            `${data.structuredCv.experiences.length} expérience(s) structurée(s)`,
            `${data.structuredCv.education.length} formation(s) identifiée(s)`,
            `${data.structuredCv.skills.length} compétence(s) extraite(s)`,
          ];
        }
        setStep2Status('done');
      } else {
        activeStep = 2;
        setStep1Status('done');
        setStepDetails({
          s1: isRefinement ? 'Consignes de retouche prêtes' : 'Brief candidat prêt',
          s2: 'Rédaction structurée en cours…',
          s3: 'Mise en page et aperçu A4',
        });
        setStep2Status('running');

        const baseCvForApi =
          isRefinement && resultCv
            ? cvDocumentToStructuredJson(resultCv)
            : mode !== 'create'
              ? cvDocumentToStructuredJson(activeCv)
              : undefined;

        const fillRes = await fetch(apiUrl('/api/ai/fill-cv-json'), {
          method: 'POST',
          headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            mode: isRefinement ? (activeOffer ? 'tailor' : 'enrich') : mode,
            prompt: activePrompt,
            jobDescription: activeOffer,
            currentCv: baseCvForApi,
          }),
        });
        const data = await parseApiJson<FillResponse>(
          fillRes,
          'Échec de la génération avec Groq Qwen 3.8 27B.'
        );
        structured = data.structuredCv;
        summaryText = data.summary || 'CV généré et mis en forme A4.';
        changes = Array.isArray(data.changesApplied) ? data.changesApplied : [];
        setStep2Status('done');
      }

      activeStep = 3;
      setStep3Status('running');
      setStepDetails((prev) => ({
        ...prev,
        s2: 'Structuration terminée',
        s3: 'Rendu A4 prêt',
      }));

      if (isRefinement && resultCv) {
        const updated = applyStructuredJsonToCv(resultCv, structured);
        setResultCv(updated);
        updateCvById(resultCv.id, () => updated);
        setRefinePrompt('');
        notify('CV mis à jour.', 'success');
      } else {
        const created = importStructuredCv(structured, selectedTemplateId, {
          openStudio: false,
        });
        setResultCv(created);
        setSelectedFile(null);
      }

      spendCredits(creditCost, creditLabel, actionKey);
      setResultSummary(summaryText);
      setResultChanges(changes);
      setStep3Status('done');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur inattendue lors de la création du CV IA.';
      if (activeStep === 1) setStep1Status('error');
      else if (activeStep === 2) setStep2Status('error');
      else setStep3Status('error');
      setErrorMessage(msg);
      notify(msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartFresh = () => {
    setResultCv(null);
    setResultSummary('');
    setResultChanges([]);
    setSelectedFile(null);
    setPrompt('');
    setRefinePrompt('');
    setJobDescription('');
    setShowJobOffer(false);
    resetProgress();
  };

  const renderStepIcon = (status: StepStatus) => {
    if (status === 'running') {
      return <Loader2 size={15} className="animate-spin text-[#0B56A4] shrink-0" />;
    }
    if (status === 'done') {
      return <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />;
    }
    if (status === 'error') {
      return <AlertCircle size={15} className="text-red-600 shrink-0" />;
    }
    return <span className="w-3.5 h-3.5 rounded-full border border-[#CBD5E1] shrink-0" />;
  };

  const canSubmit =
    !isProcessing &&
    (Boolean(selectedFile) ||
      prompt.trim().length > 0 ||
      (mode === 'tailor' && jobDescription.trim().length > 0));

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isProcessing) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (!isProcessing) {
          validateAndAttachFile(e.dataTransfer.files?.[0]);
          if (workspaceMode !== 'cv') setWorkspaceMode('cv');
        }
      }}
      className={`relative w-full bg-white text-[#050A38] flex flex-col ${
        resultCv ? 'min-h-[calc(100vh-112px)]' : 'h-[calc(100vh-112px)] min-h-[600px] overflow-hidden'
      }`}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
        onChange={(e) => {
          validateAndAttachFile(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Drag & Drop Overlay */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="no-print absolute inset-0 z-40 bg-white/90 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none"
          >
            <div className="max-w-md w-full rounded-2xl border-2 border-dashed border-[#0B56A4] bg-[#F4F8FF] px-8 py-10 text-center space-y-2">
              <FileUp size={28} className="mx-auto text-[#0B56A4]" />
              <div className="text-base font-bold text-[#050A38]">
                Déposez votre CV ici
              </div>
              <p className="text-xs text-[#64748B]">
                Formats pris en charge : PDF, Word (.docx) ou TXT
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!resultCv ? (
          <motion.div
            key="composer-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex-1 min-h-0 flex w-full overflow-hidden"
          >
            <StudioHistorySidebar
              open={sidebarOpen}
              mobileOpen={mobileSidebarOpen}
              onToggleDesktop={() => setSidebarOpen((v) => !v)}
              onCloseMobile={() => setMobileSidebarOpen(false)}
              workspaceMode={workspaceMode}
              onSwitchMode={(next) => setWorkspaceMode(next)}
              threads={threads}
              activeThreadId={activeThreadId}
              onNewChat={handleNewChat}
              onSelectThread={handleSelectThread}
              onRenameThread={handleRenameThread}
              onTogglePinThread={handleTogglePinThread}
              onDeleteThread={handleDeleteThread}
              toolsCount={toolsCount}
              onOpenCatalog={() => {
                setToolsDrawerTab('tools');
                setToolsDrawerOpen(true);
              }}
              availableCvs={availableCvOptions}
              availableLetters={availableLetterOptions}
              availablePortfolios={availablePortfolioOptions}
              selectedCvId={agentCvId}
              onSelectCvId={setAgentCvId}
              selectedLetterId={agentLetterId}
              onSelectLetterId={setAgentLetterId}
              selectedPortfolioId={agentPortfolioId}
              onSelectPortfolioId={setAgentPortfolioId}
              hasSavedGroqKey={hasSavedKey}
              onOpenGroqKeyModal={() => {
                setGroqKeyDraft(getUserGroqApiKey());
                setApiKeyModalOpen(true);
              }}
              userDisplayName={user?.fullName?.trim() || firstName}
              userEmail={user?.email}
            />

            {workspaceMode === 'agent' ? (
              <StudioAgentPanel
                firstName={firstName}
                activeThreadTitle={activeThread?.title}
                sidebarOpen={sidebarOpen}
                onOpenDesktopSidebar={() => setSidebarOpen(true)}
                onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
                onNewChat={handleNewChat}
                toolsCount={toolsCount}
                sessionToken={sessionToken}
                availableCvs={availableCvOptions}
                availableLetters={availableLetterOptions}
                availablePortfolios={availablePortfolioOptions}
                selectedCvId={agentCvId}
                onSelectCvId={setAgentCvId}
                selectedLetterId={agentLetterId}
                onSelectLetterId={setAgentLetterId}
                selectedPortfolioId={agentPortfolioId}
                onSelectPortfolioId={setAgentPortfolioId}
                prompt={agentPrompt}
                onPromptChange={setAgentPrompt}
                messages={activeThread?.messages || []}
                onCommitMessage={handleCommitMessage}
                onUpdateThreadMessages={handleUpdateThreadMessages}
                activeThreadId={activeThreadId}
                onOpenToolsDrawer={(tab = 'tools') => {
                  setToolsDrawerTab(tab);
                  setToolsDrawerOpen(true);
                }}
                onSwitchToCvImporter={() => setWorkspaceMode('cv')}
                onRefreshWorkspace={async () => {
                  await refreshWorkspace();
                  await refreshOnlineCvsList();
                }}
                onOpenCv={(cvId) => selectCv(cvId)}
                onPreviewCv={handlePreviewCvById}
                onOpenLetter={(letterId) => selectLetter(letterId)}
                onOpenDashboardTab={(tab) => openDashboardTab(tab)}
                notify={notify}
              />
            ) : (
              /* Clean Light CV Import & Generation Stage inside the same ChatGPT shell */
              <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-white">
                <header className="no-print h-[52px] px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 bg-white border-b border-[#F1F5F9]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileSidebarOpen(true)}
                      aria-label="Ouvrir l’historique"
                      className={`lg:hidden w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <PanelLeftOpen size={17} />
                    </button>
                    {!sidebarOpen && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSidebarOpen(true)}
                          aria-label="Afficher l’historique"
                          className={`hidden lg:flex w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <PanelLeftOpen size={17} />
                        </button>
                        <button
                          type="button"
                          onClick={handleNewChat}
                          aria-label="Nouveau chat"
                          className={`hidden lg:flex w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <SquarePen size={17} />
                        </button>
                      </>
                    )}
                    <span className="font-display text-[15px] font-bold text-[#050A38] truncate pl-1">
                      Import &amp; Création CV
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleNewChat}
                    className={`h-8 px-3 rounded-lg hover:bg-[#F4F8FF] text-xs font-medium text-[#334155] hover:text-[#050A38] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <SquarePen size={13} className="text-[#0B56A4]" />
                    <span className="hidden sm:inline">Retour au chat</span>
                  </button>
                </header>

                <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-4 sm:px-8 py-8">
                  <div className="w-full max-w-[740px] space-y-6">
                  <div className="text-center space-y-2.5">
                    <p className="text-sm font-medium text-[#64748B]">
                      Import structuré &amp; rédaction A4
                    </p>
                    <h2 className="font-display text-3xl sm:text-[2.25rem] font-bold text-[#050A38] tracking-[-0.025em] leading-[1.12] text-balance">
                      Transformez vos notes ou votre CV en page A4
                    </h2>
                    <p className="text-sm text-[#64748B] max-w-lg mx-auto leading-relaxed">
                      Importez un ancien fichier PDF ou Word, ou décrivez votre parcours — classement fidèle dans les 13 rubriques sans ajout fictif.
                    </p>
                  </div>

                  {/* Single Clean Mode + Template Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="tablist"
                      aria-label="Mode de génération CV"
                      className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F4F8FF] border border-[#E1EAF8]"
                    >
                      {(['create', 'enrich', 'tailor'] as StudioAIMode[]).map((opt) => {
                        const active = mode === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => {
                              setMode(opt);
                              if (opt === 'tailor') setShowJobOffer(true);
                            }}
                            className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                              active
                                ? 'bg-white text-[#050A38] shadow-2xs'
                                : 'text-[#64748B] hover:text-[#050A38]'
                            }`}
                          >
                            {MODE_LABELS[opt]}
                          </button>
                        );
                      })}
                    </div>

                    <div ref={templateMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setTemplateMenuOpen((v) => !v)}
                        className={`h-9 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-xs font-medium text-[#050A38] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: activeTemplate.color.hex }}
                        />
                        <span className="max-w-[140px] truncate">{activeTemplate.name}</span>
                        <ChevronDown size={13} className="text-[#64748B]" />
                      </button>

                      <AnimatePresence>
                        {templateMenuOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 4, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 4, scale: 0.98 }}
                            transition={{ duration: 0.14 }}
                            className="absolute right-0 top-full mt-1.5 w-64 max-h-72 overflow-y-auto rounded-xl bg-white border border-[#E1EAF8] shadow-xl shadow-[#050A38]/10 p-1.5 z-30"
                          >
                            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[#64748B]">
                              Modèle A4 cible
                            </div>
                            {CV_TEMPLATES.map((tpl) => {
                              const selected = tpl.id === selectedTemplateId;
                              return (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  onClick={() => handleTemplateSwitch(tpl.id)}
                                  className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-[#E7F0FF] text-[#0B56A4]'
                                      : 'text-[#334155] hover:bg-[#F4F8FF]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: tpl.color.hex }}
                                    />
                                    <div className="min-w-0">
                                      <div className="font-semibold truncate">{tpl.name}</div>
                                      <div className="text-[11px] text-[#64748B] truncate">
                                        {tpl.category}
                                      </div>
                                    </div>
                                  </div>
                                  {selected && <Check size={13} className="text-[#0B56A4] shrink-0" />}
                                </button>
                              );
                            })}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Single Clean Input Surface */}
                  <div className="rounded-2xl bg-white border border-[#CFE1FD] shadow-[0_10px_30px_-16px_rgba(11,86,164,0.18)] focus-within:border-[#0B56A4] focus-within:ring-2 focus-within:ring-[#0B56A4]/12 transition-all p-4 space-y-3.5">
                    {selectedFile ? (
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F4F8FF] border border-[#E1EAF8]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText size={16} className="text-[#0B56A4] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#050A38] truncate">
                              {selectedFile.name}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                              {formatBytes(selectedFile.size)} · Prêt à structurer
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedFile(null)}
                          aria-label="Retirer le fichier"
                          className="w-7 h-7 rounded-lg hover:bg-white text-[#64748B] hover:text-[#050A38] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => fileInputRef.current?.click()}
                        className={`w-full rounded-xl border border-dashed border-[#CBD5E1] hover:border-[#0B56A4] bg-[#F8FAFC] hover:bg-[#F4F8FF] px-4 py-4 flex items-center justify-center gap-2.5 text-xs font-medium text-[#475569] hover:text-[#0B56A4] cursor-pointer transition-colors disabled:opacity-50 ${FOCUS_RING}`}
                      >
                        <FileUp size={16} className="shrink-0" />
                        <span>Importer un CV existant (.pdf, .docx ou .txt · max 10 Mo)</span>
                      </button>
                    )}

                    {(showJobOffer || mode === 'tailor') && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-[#475569]">
                          <span className="font-medium">Offre d’emploi cible</span>
                          {mode !== 'tailor' && (
                            <button
                              type="button"
                              onClick={() => setShowJobOffer(false)}
                              className="text-[#64748B] hover:text-[#050A38] cursor-pointer"
                            >
                              Masquer
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={3}
                          value={jobDescription}
                          onChange={(e) => setJobDescription(e.target.value)}
                          placeholder="Collez les missions, compétences et mots-clés de l’annonce…"
                          className={`w-full rounded-xl bg-[#F8FAFC] border border-[#E1EAF8] px-3 py-2 text-xs text-[#050A38] placeholder:text-[#94A3B8] resize-y focus:bg-white focus:border-[#0B56A4] ${FOCUS_RING}`}
                        />
                      </div>
                    )}

                    <textarea
                      ref={textareaRef}
                      rows={4}
                      value={prompt}
                      onChange={(e) => {
                        setPrompt(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
                          e.preventDefault();
                          void handleRunGeneration();
                        }
                      }}
                      placeholder={
                        selectedFile
                          ? 'Consignes optionnelles pour cet import (ex. « adapte ce CV pour un poste de Chef de projet »)…'
                          : mode === 'tailor'
                            ? 'Ajoutez vos consignes d’adaptation (optionnel)…'
                            : mode === 'enrich'
                              ? 'Décrivez comment améliorer votre CV actuel (ex. « reformule mes expériences avec des résultats concrets »)…'
                              : 'Écrivez votre parcours, vos expériences, diplômes et compétences…'
                      }
                      className="w-full bg-transparent text-[14.5px] text-[#050A38] placeholder:text-[#94A3B8] focus:outline-none resize-none leading-relaxed"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => fileInputRef.current?.click()}
                          className={`h-8 px-2.5 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors ${FOCUS_RING}`}
                        >
                          <Paperclip size={13} className="text-[#64748B]" />
                          <span>Joindre un fichier</span>
                        </button>
                        {mode !== 'tailor' && (
                          <button
                            type="button"
                            onClick={() => setShowJobOffer((v) => !v)}
                            className={`h-8 px-2.5 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Briefcase size={13} className="text-[#64748B]" />
                            <span>{showJobOffer ? 'Masquer l’offre' : 'Ajouter une offre'}</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!canSubmit}
                        onClick={() => void handleRunGeneration()}
                        className={`h-9 px-4 rounded-xl bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${FOCUS_RING}`}
                      >
                        {isProcessing ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>Génération…</span>
                          </>
                        ) : (
                          <>
                            <span>Générer le CV A4</span>
                            <ArrowUp size={14} strokeWidth={2.4} />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Error Feedback */}
                  {errorMessage && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-600" />
                        <span className="leading-relaxed">{errorMessage}</span>
                      </div>
                      {/clé|key|groq/i.test(errorMessage) && (
                        <button
                          type="button"
                          onClick={() => {
                            setGroqKeyDraft(getUserGroqApiKey());
                            setApiKeyModalOpen(true);
                          }}
                          className="h-8 px-3 rounded-lg bg-white border border-red-200 hover:bg-red-100/50 text-red-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <KeyRound size={12} />
                          <span>Ma clé Groq</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Live Processing Pipeline */}
                  {isProcessing && (
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E1EAF8] p-4 space-y-2.5">
                      <div className="flex items-center gap-2.5 text-xs text-[#050A38]">
                        {renderStepIcon(step1Status)}
                        <span>{stepDetails.s1}</span>
                      </div>
                      <div className="flex items-center gap-2.5 text-xs text-[#050A38]">
                        {renderStepIcon(step2Status)}
                        <span>{stepDetails.s2}</span>
                      </div>
                      <div className="flex items-center gap-2.5 text-xs text-[#050A38]">
                        {renderStepIcon(step3Status)}
                        <span>{stepDetails.s3}</span>
                      </div>
                    </div>
                  )}

                  {/* Quiet 3-Option Shortcuts */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => fileInputRef.current?.click()}
                      className={`rounded-xl bg-white hover:bg-[#F4F8FF]/70 border border-[#E1EAF8] hover:border-[#0B56A4]/35 p-4 text-left transition-colors cursor-pointer disabled:opacity-50 space-y-1 ${FOCUS_RING}`}
                    >
                      <div className="text-[13px] font-semibold text-[#050A38]">
                        Importer un ancien CV
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed">
                        PDF, Word (.docx) ou TXT, classé sans rien inventer.
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => {
                        setMode('create');
                        setPrompt(
                          'Nom : \nPoste visé : \nVille / Email / Téléphone : \nExpériences clés : \nFormations : \nCompétences & langues : '
                        );
                        textareaRef.current?.focus();
                      }}
                      className={`rounded-xl bg-white hover:bg-[#F4F8FF]/70 border border-[#E1EAF8] hover:border-[#0B56A4]/35 p-4 text-left transition-colors cursor-pointer disabled:opacity-50 space-y-1 ${FOCUS_RING}`}
                    >
                      <div className="text-[13px] font-semibold text-[#050A38]">
                        Partir d’un canevas
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed">
                        Pré-remplit les champs essentiels à compléter rapidement.
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => {
                        setMode('tailor');
                        setShowJobOffer(true);
                        textareaRef.current?.focus();
                      }}
                      className={`rounded-xl bg-white hover:bg-[#F4F8FF]/70 border border-[#E1EAF8] hover:border-[#0B56A4]/35 p-4 text-left transition-colors cursor-pointer disabled:opacity-50 space-y-1 ${FOCUS_RING}`}
                    >
                      <div className="text-[13px] font-semibold text-[#050A38]">
                        Adapter à une offre
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed">
                        Aligne votre profil sur les mots-clés d’une annonce cible.
                      </p>
                    </button>
                  </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          /* Result Split Workspace: Clean Light Controls + Crisp A4 Preview Desk */
          <motion.div
            key="result-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="min-h-[calc(100vh-112px)] flex flex-col"
          >
            {/* Top Result Toolbar */}
            <div className="no-print border-b border-[#E1EAF8] bg-white px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={handleStartFresh}
                  className={`h-8 px-2.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-xs font-semibold text-[#050A38] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <ArrowLeft size={13} />
                  <span>Retour</span>
                </button>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#050A38] truncate">
                    {resultCv.docTitle}
                  </div>
                  <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                    {pageCount} page{pageCount > 1 ? 's' : ''} A4 · {activeTemplate.name}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden md:flex items-center gap-0.5 rounded-lg bg-[#F4F8FF] border border-[#E1EAF8] p-0.5">
                  <button
                    type="button"
                    aria-label="Réduire le zoom"
                    onClick={() => setPreviewZoom((z) => Math.max(55, z - 10))}
                    className="w-7 h-7 rounded-md hover:bg-white flex items-center justify-center text-[#475569] cursor-pointer"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="px-2 text-[11px] font-mono tabular-nums text-[#050A38]">
                    {previewZoom}%
                  </span>
                  <button
                    type="button"
                    aria-label="Augmenter le zoom"
                    onClick={() => setPreviewZoom((z) => Math.min(125, z + 10))}
                    className="w-7 h-7 rounded-md hover:bg-white flex items-center justify-center text-[#475569] cursor-pointer"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={async () => {
                    if (!canExportTemplate(resultCv.templateId)) {
                      notify(
                        'Débloquez ce modèle (1 000 FCFA) ou activez un Pass (30j / 90j) pour télécharger votre CV en PDF.',
                        'info'
                      );
                      openDashboardTab('credits');
                      return;
                    }
                    if (downloadingPdf) return;
                    setDownloadingPdf(true);
                    try {
                      const filename = sanitizePdfFilename(
                        `CV-${resultCv.docTitle || resultCv.personal.fullName || 'mon-cv'}`,
                        'CV-Wemantche'
                      );
                      await exportContainersToPdf([pdfCaptureRef.current], { filename });
                      notify(`PDF téléchargé : ${filename}`, 'success');
                    } catch (err) {
                      console.error('Studio AI PDF export failed:', err);
                      notify('Impossible de générer le PDF pour le moment.', 'error');
                    } finally {
                      setDownloadingPdf(false);
                    }
                  }}
                  title={
                    canExportTemplate(resultCv.templateId)
                      ? 'Télécharger ce CV au format PDF'
                      : 'Modèle acheté (1 000 FCFA) ou Pass actif requis pour exporter en PDF'
                  }
                  className={`h-9 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] disabled:opacity-65 border border-[#E1EAF8] text-xs font-semibold text-[#050A38] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  {downloadingPdf ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : canExportTemplate(resultCv.templateId) ? (
                    <Download size={13} />
                  ) : (
                    <Lock size={13} className="text-[#64748B]" />
                  )}
                  <span className="hidden sm:inline">
                    {downloadingPdf ? 'PDF…' : 'Exporter PDF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectCv(resultCv.id)}
                  className={`h-9 px-3.5 rounded-lg bg-[#050A38] hover:bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <FileEdit size={13} />
                  <span>Ouvrir dans Studio CV A4</span>
                </button>
              </div>
            </div>

            {/* Split Grid */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
              {/* Left Refinement Column */}
              <div className="no-print lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E1EAF8] bg-white p-5 sm:p-6 flex flex-col gap-6 overflow-y-auto">
                {/* Summary Recap */}
                <div className="space-y-4">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <h3 className="text-base font-bold text-[#050A38] truncate">
                        {resultCv.personal.fullName || 'CV structuré'}
                      </h3>
                      {resultCv.personal.title && (
                        <div className="text-xs font-medium text-[#0B56A4] truncate">
                          {resultCv.personal.title}
                        </div>
                      )}
                      {resultSummary && (
                        <p className="text-xs text-[#64748B] leading-relaxed pt-1">
                          {resultSummary}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 divide-x divide-[#E1EAF8] border-y border-[#E1EAF8] py-3 text-center">
                    <div>
                      <div className="text-base font-bold font-mono tabular-nums text-[#050A38]">
                        {resultCv.experiences.length}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Exp.</div>
                    </div>
                    <div>
                      <div className="text-base font-bold font-mono tabular-nums text-[#050A38]">
                        {resultCv.education.length}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Form.</div>
                    </div>
                    <div>
                      <div className="text-base font-bold font-mono tabular-nums text-[#050A38]">
                        {resultCv.skills.length}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Comp.</div>
                    </div>
                    <div>
                      <div className="text-base font-bold font-mono tabular-nums text-[#050A38]">
                        {resultCv.languages.length}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Lang.</div>
                    </div>
                  </div>

                  {resultChanges.length > 0 && (
                    <ul className="space-y-1 text-xs text-[#475569] pl-4 list-disc">
                      {resultChanges.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Quick Template Switcher */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-[#050A38]">
                    Modèle A4
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {CV_TEMPLATES.slice(0, 12).map((tpl) => {
                      const active = tpl.id === resultCv.templateId;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleTemplateSwitch(tpl.id)}
                          className={`px-2.5 py-2 rounded-lg border text-left text-xs flex items-center gap-2 cursor-pointer transition-colors ${FOCUS_RING} ${
                            active
                              ? 'bg-[#E7F0FF] border-[#0B56A4]/50 text-[#0B56A4] font-semibold'
                              : 'bg-white border-[#E1EAF8] text-[#475569] hover:bg-[#F4F8FF] hover:text-[#050A38]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: tpl.color.hex }}
                          />
                          <span className="truncate">{tpl.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Follow-up Refinement Composer */}
                <div className="mt-auto rounded-xl bg-[#F8FAFC] border border-[#E1EAF8] focus-within:border-[#0B56A4] p-3.5 space-y-2.5 transition-colors">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#050A38]">Affiner ce CV</span>
                    <button
                      type="button"
                      onClick={() => setShowJobOffer((v) => !v)}
                      className="text-[#0B56A4] hover:underline font-medium cursor-pointer"
                    >
                      {showJobOffer ? 'Masquer l’offre' : 'Ajouter une offre'}
                    </button>
                  </div>

                  {showJobOffer && (
                    <textarea
                      rows={2}
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      placeholder="Collez l’offre d’emploi cible…"
                      className={`w-full rounded-lg bg-white border border-[#E1EAF8] px-3 py-2 text-xs text-[#050A38] placeholder:text-[#94A3B8] resize-none focus:border-[#0B56A4] ${FOCUS_RING}`}
                    />
                  )}

                  <textarea
                    rows={3}
                    value={refinePrompt}
                    onChange={(e) => setRefinePrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        (e.metaKey || e.ctrlKey) &&
                        e.key === 'Enter' &&
                        !isProcessing &&
                        refinePrompt.trim().length >= 6
                      ) {
                        e.preventDefault();
                        void handleRunGeneration({ isRefinement: true });
                      }
                    }}
                    placeholder="Ex. « Rends le résumé plus percutant », « Ajoute une section Projets… »"
                    className="w-full bg-transparent text-xs sm:text-[13px] text-[#050A38] placeholder:text-[#94A3B8] focus:outline-none resize-none leading-relaxed"
                  />

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E1EAF8]">
                    <button
                      type="button"
                      onClick={handleStartFresh}
                      className={`h-8 px-2.5 rounded-lg hover:bg-white text-xs text-[#475569] hover:text-[#050A38] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <RotateCcw size={12} />
                      <span>Recommencer</span>
                    </button>

                    <button
                      type="button"
                      disabled={isProcessing || refinePrompt.trim().length < 6}
                      onClick={() => void handleRunGeneration({ isRefinement: true })}
                      className={`h-8 px-3 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${FOCUS_RING}`}
                    >
                      {isProcessing ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <>
                          <span>Appliquer</span>
                          <ArrowUp size={13} strokeWidth={2.4} />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {errorMessage && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-800 flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-600" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </div>

              {/* Right Live A4 Preview Desk */}
              <div className="lg:col-span-7 xl:col-span-8 p-5 sm:p-8 overflow-auto flex justify-center items-start bg-[#EEF3FA]">
                <div
                  ref={pdfCaptureRef}
                  className="print-reset-transform transition-transform duration-150 origin-top w-full shadow-[0_14px_40px_-12px_rgba(5,10,56,0.2)] rounded-sm"
                  style={{
                    maxWidth: `${Math.round((540 * previewZoom) / 100)}px`,
                  }}
                >
                  <CVRenderer
                    doc={resultCv}
                    onPageCountChange={(count) => setPageCount(count)}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Personal Groq API Key Modal (BYOK — stored in browser only) */}
      <AnimatePresence>
        {apiKeyModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050A38]/40 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="studio-ai-key-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl bg-white border border-[#E1EAF8] shadow-2xl shadow-[#050A38]/15 p-6 space-y-5 text-[#050A38]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3
                    id="studio-ai-key-title"
                    className="font-display text-base font-bold text-[#050A38] flex items-center gap-2"
                  >
                    <KeyRound size={16} className="text-[#0B56A4]" />
                    <span>Votre clé API Groq</span>
                  </h3>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Utilisée pour les actions d’assistance IA (<span className="font-mono text-[#334155]">qwen/qwen3.8-27b</span>). Elle reste stockée uniquement dans votre navigateur.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => setApiKeyModalOpen(false)}
                  className={`w-8 h-8 rounded-lg hover:bg-[#F4F8FF] text-[#64748B] hover:text-[#050A38] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <input
                    type={showGroqKey ? 'text' : 'password'}
                    value={groqKeyDraft}
                    onChange={(e) => setGroqKeyDraft(e.target.value)}
                    placeholder="gsk_..."
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Clé API Groq"
                    className={`w-full h-11 pl-3.5 pr-10 rounded-xl bg-[#F8FAFC] border border-[#E1EAF8] text-sm font-mono text-[#050A38] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#0B56A4] ${FOCUS_RING}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowGroqKey((v) => !v)}
                    aria-label={showGroqKey ? 'Masquer la clé' : 'Afficher la clé'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#050A38] cursor-pointer"
                  >
                    {showGroqKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B56A4] hover:underline"
                >
                  <span>Créer une clé gratuite sur console.groq.com</span>
                  <ExternalLink size={12} />
                </a>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E1EAF8]">
                {hasSavedKey ? (
                  <button
                    type="button"
                    onClick={() => {
                      clearUserGroqApiKey();
                      setGroqKeyDraft('');
                      setHasSavedKey(false);
                      setApiKeyModalOpen(false);
                      notify('Clé API Groq retirée de ce navigateur.', 'info');
                    }}
                    className="h-9 px-3 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Effacer
                  </button>
                ) : (
                  <span className="text-[11px] text-[#64748B]">Stockée localement uniquement</span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setApiKeyModalOpen(false)}
                    className="h-9 px-3.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-xs font-medium text-[#050A38] cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const clean = groqKeyDraft.trim();
                      if (!clean) {
                        clearUserGroqApiKey();
                        setHasSavedKey(false);
                        setApiKeyModalOpen(false);
                        notify('Clé API Groq retirée.', 'info');
                        return;
                      }
                      if (clean.length < 16) {
                        notify('Clé Groq trop courte. Vérifiez votre copier-coller.', 'error');
                        return;
                      }
                      setUserGroqApiKey(clean);
                      setHasSavedKey(true);
                      setErrorMessage(null);
                      setApiKeyModalOpen(false);
                      notify('Clé API Groq enregistrée dans votre navigateur.', 'success');
                    }}
                    className={`h-9 px-4 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-xs font-semibold text-white cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    Enregistrer
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <StudioToolsDrawer
        open={toolsDrawerOpen}
        initialTab={toolsDrawerTab}
        onClose={() => setToolsDrawerOpen(false)}
        sessionToken={sessionToken}
        toolsCount={toolsCount}
        categories={toolCategories}
        tools={toolCatalog}
        resources={resourceCatalog}
        prompts={promptCatalog}
        availableCvs={availableCvOptions}
        availablePortfolios={availablePortfolioOptions}
        loading={toolsLoading}
        onAskAiWithTool={(tool) => {
          setWorkspaceMode('agent');
          setResultCv(null);
          setAgentPrompt(`Utilise l’outil « ${tool.name} » (${tool.description.slice(0, 90)}) : `);
        }}
        onAskAiWithPrompt={(text) => {
          setWorkspaceMode('agent');
          setResultCv(null);
          setAgentPrompt(text);
          notify('Prompt guidé chargé dans Studio AI — envoyez-le pour l’exécuter.', 'info');
        }}
        onToolExecuted={(payload) => {
          if (payload.isMutation) {
            void refreshWorkspace();
            void refreshOnlineCvsList();
          }
          notify(payload.summary, 'success');
        }}
      />
    </div>
  );
}
