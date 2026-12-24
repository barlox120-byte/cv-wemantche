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
  Paperclip,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  StudioAgentPanel,
  type AgentMessage,
} from '../studio/StudioAgentPanel';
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
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#199BE2]/50';

const MODE_LABELS: Record<StudioAIMode, string> = {
  create: 'Créer en écrivant',
  enrich: 'Enrichir mon CV',
  tailor: 'Adapter à une offre',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function IridescentOrb({ active = false }: { active?: boolean }) {
  return (
    <div
      className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full select-none pointer-events-none mx-auto"
      aria-hidden="true"
    >
      {/* Ambient outer halo */}
      <div
        className="absolute -inset-4 rounded-full opacity-55 blur-2xl"
        style={{
          background:
            'radial-gradient(circle at 45% 55%, rgba(25,155,226,0.55), rgba(99,102,241,0.38) 45%, rgba(16,185,129,0.22) 70%, transparent 82%)',
        }}
      />

      {/* Glass sphere base */}
      <div
        className="relative w-full h-full rounded-full overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65),inset_0_0_24px_rgba(255,255,255,0.22)]"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, #04060A 0%, #060912 36%, #0D1630 62%, #1B1D4E 100%)',
        }}
      >
        {/* Rotating chromatic ribbon */}
        <div
          className={`absolute -inset-5 rounded-full opacity-95 wm-ai-orb-swirl ${
            active ? 'scale-105' : ''
          }`}
          style={{
            animationDuration: active ? '7s' : '18s',
            background:
              'conic-gradient(from 190deg at 50% 50%, #3B82F6 0deg, #06B6D4 65deg, #F59E0B 120deg, #EF4444 155deg, #A855F7 215deg, #22D3EE 295deg, #3B82F6 360deg)',
            filter: 'blur(9px) saturate(1.25)',
          }}
        />

        {/* Inner dark curved aperture mimicking optical refraction */}
        <div
          className="absolute inset-2 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 46% 36%, #05070C 0%, #060810 42%, rgba(9,12,24,0.18) 76%, transparent 100%)',
          }}
        />

        {/* Specular highlights */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle at 26% 74%, rgba(255,255,255,0.65) 0%, rgba(56,189,248,0.38) 18%, transparent 45%), radial-gradient(circle at 76% 62%, rgba(250,204,21,0.45) 0%, rgba(16,185,129,0.25) 22%, transparent 48%), radial-gradient(circle at 32% 18%, rgba(255,255,255,0.28) 0%, transparent 32%)',
          }}
        />

        {/* Crisp glass rim */}
        <div className="absolute inset-0 rounded-full border border-white/20" />
      </div>
    </div>
  );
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
  const toolsRef = useRef<HTMLDivElement | null>(null);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);

  const [workspaceMode, setWorkspaceMode] = useState<'agent' | 'cv'>('agent');
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([]);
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

  const [mode, setMode] = useState<StudioAIMode>('create');
  const [prompt, setPrompt] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [showJobOffer, setShowJobOffer] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    activeCv?.templateId || DEFAULT_CV_TEMPLATE.id
  );
  const [isDragging, setIsDragging] = useState(false);

  const [toolsOpen, setToolsOpen] = useState(false);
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
    s2: 'Structuration via Groq · Qwen 3.8 27B',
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
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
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
    setToolsOpen(false);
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
        // Step 1: Extract text from PDF / DOCX / TXT
        setStep1Status('running');
        setStepDetails({
          s1: `Lecture de « ${selectedFile.name} »…`,
          s2: 'Structuration via Groq · Qwen 3.8 27B',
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
          s2: activePrompt || activeOffer
            ? 'Structuration et optimisation Qwen 3.8 27B…'
            : 'Classement fidèle en JSON par Qwen 3.8 27B…',
        }));

        // Step 2: Structure with Groq Qwen 3.8 27B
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
            'Ancien CV importé, restructuré et mis en forme A4 par Qwen 3.8 27B.';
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
            'Échec du classement JSON par Qwen 3.8 27B.'
          );
          structured = data.structuredCv;
          summaryText = `Ancien CV fidèlement importé (${data.filledSections.length} rubrique(s) classée(s), sans ajout fictif).`;
          changes = [
            `${data.structuredCv.experiences.length} expérience(s) structurée(s)`,
            `${data.structuredCv.education.length} formation(s) identifiée(s)`,
            `${data.structuredCv.skills.length} compétence(s) extraite(s)`,
          ];
        }
        setStep2Status('done');
      } else {
        // Write / Prompt / Refine flow
        activeStep = 2;
        setStep1Status('done');
        setStepDetails({
          s1: isRefinement
            ? 'Consignes de retouche prêtes'
            : 'Brief candidat prêt',
          s2: 'Rédaction structurée par Groq · Qwen 3.8 27B…',
          s3: 'Mise en page et aperçu A4',
        });
        setStep2Status('running');

        const baseCvForApi = isRefinement && resultCv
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
        summaryText =
          data.summary || 'CV généré et mis en forme A4 par Qwen 3.8 27B.';
        changes = Array.isArray(data.changesApplied) ? data.changesApplied : [];
        setStep2Status('done');
      }

      // Step 3: Inject into workspace CV without leaving Studio AI
      activeStep = 3;
      setStep3Status('running');
      setStepDetails((prev) => ({
        ...prev,
        s2: 'Structuration Qwen 3.8 27B terminée',
        s3: 'Rendu A4 prêt',
      }));

      if (isRefinement && resultCv) {
        const updated = applyStructuredJsonToCv(resultCv, structured);
        setResultCv(updated);
        updateCvById(resultCv.id, () => updated);
        setRefinePrompt('');
        notify('CV mis à jour avec Qwen 3.8 27B.', 'success');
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
      return <Loader2 size={14} className="animate-spin text-[#38BDF8] shrink-0" />;
    }
    if (status === 'done') {
      return <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />;
    }
    if (status === 'error') {
      return <AlertCircle size={14} className="text-red-400 shrink-0" />;
    }
    return <span className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" />;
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
        }
      }}
      className="relative min-h-[calc(100vh-56px)] w-full text-white overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse 90% 56% at 50% 106%, rgba(18, 122, 158, 0.44) 0%, rgba(8, 49, 66, 0.30) 42%, rgba(6, 9, 14, 0) 76%), #06080D',
      }}
    >
      {/* Hidden File Input shared by composer, cards & dropzone */}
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
            className="no-print absolute inset-0 z-40 bg-[#060B12]/80 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none"
          >
            <div className="max-w-md w-full rounded-3xl border-2 border-dashed border-[#199BE2] bg-[#0B2330]/75 px-8 py-10 text-center space-y-2">
              <FileUp size={30} className="mx-auto text-[#38BDF8]" />
              <div className="text-base font-bold text-white">
                Déposez votre ancien CV ici
              </div>
              <p className="text-xs text-white/65">
                Formats pris en charge : PDF, Word (.docx) ou TXT
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Ambient Bottom Line */}
      <div
        className="no-print pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-30"
        style={{
          background:
            'linear-gradient(90deg, transparent, rgba(56,189,248,0.6), transparent)',
        }}
      />

      {/* Main Content */}
      <AnimatePresence mode="wait">
        {!resultCv ? (
          <motion.div
            key="composer-stage"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="min-h-[calc(100vh-56px)] flex flex-col items-center justify-center px-4 sm:px-6 lg:px-10 py-8 sm:py-12"
          >
            {/* Unified Top Mode & Utility Strip */}
            <div className="no-print w-full max-w-[820px] flex flex-wrap items-center justify-between gap-2 mb-6">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.1]">
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('agent')}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    workspaceMode === 'agent'
                      ? 'bg-[#199BE2] text-white shadow-sm'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  <Sparkles size={13} />
                  <span>Assistant Complet ({toolsCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('cv')}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    workspaceMode === 'cv'
                      ? 'bg-[#199BE2] text-white shadow-sm'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  <FileUp size={13} />
                  <span>Créer / Importer CV</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setToolsDrawerOpen(true)}
                  className={`h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <Wrench size={12} className="text-[#38BDF8]" />
                  <span>Catalogue ({toolsCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGroqKeyDraft(getUserGroqApiKey());
                    setApiKeyModalOpen(true);
                  }}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING} ${
                    hasSavedKey
                      ? 'bg-emerald-500/12 border border-emerald-400/25 text-emerald-300'
                      : 'bg-amber-500/12 border border-amber-400/25 text-amber-300'
                  }`}
                >
                  <KeyRound size={12} />
                  <span>{hasSavedKey ? 'Clé Groq active' : 'Clé Groq'}</span>
                </button>
              </div>
            </div>

            {workspaceMode === 'agent' ? (
              <div className="w-full flex flex-col items-center">
                {agentMessages.length === 0 && (
                  <div className="mb-6">
                    <IridescentOrb active={false} />
                  </div>
                )}
                <StudioAgentPanel
                  firstName={firstName}
                  toolsCount={toolsCount}
                  resourcesCount={resourceCatalog.length || 7}
                  promptsCount={promptCatalog.length || 4}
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
                  messages={agentMessages}
                  onMessagesChange={setAgentMessages}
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
              </div>
            ) : (
            <div className="w-full max-w-[740px] flex flex-col items-center">
              {/* Iridescent Orb */}
              <div className="mb-7 sm:mb-8">
                <IridescentOrb active={isProcessing} />
              </div>

              {/* Greeting + Headline */}
              <div className="text-center space-y-2 mb-8 sm:mb-9">
                <p className="text-xl sm:text-[26px] font-semibold text-white/45 tracking-tight">
                  Bonjour, {firstName}
                </p>
                <h2 className="text-2xl sm:text-[36px] font-bold text-white tracking-tight leading-[1.14] text-balance">
                  Comment puis-je créer votre CV aujourd’hui ?
                </h2>
                <p className="text-xs sm:text-[13px] text-white/50 max-w-md mx-auto leading-relaxed">
                  Importez un ancien CV ou écrivez votre parcours en vrac — mise en forme structurée et rendu A4 immédiat.
                </p>
              </div>

              {/* Outer Frosted Command Frame */}
              <div className="w-full rounded-[24px] p-2 bg-[#162C38]/55 border border-white/[0.11] backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.52)]">
                {/* Top Frame Strip (mirrors reference image header strip) */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-[11px] sm:text-xs">
                  <div className="flex items-center gap-1.5 text-white/75 min-w-0">
                    <Zap size={13} className="text-[#38BDF8] shrink-0" />
                    <span className="truncate font-medium">
                      Groq · Qwen 3.8 27B
                    </span>
                    <span className="text-white/35 hidden sm:inline">·</span>
                    <span className="text-white/55 hidden sm:inline truncate">
                      {MODE_LABELS[mode]}
                    </span>
                  </div>

                  {/* Right Controls: User Groq Key + Template Quick Selector */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setGroqKeyDraft(getUserGroqApiKey());
                        setApiKeyModalOpen(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
                        hasSavedKey
                          ? 'text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/15'
                          : 'text-amber-300 hover:text-amber-200 bg-amber-500/10 hover:bg-amber-500/20'
                      }`}
                    >
                      <KeyRound size={12} className="shrink-0" />
                      <span>{hasSavedKey ? 'Clé Groq active' : 'Ajouter clé Groq'}</span>
                    </button>

                    <div ref={templateMenuRef} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setTemplateMenuOpen((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium text-white/80 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap ${FOCUS_RING}`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: activeTemplate.color.hex }}
                        />
                        <span className="max-w-[120px] truncate">
                          {activeTemplate.name}
                        </span>
                        <ChevronDown size={12} className="opacity-70" />
                      </button>

                    <AnimatePresence>
                      {templateMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 4, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.98 }}
                          transition={{ duration: 0.14 }}
                          className="absolute right-0 top-full mt-1.5 w-64 max-h-72 overflow-y-auto rounded-2xl bg-[#0B1018]/95 backdrop-blur-xl border border-white/[0.12] shadow-2xl p-1.5 z-30"
                        >
                          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-white/50">
                            Choisir le modèle A4
                          </div>
                          {CV_TEMPLATES.map((tpl) => {
                            const selected = tpl.id === selectedTemplateId;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => handleTemplateSwitch(tpl.id)}
                                className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#199BE2]/20 text-white'
                                    : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: tpl.color.hex }}
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold truncate">
                                      {tpl.name}
                                    </div>
                                    <div className="text-[10px] text-white/45 truncate">
                                      {tpl.category}
                                    </div>
                                  </div>
                                </div>
                                {selected && (
                                  <Check size={13} className="text-[#38BDF8] shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                    </div>
                  </div>
                </div>

                {/* Inner Obsidian Input Card */}
                <div className="rounded-[18px] bg-[#080B10] border border-white/[0.08] px-4 pt-3.5 pb-3 space-y-3">
                  {/* Attached File Chip */}
                  {selectedFile && (
                    <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#0F2633]/80 border border-[#199BE2]/35">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText size={15} className="text-[#38BDF8] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {selectedFile.name}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-white/55">
                            {formatBytes(selectedFile.size)} · Prêt à structurer
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        aria-label="Retirer le fichier"
                        className="w-6 h-6 rounded-lg hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}

                  {/* Optional Job Offer Input */}
                  {(showJobOffer || mode === 'tailor') && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-white/55">
                        <span>Offre d’emploi cible</span>
                        {mode !== 'tailor' && (
                          <button
                            type="button"
                            onClick={() => setShowJobOffer(false)}
                            className="hover:text-white cursor-pointer"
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
                        className={`w-full rounded-xl bg-white/[0.04] border border-white/[0.08] px-3 py-2 text-xs text-white placeholder:text-white/35 resize-y ${FOCUS_RING}`}
                      />
                    </div>
                  )}

                  {/* Main Prompt / Notes Input */}
                  <textarea
                    ref={textareaRef}
                    rows={3}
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
                    className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none resize-none leading-relaxed"
                  />

                  {/* Composer Bottom Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => fileInputRef.current?.click()}
                        className={`h-8 px-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/85 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors ${FOCUS_RING}`}
                      >
                        <Paperclip size={13} className="text-white/70" />
                        <span>Importer un CV</span>
                      </button>

                      {/* Mode / Tools Popover */}
                      <div ref={toolsRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setToolsOpen((v) => !v)}
                          className={`h-8 px-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/85 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <SlidersHorizontal size={13} className="text-white/70" />
                          <span>Outils</span>
                        </button>

                        <AnimatePresence>
                          {toolsOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: 6, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 6, scale: 0.98 }}
                              transition={{ duration: 0.14 }}
                              className="absolute left-0 bottom-full mb-2 w-60 rounded-2xl bg-[#0B1018]/95 backdrop-blur-xl border border-white/[0.12] shadow-2xl p-1.5 z-30 space-y-0.5"
                            >
                              <div className="px-2.5 py-1 text-[11px] font-semibold text-white/45">
                                Mode de génération
                              </div>
                              {(['create', 'enrich', 'tailor'] as StudioAIMode[]).map(
                                (opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                      setMode(opt);
                                      if (opt === 'tailor') setShowJobOffer(true);
                                      setToolsOpen(false);
                                    }}
                                    className={`w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between cursor-pointer transition-colors ${
                                      mode === opt
                                        ? 'bg-[#199BE2]/20 text-white'
                                        : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                                    }`}
                                  >
                                    <span>{MODE_LABELS[opt]}</span>
                                    {mode === opt && (
                                      <Check size={13} className="text-[#38BDF8]" />
                                    )}
                                  </button>
                                )
                              )}
                              <div className="my-1 border-t border-white/[0.08]" />
                              <button
                                type="button"
                                onClick={() => {
                                  setShowJobOffer((v) => !v);
                                  setToolsOpen(false);
                                }}
                                className="w-full px-2.5 py-2 rounded-xl text-left text-xs text-white/75 hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                              >
                                <Briefcase size={13} className="text-white/60" />
                                <span>
                                  {showJobOffer
                                    ? 'Masquer l’offre cible'
                                    : 'Ajouter une offre cible'}
                                </span>
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canSubmit}
                      onClick={() => void handleRunGeneration()}
                      aria-label="Générer le CV avec l’IA"
                      className={`w-9 h-9 rounded-full bg-[#199BE2] hover:bg-[#1486C6] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_6px_20px_rgba(25,155,226,0.4)] ${FOCUS_RING}`}
                    >
                      {isProcessing ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <ArrowUp size={17} strokeWidth={2.5} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Error Feedback */}
              {errorMessage && (
                <div className="w-full mt-4 rounded-2xl bg-red-500/12 border border-red-400/30 px-4 py-3 text-xs text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-300" />
                    <span className="leading-relaxed">{errorMessage}</span>
                  </div>
                  {/clé|key|groq/i.test(errorMessage) && (
                    <button
                      type="button"
                      onClick={() => {
                        setGroqKeyDraft(getUserGroqApiKey());
                        setApiKeyModalOpen(true);
                      }}
                      className="h-7 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <KeyRound size={12} />
                      <span>Ma clé Groq</span>
                    </button>
                  )}
                </div>
              )}

              {/* Live Processing Progress */}
              {isProcessing && (
                <div className="w-full mt-4 rounded-2xl bg-white/[0.045] border border-white/[0.1] backdrop-blur-md p-4 space-y-2.5">
                  <div className="flex items-center gap-2.5 text-xs">
                    {renderStepIcon(step1Status)}
                    <span className="text-white/85">{stepDetails.s1}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs">
                    {renderStepIcon(step2Status)}
                    <span className="text-white/85">{stepDetails.s2}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs">
                    {renderStepIcon(step3Status)}
                    <span className="text-white/85">{stepDetails.s3}</span>
                  </div>
                </div>
              )}

              {/* 3 Suggestion Cards (mirrors screenshot bottom row) */}
              <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className={`group rounded-2xl bg-white/[0.04] hover:bg-white/[0.075] border border-white/[0.08] hover:border-white/[0.16] p-4 text-left transition-all cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-white mb-1.5">
                    <FileUp size={14} className="text-[#38BDF8] shrink-0" />
                    <span>Importer un CV</span>
                  </div>
                  <p className="text-[11px] text-white/50 leading-relaxed">
                    Importez un ancien PDF, Word (.docx) ou TXT, structuré sans rien inventer.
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
                  className={`group rounded-2xl bg-white/[0.04] hover:bg-white/[0.075] border border-white/[0.08] hover:border-white/[0.16] p-4 text-left transition-all cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-white mb-1.5">
                    <FileEdit size={14} className="text-[#38BDF8] shrink-0" />
                    <span>Créer en écrivant</span>
                  </div>
                  <p className="text-[11px] text-white/50 leading-relaxed">
                    Décrivez votre parcours en quelques lignes et obtenez un CV A4 prêt.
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
                  className={`group rounded-2xl bg-white/[0.04] hover:bg-white/[0.075] border border-white/[0.08] hover:border-white/[0.16] p-4 text-left transition-all cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-white mb-1.5">
                    <Briefcase size={14} className="text-[#38BDF8] shrink-0" />
                    <span>Adapter à une offre</span>
                  </div>
                  <p className="text-[11px] text-white/50 leading-relaxed">
                    Ajustez votre CV actuel aux mots-clés et missions d’une annonce cible.
                  </p>
                </button>
              </div>
            </div>
            )}
          </motion.div>
        ) : (
          /* Result Split Workspace: Dark AI Controls + Live Crisp A4 Preview */
          <motion.div
            key="result-stage"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="min-h-[calc(100vh-56px)] flex flex-col"
          >
            {/* Top Result Toolbar */}
            <div className="no-print border-b border-white/[0.09] bg-[#070B12]/75 backdrop-blur-md px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={handleStartFresh}
                  className={`h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white/85 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
                >
                  <ArrowLeft size={13} />
                  <span>Nouveau</span>
                </button>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {resultCv.docTitle}
                  </div>
                  <div className="text-[11px] text-white/50 font-mono tabular-nums">
                    {pageCount} page{pageCount > 1 ? 's' : ''} A4 · {activeTemplate.name}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden md:flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/[0.08] p-0.5">
                  <button
                    type="button"
                    aria-label="Réduire le zoom"
                    onClick={() => setPreviewZoom((z) => Math.max(55, z - 10))}
                    className="w-7 h-7 rounded-md hover:bg-white/10 flex items-center justify-center text-white/75 cursor-pointer"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="px-1.5 text-[11px] font-mono tabular-nums text-white/80">
                    {previewZoom}%
                  </span>
                  <button
                    type="button"
                    aria-label="Augmenter le zoom"
                    onClick={() => setPreviewZoom((z) => Math.min(125, z + 10))}
                    className="w-7 h-7 rounded-md hover:bg-white/10 flex items-center justify-center text-white/75 cursor-pointer"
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
                  className={`h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-65 border border-white/[0.12] text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
                >
                  {downloadingPdf ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : canExportTemplate(resultCv.templateId) ? (
                    <Download size={13} />
                  ) : (
                    <Lock size={13} />
                  )}
                  <span className="hidden sm:inline">
                    {downloadingPdf ? 'PDF…' : 'PDF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectCv(resultCv.id)}
                  className={`h-8 px-3.5 rounded-lg bg-[#199BE2] hover:bg-[#1486C6] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
                >
                  <FileEdit size={13} />
                  <span>Ouvrir dans Studio CV A4</span>
                </button>
              </div>
            </div>

            {/* Split Grid */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
              {/* Left Refinement Column */}
              <div className="no-print lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-white/[0.08] p-5 sm:p-6 flex flex-col gap-5 overflow-y-auto">
                {/* Summary Recap */}
                <div className="rounded-2xl bg-white/[0.045] border border-white/[0.09] p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={16}
                      className="text-emerald-400 shrink-0 mt-0.5"
                    />
                    <div className="space-y-1 min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {resultCv.personal.fullName || 'CV structuré'}
                      </div>
                      {resultCv.personal.title && (
                        <div className="text-xs text-[#38BDF8] truncate">
                          {resultCv.personal.title}
                        </div>
                      )}
                      {resultSummary && (
                        <p className="text-xs text-white/65 leading-relaxed pt-1">
                          {resultSummary}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/[0.08] text-center">
                    <div>
                      <div className="text-sm font-bold font-mono tabular-nums text-white">
                        {resultCv.experiences.length}
                      </div>
                      <div className="text-[10px] text-white/45">Exp.</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono tabular-nums text-white">
                        {resultCv.education.length}
                      </div>
                      <div className="text-[10px] text-white/45">Form.</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono tabular-nums text-white">
                        {resultCv.skills.length}
                      </div>
                      <div className="text-[10px] text-white/45">Comp.</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono tabular-nums text-white">
                        {resultCv.languages.length}
                      </div>
                      <div className="text-[10px] text-white/45">Lang.</div>
                    </div>
                  </div>

                  {resultChanges.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-white/60 pl-4 list-disc">
                      {resultChanges.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Quick Template Switcher */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-white/75">
                    Changer le modèle A4
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {CV_TEMPLATES.slice(0, 12).map((tpl) => {
                      const active = tpl.id === resultCv.templateId;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleTemplateSwitch(tpl.id)}
                          className={`px-2.5 py-2 rounded-xl border text-left text-[11px] flex items-center gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#199BE2]/20 border-[#199BE2]/60 text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-white/70 hover:bg-white/[0.07] hover:text-white'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: tpl.color.hex }}
                          />
                          <span className="truncate">{tpl.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Follow-up Refinement Composer */}
                <div className="mt-auto rounded-[20px] p-1.5 bg-[#162C38]/55 border border-white/[0.11]">
                  <div className="rounded-[15px] bg-[#080B10] border border-white/[0.08] p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] text-white/55">
                      <span>Affiner ce CV avec Qwen 3.8 27B</span>
                      <button
                        type="button"
                        onClick={() => setShowJobOffer((v) => !v)}
                        className="text-[#38BDF8] hover:underline cursor-pointer"
                      >
                        {showJobOffer ? 'Masquer offre' : '+ Offre cible'}
                      </button>
                    </div>

                    {showJobOffer && (
                      <textarea
                        rows={2}
                        value={jobDescription}
                        onChange={(e) => setJobDescription(e.target.value)}
                        placeholder="Collez l’offre d’emploi cible…"
                        className="w-full rounded-lg bg-white/[0.04] border border-white/[0.08] px-2.5 py-1.5 text-xs text-white placeholder:text-white/35 resize-none focus:outline-none"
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
                      className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none resize-none leading-relaxed"
                    />

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleStartFresh}
                        className="h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] text-white/75 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        <span>Recommencer</span>
                      </button>

                      <button
                        type="button"
                        disabled={isProcessing || refinePrompt.trim().length < 6}
                        onClick={() => void handleRunGeneration({ isRefinement: true })}
                        aria-label="Appliquer la retouche IA"
                        className={`w-8 h-8 rounded-full bg-[#199BE2] hover:bg-[#1486C6] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${FOCUS_RING}`}
                      >
                        {isProcessing ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <ArrowUp size={15} strokeWidth={2.5} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {errorMessage && (
                  <div className="rounded-xl bg-red-500/12 border border-red-400/30 px-3 py-2.5 text-xs text-red-200 flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-300" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </div>

              {/* Right Live A4 Preview */}
              <div className="lg:col-span-7 xl:col-span-8 p-5 sm:p-8 overflow-auto flex justify-center items-start bg-[#0A1018]/65">
                <div
                  ref={pdfCaptureRef}
                  className="print-reset-transform transition-transform duration-150 origin-top w-full"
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
            className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="studio-ai-key-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-3xl bg-[#0B111A] border border-white/[0.12] shadow-2xl p-6 space-y-5 text-white"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3
                    id="studio-ai-key-title"
                    className="text-base font-bold text-white flex items-center gap-2"
                  >
                    <KeyRound size={16} className="text-[#38BDF8]" />
                    <span>Votre clé API Groq</span>
                  </h3>
                  <p className="text-xs text-white/55 leading-relaxed">
                    Utilisée pour tous les outils IA (modèle{' '}
                    <span className="font-mono text-white/80">qwen/qwen3.8-27b</span>
                    ). Elle reste stockée uniquement dans votre navigateur.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => setApiKeyModalOpen(false)}
                  className="w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X size={15} />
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
                    className={`w-full h-11 pl-3.5 pr-10 rounded-xl bg-[#06090F] border border-white/[0.12] text-sm font-mono text-white placeholder:text-white/30 ${FOCUS_RING}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowGroqKey((v) => !v)}
                    aria-label={showGroqKey ? 'Masquer la clé' : 'Afficher la clé'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white cursor-pointer"
                  >
                    {showGroqKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#38BDF8] hover:underline"
                >
                  <span>Créer une clé gratuite sur console.groq.com</span>
                  <ExternalLink size={11} />
                </a>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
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
                    className="h-9 px-3 rounded-xl text-xs font-medium text-red-300 hover:bg-red-500/15 cursor-pointer"
                  >
                    Effacer
                  </button>
                ) : (
                  <span className="text-[11px] text-white/40">Jamais stockée côté serveur</span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setApiKeyModalOpen(false)}
                    className="h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 cursor-pointer"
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
                    className={`h-9 px-4 rounded-xl bg-[#199BE2] hover:bg-[#1486C6] text-xs font-semibold text-white cursor-pointer transition-colors ${FOCUS_RING}`}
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
