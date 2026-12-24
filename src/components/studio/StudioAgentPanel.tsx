import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileEdit,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Mail,
  Paperclip,
  RotateCcw,
  Target,
  Undo2,
  Wrench,
  X,
} from 'lucide-react';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';
import type { StudioDrawerTab } from './StudioToolsDrawer';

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
  toolsCount: number;
  resourcesCount: number;
  promptsCount: number;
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
  onMessagesChange: React.Dispatch<React.SetStateAction<AgentMessage[]>>;
  onOpenToolsDrawer: (tab?: StudioDrawerTab) => void;
  onSwitchToCvImporter: () => void;
  onRefreshWorkspace: () => Promise<void>;
  onOpenCv: (cvId: string) => void;
  onPreviewCv: (cvId: string) => void;
  onOpenLetter: (letterId: string) => void;
  onOpenDashboardTab: (tab: 'applications' | 'ats' | 'online-cv' | 'credits' | 'letter') => void;
  notify: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#199BE2]/50';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const QUICK_STARTERS = [
  {
    icon: Crown,
    label: 'Mon compte & mes Pass',
    desc: 'Crédits, Pass 30j/90j (5 ou 13 modèles) et modèles achetés.',
    prompt: 'Affiche mon compte : mes abonnements actifs, mes crédits, les modèles de CV accessibles et verrouillés.',
  },
  {
    icon: FileText,
    label: 'Lister & piloter mes CV',
    desc: 'Créer, modifier, dupliquer ou améliorer n’importe quel CV A4.',
    prompt: 'Liste tous mes CV A4 et indique celui qui est le plus complet.',
  },
  {
    icon: Mail,
    label: 'Rédiger une lettre',
    desc: 'Créer une lettre de motivation assortie à mon CV actif.',
    prompt: 'Aide-moi à créer une lettre de motivation professionnelle liée à mon CV actif.',
  },
  {
    icon: Target,
    label: 'Analyser mon score ATS',
    desc: 'Comparer CV et lettre face à une offre d’emploi cible.',
    prompt: 'Je veux lancer une analyse ATS complète de mon CV actif face à une offre d’emploi.',
  },
  {
    icon: Briefcase,
    label: 'Suivre mes candidatures',
    desc: 'Ajouter, lister et mettre à jour le statut de mes offres.',
    prompt: 'Liste toutes mes candidatures en cours avec leur statut.',
  },
  {
    icon: Globe,
    label: 'Piloter mon CV en ligne',
    desc: 'Créer, thème, SEO, favicon, images, stats, messages & rollback.',
    prompt: 'Liste mes CV en ligne / portfolios et leurs liens publics.',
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

function TraceChips({ trace }: { trace: AgentTraceStep[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  if (!trace || trace.length === 0) return null;

  return (
    <div className="space-y-1.5 pt-2">
      <div className="flex flex-wrap gap-1.5">
        {trace.map((step, idx) => {
          const isExpanded = openIdx === idx;
          return (
            <button
              key={`${step.tool}-${idx}`}
              type="button"
              onClick={() => setOpenIdx(isExpanded ? null : idx)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-mono border cursor-pointer transition-colors ${
                step.ok
                  ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200 hover:bg-emerald-500/18'
                  : 'bg-red-500/12 border-red-400/30 text-red-200 hover:bg-red-500/20'
              }`}
            >
              {step.ok ? (
                <CheckCircle2 size={11} className="shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle size={11} className="shrink-0 text-red-300" />
              )}
              <span>{step.tool}</span>
              <ChevronDown
                size={10}
                className={`opacity-70 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              />
            </button>
          );
        })}
      </div>

      {openIdx !== null && trace[openIdx] && (
        <div className="rounded-xl bg-black/45 border border-white/[0.08] p-2.5 text-[10.5px] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-white/80 font-medium">{trace[openIdx].summary}</div>
            {trace[openIdx].ok && trace[openIdx].result !== undefined && (
              <button
                type="button"
                onClick={() =>
                  downloadJson(`${trace[openIdx].tool}.json`, trace[openIdx].result)
                }
                className="h-6 px-2 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[10px] text-white/80 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Download size={10} />
                <span>JSON</span>
              </button>
            )}
          </div>
          <pre className="max-h-44 overflow-auto font-mono text-white/65 whitespace-pre-wrap break-all">
            {JSON.stringify(trace[openIdx].ok ? trace[openIdx].result : trace[openIdx].error, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

export function StudioAgentPanel({
  firstName,
  toolsCount,
  resourcesCount,
  promptsCount,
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
  onMessagesChange,
  onOpenToolsDrawer,
  onSwitchToCvImporter,
  onRefreshWorkspace,
  onOpenCv,
  onPreviewCv,
  onOpenLetter,
  onOpenDashboardTab,
  notify,
}: StudioAgentPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const imageRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [sending, setSending] = useState(false);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedImage, setAttachedImage] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRollbackRevision = async (msgId: string, revisionId: string) => {
    if (!sessionToken || rollingBackId) return;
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
      onMessagesChange((prev) =>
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
    const currentFile = attachedFile;
    const currentImage = attachedImage;
    const effectiveText =
      text ||
      (currentImage
        ? `Téléverse cette image « ${currentImage.name} » dans mon CV en ligne actif.`
        : `Analyse et structure le fichier joint « ${currentFile?.name || 'CV'} » dans Wemantche.`);

    const userMsg: AgentMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: effectiveText,
      attachmentName: currentImage?.name || currentFile?.name,
      attachmentKind: currentImage ? 'image' : currentFile ? 'doc' : undefined,
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    onMessagesChange((prev) => [...prev, userMsg]);
    if (!overrideText) onPromptChange('');
    setAttachedFile(null);
    setAttachedImage(null);

    try {
      let attachmentFileName: string | undefined;
      let attachmentText: string | undefined;
      let attachmentImageFileName: string | undefined;
      let attachmentImageDataUrl: string | undefined;

      if (currentFile) {
        const formData = new FormData();
        formData.append('file', currentFile);
        const extractRes = await fetch(apiUrl('/api/ai/cv-import/extract'), {
          method: 'POST',
          body: formData,
        });
        const extracted = await parseApiJson<{
          extractedText: string;
          fileName: string;
        }>(extractRes, 'Impossible d’extraire le texte du fichier joint.');
        attachmentFileName = extracted.fileName;
        attachmentText = extracted.extractedText;
      }

      if (currentImage) {
        attachmentImageFileName = currentImage.name;
        attachmentImageDataUrl = await readFileAsDataUrl(currentImage);
      }

      const res = await fetch(apiUrl('/api/ai/studio-agent'), {
        method: 'POST',
        headers: withUserGroqHeaders({
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        }),
        body: JSON.stringify({
          message: effectiveText,
          history: historyPayload,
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

      onMessagesChange((prev) => [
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

      window.setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur inattendue du Studio AI.';
      setErrorMsg(msg);
      onMessagesChange((prev) => [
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
    }
  };

  const hasThread = messages.length > 0;
  const hasAnyTargets =
    availableCvs.length > 0 ||
    availableLetters.length > 0 ||
    availablePortfolios.length > 0;

  return (
    <div className="w-full max-w-[820px] flex flex-col gap-5">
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

      {!hasThread ? (
        <div className="text-center space-y-2">
          <p className="text-xl sm:text-[24px] font-semibold text-white/45 tracking-tight">
            Bonjour, {firstName}
          </p>
          <h2 className="text-2xl sm:text-[34px] font-bold text-white tracking-tight leading-[1.14] text-balance">
            Que voulez-vous piloter dans Wemantche ?
          </h2>
          <p className="text-xs sm:text-[13px] text-white/50 max-w-lg mx-auto leading-relaxed">
            Parité complète avec MCP : {toolsCount} outils, {resourcesCount} ressources et {promptsCount} prompts guidés pour vos CV A4, lettres, candidatures, ATS et portfolios.
          </p>
        </div>
      ) : (
        <div className="rounded-[22px] bg-[#080C14]/85 border border-white/[0.1] backdrop-blur-xl p-4 sm:p-5 space-y-4 max-h-[54vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
            <span className="text-[11px] font-semibold text-white/60">
              Conversation · {toolsCount} outils · {resourcesCount} ressources · {promptsCount} prompts
            </span>
            <button
              type="button"
              onClick={() => {
                onMessagesChange([]);
                setErrorMsg(null);
              }}
              className="text-[11px] text-white/55 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Nouvelle conversation</span>
            </button>
          </div>

          {messages.map((msg) => {
            const latestRevisionId = msg.touched?.revisionIds?.[msg.touched.revisionIds.length - 1];
            const isRolledBack = Boolean(
              latestRevisionId && msg.rolledBackIds?.includes(latestRevisionId)
            );
            const exportStep = msg.toolTrace?.find(
              (s) => s.tool === 'export_portfolio_json' && s.ok && s.result
            );
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#199BE2]/25 border border-[#199BE2]/40 text-white'
                      : msg.error
                        ? 'bg-red-500/12 border border-red-400/30 text-red-200'
                        : 'bg-white/[0.045] border border-white/[0.09] text-white/90'
                  }`}
                >
                  {msg.attachmentName && (
                    <div className="mb-1.5 inline-flex items-center gap-1.5 text-[10.5px] font-mono text-[#7DD3FC]">
                      {msg.attachmentKind === 'image' ? <ImagePlus size={11} /> : <Paperclip size={11} />}
                      <span>{msg.attachmentName}</span>
                    </div>
                  )}
                  <div>{msg.content}</div>

                  {msg.toolTrace && msg.toolTrace.length > 0 && (
                    <TraceChips trace={msg.toolTrace} />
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
                      <div className="flex flex-wrap gap-1.5 pt-2.5 mt-2.5 border-t border-white/[0.08]">
                        {msg.touched.cvIds[0] && (
                          <>
                            <button
                              type="button"
                              onClick={() => onPreviewCv(msg.touched!.cvIds[0])}
                              className="h-7 px-2.5 rounded-lg bg-[#199BE2]/20 hover:bg-[#199BE2]/30 text-[#7DD3FC] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText size={11} />
                              <span>Aperçu A4</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenCv(msg.touched!.cvIds[0])}
                              className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileEdit size={11} />
                              <span>Ouvrir le CV</span>
                            </button>
                          </>
                        )}
                        {msg.touched.letterIds[0] && (
                          <button
                            type="button"
                            onClick={() => onOpenLetter(msg.touched!.letterIds[0])}
                            className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Mail size={11} />
                            <span>Ouvrir la lettre</span>
                          </button>
                        )}
                        {msg.touched.applicationIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenDashboardTab('applications')}
                            className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Briefcase size={11} />
                            <span>Voir les candidatures</span>
                          </button>
                        )}
                        {msg.touched.atsRan && (
                          <button
                            type="button"
                            onClick={() => onOpenDashboardTab('ats')}
                            className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Target size={11} />
                            <span>Analyseur ATS</span>
                          </button>
                        )}
                        {msg.touched.portfolioIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenDashboardTab('online-cv')}
                            className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Globe size={11} />
                            <span>Éditeur CV en ligne</span>
                          </button>
                        )}
                        {msg.touched.publicUrls[0] && (
                          <a
                            href={msg.touched.publicUrls[0]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <ExternalLink size={11} />
                            <span>Lien public</span>
                          </a>
                        )}
                        {exportStep && (
                          <button
                            type="button"
                            onClick={() => downloadJson('portfolio-export.json', exportStep.result)}
                            className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download size={11} />
                            <span>Télécharger JSON</span>
                          </button>
                        )}
                        {latestRevisionId && !isRolledBack && (
                          <button
                            type="button"
                            disabled={rollingBackId === latestRevisionId}
                            onClick={() => void handleRollbackRevision(msg.id, latestRevisionId)}
                            className="h-7 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {rollingBackId === latestRevisionId ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : (
                              <Undo2 size={11} />
                            )}
                            <span>Annuler (rollback)</span>
                          </button>
                        )}
                        {isRolledBack && (
                          <span className="h-7 px-2.5 rounded-lg bg-white/[0.05] text-white/50 text-[11px] inline-flex items-center gap-1">
                            <CheckCircle2 size={11} />
                            <span>Restauré</span>
                          </span>
                        )}
                      </div>
                    )}

                  {msg.suggestedNextActions && msg.suggestedNextActions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2.5">
                      {msg.suggestedNextActions.map((act, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={sending}
                          onClick={() => void sendMessage(act)}
                          className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.13] border border-white/[0.1] text-[10.5px] text-white/80 hover:text-white cursor-pointer transition-colors disabled:opacity-50"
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
            <div className="flex items-center gap-2 text-xs text-white/65 px-2">
              <Loader2 size={14} className="animate-spin text-[#38BDF8]" />
              <span>Studio AI exécute les outils Wemantche…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      {/* Agent Composer */}
      <div className="rounded-[20px] bg-[#080B10] border border-white/[0.1] px-4 pt-3 pb-3 space-y-2.5">
        {/* Compact Target Selector Bar (mirrors MCP target selection) */}
        {hasAnyTargets && (
          <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-white/[0.07] text-[11px]">
            <span className="text-white/40 mr-0.5">Cible :</span>
            {availableCvs.length > 0 && (
              <select
                aria-label="CV actif"
                value={selectedCvId}
                onChange={(e) => onSelectCvId(e.target.value)}
                className="h-7 max-w-[190px] px-2 rounded-lg bg-white/[0.05] border border-white/[0.09] text-white/85 text-[11px] focus:outline-none focus:border-[#199BE2]/60"
              >
                <option value="">CV : aucun</option>
                {availableCvs.map((cv) => (
                  <option key={cv.id} value={cv.id} className="bg-[#0B1018]">
                    CV · {cv.label}
                  </option>
                ))}
              </select>
            )}
            {availableLetters.length > 0 && (
              <select
                aria-label="Lettre active"
                value={selectedLetterId}
                onChange={(e) => onSelectLetterId(e.target.value)}
                className="h-7 max-w-[190px] px-2 rounded-lg bg-white/[0.05] border border-white/[0.09] text-white/85 text-[11px] focus:outline-none focus:border-[#199BE2]/60"
              >
                <option value="">Lettre : aucune</option>
                {availableLetters.map((l) => (
                  <option key={l.id} value={l.id} className="bg-[#0B1018]">
                    Lettre · {l.label}
                  </option>
                ))}
              </select>
            )}
            {availablePortfolios.length > 0 && (
              <select
                aria-label="Portfolio actif"
                value={selectedPortfolioId}
                onChange={(e) => onSelectPortfolioId(e.target.value)}
                className="h-7 max-w-[200px] px-2 rounded-lg bg-white/[0.05] border border-white/[0.09] text-white/85 text-[11px] focus:outline-none focus:border-[#199BE2]/60"
              >
                <option value="">Portfolio : aucun</option>
                {availablePortfolios.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0B1018]">
                    Site · {p.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {(attachedFile || attachedImage) && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#0F2633]/80 border border-[#199BE2]/35">
            <div className="flex items-center gap-2 text-xs text-white truncate">
              {attachedImage ? (
                <ImagePlus size={13} className="text-[#38BDF8] shrink-0" />
              ) : (
                <FileText size={13} className="text-[#38BDF8] shrink-0" />
              )}
              <span className="truncate">{attachedImage?.name || attachedFile?.name}</span>
              {attachedImage && (
                <span className="text-[10px] text-[#7DD3FC]/80 shrink-0">Image portfolio</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setAttachedFile(null);
                setAttachedImage(null);
              }}
              className="text-white/60 hover:text-white cursor-pointer"
              aria-label="Retirer la pièce jointe"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <textarea
          rows={hasThread ? 2 : 3}
          value={prompt}
          onChange={(e) => {
            onPromptChange(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              void sendMessage();
            }
          }}
          placeholder="Demandez n’importe quelle action : « Crée une lettre pour Orange », « Mets cette image en héro », « Optimise le SEO et le favicon », « Exporte mon portfolio en JSON… »"
          className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none resize-none leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={sending}
              onClick={() => fileRef.current?.click()}
              className={`h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/85 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
            >
              <Paperclip size={13} className="text-white/70" />
              <span>CV</span>
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => imageRef.current?.click()}
              className={`h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/85 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
            >
              <ImagePlus size={13} className="text-white/70" />
              <span>Image</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenToolsDrawer('tools')}
              className={`h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/85 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
            >
              <Wrench size={12} className="text-[#38BDF8]" />
              <span>{toolsCount} outils</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenToolsDrawer('resources')}
              className={`h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/80 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
            >
              <Database size={12} className="text-white/60" />
              <span>Ressources ({resourcesCount})</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenToolsDrawer('prompts')}
              className={`h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/80 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
            >
              <BookOpen size={12} className="text-white/60" />
              <span>Prompts ({promptsCount})</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToCvImporter}
              className={`h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white/70 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
            >
              <FileEdit size={12} className="text-white/55" />
              <span>Import rapide</span>
            </button>
          </div>

          <button
            type="button"
            disabled={sending || (!prompt.trim() && !attachedFile && !attachedImage)}
            onClick={() => void sendMessage()}
            aria-label="Envoyer à Studio AI"
            className={`w-9 h-9 rounded-full bg-[#199BE2] hover:bg-[#1486C6] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_6px_20px_rgba(25,155,226,0.4)] ${FOCUS_RING}`}
          >
            {sending ? <Loader2 size={16} className="animate-spin" /> : <ArrowUp size={17} strokeWidth={2.5} />}
          </button>
        </div>
      </div>

      {errorMsg && !hasThread && (
        <div className="rounded-2xl bg-red-500/12 border border-red-400/30 px-4 py-2.5 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0 text-red-300" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!hasThread && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {QUICK_STARTERS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                disabled={sending}
                onClick={() => void sendMessage(card.prompt)}
                className={`rounded-2xl bg-white/[0.04] hover:bg-white/[0.075] border border-white/[0.08] hover:border-white/[0.16] p-3.5 text-left transition-all cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-white mb-1">
                  <Icon size={14} className="text-[#38BDF8] shrink-0" />
                  <span>{card.label}</span>
                </div>
                <p className="text-[11px] text-white/50 leading-relaxed">{card.desc}</p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
