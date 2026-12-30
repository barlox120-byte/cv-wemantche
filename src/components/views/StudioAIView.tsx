import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileEdit,
  FileUp,
  KeyRound,
  Loader2,
  Lock,
  Minus,
  Plus,
  RotateCcw,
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
  clearUserGeminiApiKeys,
  clearUserGroqApiKey,
  getUserGeminiApiKeys,
  getUserGroqApiKey,
  parseApiJson,
  setUserGeminiApiKeys,
  setUserGroqApiKey,
  withUserGroqHeaders,
} from '../../utils/api';

interface FillResponse {
  structuredCv: ImportedStructuredCvPayload;
  filledSections: string[];
  summary?: string;
  changesApplied?: string[];
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/35 focus-visible:ring-offset-1';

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
    selectCv,
    selectLetter,
    ensureCredits,
    spendCredits,
    getAiActionCost,
    canExportTemplate,
    consumeCvDownload,
    openDashboardTab,
    notify,
  } = useWemantche();

  const userScope = useMemo(
    () => user?.id || user?.email || 'guest',
    [user?.id, user?.email]
  );

  const [threads, setThreads] = useState<StudioThread[]>(() => loadThreads(userScope));
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => loadSidebarOpenPreference());
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [agentPrompt, setAgentPrompt] = useState('');
  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [agentCvId, setAgentCvId] = useState<string>(activeCv?.id || '');
  const [agentLetterId, setAgentLetterId] = useState<string>(activeLetter?.id || '');
  const [agentPortfolioId, setAgentPortfolioId] = useState<string>('');
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [apiKeyTab, setApiKeyTab] = useState<'gemini' | 'groq'>('gemini');
  const [groqKeyDraft, setGroqKeyDraft] = useState(() => getUserGroqApiKey());
  const [hasSavedKey, setHasSavedKey] = useState(() => Boolean(getUserGroqApiKey()));
  const [showGroqKey, setShowGroqKey] = useState(false);
  const [geminiKeysDraft, setGeminiKeysDraft] = useState<string[]>(() => {
    const saved = getUserGeminiApiKeys();
    return [saved[0] || '', saved[1] || '', saved[2] || ''];
  });
  const [geminiKeysCount, setGeminiKeysCount] = useState(() => getUserGeminiApiKeys().length);
  const [showGeminiKeys, setShowGeminiKeys] = useState<boolean[]>([false, false, false]);

  // Live A4 preview desk state (opened from assistant reply actions)
  const [resultCv, setResultCv] = useState<CVDocument | null>(null);
  const [resultSummary, setResultSummary] = useState<string>('');
  const [previewZoom, setPreviewZoom] = useState<number>(88);
  const [pageCount, setPageCount] = useState<number>(1);
  const [refinePrompt, setRefinePrompt] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [showJobOffer, setShowJobOffer] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const pdfCaptureRef = useRef<HTMLDivElement | null>(null);

  const firstName = useMemo(() => {
    const raw = user?.fullName?.trim();
    if (!raw) return 'Utilisateur';
    return raw.split(/\s+/)[0];
  }, [user?.fullName]);

  const activeTemplate = useMemo(
    () =>
      CV_TEMPLATES.find((t) => t.id === resultCv?.templateId) || DEFAULT_CV_TEMPLATE,
    [resultCv?.templateId]
  );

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
    void refreshOnlineCvsList();
  }, [sessionToken]);

  const handleNewChat = () => {
    setActiveThreadId(null);
    setAgentPrompt('');
    setResultCv(null);
  };

  const handleSelectThread = (threadId: string) => {
    const found = threads.find((t) => t.id === threadId);
    if (!found) return;
    setActiveThreadId(threadId);
    setResultCv(null);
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

  const handlePreviewCvById = (cvId: string) => {
    const found = cvList.find((c) => c.id === cvId);
    if (found) {
      setResultCv(found);
      setResultSummary('Aperçu A4 synchronisé depuis Studio AI.');
      setRefineError(null);
      return;
    }
    selectCv(cvId);
  };

  const handleTemplateSwitch = (templateId: string) => {
    if (!resultCv) return;
    const updated: CVDocument = {
      ...resultCv,
      templateId,
      updatedAt: new Date().toISOString(),
    };
    setResultCv(updated);
    updateCvById(resultCv.id, (prev) => ({ ...prev, templateId }));
  };

  const handleRefineResultCv = async () => {
    if (!resultCv || isRefining) return;
    const activePrompt = refinePrompt.trim();
    if (activePrompt.length < 6) {
      setRefineError('Écrivez une consigne d’amélioration (ex. « Rends le résumé plus percutant »).');
      return;
    }
    const creditCost = getAiActionCost('ai_studio_refine');
    const creditLabel = 'Studio AI · Retouche ciblée du CV';
    if (!ensureCredits(creditCost, creditLabel)) return;

    setRefineError(null);
    setIsRefining(true);
    try {
      const fillRes = await fetch(apiUrl('/api/ai/fill-cv-json'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          mode: jobDescription.trim() ? 'tailor' : 'enrich',
          prompt: activePrompt,
          jobDescription: jobDescription.trim(),
          currentCv: cvDocumentToStructuredJson(resultCv),
        }),
      });
      const data = await parseApiJson<FillResponse>(
        fillRes,
        'Échec de la retouche du CV.'
      );
      const updated = applyStructuredJsonToCv(resultCv, data.structuredCv);
      setResultCv(updated);
      updateCvById(resultCv.id, () => updated);
      setResultSummary(data.summary || 'CV mis à jour.');
      setRefinePrompt('');
      spendCredits(creditCost, creditLabel, 'ai_studio_refine');
      notify('CV mis à jour.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de la retouche du CV.';
      setRefineError(msg);
      notify(msg, 'error');
    } finally {
      setIsRefining(false);
    }
  };

  const handleDroppedFile = (file: File | null | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const isImage = file.type.startsWith('image/');
    if (!isImage) {
      if (lower.endsWith('.doc')) {
        notify(
          'Le format Word ancien (.doc) n’est pas pris en charge. Convertissez-le en .docx ou .pdf.',
          'error'
        );
        return;
      }
      if (!lower.endsWith('.pdf') && !lower.endsWith('.docx') && !lower.endsWith('.txt')) {
        notify('Format non pris en charge. Déposez un PDF, Word (.docx), TXT ou une image.', 'error');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        notify('Le fichier dépasse la limite de 10 Mo.', 'error');
        return;
      }
    }
    setResultCv(null);
    setDroppedFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!resultCv) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleDroppedFile(e.dataTransfer.files?.[0]);
      }}
      className={`relative w-full bg-white text-[#050A38] flex flex-col ${
        resultCv ? 'min-h-[calc(100vh-112px)]' : 'h-[calc(100vh-112px)] min-h-[600px] overflow-hidden'
      }`}
    >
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
                Déposez votre document ici
              </div>
              <p className="text-xs text-[#64748B]">
                PDF ou Word (.docx) — extraction OCR automatique avant l’envoi à l’IA
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!resultCv ? (
          <motion.div
            key="chat-stage"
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
              threads={threads}
              activeThreadId={activeThreadId}
              onNewChat={handleNewChat}
              onSelectThread={handleSelectThread}
              onRenameThread={handleRenameThread}
              onTogglePinThread={handleTogglePinThread}
              onDeleteThread={handleDeleteThread}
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
              geminiKeysCount={geminiKeysCount}
              onOpenGroqKeyModal={() => {
                setGroqKeyDraft(getUserGroqApiKey());
                const savedGemini = getUserGeminiApiKeys();
                setGeminiKeysDraft([savedGemini[0] || '', savedGemini[1] || '', savedGemini[2] || '']);
                setGeminiKeysCount(savedGemini.length);
                setApiKeyTab('gemini');
                setApiKeyModalOpen(true);
              }}
              userDisplayName={user?.fullName?.trim() || firstName}
              userEmail={user?.email}
            />

            <StudioAgentPanel
              firstName={firstName}
              activeThreadTitle={activeThread?.title}
              sidebarOpen={sidebarOpen}
              onOpenDesktopSidebar={() => setSidebarOpen(true)}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
              onNewChat={handleNewChat}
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
              incomingDroppedFile={droppedFile}
              onConsumeDroppedFile={() => setDroppedFile(null)}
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
                  onClick={() => {
                    setResultCv(null);
                    setRefineError(null);
                  }}
                  className={`h-8 px-2.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-xs font-semibold text-[#050A38] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <ArrowLeft size={13} />
                  <span>Retour au chat</span>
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
                        'Débloquez ce modèle ou activez un Pass (30j / 90j) pour télécharger votre CV en PDF.',
                        'info'
                      );
                      openDashboardTab('credits');
                      return;
                    }
                    if (downloadingPdf) return;
                    setDownloadingPdf(true);
                    try {
                      const consumeResult = await consumeCvDownload(resultCv.templateId);
                      if (!consumeResult.ok) {
                        notify(
                          consumeResult.error ||
                            'Limite de téléchargement PDF atteinte pour ce modèle ou votre compte.',
                          'error'
                        );
                        return;
                      }
                      const { exportContainersToPdf, sanitizePdfFilename } = await import(
                        '../../utils/pdfExport'
                      );
                      const filename = sanitizePdfFilename(
                        `CV-${resultCv.docTitle || resultCv.personal.fullName || 'mon-cv'}`,
                        'CV-Wemantche'
                      );
                      await exportContainersToPdf([pdfCaptureRef.current], { filename });
                      const updated = consumeResult.status;
                      if (updated.bypassed) {
                        notify(`PDF téléchargé : ${filename}`, 'success');
                      } else {
                        notify(
                          `PDF téléchargé : ${filename} · ${updated.templateRemaining}/${updated.maxPerTemplate} restant(s) pour ce modèle (${updated.totalRemaining}/${updated.maxTotal} au total).`,
                          'success'
                        );
                      }
                    } catch (err) {
                      console.error('Studio AI PDF export failed:', err);
                      notify('Impossible de générer le PDF pour le moment.', 'error');
                    } finally {
                      setDownloadingPdf(false);
                    }
                  }}
                  title={
                    canExportTemplate(resultCv.templateId)
                      ? 'Télécharger ce CV au format PDF (max 4/modèle, 4 modèles, 16 au total)'
                      : 'Modèle acheté ou Pass actif requis pour exporter en PDF'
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
                </div>

                {/* Quick Template Switcher */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-[#050A38]">Modèle A4</div>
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
                        !isRefining &&
                        refinePrompt.trim().length >= 6
                      ) {
                        e.preventDefault();
                        void handleRefineResultCv();
                      }
                    }}
                    placeholder="Ex. « Rends le résumé plus percutant », « Ajoute une section Projets… »"
                    className="w-full bg-transparent text-xs sm:text-[13px] text-[#050A38] placeholder:text-[#94A3B8] focus:outline-none resize-none leading-relaxed"
                  />

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E1EAF8]">
                    <button
                      type="button"
                      onClick={() => setResultCv(null)}
                      className={`h-8 px-2.5 rounded-lg hover:bg-white text-xs text-[#475569] hover:text-[#050A38] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <RotateCcw size={12} />
                      <span>Fermer</span>
                    </button>

                    <button
                      type="button"
                      disabled={isRefining || refinePrompt.trim().length < 6}
                      onClick={() => void handleRefineResultCv()}
                      className={`h-8 px-3 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${FOCUS_RING}`}
                    >
                      {isRefining ? (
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

                {refineError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-800 flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5 text-red-600" />
                    <span>{refineError}</span>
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
                    <span>Clés API IA (Gemini gratuit / Groq)</span>
                  </h3>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Ajoutez jusqu’à 3 clés Gemini pour profiter de <strong>Gemini 3.5 Flash Lite</strong> (modèle gratuit) avec rotation automatique, ou votre clé Groq. Stockées uniquement dans ce navigateur.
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

              <div role="tablist" aria-label="Fournisseur IA" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F4F8FF] border border-[#E1EAF8]">
                <button
                  type="button"
                  role="tab"
                  aria-selected={apiKeyTab === 'gemini'}
                  onClick={() => setApiKeyTab('gemini')}
                  className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    apiKeyTab === 'gemini'
                      ? 'bg-white text-emerald-700 shadow-xs border border-[#E1EAF8]'
                      : 'text-[#64748B] hover:text-[#050A38]'
                  }`}
                >
                  Gemini gratuit ({geminiKeysCount}/3)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={apiKeyTab === 'groq'}
                  onClick={() => setApiKeyTab('groq')}
                  className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    apiKeyTab === 'groq'
                      ? 'bg-white text-[#0B56A4] shadow-xs border border-[#E1EAF8]'
                      : 'text-[#64748B] hover:text-[#050A38]'
                  }`}
                >
                  Groq {hasSavedKey ? '(active)' : ''}
                </button>
              </div>

              {apiKeyTab === 'gemini' ? (
                <>
                  <div className="space-y-2.5">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#334155]">
                          Clé Gemini #{idx + 1} {idx === 0 ? '(principale)' : '(rotation, optionnelle)'}
                        </label>
                        <div className="relative">
                          <input
                            type={showGeminiKeys[idx] ? 'text' : 'password'}
                            value={geminiKeysDraft[idx] || ''}
                            onChange={(e) => {
                              const next = [...geminiKeysDraft];
                              next[idx] = e.target.value;
                              setGeminiKeysDraft(next);
                            }}
                            placeholder={`AIzaSy… (clé ${idx + 1})`}
                            autoComplete="off"
                            spellCheck={false}
                            aria-label={`Clé API Gemini numéro ${idx + 1}`}
                            className={`w-full h-10 pl-3 pr-10 rounded-xl bg-[#F8FAFC] border border-[#E1EAF8] text-sm font-mono text-[#050A38] placeholder:text-[#94A3B8] focus:bg-white focus:border-emerald-600 ${FOCUS_RING}`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...showGeminiKeys];
                              next[idx] = !next[idx];
                              setShowGeminiKeys(next);
                            }}
                            aria-label={showGeminiKeys[idx] ? 'Masquer la clé' : 'Afficher la clé'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#050A38] cursor-pointer"
                          >
                            {showGeminiKeys[idx] ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>
                    ))}

                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline pt-1"
                    >
                      <span>Créer des clés gratuites sur Google AI Studio</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E1EAF8]">
                    {geminiKeysCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          clearUserGeminiApiKeys();
                          setGeminiKeysDraft(['', '', '']);
                          setGeminiKeysCount(0);
                          setApiKeyModalOpen(false);
                          notify('Clés API Gemini retirées de ce navigateur.', 'info');
                        }}
                        className="h-9 px-3 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        Effacer
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#64748B]">Modèle : Flash Lite gratuit</span>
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
                          const clean = geminiKeysDraft.map((k) => k.trim()).filter(Boolean);
                          const invalid = clean.find((k) => k.length < 16);
                          if (invalid) {
                            notify('Une clé Gemini semble trop courte. Vérifiez votre copier-coller.', 'error');
                            return;
                          }
                          setUserGeminiApiKeys(clean);
                          setGeminiKeysCount(clean.length);
                          setApiKeyModalOpen(false);
                          if (clean.length > 0) {
                            notify(
                              `${clean.length} clé${clean.length > 1 ? 's' : ''} Gemini enregistrée${clean.length > 1 ? 's' : ''} (Gemini 3.5 Flash Lite en rotation).`,
                              'success'
                            );
                          } else {
                            notify('Clés API Gemini retirées.', 'info');
                          }
                        }}
                        className={`h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        Enregistrer
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="relative">
                      <input
                        type={showGroqKey ? 'text' : 'password'}
                        value={groqKeyDraft}
                        onChange={(e) => setGroqKeyDraft(e.target.value)}
                        placeholder="gsk_…"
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
                          setApiKeyModalOpen(false);
                          notify('Clé API Groq enregistrée dans votre navigateur.', 'success');
                        }}
                        className={`h-9 px-4 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-xs font-semibold text-white cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        Enregistrer
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
