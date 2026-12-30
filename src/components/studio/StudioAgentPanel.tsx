import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileEdit,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Mail,
  PanelLeftOpen,
  Paperclip,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Target,
  Undo2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AI_MODEL_OPTIONS,
  apiUrl,
  getPreferredAiModel,
  parseApiJson,
  setPreferredAiModel,
  withUserGroqHeaders,
  type PreferredAiModel,
} from '../../utils/api';

export interface AgentTraceStep {
  tool: string;
  category: string;
  args: Record<string, unknown>;
  ok: boolean;
  isMutation: boolean;
  summary: string;
  revisionId?: string;
  result?: unknown;
  error?: string;
}

export interface AgentTouchedEntities {
  cvIds: string[];
  letterIds: string[];
  applicationIds: string[];
  portfolioIds: string[];
  publicUrls: string[];
  revisionIds?: string[];
  atsRan: boolean;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string;
  attachmentKind?: 'doc' | 'image';
  attachmentOcr?: boolean;
  toolTrace?: AgentTraceStep[];
  touched?: AgentTouchedEntities;
  suggestedNextActions?: string[];
  rolledBackIds?: string[];
  error?: boolean;
}

export interface StudioTargetOption {
  id: string;
  label: string;
}

interface StudioAgentPanelProps {
  firstName: string;
  activeThreadTitle?: string;
  sidebarOpen: boolean;
  onOpenDesktopSidebar: () => void;
  onOpenMobileSidebar: () => void;
  onNewChat: () => void;
  sessionToken: string | null;
  availableCvs: StudioTargetOption[];
  availableLetters: StudioTargetOption[];
  availablePortfolios: StudioTargetOption[];
  selectedCvId: string;
  onSelectCvId: (id: string) => void;
  selectedLetterId: string;
  onSelectLetterId: (id: string) => void;
  selectedPortfolioId: string;
  onSelectPortfolioId: (id: string) => void;
  prompt: string;
  onPromptChange: (val: string) => void;
  messages: AgentMessage[];
  onCommitMessage: (msg: AgentMessage, threadHint?: string) => string;
  onUpdateThreadMessages: (
    threadId: string,
    updater: (prev: AgentMessage[]) => AgentMessage[]
  ) => void;
  activeThreadId: string | null;
  incomingDroppedFile?: File | null;
  onConsumeDroppedFile?: () => void;
  onRefreshWorkspace: () => Promise<void>;
  onOpenCv: (cvId: string) => void;
  onPreviewCv: (cvId: string) => void;
  onOpenLetter: (letterId: string) => void;
  onOpenDashboardTab: (tab: 'applications' | 'ats' | 'online-cv' | 'credits' | 'letter') => void;
  notify: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/35 focus-visible:ring-offset-1';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const STARTER_SUGGESTIONS = [
  {
    icon: FileText,
    label: 'Comparer mes CV A4',
    prompt: 'Liste tous mes CV A4 et indique celui qui est le plus complet.',
  },
  {
    icon: Mail,
    label: 'Rédiger une lettre',
    prompt: 'Aide-moi à créer une lettre de motivation professionnelle liée à mon CV actif.',
  },
  {
    icon: Target,
    label: 'Analyser mon score ATS',
    prompt: 'Je veux lancer une analyse ATS complète de mon CV actif face à une offre d’emploi.',
  },
  {
    icon: Briefcase,
    label: 'Suivre mes candidatures',
    prompt: 'Liste toutes mes candidatures en cours avec leur statut.',
  },
];

function downloadJson(filename: string, data: unknown) {
  const raw = JSON.stringify(data, null, 2);
  const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.readAsDataURL(file);
  });
}

function renderInlineFormatted(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#050A38]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#050A38] font-mono text-[12.5px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

function FormattedProse({ content }: { content: string }) {
  const blocks = useMemo(() => {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const out: Array<
      | { kind: 'p'; text: string }
      | { kind: 'ul'; items: string[] }
      | { kind: 'ol'; items: string[] }
      | { kind: 'h'; text: string }
    > = [];

    let ulBuf: string[] = [];
    let olBuf: string[] = [];
    const flushLists = () => {
      if (ulBuf.length) {
        out.push({ kind: 'ul', items: ulBuf });
        ulBuf = [];
      }
      if (olBuf.length) {
        out.push({ kind: 'ol', items: olBuf });
        olBuf = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      const trimmed = line.trim();
      if (!trimmed) {
        flushLists();
        continue;
      }
      if (/^#{1,3}\s+/.test(trimmed)) {
        flushLists();
        out.push({ kind: 'h', text: trimmed.replace(/^#{1,3}\s+/, '') });
        continue;
      }
      if (/^[-*•]\s+/.test(trimmed)) {
        if (olBuf.length) {
          out.push({ kind: 'ol', items: olBuf });
          olBuf = [];
        }
        ulBuf.push(trimmed.replace(/^[-*•]\s+/, ''));
        continue;
      }
      if (/^\d+[.)]\s+/.test(trimmed)) {
        if (ulBuf.length) {
          out.push({ kind: 'ul', items: ulBuf });
          ulBuf = [];
        }
        olBuf.push(trimmed.replace(/^\d+[.)]\s+/, ''));
        continue;
      }
      flushLists();
      out.push({ kind: 'p', text: line });
    }
    flushLists();
    return out;
  }, [content]);

  return (
    <div className="space-y-2.5 text-[14.5px] text-[#0F172A] leading-[1.68]">
      {blocks.map((block, idx) => {
        if (block.kind === 'h') {
          return (
            <h4 key={idx} className="text-[14.5px] font-bold text-[#050A38] pt-1">
              {renderInlineFormatted(block.text)}
            </h4>
          );
        }
        if (block.kind === 'ul') {
          return (
            <ul key={idx} className="space-y-1 pl-5 list-disc marker:text-[#64748B]">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineFormatted(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.kind === 'ol') {
          return (
            <ol key={idx} className="space-y-1 pl-5 list-decimal marker:text-[#64748B]">
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineFormatted(item)}</li>
              ))}
            </ol>
          );
        }
        return <p key={idx}>{renderInlineFormatted(block.text)}</p>;
      })}
    </div>
  );
}

function TraceList({ trace }: { trace: AgentTraceStep[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  if (!trace || trace.length === 0) return null;

  return (
    <div className="pt-2 space-y-1.5">
      <div className="text-[11px] font-medium text-[#64748B]">
        Actions effectuées ({trace.length})
      </div>
      <div className="divide-y divide-[#E1EAF8]/80 rounded-xl border border-[#E1EAF8] bg-[#F8FAFC] overflow-hidden">
        {trace.map((step, idx) => {
          const isExpanded = openIdx === idx;
          return (
            <div key={`${step.tool}-${idx}`}>
              <button
                type="button"
                onClick={() => setOpenIdx(isExpanded ? null : idx)}
                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs hover:bg-[#F4F8FF] transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  {step.ok ? (
                    <CheckCircle2 size={13} className="shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle size={13} className="shrink-0 text-red-600" />
                  )}
                  <code className="font-mono text-[11.5px] font-semibold text-[#050A38] truncate">
                    {step.tool}
                  </code>
                  <span className="text-[#94A3B8] hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[11px] text-[#64748B] truncate hidden sm:inline">
                    {step.ok ? 'Réussi' : 'Échec'}
                  </span>
                </span>
                <ChevronDown
                  size={13}
                  className={`text-[#94A3B8] shrink-0 transition-transform ${
                    isExpanded ? 'rotate-180 text-[#0B56A4]' : ''
                  }`}
                />
              </button>

              {isExpanded && (
                <div className="px-3 pb-3 pt-1.5 border-t border-[#E1EAF8]/70 space-y-2 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] text-[#475569]">{step.summary}</span>
                    {step.ok && step.result !== undefined && (
                      <button
                        type="button"
                        onClick={() => downloadJson(`${step.tool}.json`, step.result)}
                        className="h-6 px-2 rounded-md border border-[#E1EAF8] hover:bg-[#F4F8FF] text-[10.5px] font-medium text-[#050A38] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Download size={10} />
                        <span>JSON</span>
                      </button>
                    )}
                  </div>
                  <pre className="max-h-44 overflow-auto rounded-lg bg-[#F8FAFC] border border-[#E1EAF8] p-2.5 text-[11px] font-mono text-[#334155] whitespace-pre-wrap break-all">
                    {JSON.stringify(step.ok ? step.result : step.error, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StudioAgentPanel({
  firstName,
  activeThreadTitle,
  sidebarOpen,
  onOpenDesktopSidebar,
  onOpenMobileSidebar,
  onNewChat,
  sessionToken,
  availableCvs,
  availableLetters,
  availablePortfolios,
  selectedCvId,
  onSelectCvId,
  selectedLetterId,
  onSelectLetterId,
  selectedPortfolioId,
  onSelectPortfolioId,
  prompt,
  onPromptChange,
  messages,
  onCommitMessage,
  onUpdateThreadMessages,
  activeThreadId,
  incomingDroppedFile,
  onConsumeDroppedFile,
  onRefreshWorkspace,
  onOpenCv,
  onPreviewCv,
  onOpenLetter,
  onOpenDashboardTab,
  notify,
}: StudioAgentPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const imageRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);

  const [sending, setSending] = useState(false);
  const [statusPhase, setStatusPhase] = useState<'idle' | 'ocr' | 'thinking'>('idle');
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedImage, setAttachedImage] = useState<File | null>(null);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedAiModel, setSelectedAiModel] = useState<PreferredAiModel>(() =>
    getPreferredAiModel()
  );

  const hasThread = messages.length > 0;
  const hasAnyTargets =
    availableCvs.length > 0 ||
    availableLetters.length > 0 ||
    availablePortfolios.length > 0;
  const activeTargetsCount =
    (selectedCvId ? 1 : 0) +
    (selectedLetterId ? 1 : 0) +
    (selectedPortfolioId ? 1 : 0);

  const canSend =
    !sending && (Boolean(prompt.trim()) || Boolean(attachedFile) || Boolean(attachedImage));

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, hasThread ? 44 : 52), 192);
    el.style.height = `${nextHeight}px`;
  }, [prompt, hasThread]);

  // Close menus on outside click
  useEffect(() => {
    if (!plusMenuOpen && !contextMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (
        plusMenuOpen &&
        plusMenuRef.current &&
        !plusMenuRef.current.contains(e.target as Node)
      ) {
        setPlusMenuOpen(false);
      }
      if (
        contextMenuOpen &&
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        setContextMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [plusMenuOpen, contextMenuOpen]);

  // Accept dragged-and-dropped file from parent shell
  useEffect(() => {
    if (!incomingDroppedFile) return;
    if (incomingDroppedFile.type.startsWith('image/')) {
      if (incomingDroppedFile.size > MAX_IMAGE_BYTES) {
        setErrorMsg('L’image dépasse 2 Mo. Compressez-la ou choisissez un fichier plus léger.');
      } else {
        setAttachedImage(incomingDroppedFile);
        setAttachedFile(null);
        setErrorMsg(null);
      }
    } else {
      setAttachedFile(incomingDroppedFile);
      setAttachedImage(null);
      setErrorMsg(null);
    }
    onConsumeDroppedFile?.();
  }, [incomingDroppedFile, onConsumeDroppedFile]);

  // Scroll to bottom when switching to a thread or receiving a message
  useEffect(() => {
    if (!hasThread) return;
    const id = window.requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
    return () => window.cancelAnimationFrame(id);
  }, [messages.length, sending, activeThreadId, hasThread]);

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      window.setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      notify('Impossible de copier ce message.', 'error');
    }
  };

  const handleRollbackRevision = async (msgId: string, revisionId: string) => {
    if (!sessionToken || rollingBackId || !activeThreadId) return;
    setRollingBackId(revisionId);
    try {
      const res = await fetch(apiUrl('/api/ai/tools/execute'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          tool: 'rollback_portfolio_revision',
          args: { revisionId },
        }),
      });
      const data = await parseApiJson<{ summary: string }>(
        res,
        'Impossible de restaurer cette version.'
      );
      onUpdateThreadMessages(activeThreadId, (prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, rolledBackIds: [...(m.rolledBackIds || []), revisionId] }
            : m
        )
      );
      await onRefreshWorkspace();
      notify(data.summary || 'Modification annulée.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du rollback.', 'error');
    } finally {
      setRollingBackId(null);
    }
  };

  const runAssistantRequest = async (opts: {
    targetThreadId: string;
    effectiveText: string;
    historyPayload: Array<{ role: 'user' | 'assistant'; content: string }>;
    fileToExtract?: File | null;
    imageToRead?: File | null;
  }) => {
    try {
      let attachmentFileName: string | undefined;
      let attachmentText: string | undefined;
      let attachmentImageFileName: string | undefined;
      let attachmentImageDataUrl: string | undefined;

      if (opts.fileToExtract) {
        const lower = opts.fileToExtract.name.toLowerCase();
        const needsOcr = lower.endsWith('.pdf') || lower.endsWith('.docx');
        setStatusPhase(needsOcr ? 'ocr' : 'thinking');
        const formData = new FormData();
        formData.append('file', opts.fileToExtract);
        const extractRes = await fetch(apiUrl('/api/ai/cv-import/extract'), {
          method: 'POST',
          body: formData,
        });
        const extracted = await parseApiJson<{
          extractedText: string;
          fileName: string;
          sourceFormat?: string;
          ocrApplied?: boolean;
        }>(extractRes, 'Impossible d’extraire le texte par OCR depuis ce fichier.');
        attachmentFileName = extracted.ocrApplied
          ? `${extracted.fileName} (${extracted.sourceFormat || 'OCR'})`
          : extracted.fileName;
        attachmentText = extracted.extractedText;
      }

      setStatusPhase('thinking');

      if (opts.imageToRead) {
        attachmentImageFileName = opts.imageToRead.name;
        attachmentImageDataUrl = await readFileAsDataUrl(opts.imageToRead);
      }

      const res = await fetch(apiUrl('/api/ai/studio-agent'), {
        method: 'POST',
        headers: withUserGroqHeaders({
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        }),
        body: JSON.stringify({
          message: opts.effectiveText,
          history: opts.historyPayload,
          context: {
            activeCvId: selectedCvId || undefined,
            activeLetterId: selectedLetterId || undefined,
            activePortfolioId: selectedPortfolioId || undefined,
            attachmentFileName,
            attachmentText,
            attachmentImageFileName,
            attachmentImageDataUrl,
          },
        }),
      });

      const data = await parseApiJson<{
        reply: string;
        toolTrace: AgentTraceStep[];
        mutationsMade: boolean;
        touched: AgentTouchedEntities;
        suggestedNextActions: string[];
      }>(res, 'Erreur du Studio AI.');

      onUpdateThreadMessages(opts.targetThreadId, (prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          toolTrace: data.toolTrace,
          touched: data.touched,
          suggestedNextActions: data.suggestedNextActions,
        },
      ]);

      if (data.mutationsMade) {
        await onRefreshWorkspace();
        notify('Modifications enregistrées et synchronisées dans votre espace.', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur inattendue du Studio AI.';
      setErrorMsg(msg);
      onUpdateThreadMessages(opts.targetThreadId, (prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: msg,
          error: true,
        },
      ]);
      notify(msg, 'error');
    } finally {
      setSending(false);
      setStatusPhase('idle');
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? prompt).trim();
    if (!text && !attachedFile && !attachedImage) return;
    if (sending) return;
    if (!sessionToken) {
      setErrorMsg('Connectez-vous pour utiliser tous les outils du Studio AI.');
      return;
    }

    setErrorMsg(null);
    setSending(true);
    setPlusMenuOpen(false);
    const currentFile = attachedFile;
    const currentImage = attachedImage;
    const effectiveText =
      text ||
      (currentImage
        ? `Téléverse cette image « ${currentImage.name} » dans mon CV en ligne actif.`
        : `Analyse et structure le fichier joint « ${currentFile?.name || 'CV'} » dans Wemantche.`);

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const isOcrDoc = Boolean(
      currentFile && /\.(pdf|docx)$/i.test(currentFile.name)
    );
    const userMsg: AgentMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: effectiveText,
      attachmentName: currentImage?.name || currentFile?.name,
      attachmentKind: currentImage ? 'image' : currentFile ? 'doc' : undefined,
      attachmentOcr: isOcrDoc || undefined,
    };

    const targetThreadId = onCommitMessage(userMsg, effectiveText);
    if (!overrideText) onPromptChange('');
    setAttachedFile(null);
    setAttachedImage(null);

    await runAssistantRequest({
      targetThreadId,
      effectiveText,
      historyPayload,
      fileToExtract: currentFile,
      imageToRead: currentImage,
    });
  };

  const handleRegenerateLast = async () => {
    if (sending || !activeThreadId || !sessionToken) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const realIdx = messages.length - 1 - lastUserIdx;
    const lastUserMsg = messages[realIdx];
    const historyPayload = messages.slice(Math.max(0, realIdx - 8), realIdx).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setErrorMsg(null);
    setSending(true);
    onUpdateThreadMessages(activeThreadId, (prev) => prev.slice(0, realIdx + 1));

    await runAssistantRequest({
      targetThreadId: activeThreadId,
      effectiveText: lastUserMsg.content,
      historyPayload,
    });
  };

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  const composerNode = (
    <div className="w-full rounded-[26px] bg-white border border-[#D8E3F2] shadow-[0_6px_28px_-14px_rgba(5,10,56,0.16)] focus-within:border-[#0B56A4]/55 focus-within:shadow-[0_8px_32px_-12px_rgba(11,86,164,0.18)] transition-all px-4 pt-3 pb-2.5 space-y-2">
      {(attachedFile || attachedImage) && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F4F8FF] border border-[#E1EAF8]">
          <div className="flex items-center gap-2 text-xs text-[#050A38] min-w-0">
            {attachedImage ? (
              <ImagePlus size={14} className="text-[#0B56A4] shrink-0" />
            ) : (
              <FileText size={14} className="text-[#0B56A4] shrink-0" />
            )}
            <span className="font-medium truncate">
              {attachedImage?.name || attachedFile?.name}
            </span>
            {attachedImage ? (
              <span className="text-[11px] text-[#64748B] shrink-0">· Image portfolio</span>
            ) : attachedFile && /\.(pdf|docx)$/i.test(attachedFile.name) ? (
              <span className="text-[11px] text-[#0B56A4] shrink-0">· Extraction OCR avant envoi</span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              setAttachedFile(null);
              setAttachedImage(null);
            }}
            className="text-[#64748B] hover:text-[#050A38] cursor-pointer p-0.5 rounded-full hover:bg-white"
            aria-label="Retirer la pièce jointe"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <textarea
        ref={textareaRef}
        rows={1}
        value={prompt}
        onChange={(e) => {
          onPromptChange(e.target.value);
          if (errorMsg) setErrorMsg(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            if (canSend) {
              e.preventDefault();
              void sendMessage();
            } else {
              e.preventDefault();
            }
          }
        }}
        placeholder="Posez une question à Studio AI…"
        className="w-full bg-transparent text-[14.5px] text-[#050A38] placeholder:text-[#94A3B8] focus:outline-none resize-none leading-[1.55] max-h-48 overflow-y-auto px-1"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {/* ChatGPT-style "+" action menu */}
          <div ref={plusMenuRef} className="relative">
            <button
              type="button"
              disabled={sending}
              onClick={() => setPlusMenuOpen((v) => !v)}
              aria-label="Ajouter un fichier ou une action"
              title="Ajouter un fichier ou une action"
              className={`w-9 h-9 rounded-full hover:bg-[#F1F5F9] text-[#334155] hover:text-[#050A38] flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors ${FOCUS_RING}`}
            >
              <Plus size={18} strokeWidth={2} />
            </button>

            <AnimatePresence>
              {plusMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.13 }}
                  className="absolute left-0 bottom-full mb-2 w-60 rounded-2xl bg-white border border-[#E1EAF8] shadow-xl shadow-[#050A38]/12 p-1.5 z-30 space-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPlusMenuOpen(false);
                      fileRef.current?.click();
                    }}
                    className="w-full h-9 px-3 rounded-xl hover:bg-[#F4F8FF] text-xs font-medium text-[#050A38] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Paperclip size={14} className="text-[#0B56A4] shrink-0" />
                    <span>Joindre PDF / Word (OCR)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlusMenuOpen(false);
                      imageRef.current?.click();
                    }}
                    className="w-full h-9 px-3 rounded-xl hover:bg-[#F4F8FF] text-xs font-medium text-[#050A38] flex items-center gap-2.5 cursor-pointer"
                  >
                    <ImagePlus size={14} className="text-[#0B56A4] shrink-0" />
                    <span>Joindre une image (portfolio)</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            disabled={sending}
            onClick={() => fileRef.current?.click()}
            className={`hidden sm:inline-flex h-8 px-2.5 rounded-full hover:bg-[#F1F5F9] text-xs font-medium text-[#475569] hover:text-[#050A38] items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${FOCUS_RING}`}
          >
            <Paperclip size={13} className="text-[#64748B]" />
            <span>PDF / Word</span>
          </button>

          <label
            className="inline-flex h-8 px-2.5 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E1EAF8] text-xs font-medium text-[#334155] items-center gap-1.5 cursor-pointer transition-colors"
            title="Choisir le modèle IA (Gemini 3.5 Flash Lite gratuit par défaut)"
          >
            <Sparkles size={12} className="text-emerald-600 shrink-0" />
            <select
              aria-label="Modèle IA"
              value={selectedAiModel}
              disabled={sending}
              onChange={(e) => {
                const next = e.target.value as PreferredAiModel;
                setSelectedAiModel(next);
                setPreferredAiModel(next);
              }}
              className="bg-transparent text-[11.5px] font-medium text-[#050A38] focus:outline-none cursor-pointer max-w-[145px] sm:max-w-[190px]"
            >
              {AI_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id || 'auto'} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          disabled={!canSend}
          onClick={() => void sendMessage()}
          aria-label="Envoyer à Studio AI"
          title="Envoyer (Entrée)"
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${FOCUS_RING} ${
            canSend || sending
              ? 'bg-[#050A38] hover:bg-[#0B56A4] text-white cursor-pointer'
              : 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
          }`}
        >
          {sending ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <ArrowUp size={17} strokeWidth={2.3} />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-white relative">
      {/* Hidden inputs */}
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setAttachedFile(f);
            setAttachedImage(null);
          }
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={imageRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            if (f.size > MAX_IMAGE_BYTES) {
              setErrorMsg('L’image dépasse 2 Mo. Compressez-la ou choisissez un fichier plus léger.');
            } else {
              setAttachedImage(f);
              setAttachedFile(null);
              setErrorMsg(null);
            }
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Minimal ChatGPT-style Top Bar */}
      <header className="no-print h-[52px] px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 bg-white border-b border-[#F1F5F9]">
        <div className="flex items-center gap-1.5 min-w-0">
          {/* Mobile sidebar open button */}
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Ouvrir l’historique"
            className={`lg:hidden w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <PanelLeftOpen size={17} />
          </button>

          {/* Desktop reopen sidebar button (only when collapsed) */}
          {!sidebarOpen && (
            <>
              <button
                type="button"
                onClick={onOpenDesktopSidebar}
                aria-label="Afficher l’historique"
                title="Afficher l’historique"
                className={`hidden lg:flex w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <PanelLeftOpen size={17} />
              </button>
              <button
                type="button"
                onClick={onNewChat}
                aria-label="Nouveau chat"
                title="Nouveau chat"
                className={`hidden lg:flex w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#475569] hover:text-[#050A38] items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <SquarePen size={17} />
              </button>
            </>
          )}

          <div className="flex items-center gap-2 min-w-0 pl-1">
            <span className="font-display text-[15px] font-bold text-[#050A38] whitespace-nowrap shrink-0">
              Studio AI
            </span>
            {activeThreadTitle && (
              <>
                <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="text-xs text-[#64748B] truncate max-w-[240px] sm:max-w-[320px] hidden sm:inline">
                  {activeThreadTitle}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasAnyTargets && (
            <div ref={contextMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setContextMenuOpen((v) => !v)}
                className={`h-8 px-2.5 rounded-lg hover:bg-[#F4F8FF] text-xs font-medium text-[#334155] hover:text-[#050A38] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                  contextMenuOpen ? 'bg-[#F4F8FF] text-[#0B56A4]' : ''
                }`}
              >
                <SlidersHorizontal size={13} />
                <span className="hidden sm:inline">Contexte</span>
                {activeTargetsCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-[#0B56A4]">
                    {activeTargetsCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {contextMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.13 }}
                    className="absolute right-0 top-full mt-1.5 w-72 rounded-2xl bg-white border border-[#E1EAF8] shadow-xl shadow-[#050A38]/12 p-4 z-30 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#050A38]">
                        Documents actifs
                      </span>
                      <button
                        type="button"
                        onClick={() => setContextMenuOpen(false)}
                        className="text-[#64748B] hover:text-[#050A38] cursor-pointer"
                        aria-label="Fermer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    {availableCvs.length > 0 && (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-[#475569]">
                          CV actif
                        </span>
                        <select
                          value={selectedCvId}
                          onChange={(e) => onSelectCvId(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E1EAF8] text-xs text-[#050A38] focus:bg-white focus:border-[#0B56A4] focus:outline-none"
                        >
                          <option value="">Aucun CV</option>
                          {availableCvs.map((cv) => (
                            <option key={cv.id} value={cv.id}>
                              {cv.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {availableLetters.length > 0 && (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-[#475569]">
                          Lettre active
                        </span>
                        <select
                          value={selectedLetterId}
                          onChange={(e) => onSelectLetterId(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E1EAF8] text-xs text-[#050A38] focus:bg-white focus:border-[#0B56A4] focus:outline-none"
                        >
                          <option value="">Aucune lettre</option>
                          {availableLetters.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {availablePortfolios.length > 0 && (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-[#475569]">
                          CV en ligne
                        </span>
                        <select
                          value={selectedPortfolioId}
                          onChange={(e) => onSelectPortfolioId(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E1EAF8] text-xs text-[#050A38] focus:bg-white focus:border-[#0B56A4] focus:outline-none"
                        >
                          <option value="">Aucun portfolio</option>
                          {availablePortfolios.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </header>

      {/* Main Chat Body */}
      {!hasThread ? (
        <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pb-10 min-h-0 overflow-y-auto">
          <div className="w-full max-w-[720px] space-y-6">
            <h2 className="font-display text-2xl sm:text-[2rem] font-semibold text-[#050A38] tracking-[-0.02em] text-center text-balance">
              Comment puis-je vous aider, {firstName} ?
            </h2>

            <div className="space-y-2.5">
              {composerNode}
              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {STARTER_SUGGESTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendMessage(item.prompt)}
                    className={`h-9 px-3.5 rounded-full bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] hover:border-[#0B56A4]/35 text-xs font-medium text-[#334155] hover:text-[#050A38] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors ${FOCUS_RING}`}
                  >
                    <Icon size={13} className="text-[#0B56A4] shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="absolute bottom-3.5 inset-x-4 text-center text-[11px] text-[#94A3B8] pointer-events-none">
            Entrée pour envoyer · Maj+Entrée pour une nouvelle ligne · Historique sauvegardé dans ce navigateur
          </p>
        </div>
      ) : (
        <>
          {/* Scrollable Message Thread */}
          <div
            ref={scrollContainerRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
              setShowScrollBottom(distanceFromBottom > 180);
            }}
            className="flex-1 overflow-y-auto min-h-0 px-4 sm:px-6 pt-6 pb-8"
          >
            <div className="max-w-[760px] mx-auto space-y-7">
              {messages.map((msg) => {
                const latestRevisionId =
                  msg.touched?.revisionIds?.[msg.touched.revisionIds.length - 1];
                const isRolledBack = Boolean(
                  latestRevisionId && msg.rolledBackIds?.includes(latestRevisionId)
                );
                const exportStep = msg.toolTrace?.find(
                  (s) => s.tool === 'export_portfolio_json' && s.ok && s.result
                );

                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[82%] rounded-3xl bg-[#F4F8FF] text-[#050A38] px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap space-y-1">
                        {msg.attachmentName && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#0B56A4]">
                            {msg.attachmentKind === 'image' ? (
                              <ImagePlus size={12} />
                            ) : (
                              <Paperclip size={12} />
                            )}
                            <span>{msg.attachmentName}</span>
                            {msg.attachmentOcr && (
                              <span className="text-[#64748B]">· OCR</span>
                            )}
                          </div>
                        )}
                        <div>{msg.content}</div>
                      </div>
                    </div>
                  );
                }

                const isLastAssistant = msg.id === lastAssistantId;

                return (
                  <div key={msg.id} className="group flex items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className="w-7 h-7 rounded-full bg-[#050A38] text-white text-[11px] font-display font-bold flex items-center justify-center shrink-0 mt-0.5"
                    >
                      W
                    </span>
                    <div className="flex-1 min-w-0 space-y-2.5">
                      {msg.error ? (
                        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 whitespace-pre-wrap">
                          {msg.content}
                        </div>
                      ) : (
                        <FormattedProse content={msg.content} />
                      )}

                      {msg.toolTrace && msg.toolTrace.length > 0 && (
                        <TraceList trace={msg.toolTrace} />
                      )}

                      {msg.touched &&
                        (msg.touched.cvIds.length > 0 ||
                          msg.touched.letterIds.length > 0 ||
                          msg.touched.applicationIds.length > 0 ||
                          msg.touched.portfolioIds.length > 0 ||
                          msg.touched.publicUrls.length > 0 ||
                          msg.touched.atsRan ||
                          Boolean(latestRevisionId) ||
                          Boolean(exportStep)) && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {msg.touched.cvIds[0] && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onPreviewCv(msg.touched!.cvIds[0])}
                                  className={`h-8 px-3 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                                >
                                  <FileText size={12} />
                                  <span>Aperçu A4</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenCv(msg.touched!.cvIds[0])}
                                  className={`h-8 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                                >
                                  <FileEdit size={12} />
                                  <span>Ouvrir le CV</span>
                                </button>
                              </>
                            )}
                            {msg.touched.letterIds[0] && (
                              <button
                                type="button"
                                onClick={() => onOpenLetter(msg.touched!.letterIds[0])}
                                className={`h-8 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                <Mail size={12} />
                                <span>Ouvrir la lettre</span>
                              </button>
                            )}
                            {msg.touched.applicationIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onOpenDashboardTab('applications')}
                                className={`h-8 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                <Briefcase size={12} />
                                <span>Candidatures</span>
                              </button>
                            )}
                            {msg.touched.atsRan && (
                              <button
                                type="button"
                                onClick={() => onOpenDashboardTab('ats')}
                                className={`h-8 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                <Target size={12} />
                                <span>Analyseur ATS</span>
                              </button>
                            )}
                            {msg.touched.portfolioIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onOpenDashboardTab('online-cv')}
                                className={`h-8 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                <Globe size={12} />
                                <span>Éditeur CV en ligne</span>
                              </button>
                            )}
                            {msg.touched.publicUrls[0] && (
                              <a
                                href={msg.touched.publicUrls[0]}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`h-8 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING}`}
                              >
                                <ExternalLink size={12} />
                                <span>Lien public</span>
                              </a>
                            )}
                            {exportStep && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadJson('portfolio-export.json', exportStep.result)
                                }
                                className={`h-8 px-3 rounded-lg bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-[#050A38] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                <Download size={12} />
                                <span>Télécharger JSON</span>
                              </button>
                            )}
                            {latestRevisionId && !isRolledBack && (
                              <button
                                type="button"
                                disabled={rollingBackId === latestRevisionId}
                                onClick={() =>
                                  void handleRollbackRevision(msg.id, latestRevisionId)
                                }
                                className={`h-8 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${FOCUS_RING}`}
                              >
                                {rollingBackId === latestRevisionId ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Undo2 size={12} />
                                )}
                                <span>Annuler</span>
                              </button>
                            )}
                            {isRolledBack && (
                              <span className="h-8 px-2.5 text-xs text-[#64748B] inline-flex items-center gap-1.5">
                                <CheckCircle2 size={13} className="text-emerald-600" />
                                <span>Version restaurée</span>
                              </span>
                            )}
                          </div>
                        )}

                      {/* ChatGPT-style compact message action bar */}
                      <div className="flex items-center gap-1 pt-0.5 text-[#64748B]">
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg.id, msg.content)}
                          aria-label="Copier la réponse"
                          title="Copier"
                          className="h-7 px-2 rounded-md hover:bg-[#F4F8FF] hover:text-[#050A38] text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check size={12} className="text-emerald-600" />
                              <span className="text-emerald-700">Copié</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span className="hidden sm:inline">Copier</span>
                            </>
                          )}
                        </button>
                        {isLastAssistant && !sending && (
                          <button
                            type="button"
                            onClick={() => void handleRegenerateLast()}
                            aria-label="Régénérer la réponse"
                            title="Régénérer"
                            className="h-7 px-2 rounded-md hover:bg-[#F4F8FF] hover:text-[#050A38] text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <RefreshCw size={12} />
                            <span className="hidden sm:inline">Régénérer</span>
                          </button>
                        )}
                      </div>

                      {isLastAssistant &&
                        !sending &&
                        msg.suggestedNextActions &&
                        msg.suggestedNextActions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {msg.suggestedNextActions.map((act, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => void sendMessage(act)}
                                className={`h-8 px-3 rounded-full bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] hover:border-[#0B56A4]/35 text-xs text-[#334155] hover:text-[#0B56A4] cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                {act}
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-3 text-sm text-[#64748B]">
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-[#050A38] text-white text-[11px] font-display font-bold flex items-center justify-center shrink-0"
                  >
                    W
                  </span>
                  <span className="inline-flex items-center gap-2 text-xs text-[#64748B]">
                    <Loader2 size={14} className="animate-spin text-[#0B56A4]" />
                    <span>
                      {statusPhase === 'ocr'
                        ? 'Extraction OCR du document en cours…'
                        : 'Réflexion en cours…'}
                    </span>
                  </span>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Floating Scroll-to-Bottom Button */}
          <AnimatePresence>
            {showScrollBottom && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.14 }}
                onClick={() =>
                  bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
                }
                aria-label="Aller en bas de la conversation"
                className="absolute bottom-[132px] left-1/2 -translate-x-1/2 z-20 w-8 h-8 rounded-full bg-white border border-[#DCE5F2] shadow-md text-[#334155] hover:text-[#050A38] hover:bg-[#F8FAFC] flex items-center justify-center cursor-pointer"
              >
                <ArrowDown size={15} />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Pinned Bottom Composer */}
          <div className="relative px-4 sm:px-6 pt-2 pb-3 bg-gradient-to-t from-white via-white to-white/80 shrink-0">
            <div className="max-w-[760px] mx-auto space-y-1.5">
              {composerNode}
              <p className="text-center text-[10.5px] text-[#94A3B8]">
                Entrée pour envoyer · Maj+Entrée pour une nouvelle ligne
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
