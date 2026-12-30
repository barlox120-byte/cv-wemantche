import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  FileCode2,
  FileText,
  FileUp,
  LayoutTemplate,
  Loader2,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { ImportedStructuredCvPayload } from '../../types/wemantche';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';
import { extractCvWithoutAi, generateCvInsertSql } from '../../utils/cvSqlExtractor';

type ImportMode = 'sql-no-ai' | 'ai-agents';
type SqlInputMode = 'file' | 'paste';
type AgentStepStatus = 'idle' | 'running' | 'done' | 'error';

interface ExtractResponse {
  extractedText: string;
  fileName: string;
  sourceFormat: string;
  charCount: number;
  lineCount: number;
}

interface SqlExtractResponse extends ExtractResponse {
  extractionMode: 'sql-insert' | 'json' | 'text-rules';
  detectedTables: string[];
  sqlPreview: string;
  warnings: string[];
  structuredCv: ImportedStructuredCvPayload;
  filledSections: string[];
  aiUsed: boolean;
}

interface FillResponse {
  structuredCv: ImportedStructuredCvPayload;
  filledSections: string[];
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 Mo

const SAMPLE_SQL_SNIPPET = `INSERT INTO candidates (first_name, last_name, title, email, phone, city, summary)
VALUES (
  'Amina', 'Dossou', 'Chef de Projet Digital',
  'amina.dossou@example.com', '+229 97 12 34 56', 'Cotonou, Bénin',
  'Chef de projet agile avec 6 ans d''expérience dans la livraison de produits web et mobiles.'
);

INSERT INTO experiences (role, company, start_date, end_date, description) VALUES
  ('Chef de Projet Digital', 'Wemantche Tech', '2022', 'Présent', 'Pilotage de 12 lancements web et mobile.'),
  ('Chargée Marketing Digital', 'Studio Cotonou', '2019', '2022', 'Croissance organique et coordination éditoriale.');

INSERT INTO education (degree, school, year) VALUES
  ('Master Management Digital', 'Université d''Abomey-Calavi', '2019');

INSERT INTO skills (name, level) VALUES
  ('Gestion de projet', 5), ('SQL / PostgreSQL', 4), ('Figma', 4), ('React', 4);

INSERT INTO languages (name, level) VALUES
  ('Français', 'Natif'), ('Anglais', 'C1');`;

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
    sessionToken,
  } = useWemantche();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [mode, setMode] = useState<ImportMode>('sql-no-ai');
  const [sqlInputMode, setSqlInputMode] = useState<SqlInputMode>('file');
  const [pastedText, setPastedText] = useState('');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Non-AI SQL extraction state
  const [sqlLoading, setSqlLoading] = useState(false);
  const [sqlResult, setSqlResult] = useState<SqlExtractResponse | null>(null);
  const [sqlDraft, setSqlDraft] = useState<ImportedStructuredCvPayload | null>(null);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  // AI 3-agent state
  const [agent1Status, setAgent1Status] = useState<AgentStepStatus>('idle');
  const [agent2Status, setAgent2Status] = useState<AgentStepStatus>('idle');
  const [agent3Status, setAgent3Status] = useState<AgentStepStatus>('idle');
  const [extractInfo, setExtractInfo] = useState<ExtractResponse | null>(null);
  const [fillInfo, setFillInfo] = useState<FillResponse | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  const isAiRunning =
    agent1Status === 'running' ||
    agent2Status === 'running' ||
    agent3Status === 'running';
  const isRunning = sqlLoading || isAiRunning;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const resetResults = () => {
    setSqlLoading(false);
    setSqlResult(null);
    setSqlDraft(null);
    setShowSqlPreview(false);
    setSqlCopied(false);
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
    resetResults();
    setSelectedFile(null);
    setPastedText('');
    closeImportModal();
  };

  const switchMode = (nextMode: ImportMode) => {
    if (isRunning) return;
    resetResults();
    setMode(nextMode);
    if (nextMode === 'ai-agents' && selectedFile) {
      const lower = selectedFile.name.toLowerCase();
      if (lower.endsWith('.sql') || lower.endsWith('.json')) {
        setSelectedFile(null);
      }
    }
  };

  const validateAndSelectFile = (file: File | null | undefined) => {
    if (!file) return;
    resetResults();

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.doc')) {
      setSelectedFile(null);
      setErrorMessage(
        'Le format Word ancien (.doc) n’est pas lisible directement. Enregistrez votre document en .docx, .pdf, .txt ou .sql puis importez-le.'
      );
      return;
    }

    const allowed =
      mode === 'sql-no-ai'
        ? lower.endsWith('.sql') ||
          lower.endsWith('.json') ||
          lower.endsWith('.txt') ||
          lower.endsWith('.docx') ||
          lower.endsWith('.pdf')
        : lower.endsWith('.pdf') ||
          lower.endsWith('.docx') ||
          lower.endsWith('.txt');

    if (!allowed) {
      setSelectedFile(null);
      setErrorMessage(
        mode === 'sql-no-ai'
          ? 'Format non pris en charge sans IA. Choisissez un fichier .sql, .json, .txt, .docx ou .pdf texte.'
          : 'Format non pris en charge. Choisissez un fichier PDF (.pdf), Word (.docx) ou texte (.txt).'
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

  const handleRunSqlExtraction = async () => {
    if (isRunning) return;
    if (sqlInputMode === 'file' && !selectedFile) return;
    if (sqlInputMode === 'paste' && pastedText.trim().length < 10) {
      setErrorMessage('Collez un texte de CV ou des instructions SQL INSERT INTO avant de lancer l’extraction.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    resetResults();
    setSqlLoading(true);

    try {
      let res: Response;
      if (sqlInputMode === 'file' && selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        res = await fetch(apiUrl('/api/cv-import/sql-extract'), {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        });
      } else {
        res = await fetch(apiUrl('/api/cv-import/sql-extract'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: pastedText,
            fileName: pastedText.trim().startsWith('{') ? 'cv-colle.json' : 'cv-colle.sql',
          }),
          signal: controller.signal,
        });
      }

      const runLocalFallback = async (): Promise<SqlExtractResponse | null> => {
        let rawText = '';
        let fileName = 'saisie-directe';
        let sourceFormat = 'Texte / SQL local (Sans IA)';

        if (sqlInputMode === 'paste') {
          rawText = pastedText;
          fileName = pastedText.trim().startsWith('{') ? 'cv-colle.json' : 'cv-colle.sql';
          sourceFormat = fileName.endsWith('.json')
            ? 'JSON collé (Sans IA)'
            : 'Texte / SQL collé (Sans IA)';
        } else if (selectedFile) {
          const lower = selectedFile.name.toLowerCase();
          if (!lower.endsWith('.sql') && !lower.endsWith('.json') && !lower.endsWith('.txt')) {
            return null;
          }
          rawText = await selectedFile.text();
          fileName = selectedFile.name;
          sourceFormat = lower.endsWith('.sql')
            ? 'SQL (.sql · Sans IA)'
            : lower.endsWith('.json')
              ? 'JSON (.json · Sans IA)'
              : 'Texte (.txt · Sans IA)';
        }

        const trimmed = rawText.trim();
        if (trimmed.length < 10) return null;
        const extracted = extractCvWithoutAi(trimmed, fileName);
        return {
          extractedText: trimmed.slice(0, 100_000),
          fileName,
          sourceFormat,
          charCount: trimmed.length,
          lineCount: trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0).length,
          extractionMode: extracted.mode,
          detectedTables: extracted.detectedTables,
          sqlPreview: extracted.sqlPreview,
          warnings: extracted.warnings,
          structuredCv: extracted.structuredCv,
          filledSections: extracted.filledSections,
          aiUsed: false,
        };
      };

      if (res.status === 404) {
        const localData = await runLocalFallback();
        if (localData) {
          setSqlResult(localData);
          setSqlDraft(localData.structuredCv);
          setSqlLoading(false);
          return;
        }
        throw new Error(
          'Endpoint serveur /api/cv-import/sql-extract introuvable (404). Déployez le dossier /public/api/ mis à jour ou importez un fichier .sql / .json / .txt (ou collez le texte).'
        );
      }

      const data = await parseApiJson<SqlExtractResponse>(
        res,
        'Impossible d’extraire ce CV sans IA.'
      );
      setSqlResult(data);
      setSqlDraft(data.structuredCv);
      setSqlLoading(false);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const message =
        err instanceof Error
          ? err.message
          : 'Erreur inattendue durant l’extraction SQL sans IA.';
      setSqlLoading(false);
      setErrorMessage(message);
      notify(message, 'error');
    }
  };

  const handleConfirmSqlCreate = () => {
    if (!sqlDraft) return;
    importStructuredCv(sqlDraft);
    resetResults();
    setSelectedFile(null);
    setPastedText('');
    closeImportModal();
  };

  const handleCopySql = async () => {
    if (!sqlDraft) return;
    const sqlText = generateCvInsertSql(sqlDraft);
    try {
      await navigator.clipboard.writeText(sqlText);
      setSqlCopied(true);
      notify('Requête SQL copiée dans le presse-papiers.', 'success');
      window.setTimeout(() => setSqlCopied(false), 1800);
    } catch {
      notify('Impossible de copier automatiquement.', 'error');
    }
  };

  const handleRunAiAgents = async () => {
    if (!selectedFile || isRunning) return;
    const importCost = getAiActionCost('ai_cv_import');
    if (!ensureCredits(importCost, 'Import & classement CV IA')) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    resetResults();
    setAgent1Status('running');

    let activeStep: 1 | 2 | 3 = 1;

    try {
      // AGENT 1 : Extracteur de texte PDF / Word
      const formData = new FormData();
      formData.append('file', selectedFile);

      const extractRes = await fetch(apiUrl('/api/ai/cv-import/extract'), {
        method: 'POST',
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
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
        resetResults();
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

  const updatePersonalField = (
    field: keyof ImportedStructuredCvPayload['personal'],
    value: string
  ) => {
    setSqlDraft((prev) =>
      prev
        ? {
            ...prev,
            personal: { ...prev.personal, [field]: value },
            docTitle:
              field === 'fullName' && value.trim()
                ? `CV — ${value.trim()}`
                : prev.docTitle,
          }
        : prev
    );
  };

  const importCost = getAiActionCost('ai_cv_import');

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
                  Importer un CV existant
                </h2>
                <p className="text-xs text-[#5B7083]">
                  Créez votre nouveau CV par extraction SQL structurée sans IA (gratuit) ou via les agents IA.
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

            {/* Mode Switcher */}
            <div className="px-6 pt-4 bg-white">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0]">
                <button
                  type="button"
                  onClick={() => switchMode('sql-no-ai')}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    mode === 'sql-no-ai'
                      ? 'bg-white text-[#0B56A4] border border-[#DCE7F0] shadow-xs'
                      : 'text-[#5B7083] hover:text-[#0B1F33]'
                  }`}
                >
                  <Database size={14} />
                  <span>Extraction SQL (Sans IA)</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('ai-agents')}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    mode === 'ai-agents'
                      ? 'bg-white text-[#0B56A4] border border-[#DCE7F0] shadow-xs'
                      : 'text-[#5B7083] hover:text-[#0B1F33]'
                  }`}
                >
                  <Sparkles size={14} />
                  <span>Agents IA (OCR &amp; Groq)</span>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {mode === 'sql-no-ai' ? (
                <>
                  {/* Source Toggle: File vs Paste */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex rounded-lg border border-[#DCE7F0] bg-[#F4F8FC] p-0.5">
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => {
                          resetResults();
                          setSqlInputMode('file');
                        }}
                        className={`px-3 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          sqlInputMode === 'file'
                            ? 'bg-white text-[#0B1F33] shadow-xs'
                            : 'text-[#5B7083] hover:text-[#0B1F33]'
                        }`}
                      >
                        Fichier
                      </button>
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => {
                          resetResults();
                          setSqlInputMode('paste');
                        }}
                        className={`px-3 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          sqlInputMode === 'paste'
                            ? 'bg-white text-[#0B1F33] shadow-xs'
                            : 'text-[#5B7083] hover:text-[#0B1F33]'
                        }`}
                      >
                        Coller texte / SQL
                      </button>
                    </div>

                    {sqlInputMode === 'paste' && (
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => {
                          resetResults();
                          setPastedText(SAMPLE_SQL_SNIPPET);
                        }}
                        className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
                      >
                        Charger un exemple SQL
                      </button>
                    )}
                  </div>

                  {sqlInputMode === 'file' ? (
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
                        accept=".sql,.json,.txt,.docx,.pdf,application/sql,application/json,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
                        onChange={(e) => {
                          validateAndSelectFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
                            <FileCode2 size={20} />
                          </div>
                          <div className="min-w-0">
                            {selectedFile ? (
                              <>
                                <div className="text-xs sm:text-sm font-bold text-[#0B1F33] truncate">
                                  {selectedFile.name}
                                </div>
                                <div className="text-xs text-[#5B7083] font-mono tabular-nums">
                                  {formatBytes(selectedFile.size)} · Prêt pour extraction sans IA
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-xs sm:text-sm font-bold text-[#0B1F33]">
                                  Déposez un CV ou un export SQL ici
                                </div>
                                <div className="text-xs text-[#5B7083]">
                                  Formats : .sql, .json, .docx, .pdf texte ou .txt · Max 10 Mo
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
                  ) : (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="cv-sql-paste-area"
                        className="text-xs font-semibold text-[#0B1F33]"
                      >
                        Texte brut du CV, JSON ou requêtes SQL INSERT INTO
                      </label>
                      <textarea
                        id="cv-sql-paste-area"
                        value={pastedText}
                        onChange={(e) => {
                          setPastedText(e.target.value);
                          if (sqlResult) {
                            setSqlResult(null);
                            setSqlDraft(null);
                          }
                          if (errorMessage) setErrorMessage(null);
                        }}
                        rows={7}
                        placeholder="Collez ici un export SQL (INSERT INTO candidates / experiences / skills…), un JSON CV ou le texte copié de votre CV…"
                        className="w-full rounded-xl border border-[#DCE7F0] bg-[#F4F8FC]/60 p-3 text-xs font-mono text-[#0B1F33] placeholder:text-[#64748B] focus:outline-none focus:border-[#0057B8] focus:bg-white transition-colors"
                      />
                    </div>
                  )}

                  {/* Error Banner */}
                  {errorMessage && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{errorMessage}</span>
                    </div>
                  )}

                  {/* Extraction Results & Quick Review */}
                  {sqlResult && sqlDraft && (
                    <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F33]">
                          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                          <span>
                            Extraction sans IA réussie ({sqlResult.sourceFormat})
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[#5B7083]">
                          {sqlResult.detectedTables.join(', ') || sqlResult.extractionMode}
                        </span>
                      </div>

                      {sqlResult.warnings.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 space-y-1">
                          {sqlResult.warnings.map((w, i) => (
                            <div key={i}>{w}</div>
                          ))}
                        </div>
                      )}

                      {/* Editable Identity Fields */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={sqlDraft.personal.fullName}
                          onChange={(e) => updatePersonalField('fullName', e.target.value)}
                          placeholder="Nom complet"
                          className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
                        />
                        <input
                          type="text"
                          value={sqlDraft.personal.title}
                          onChange={(e) => updatePersonalField('title', e.target.value)}
                          placeholder="Titre du poste"
                          className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
                        />
                        <input
                          type="email"
                          value={sqlDraft.personal.email}
                          onChange={(e) => updatePersonalField('email', e.target.value)}
                          placeholder="Email"
                          className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
                        />
                        <input
                          type="text"
                          value={sqlDraft.personal.phone}
                          onChange={(e) => updatePersonalField('phone', e.target.value)}
                          placeholder="Téléphone"
                          className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
                        />
                        <input
                          type="text"
                          value={sqlDraft.personal.location}
                          onChange={(e) => updatePersonalField('location', e.target.value)}
                          placeholder="Ville / Pays"
                          className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
                        />
                        <input
                          type="text"
                          value={sqlDraft.personal.linkedin}
                          onChange={(e) => updatePersonalField('linkedin', e.target.value)}
                          placeholder="Lien LinkedIn"
                          className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
                        />
                      </div>

                      {/* Extracted Record Counters */}
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                        {[
                          { label: 'Exp.', value: sqlDraft.experiences.length },
                          { label: 'Form.', value: sqlDraft.education.length },
                          { label: 'Comp.', value: sqlDraft.skills.length },
                          { label: 'Lang.', value: sqlDraft.languages.length },
                          { label: 'Certif.', value: sqlDraft.certifications.length },
                          { label: 'Projets', value: sqlDraft.projects.length },
                        ].map((stat) => (
                          <div
                            key={stat.label}
                            className="rounded-lg bg-white border border-[#DCE7F0] py-2 px-1"
                          >
                            <div className="text-sm font-extrabold text-[#0B1F33] tabular-nums">
                              {stat.value}
                            </div>
                            <div className="text-[10px] text-[#5B7083]">{stat.label}</div>
                          </div>
                        ))}
                      </div>

                      {/* Preview Toggles */}
                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowSqlPreview((s) => !s)}
                          className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Database size={12} />
                          <span>Aperçu SQL PostgreSQL</span>
                          {showSqlPreview ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowRawText((s) => !s)}
                          className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FileText size={12} />
                          <span>Texte source</span>
                          {showRawText ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                      </div>

                      {showSqlPreview && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={handleCopySql}
                            className="absolute top-2 right-2 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[#EAF2F8] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {sqlCopied ? <Check size={11} /> : <Copy size={11} />}
                            <span>{sqlCopied ? 'Copié' : 'Copier'}</span>
                          </button>
                          <pre className="p-3 pr-20 rounded-xl bg-[#0B1F33] text-[#EAF2F8] text-[11px] font-mono whitespace-pre-wrap max-h-44 overflow-y-auto">
                            {generateCvInsertSql(sqlDraft)}
                          </pre>
                        </div>
                      )}

                      {showRawText && (
                        <pre className="p-3 rounded-xl bg-white border border-[#DCE7F0] text-[11px] font-mono text-[#0B1F33] whitespace-pre-wrap max-h-40 overflow-y-auto">
                          {sqlResult.extractedText}
                        </pre>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Dropzone (AI mode) */}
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
                                {formatBytes(selectedFile.size)} · Prêt pour extraction IA
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-xs sm:text-sm font-bold text-[#0B1F33]">
                                Glissez votre CV ici ou sélectionnez un fichier
                              </div>
                              <div className="text-xs text-[#5B7083]">
                                Formats acceptés : PDF (.pdf, même scanné), Word (.docx) ou .txt · Max 10 Mo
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
                            {showRawText ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>
                        )}
                      </div>

                      {showRawText && extractInfo && (
                        <pre className="mt-3 p-3 rounded-lg bg-white border border-[#DCE7F0] text-[11px] font-mono text-[#0B1F33] whitespace-pre-wrap max-h-36 overflow-y-auto">
                          {extractInfo.extractedText}
                        </pre>
                      )}
                    </div>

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
                            {showJsonPreview ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>
                        )}
                      </div>

                      {showJsonPreview && fillInfo && (
                        <pre className="mt-3 p-3 rounded-lg bg-[#0B1F33] text-[#EAF2F8] text-[11px] font-mono whitespace-pre-wrap max-h-40 overflow-y-auto">
                          {JSON.stringify(fillInfo.structuredCv, null, 2)}
                        </pre>
                      )}
                    </div>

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
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#DCE7F0] bg-[#F4F8FC] flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[11px] text-[#5B7083]">
                {mode === 'sql-no-ai'
                  ? '100% sans IA · Gratuit (0 crédit) · Sauvegarde PostgreSQL'
                  : importCost > 0
                    ? `Mode IA · ${importCost} crédits`
                    : 'Mode IA · Gratuit'}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] bg-white border border-[#DCE7F0] rounded-xl cursor-pointer transition-colors"
                >
                  {isRunning ? 'Annuler' : 'Fermer'}
                </button>
                {mode === 'sql-no-ai' ? (
                  sqlDraft ? (
                    <button
                      type="button"
                      onClick={handleConfirmSqlCreate}
                      className="px-4 py-2 bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <LayoutTemplate size={14} />
                      <span>Créer le nouveau CV</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={
                        isRunning ||
                        (sqlInputMode === 'file' ? !selectedFile : pastedText.trim().length < 10)
                      }
                      onClick={handleRunSqlExtraction}
                      className="px-4 py-2 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {sqlLoading ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Extraction en cours…</span>
                        </>
                      ) : (
                        <>
                          <Database size={14} />
                          <span>Extraire sans IA</span>
                        </>
                      )}
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={!selectedFile || isRunning}
                    onClick={handleRunAiAgents}
                    className="px-4 py-2 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isAiRunning ? (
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
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
