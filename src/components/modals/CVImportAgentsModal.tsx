import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FileUp,
  LayoutTemplate,
  Loader2,
  Play,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { ImportedStructuredCvPayload } from '../../types/wemantche';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';

type AgentStepStatus = 'idle' | 'running' | 'done' | 'error';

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
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 Mo

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function CVImportAgentsModal() {
  const {
    isImportModalOpen,
    closeImportModal,
    importStructuredCv,
    ensureCredits,
    spendCredits,
    getAiActionCost,
    notify,
  } = useWemantche();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [agent1Status, setAgent1Status] = useState<AgentStepStatus>('idle');
  const [agent2Status, setAgent2Status] = useState<AgentStepStatus>('idle');
  const [agent3Status, setAgent3Status] = useState<AgentStepStatus>('idle');

  const [extractInfo, setExtractInfo] = useState<ExtractResponse | null>(null);
  const [fillInfo, setFillInfo] = useState<FillResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showRawText, setShowRawText] = useState(false);
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  const isRunning =
    agent1Status === 'running' ||
    agent2Status === 'running' ||
    agent3Status === 'running';

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const resetPipelineState = () => {
    setAgent1Status('idle');
    setAgent2Status('idle');
    setAgent3Status('idle');
    setExtractInfo(null);
    setFillInfo(null);
    setErrorMessage(null);
    setShowRawText(false);
    setShowJsonPreview(false);
  };

  const handleClose = () => {
    abortRef.current?.abort();
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    resetPipelineState();
    setSelectedFile(null);
    closeImportModal();
  };

  const validateAndSelectFile = (file: File | null | undefined) => {
    if (!file) return;
    resetPipelineState();

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.doc')) {
      setSelectedFile(null);
      setErrorMessage(
        'Le format Word ancien (.doc) n’est pas lisible directement. Enregistrez votre document en .docx ou .pdf puis importez-le.'
      );
      return;
    }

    const validExt =
      lower.endsWith('.pdf') || lower.endsWith('.docx') || lower.endsWith('.txt');
    if (!validExt) {
      setSelectedFile(null);
      setErrorMessage(
        'Format non pris en charge. Choisissez un fichier PDF (.pdf), Word (.docx) ou texte (.txt).'
      );
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setSelectedFile(null);
      setErrorMessage(
        `Le fichier (${formatBytes(file.size)}) dépasse la limite autorisée de 10 Mo.`
      );
      return;
    }

    setSelectedFile(file);
  };

  const handleRunAgents = async () => {
    if (!selectedFile || isRunning) return;
    const importCost = getAiActionCost('ai_cv_import');
    if (!ensureCredits(importCost, 'Import & classement CV IA')) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    resetPipelineState();
    setAgent1Status('running');

    let activeStep: 1 | 2 | 3 = 1;

    try {
      // AGENT 1 : Extracteur de texte PDF / Word
      const formData = new FormData();
      formData.append('file', selectedFile);

      const extractRes = await fetch(apiUrl('/api/ai/cv-import/extract'), {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      const extracted = await parseApiJson<ExtractResponse>(
        extractRes,
        "Échec de l'Agent Extracteur sur ce fichier."
      );
      setExtractInfo(extracted);
      setAgent1Status('done');

      // AGENT 2 : Remplisseur JSON IA (strict sans ajout)
      activeStep = 2;
      setAgent2Status('running');

      const fillRes = await fetch(apiUrl('/api/ai/cv-import/fill'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          extractedText: extracted.extractedText,
          fileName: extracted.fileName,
        }),
        signal: controller.signal,
      });
      const filled = await parseApiJson<FillResponse>(
        fillRes,
        "Échec de l'Agent Remplisseur JSON."
      );
      setFillInfo(filled);
      setAgent2Status('done');

      // AGENT 3 : Effecteur -> injection dans un nouveau CV et ouverture Studio A4
      activeStep = 3;
      setAgent3Status('running');

      spendCredits(importCost, `Import CV IA (${selectedFile.name})`, 'ai_cv_import');
      importStructuredCv(filled.structuredCv);
      setAgent3Status('done');

      closeTimerRef.current = window.setTimeout(() => {
        resetPipelineState();
        setSelectedFile(null);
        closeImportModal();
      }, 650);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Erreur inattendue durant le traitement du CV.';
      if (activeStep === 1) setAgent1Status('error');
      else if (activeStep === 2) setAgent2Status('error');
      else setAgent3Status('error');
      setErrorMessage(message);
      notify(message, 'error');
    }
  };

  const renderStatusIcon = (
    status: AgentStepStatus,
    IdleIcon: React.ComponentType<{ size?: number; className?: string }>
  ) => {
    if (status === 'running') {
      return <Loader2 size={16} className="animate-spin text-[#0057B8]" />;
    }
    if (status === 'done') {
      return <CheckCircle2 size={16} className="text-emerald-600" />;
    }
    if (status === 'error') {
      return <AlertCircle size={16} className="text-red-600" />;
    }
    return <IdleIcon size={16} className="text-[#5B7083]" />;
  };

  return (
    <AnimatePresence>
      {isImportModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1F33]/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cv-import-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl bg-white rounded-2xl border border-[#DCE7F0] shadow-[0_24px_60px_rgba(11,31,51,0.22)] overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#DCE7F0] flex items-start justify-between gap-4 bg-[#F4F8FC]">
              <div className="space-y-0.5">
                <h2
                  id="cv-import-modal-title"
                  className="text-base font-extrabold text-[#0B1F33] tracking-tight"
                >
                  Importer un CV existant (PDF ou Word)
                </h2>
                <p className="text-xs text-[#5B7083]">
                  3 agents coordonnés extraient votre texte, le rangent en JSON sans ajout et affichent votre CV A4.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Fermer la fenêtre d'importation"
                className="w-8 h-8 rounded-xl bg-white border border-[#DCE7F0] text-[#5B7083] hover:text-[#0B1F33] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isRunning) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!isRunning) {
                    validateAndSelectFile(e.dataTransfer.files?.[0]);
                  }
                }}
                className={`rounded-2xl border-2 border-dashed p-5 transition-colors ${
                  isDragging
                    ? 'border-[#0057B8] bg-[#EAF2F8]'
                    : selectedFile
                      ? 'border-[#0057B8]/50 bg-[#F4F8FC]'
                      : 'border-[#DCE7F0] bg-[#F4F8FC]/60 hover:border-[#0057B8]/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  onChange={(e) => {
                    validateAndSelectFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
                      <FileUp size={20} />
                    </div>
                    <div className="min-w-0">
                      {selectedFile ? (
                        <>
                          <div className="text-xs sm:text-sm font-bold text-[#0B1F33] truncate">
                            {selectedFile.name}
                          </div>
                          <div className="text-xs text-[#5B7083] font-mono tabular-nums">
                            {formatBytes(selectedFile.size)} · Prêt pour extraction
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-xs sm:text-sm font-bold text-[#0B1F33]">
                            Glissez votre CV ici ou sélectionnez un fichier
                          </div>
                          <div className="text-xs text-[#5B7083]">
                            Formats acceptés : PDF (.pdf), Word (.docx) ou .txt · Max 10 Mo
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 text-xs font-semibold text-[#0057B8] bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-xl whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {selectedFile ? 'Changer de fichier' : 'Parcourir…'}
                  </button>
                </div>
              </div>

              {/* Error Banner */}
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
              )}

              {/* 3-Agent Live Stepper */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#0B1F33]">
                  Progression des 3 agents
                </div>

                {/* Agent 1 */}
                <div
                  className={`rounded-xl border p-3.5 transition-colors ${
                    agent1Status === 'running'
                      ? 'border-[#0057B8] bg-[#EAF2F8]/50'
                      : agent1Status === 'done'
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : agent1Status === 'error'
                          ? 'border-red-200 bg-red-50/40'
                          : 'border-[#DCE7F0] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] flex items-center justify-center shrink-0">
                        {renderStatusIcon(agent1Status, FileText)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B1F33]">
                          1. Agent Extracteur de texte
                        </div>
                        <div className="text-[11px] text-[#5B7083] truncate">
                          {agent1Status === 'idle' &&
                            'Lit le PDF ou Word et extrait tout le texte brut.'}
                          {agent1Status === 'running' &&
                            'Extraction du texte brut en cours…'}
                          {agent1Status === 'done' &&
                            extractInfo &&
                            `${extractInfo.charCount} caractères · ${extractInfo.lineCount} lignes (${extractInfo.sourceFormat})`}
                          {agent1Status === 'error' &&
                            'Impossible d’extraire le texte de ce fichier.'}
                        </div>
                      </div>
                    </div>

                    {extractInfo && (
                      <button
                        type="button"
                        onClick={() => setShowRawText((s) => !s)}
                        className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <span>Texte</span>
                        {showRawText ? (
                          <ChevronUp size={13} />
                        ) : (
                          <ChevronDown size={13} />
                        )}
                      </button>
                    )}
                  </div>

                  {showRawText && extractInfo && (
                    <pre className="mt-3 p-3 rounded-lg bg-white border border-[#DCE7F0] text-[11px] font-mono text-[#0B1F33] whitespace-pre-wrap max-h-36 overflow-y-auto">
                      {extractInfo.extractedText}
                    </pre>
                  )}
                </div>

                {/* Agent 2 */}
                <div
                  className={`rounded-xl border p-3.5 transition-colors ${
                    agent2Status === 'running'
                      ? 'border-[#0057B8] bg-[#EAF2F8]/50'
                      : agent2Status === 'done'
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : agent2Status === 'error'
                          ? 'border-red-200 bg-red-50/40'
                          : 'border-[#DCE7F0] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] flex items-center justify-center shrink-0">
                        {renderStatusIcon(agent2Status, Braces)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B1F33]">
                          2. Agent Remplisseur JSON IA
                        </div>
                        <div className="text-[11px] text-[#5B7083] truncate">
                          {agent2Status === 'idle' &&
                            'Range chaque information dans le JSON strict sans rien ajouter.'}
                          {agent2Status === 'running' &&
                            'Classement fidèle dans les rubriques JSON en cours…'}
                          {agent2Status === 'done' &&
                            fillInfo &&
                            `${fillInfo.filledSections.length} rubrique(s) classée(s) · ${fillInfo.structuredCv.experiences.length} exp. · ${fillInfo.structuredCv.skills.length} comp.`}
                          {agent2Status === 'error' &&
                            'Échec de la structuration JSON.'}
                        </div>
                      </div>
                    </div>

                    {fillInfo && (
                      <button
                        type="button"
                        onClick={() => setShowJsonPreview((s) => !s)}
                        className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <span>JSON</span>
                        {showJsonPreview ? (
                          <ChevronUp size={13} />
                        ) : (
                          <ChevronDown size={13} />
                        )}
                      </button>
                    )}
                  </div>

                  {showJsonPreview && fillInfo && (
                    <pre className="mt-3 p-3 rounded-lg bg-[#0B1F33] text-[#EAF2F8] text-[11px] font-mono whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {JSON.stringify(fillInfo.structuredCv, null, 2)}
                    </pre>
                  )}
                </div>

                {/* Agent 3 */}
                <div
                  className={`rounded-xl border p-3.5 transition-colors ${
                    agent3Status === 'running'
                      ? 'border-[#0057B8] bg-[#EAF2F8]/50'
                      : agent3Status === 'done'
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : agent3Status === 'error'
                          ? 'border-red-200 bg-red-50/40'
                          : 'border-[#DCE7F0] bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] flex items-center justify-center shrink-0">
                      {renderStatusIcon(agent3Status, LayoutTemplate)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0B1F33]">
                        3. Agent Effecteur Studio A4
                      </div>
                      <div className="text-[11px] text-[#5B7083] truncate">
                        {agent3Status === 'idle' &&
                          'Envoie le JSON dans un nouveau CV et affiche le rendu A4.'}
                        {agent3Status === 'running' &&
                          'Injection dans le Studio et ouverture de l’aperçu A4…'}
                        {agent3Status === 'done' &&
                          'Nouveau CV créé et affiché dans le Studio A4.'}
                        {agent3Status === 'error' &&
                          'Erreur lors de l’envoi vers le Studio.'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#DCE7F0] bg-[#F4F8FC] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#5B7083]">
                Importation gratuite · Aucun crédit débité
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] bg-white border border-[#DCE7F0] rounded-xl cursor-pointer transition-colors"
                >
                  {isRunning ? 'Annuler' : 'Fermer'}
                </button>
                <button
                  type="button"
                  disabled={!selectedFile || isRunning}
                  onClick={handleRunAgents}
                  className="px-4 py-2 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isRunning ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Traitement en cours…</span>
                    </>
                  ) : (
                    <>
                      <Play size={14} />
                      <span>Lancer l&apos;importation IA</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
