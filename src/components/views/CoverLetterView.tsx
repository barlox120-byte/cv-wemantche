import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  Eye,
  FileEdit,
  FileText,
  LayoutTemplate,
  Loader2,
  Minus,
  MoreHorizontal,
  Palette,
  PenTool,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { formatAiActionCostShort, formatAiActionDelta } from '../../utils/aiCreditPricing';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import {
  CoverLetterPresetId,
  CoverLetterTone,
} from '../../types/wemantche';
import {
  COVER_LETTER_PRESETS,
  applyLetterPreset,
  computeLetterMetrics,
  formatLetterCityDate,
  formatLetterPlainText,
  syncSenderFromCv,
} from '../../utils/coverLetterHelpers';
import {
  LETTER_LAYOUT_CONFIGS,
  getLetterLayoutConfig,
  isCorporateLetterhead,
} from '../../data/letterheads';
import { paginateCoverLetter } from '../../utils/coverLetterPagination';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';
import { CoverLetterRenderer } from '../renderers/CoverLetterRenderer';
import { LetterheadThumbnail } from '../renderers/LetterheadChrome';
import { DossierPreviewModal } from '../modals/DossierPreviewModal';
import { exportCoverLetterDocx } from '../../utils/docxExport';
import { exportContainersToPdf, sanitizePdfFilename } from '../../utils/pdfExport';

type LetterWorkbenchTab =
  | 'expediteur'
  | 'destinataire'
  | 'redaction'
  | 'signature'
  | 'entetes'
  | 'style';

type ActiveLetterTab = LetterWorkbenchTab | 'ia';

const A4_BASE_PX = 794;

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40';

const INPUT_CLS =
  'w-full px-2.5 py-2 text-[13px] bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0B56A4] focus:ring-2 focus:ring-[#0B56A4]/12 transition-colors';

const LABEL_CLS = 'block text-[11px] font-medium text-[#64748B] mb-1';

const LETTERHEAD_LAYOUTS = LETTER_LAYOUT_CONFIGS.filter((l) => l.group === 'letterhead');
const CLASSIC_LAYOUTS = LETTER_LAYOUT_CONFIGS.filter((l) => l.group === 'classic');

const LETTER_TONES: { id: CoverLetterTone; label: string }[] = [
  { id: 'moderne', label: 'Moderne & direct' },
  { id: 'formel', label: 'Formel / Direction' },
  { id: 'percutant', label: 'Percutant / Résultats' },
  { id: 'academique', label: 'Stage / Académique' },
];

const ACCENT_PALETTE = [
  { label: 'Cobalt Wemantche', hex: '#0B56A4' },
  { label: 'Bleu Nuit', hex: '#082A73' },
  { label: 'Or Bronze', hex: '#C59B27' },
  { label: 'Vert Émeraude', hex: '#0F766E' },
  { label: 'Rouge Carmin', hex: '#B91C1C' },
  { label: 'Violet Royal', hex: '#6C4CE6' },
  { label: 'Anthracite', hex: '#1E293B' },
  { label: 'Terracotta', hex: '#9A3412' },
];

const WORKBENCH_TABS: {
  id: LetterWorkbenchTab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { id: 'expediteur', label: 'Expéditeur', icon: User },
  { id: 'destinataire', label: 'Destinataire', icon: Building2 },
  { id: 'redaction', label: 'Rédaction', icon: FileEdit },
  { id: 'signature', label: 'Signature', icon: PenTool },
  { id: 'entetes', label: 'En-têtes', icon: LayoutTemplate },
  { id: 'style', label: 'Style', icon: Palette },
];

export function CoverLetterView({ embedded = false }: { embedded?: boolean }) {
  const {
    cvList,
    activeCv,
    coverLetters,
    activeLetter,
    setActiveLetter,
    selectLetter,
    createNewLetter,
    duplicateLetter,
    deleteLetter,
    selectCv,
    ensureCredits,
    spendCredits,
    getAiActionCost,
    canExportTemplate,
    openDashboardTab,
    notify,
  } = useWemantche();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const pdfCaptureRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveLetterTab>('redaction');
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [actionsOpen, setActionsOpen] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);

  // Preview auto-zoom state (mirrors CVStudioView)
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [autoZoom, setAutoZoom] = useState<number>(68);
  const [renderedPageCount, setRenderedPageCount] = useState<number | null>(null);

  // AI Assistant state
  const [aiTargetRole, setAiTargetRole] = useState('');
  const [aiCompany, setAiCompany] = useState('');
  const [aiJobDesc, setAiJobDesc] = useState('');
  const [aiInstructions, setAiInstructions] = useState('');
  const [aiRefineCurrent, setAiRefineCurrent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const [rewriteMenuKey, setRewriteMenuKey] = useState<string | null>(null);
  const [rewritingKey, setRewritingKey] = useState<string | null>(null);

  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const effectiveZoom = manualZoom ?? autoZoom;

  const recalcAutoZoom = useCallback(() => {
    const el = previewScrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const isNarrow = el.clientWidth < 520;
    const horizontalPad = isNarrow ? 28 : 64;
    const widthFit = Math.round(((el.clientWidth - horizontalPad) / A4_BASE_PX) * 100);
    if (isNarrow) {
      setAutoZoom(Math.min(100, Math.max(42, widthFit)));
      return;
    }
    const availableHeight = Math.max(480, el.clientHeight - 56);
    const heightFit = Math.round((availableHeight / 1123) * 100);
    setAutoZoom(Math.min(88, Math.max(48, Math.min(widthFit, heightFit + 6))));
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

  const linkedCv = useMemo(
    () => cvList.find((c) => c.id === activeLetter.linkedCvId) || activeCv,
    [cvList, activeLetter.linkedCvId, activeCv]
  );

  const activeTemplate = useMemo(
    () =>
      CV_TEMPLATES.find((t) => t.id === activeLetter.templateId) || CV_TEMPLATES[0],
    [activeLetter.templateId]
  );

  const linkedCvTemplateName = useMemo(
    () =>
      CV_TEMPLATES.find((t) => t.id === linkedCv.templateId)?.name ||
      CV_TEMPLATES[0].name,
    [linkedCv.templateId]
  );

  const metrics = useMemo(() => computeLetterMetrics(activeLetter), [activeLetter]);
  const layoutConfig = useMemo(
    () => getLetterLayoutConfig(activeLetter.layoutStyle),
    [activeLetter.layoutStyle]
  );
  const isLetterhead = isCorporateLetterhead(activeLetter.layoutStyle);
  const computedPageCount = useMemo(
    () => paginateCoverLetter(activeLetter).length,
    [activeLetter]
  );
  const pageCount = renderedPageCount ?? computedPageCount;
  const extraParagraphs = activeLetter.content.extraParagraphs || [];
  const effectiveCursive =
    activeLetter.content.showCursiveSignature !== undefined
      ? activeLetter.content.showCursiveSignature
      : layoutConfig.defaultCursiveSignature;

  const selectPanelTab = (next: ActiveLetterTab) => {
    setActiveTab(next);
    setMobileView('editor');
  };

  const changeZoom = (delta: number) => {
    const next = Math.min(120, Math.max(40, effectiveZoom + delta));
    setManualZoom(next);
  };

  const scrollToLetterPage = (pageNum: number) => {
    const target = previewScrollRef.current?.querySelector(
      `[data-a4-page="${pageNum}"]`
    );
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSyncFromCv = (cvId?: string) => {
    const targetCv = (cvId ? cvList.find((c) => c.id === cvId) : linkedCv) || activeCv;
    setActiveLetter((prev) => syncSenderFromCv(prev, targetCv));
    notify(`Coordonnées et style synchronisés depuis « ${targetCv.docTitle} ».`, 'success');
  };

  const handleApplyPreset = (presetId: CoverLetterPresetId) => {
    setActiveLetter((prev) => applyLetterPreset(prev, presetId, linkedCv));
    notify('Structure de lettre appliquée avec vos données CV.', 'success');
  };

  const handleGenerateWithAi = async () => {
    const targetRole =
      aiTargetRole.trim() ||
      activeLetter.meta.objectLine.replace(/^Candidature\s+(au\s+poste\s+de\s+)?/i, '').trim() ||
      linkedCv.personal.title;
    const targetCompany = aiCompany.trim() || activeLetter.recipient.company;

    if (!targetRole && !targetCompany && !aiJobDesc.trim() && !aiInstructions.trim()) {
      const msg = 'Précisez au moins le poste, l’entreprise, l’offre ou une consigne.';
      setAiFeedback({ type: 'error', message: msg });
      notify(msg, 'error');
      return;
    }

    const coverLetterCost = getAiActionCost('ai_cover_letter');
    if (!ensureCredits(coverLetterCost, 'Rédaction lettre de motivation IA')) {
      return;
    }

    setAiLoading(true);
    setAiFeedback(null);
    try {
      const res = await fetch(apiUrl('/api/ai/cover-letter'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          cvData: linkedCv,
          targetRole,
          company: targetCompany,
          recipientName: activeLetter.recipient.recipientName,
          tone: activeLetter.tone,
          jobDescription: aiJobDesc,
          instructions: aiInstructions,
          currentLetter: aiRefineCurrent
            ? {
                objectLine: activeLetter.meta.objectLine,
                hook: activeLetter.content.hook,
                valuePitch: activeLetter.content.valuePitch,
                companyFit: activeLetter.content.companyFit,
                closing: activeLetter.content.closing,
              }
            : undefined,
        }),
      });
      const data = await parseApiJson<{
        objectLine?: string;
        salutation?: string;
        hook?: string;
        valuePitch?: string;
        companyFit?: string;
        closing?: string;
      }>(res, 'Impossible de rédiger la lettre par IA');

      spendCredits(coverLetterCost, 'Studio Lettre · Rédaction IA', 'ai_cover_letter');
      setActiveLetter((prev) => ({
        ...prev,
        recipient: {
          ...prev.recipient,
          company: targetCompany || prev.recipient.company,
        },
        meta: {
          ...prev.meta,
          objectLine: data.objectLine?.trim() || prev.meta.objectLine,
        },
        content: {
          ...prev.content,
          salutation: data.salutation?.trim() || prev.content.salutation,
          hook: data.hook?.trim() || prev.content.hook,
          valuePitch: data.valuePitch?.trim() || prev.content.valuePitch,
          companyFit: data.companyFit?.trim() || prev.content.companyFit,
          closing: data.closing?.trim() || prev.content.closing,
        },
      }));
      const okMsg = `Lettre rédigée à partir de votre CV (${formatAiActionDelta(coverLetterCost)}).`;
      setAiFeedback({ type: 'success', message: okMsg });
      notify(okMsg, 'success');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Service IA indisponible pour le moment.';
      setAiFeedback({ type: 'error', message: msg });
      notify(msg, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRewriteParagraph = async (
    key: 'hook' | 'valuePitch' | 'companyFit' | 'closing' | `extra-${number}`,
    sectionLabel: string,
    currentText: string,
    action: 'improve' | 'concise' | 'impactful'
  ) => {
    if (!currentText.trim()) {
      notify('Écrivez d’abord quelques mots dans ce paragraphe.', 'info');
      return;
    }

    const rewriteCost = getAiActionCost('ai_bullet_enhance');
    if (!ensureCredits(rewriteCost, 'Réécriture IA paragraphe lettre')) {
      return;
    }

    setRewritingKey(key);
    setRewriteMenuKey(null);
    try {
      const targetRole =
        aiTargetRole.trim() ||
        activeLetter.meta.objectLine.replace(/^Candidature\s+(au\s+poste\s+de\s+)?/i, '').trim() ||
        linkedCv.personal.title;

      const res = await fetch(apiUrl('/api/ai/cover-letter/rewrite'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          text: currentText,
          sectionLabel,
          action,
          tone: activeLetter.tone,
          targetRole,
          company: activeLetter.recipient.company,
          cvData: linkedCv,
        }),
      });
      const data = await parseApiJson<{ rewritten?: string }>(
        res,
        'Impossible de reformuler ce paragraphe.'
      );
      const rewritten = data.rewritten?.trim();
      if (!rewritten) {
        throw new Error('Aucun texte renvoyé par l’IA.');
      }

      spendCredits(rewriteCost, 'Studio Lettre · Reformulation IA', 'ai_bullet_enhance');
      setActiveLetter((prev) => {
        if (key.startsWith('extra-')) {
          const idx = Number(key.slice(6));
          const next = [...(prev.content.extraParagraphs || [])];
          next[idx] = rewritten;
          return { ...prev, content: { ...prev.content, extraParagraphs: next } };
        }
        return {
          ...prev,
          content: { ...prev.content, [key]: rewritten },
        };
      });
      notify(`Paragraphe reformulé (${formatAiActionDelta(rewriteCost)}).`, 'success');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Erreur lors de la reformulation IA.';
      notify(msg, 'error');
    } finally {
      setRewritingKey(null);
    }
  };

  const renderParagraphAiControl = (
    key: 'hook' | 'valuePitch' | 'companyFit' | 'closing' | `extra-${number}`,
    sectionLabel: string,
    currentText: string
  ) => {
    const isBusy = rewritingKey === key;
    const isOpen = rewriteMenuKey === key;
    return (
      <div className="relative flex items-center gap-1 shrink-0">
        {isOpen && (
          <div className="flex items-center gap-1 bg-white border border-[#E1EAF8] rounded-md p-0.5 shadow-sm">
            {(
              [
                { id: 'improve', label: 'Améliorer' },
                { id: 'concise', label: 'Plus court' },
                { id: 'impactful', label: 'Percutant' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(rewritingKey)}
                onClick={() => handleRewriteParagraph(key, sectionLabel, currentText, opt.id)}
                className="px-1.5 py-0.5 text-[10px] font-semibold text-[#0B56A4] hover:bg-[#E7F0FF] rounded whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          disabled={isBusy || !currentText.trim()}
          onClick={() => setRewriteMenuKey((prev) => (prev === key ? null : key))}
          title="Reformuler ce paragraphe avec l'IA"
          className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md border inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${FOCUS_RING} ${
            isOpen
              ? 'bg-[#0B56A4] text-white border-[#0B56A4]'
              : 'bg-white text-[#0B56A4] border-[#DCE7F5] hover:bg-[#E7F0FF]'
          }`}
        >
          {isBusy ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
          <span>{isBusy ? 'IA…' : 'IA'}</span>
        </button>
      </div>
    );
  };

  const handleCopyPlainText = async () => {
    try {
      await navigator.clipboard.writeText(formatLetterPlainText(activeLetter));
      setCopiedText(true);
      notify('Lettre copiée dans le presse-papiers.', 'success');
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      notify('Copie impossible depuis ce navigateur.', 'error');
    }
  };

  const handleExportTxt = () => {
    const text = formatLetterPlainText(activeLetter);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeLetter.docTitle || 'lettre-motivation')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Lettre exportée au format texte.', 'success');
  };

  const previewSheetWidth = Math.round(A4_BASE_PX * (effectiveZoom / 100));

  return (
    <div
      className={`flex flex-col overflow-hidden bg-[#F4F8FF] ${
        embedded
          ? 'h-[calc(100vh-116px)] lg:h-[calc(100vh-104px)] min-h-[560px]'
          : 'h-[calc(100vh-64px)] border-t border-[#E1EAF8]'
      }`}
    >
      {/* Mobile View Switcher (mirrors CVStudioView) */}
      <div className="no-print lg:hidden flex items-center gap-1.5 px-3 py-2 bg-white border-b border-[#E1EAF8] shrink-0">
        <button
          type="button"
          onClick={() => setMobileView('editor')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${FOCUS_RING} ${
            mobileView === 'editor'
              ? 'bg-[#E7F0FF] border-[#0B56A4]/40 text-[#0B56A4]'
              : 'bg-transparent border-[#E1EAF8] text-[#64748B]'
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
              ? 'bg-[#E7F0FF] border-[#0B56A4]/40 text-[#0B56A4]'
              : 'bg-transparent border-[#E1EAF8] text-[#64748B]'
          }`}
        >
          <Eye size={13} />
          <span>Aperçu A4</span>
        </button>
      </div>

      {/* EDGE-TO-EDGE SPLIT WORKBENCH (LEFT PANEL + RIGHT LIVE A4 DESK) */}
      <div className={`flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[372px_1fr] xl:grid-cols-[396px_1fr] overflow-hidden ${dossierOpen ? 'print:hidden' : ''}`}>
        {/* ──── LEFT PANEL : EDITOR ──── */}
        <aside
          aria-label="Panneau d'édition du Studio Lettre"
          className={`no-print flex flex-col bg-white border-r border-[#E1EAF8] min-h-0 overflow-hidden ${
            mobileView === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* 1. Panel Topbar (Éditeur + Télécharger PDF) */}
          <div className="shrink-0 px-3.5 py-2.5 bg-[#F4F8FF] border-b border-[#E1EAF8] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#050A38] whitespace-nowrap">
              <SlidersHorizontal size={14} className="text-[#0B56A4]" />
              <span>Éditeur</span>
            </span>

            <button
              type="button"
              disabled={downloadingPdf}
              onClick={async () => {
                if (!canExportTemplate(linkedCv.templateId)) {
                  notify(
                    'Débloquez le modèle associé (100 crédits) ou activez un Pass (30j / 90j) pour exporter votre lettre en PDF.',
                    'info'
                  );
                  openDashboardTab('credits');
                  return;
                }
                if (downloadingPdf) return;
                setDownloadingPdf(true);
                try {
                  const filename = sanitizePdfFilename(
                    `Lettre-${activeLetter.docTitle || activeLetter.recipient.company || activeLetter.sender.fullName || 'motivation'}`,
                    'Lettre-Wemantche'
                  );
                  await exportContainersToPdf([pdfCaptureRef.current], { filename });
                  notify(`PDF téléchargé : ${filename}`, 'success');
                } catch (err) {
                  console.error('Cover letter PDF export failed:', err);
                  notify('Impossible de générer le PDF de la lettre pour le moment.', 'error');
                } finally {
                  setDownloadingPdf(false);
                }
              }}
              className={`h-8 px-3 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] disabled:opacity-65 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-xs ${FOCUS_RING}`}
            >
              {downloadingPdf ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Download size={13} />
              )}
              <span>{downloadingPdf ? 'Génération…' : 'Télécharger PDF'}</span>
            </button>
          </div>

          {/* 2. Slim Document Strip (Select + New + Actions Menu) */}
          <div className="shrink-0 px-3 py-2 bg-white border-b border-[#E6EEF5] flex items-center gap-1.5">
            <select
              aria-label="Sélectionner une lettre de motivation"
              value={activeLetter.id}
              onChange={(e) => selectLetter(e.target.value)}
              className={`flex-1 min-w-0 h-8 px-2 text-xs font-semibold text-[#050A38] bg-[#F4F8FF] border border-[#E1EAF8] rounded-lg truncate cursor-pointer ${FOCUS_RING}`}
            >
              {coverLetters.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.docTitle || doc.recipient.company || 'Lettre sans titre'}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => createNewLetter({ cvId: linkedCv.id })}
              title="Nouvelle lettre"
              aria-label="Nouvelle lettre"
              className={`w-8 h-8 rounded-lg bg-[#E7F0FF] hover:bg-[#E1EAF8] text-[#0B56A4] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={14} />
            </button>

            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-label="Plus d'actions sur cette lettre"
                aria-expanded={actionsOpen}
                className={`w-8 h-8 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#64748B] hover:text-[#050A38] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <MoreHorizontal size={15} />
              </button>

              {actionsOpen && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white border border-[#E1EAF8] rounded-xl shadow-lg shadow-[#050A38]/10 p-2 z-40 space-y-1">
                  <div className="px-2 py-1.5 space-y-1 border-b border-[#E6EEF5] mb-1">
                    <label
                      htmlFor="letter-doc-title-input"
                      className="block text-[10px] font-semibold text-[#64748B]"
                    >
                      Nom du fichier lettre
                    </label>
                    <input
                      id="letter-doc-title-input"
                      type="text"
                      value={activeLetter.docTitle}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          docTitle: e.target.value,
                        }))
                      }
                      placeholder="Titre du document"
                      className="w-full h-7 px-2 text-xs text-[#050A38] bg-[#F4F8FF] border border-[#E1EAF8] rounded-md focus:outline-none focus:border-[#0B56A4]"
                    />
                  </div>

                  <div className="px-2 py-1.5 space-y-1.5 border-b border-[#E6EEF5] mb-1">
                    <label
                      htmlFor="letter-linked-cv-select"
                      className="block text-[10px] font-semibold text-[#64748B]"
                    >
                      CV associé
                    </label>
                    <select
                      id="letter-linked-cv-select"
                      value={linkedCv.id}
                      onChange={(e) => {
                        const nextCv = cvList.find((c) => c.id === e.target.value);
                        if (nextCv) {
                          setActiveLetter((prev) => syncSenderFromCv(prev, nextCv));
                          notify(`CV « ${nextCv.docTitle} » associé à la lettre.`, 'info');
                        }
                      }}
                      className="w-full h-7 px-2 text-xs font-medium text-[#050A38] bg-[#F4F8FF] border border-[#E1EAF8] rounded-md truncate cursor-pointer focus:outline-none focus:border-[#0B56A4]"
                    >
                      {cvList.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.docTitle || doc.personal.fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleSyncFromCv(linkedCv.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw size={13} className="text-[#0B56A4]" />
                    <span>Synchroniser depuis le CV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      selectCv(linkedCv.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2 cursor-pointer"
                  >
                    <FileText size={13} className="text-[#64748B]" />
                    <span>Ouvrir le CV associé</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      duplicateLetter(activeLetter.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2 cursor-pointer"
                  >
                    <Copy size={13} className="text-[#64748B]" />
                    <span>Dupliquer cette lettre</span>
                  </button>

                  <div className="border-t border-[#E6EEF5] pt-1 mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        handleCopyPlainText();
                        setActionsOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2 cursor-pointer"
                    >
                      {copiedText ? (
                        <Check size={13} className="text-[#0B56A4]" />
                      ) : (
                        <Copy size={13} className="text-[#0B56A4]" />
                      )}
                      <span>{copiedText ? 'Texte copié' : 'Copier le texte brut'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDossierOpen(true);
                        setActionsOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2 cursor-pointer"
                    >
                      <Eye size={13} className="text-[#0B56A4]" />
                      <span>Dossier complet (CV + Lettre)</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setActionsOpen(false);
                        if (!canExportTemplate(linkedCv.templateId)) {
                          notify(
                            'Débloquez le modèle associé (100 crédits) ou activez un Pass (30j / 90j) pour exporter en Word (.docx).',
                            'info'
                          );
                          openDashboardTab('credits');
                          return;
                        }
                        try {
                          await exportCoverLetterDocx(activeLetter);
                          notify('Lettre exportée au format Word (.docx).', 'success');
                        } catch {
                          notify('Impossible de générer le fichier Word (.docx).', 'error');
                        }
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2 cursor-pointer"
                    >
                      <Download size={13} className="text-[#0B56A4]" />
                      <span>Exporter en Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleExportTxt();
                        setActionsOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#050A38] hover:bg-[#F4F8FF] flex items-center gap-2 cursor-pointer"
                    >
                      <Download size={13} className="text-[#64748B]" />
                      <span>Exporter en texte (.txt)</span>
                    </button>
                    {coverLetters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteLetter(activeLetter.id);
                          setActionsOpen(false);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>Supprimer cette lettre</span>
                      </button>
                    )}
                  </div>

                  <div className="border-t border-[#E6EEF5] pt-1.5 mt-1 px-2 flex items-center justify-between text-[10.5px] text-[#64748B]">
                    <span className="font-mono tabular-nums">
                      {metrics.wordCount} mots · ~{metrics.readingSeconds} s
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#0B56A4]">
                      {metrics.pct}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Signature 3-Column Icon+Label Tab Grid + Full-Width Assistant IA Row */}
          <div
            role="tablist"
            aria-label="Sections de l'éditeur Lettre"
            className="shrink-0 grid grid-cols-3 bg-[#F4F8FF] border-b border-[#E1EAF8]"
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
                      ? 'text-[#0B56A4] border-[#0B56A4] bg-[#E7F0FF]/80'
                      : 'text-[#64748B] border-transparent hover:text-[#050A38] hover:bg-white/60'
                  }`}
                >
                  <Icon size={14} />
                  <span>{t.label}</span>
                </button>
              );
            })}

            {/* Full-width Rédaction par IA bar */}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ia'}
              onClick={() => selectPanelTab('ia')}
              className={`col-span-3 py-2.5 px-3 border-t border-[#E1EAF8] border-b-2 flex items-center justify-center gap-1.5 text-[12px] font-bold cursor-pointer transition-colors ${FOCUS_RING} ${
                activeTab === 'ia'
                  ? 'bg-[#0B56A4] text-white border-b-[#082A73]'
                  : 'bg-[#E7F0FF] hover:bg-[#D8E7FF] text-[#0B56A4] border-b-[#0B56A4]/25'
              }`}
            >
              <Sparkles size={13.5} />
              <span>Rédaction par IA</span>
            </button>
          </div>

          {/* 4. Scrollable Tab Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-white">
            {/* ── TAB 1 : EXPÉDITEUR ── */}
            {activeTab === 'expediteur' && (
              <div className="space-y-3">
                {/* Linked CV Sync Card */}
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#050A38]">
                      <FileText size={13} className="text-[#0B56A4]" />
                      <span>CV associé</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => selectCv(linkedCv.id)}
                      className="text-[11px] font-semibold text-[#0B56A4] hover:underline cursor-pointer"
                    >
                      Ouvrir le CV
                    </button>
                  </div>
                  <select
                    aria-label="Associer un CV à cette lettre"
                    value={linkedCv.id}
                    onChange={(e) => {
                      const nextCv = cvList.find((c) => c.id === e.target.value);
                      if (nextCv) {
                        setActiveLetter((prev) => syncSenderFromCv(prev, nextCv));
                        notify(`CV « ${nextCv.docTitle} » associé à la lettre.`, 'info');
                      }
                    }}
                    className={`${INPUT_CLS} cursor-pointer`}
                  >
                    {cvList.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.docTitle || doc.personal.fullName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSyncFromCv(linkedCv.id)}
                    className={`w-full py-2 px-3 rounded-lg bg-[#E7F0FF] hover:bg-[#E1EAF8] text-[#0B56A4] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <RefreshCw size={12} />
                    <span>Synchroniser depuis le CV</span>
                  </button>
                </div>

                {/* Coordinates Card */}
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#050A38]">
                    <User size={13} className="text-[#0B56A4]" />
                    <span>Coordonnées de l&apos;expéditeur</span>
                  </div>

                  <div>
                    <label htmlFor="lm-sender-name" className={LABEL_CLS}>
                      Nom complet
                    </label>
                    <input
                      id="lm-sender-name"
                      type="text"
                      value={activeLetter.sender.fullName}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          sender: { ...prev.sender, fullName: e.target.value },
                          content: { ...prev.content, signatureName: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label htmlFor="lm-sender-title" className={LABEL_CLS}>
                      Titre professionnel
                    </label>
                    <input
                      id="lm-sender-title"
                      type="text"
                      value={activeLetter.sender.title}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          sender: { ...prev.sender, title: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="lm-sender-email" className={LABEL_CLS}>
                        E-mail
                      </label>
                      <input
                        id="lm-sender-email"
                        type="email"
                        value={activeLetter.sender.email}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            sender: { ...prev.sender, email: e.target.value },
                          }))
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-sender-phone" className={LABEL_CLS}>
                        Téléphone
                      </label>
                      <input
                        id="lm-sender-phone"
                        type="text"
                        value={activeLetter.sender.phone}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            sender: { ...prev.sender, phone: e.target.value },
                          }))
                        }
                        className={`${INPUT_CLS} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="lm-sender-loc" className={LABEL_CLS}>
                        Ville / Pays
                      </label>
                      <input
                        id="lm-sender-loc"
                        type="text"
                        value={activeLetter.sender.location}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            sender: { ...prev.sender, location: e.target.value },
                          }))
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-sender-linkedin" className={LABEL_CLS}>
                        LinkedIn / Portfolio
                      </label>
                      <input
                        id="lm-sender-linkedin"
                        type="text"
                        value={activeLetter.sender.linkedin || ''}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            sender: { ...prev.sender, linkedin: e.target.value },
                          }))
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 2 : DESTINATAIRE & OBJET ── */}
            {activeTab === 'destinataire' && (
              <div className="space-y-3">
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#050A38]">
                    <Building2 size={13} className="text-[#0B56A4]" />
                    <span>Entreprise &amp; destinataire</span>
                  </div>

                  <div>
                    <label htmlFor="lm-rec-company" className={LABEL_CLS}>
                      Entreprise / Organisation
                    </label>
                    <input
                      id="lm-rec-company"
                      type="text"
                      value={activeLetter.recipient.company}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          recipient: { ...prev.recipient, company: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="lm-rec-name" className={LABEL_CLS}>
                        Nom du recruteur
                      </label>
                      <input
                        id="lm-rec-name"
                        type="text"
                        value={activeLetter.recipient.recipientName}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            recipient: {
                              ...prev.recipient,
                              recipientName: e.target.value,
                            },
                          }))
                        }
                        placeholder="Ex. Mme Diallo"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-rec-role" className={LABEL_CLS}>
                        Service / Fonction
                      </label>
                      <input
                        id="lm-rec-role"
                        type="text"
                        value={activeLetter.recipient.recipientRole}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            recipient: {
                              ...prev.recipient,
                              recipientRole: e.target.value,
                            },
                          }))
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lm-rec-address" className={LABEL_CLS}>
                      Ville / Adresse entreprise
                    </label>
                    <input
                      id="lm-rec-address"
                      type="text"
                      value={activeLetter.recipient.companyAddress}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          recipient: {
                            ...prev.recipient,
                            companyAddress: e.target.value,
                          },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="text-xs font-bold text-[#050A38]">
                    Date, référence &amp; objet
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="lm-city-date"
                          className="text-[11px] font-medium text-[#64748B]"
                        >
                          Lieu &amp; date
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveLetter((prev) => ({
                              ...prev,
                              meta: {
                                ...prev.meta,
                                cityDate: formatLetterCityDate(prev.sender.location),
                              },
                            }))
                          }
                          className="text-[10.5px] font-semibold text-[#0B56A4] hover:underline cursor-pointer"
                        >
                          Aujourd&apos;hui
                        </button>
                      </div>
                      <input
                        id="lm-city-date"
                        type="text"
                        value={activeLetter.meta.cityDate}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            meta: { ...prev.meta, cityDate: e.target.value },
                          }))
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-ref-code" className={LABEL_CLS}>
                        Référence (optionnel)
                      </label>
                      <input
                        id="lm-ref-code"
                        type="text"
                        value={activeLetter.meta.referenceCode || ''}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            meta: { ...prev.meta, referenceCode: e.target.value },
                          }))
                        }
                        placeholder="REF-2026-DEV"
                        className={`${INPUT_CLS} font-mono`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lm-object" className={LABEL_CLS}>
                      Objet de la lettre
                    </label>
                    <input
                      id="lm-object"
                      type="text"
                      value={activeLetter.meta.objectLine}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          meta: { ...prev.meta, objectLine: e.target.value },
                        }))
                      }
                      className={`${INPUT_CLS} font-medium`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 3 : RÉDACTION ── */}
            {activeTab === 'redaction' && (
              <div className="space-y-3">
                {/* Compact Completeness Strip */}
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#050A38]">
                      Complétude · {metrics.wordCount} mots
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#0B56A4]">
                      {metrics.pct}% · ~{metrics.readingSeconds} s
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E6EEF5] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0B56A4] rounded-full transition-all duration-200"
                      style={{ width: `${metrics.pct}%` }}
                    />
                  </div>
                </div>

                {/* Prominent AI Drafting Entry Banner */}
                <button
                  type="button"
                  onClick={() => selectPanelTab('ia')}
                  className={`w-full p-3 rounded-xl bg-[#0B56A4] hover:bg-[#082A73] text-white flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors shadow-xs ${FOCUS_RING}`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Sparkles size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">
                        Rédiger ma lettre par IA
                      </div>
                      <div className="text-[11px] text-white/80 truncate mt-0.5">
                        Générée depuis votre CV et l&apos;offre visée
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold bg-white/15 px-2 py-1 rounded-md shrink-0 whitespace-nowrap">
                    Ouvrir
                  </span>
                </button>

                {/* Body Card */}
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#050A38]">
                      <FileEdit size={13} className="text-[#0B56A4]" />
                      <span>Corps de la lettre</span>
                    </span>
                    <span className="text-[10.5px] text-[#64748B]">
                      Cliquez « IA » sur un paragraphe
                    </span>
                  </div>

                  <div>
                    <label htmlFor="lm-salutation" className={LABEL_CLS}>
                      Formule d&apos;appel
                    </label>
                    <input
                      id="lm-salutation"
                      type="text"
                      value={activeLetter.content.salutation}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          content: { ...prev.content, salutation: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label htmlFor="lm-hook" className="text-[11px] font-medium text-[#64748B]">
                        Paragraphe 1 · Accroche
                      </label>
                      {renderParagraphAiControl('hook', 'Paragraphe 1 (Accroche)', activeLetter.content.hook)}
                    </div>
                    <textarea
                      id="lm-hook"
                      rows={3}
                      value={activeLetter.content.hook}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          content: { ...prev.content, hook: e.target.value },
                        }))
                      }
                      className={`${INPUT_CLS} resize-y leading-relaxed`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label htmlFor="lm-pitch" className="text-[11px] font-medium text-[#64748B]">
                        Paragraphe 2 · Valeur ajoutée
                      </label>
                      {renderParagraphAiControl('valuePitch', 'Paragraphe 2 (Expériences et valeur)', activeLetter.content.valuePitch)}
                    </div>
                    <textarea
                      id="lm-pitch"
                      rows={4}
                      value={activeLetter.content.valuePitch}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          content: { ...prev.content, valuePitch: e.target.value },
                        }))
                      }
                      className={`${INPUT_CLS} resize-y leading-relaxed`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label htmlFor="lm-fit" className="text-[11px] font-medium text-[#64748B]">
                        Paragraphe 3 · Adéquation
                      </label>
                      {renderParagraphAiControl('companyFit', 'Paragraphe 3 (Projection et entreprise)', activeLetter.content.companyFit)}
                    </div>
                    <textarea
                      id="lm-fit"
                      rows={3}
                      value={activeLetter.content.companyFit}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          content: { ...prev.content, companyFit: e.target.value },
                        }))
                      }
                      className={`${INPUT_CLS} resize-y leading-relaxed`}
                    />
                  </div>

                  {extraParagraphs.map((para, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-white border border-[#E1EAF8] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`lm-extra-${idx}`}
                          className="text-[11px] font-bold text-[#0B56A4] truncate"
                        >
                          Paragraphe {idx + 4}
                        </label>
                        <div className="flex items-center gap-1 shrink-0">
                          {renderParagraphAiControl(`extra-${idx}`, `Paragraphe supplémentaire ${idx + 1}`, para)}
                          <button
                            type="button"
                            aria-label={`Supprimer paragraphe ${idx + 1}`}
                            onClick={() =>
                              setActiveLetter((prev) => ({
                                ...prev,
                                content: {
                                  ...prev.content,
                                  extraParagraphs: (prev.content.extraParagraphs || []).filter(
                                    (_, i) => i !== idx
                                  ),
                                },
                              }))
                            }
                            className="w-6 h-6 rounded-md bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      <textarea
                        id={`lm-extra-${idx}`}
                        rows={4}
                        value={para}
                        onChange={(e) =>
                          setActiveLetter((prev) => {
                            const next = [...(prev.content.extraParagraphs || [])];
                            next[idx] = e.target.value;
                            return {
                              ...prev,
                              content: { ...prev.content, extraParagraphs: next },
                            };
                          })
                        }
                        placeholder="Développez une réalisation clé (pagination automatique sur plusieurs pages A4)…"
                        className={`${INPUT_CLS} resize-y leading-relaxed`}
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      setActiveLetter((prev) => ({
                        ...prev,
                        content: {
                          ...prev.content,
                          extraParagraphs: [...(prev.content.extraParagraphs || []), ''],
                        },
                      }))
                    }
                    className={`w-full py-2 rounded-lg border border-dashed border-[#0B56A4]/40 bg-white hover:bg-[#E7F0FF] text-[#0B56A4] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <Plus size={13} />
                    <span>Ajouter un paragraphe (multi-pages)</span>
                  </button>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label htmlFor="lm-closing" className="text-[11px] font-medium text-[#64748B]">
                        Formule de politesse
                      </label>
                      {renderParagraphAiControl('closing', 'Formule de politesse et disponibilité', activeLetter.content.closing)}
                    </div>
                    <textarea
                      id="lm-closing"
                      rows={3}
                      value={activeLetter.content.closing}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          content: { ...prev.content, closing: e.target.value },
                        }))
                      }
                      className={`${INPUT_CLS} resize-y leading-relaxed`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 4 : SIGNATURE & EXPORT ── */}
            {activeTab === 'signature' && (
              <div className="space-y-3">
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#050A38]">
                    <PenTool size={13} className="text-[#0B56A4]" />
                    <span>Signature</span>
                  </div>

                  <div>
                    <label htmlFor="lm-signature" className={LABEL_CLS}>
                      Nom affiché sous la formule
                    </label>
                    <input
                      id="lm-signature"
                      type="text"
                      value={activeLetter.content.signatureName}
                      onChange={(e) =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          content: { ...prev.content, signatureName: e.target.value },
                        }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveLetter((prev) => ({
                        ...prev,
                        content: {
                          ...prev.content,
                          showCursiveSignature: !effectiveCursive,
                        },
                      }))
                    }
                    className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${FOCUS_RING} ${
                      effectiveCursive
                        ? 'bg-[#E7F0FF] border-[#0B56A4] text-[#0B56A4]'
                        : 'bg-white border-[#E1EAF8] text-[#64748B] hover:text-[#050A38]'
                    }`}
                  >
                    <span>Signature manuscrite</span>
                    <span className="font-mono text-[11px]">
                      {effectiveCursive ? 'Activée' : 'Désactivée'}
                    </span>
                  </button>
                </div>

                {/* Summary Metrics & Quick Export */}
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-3">
                  <div className="text-xs font-bold text-[#050A38]">
                    Calibrage &amp; export rapide
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white border border-[#E1EAF8] rounded-lg p-2.5 text-center">
                      <div className="text-sm font-mono font-bold tabular-nums text-[#050A38]">
                        {metrics.wordCount}
                      </div>
                      <div className="text-[10px] text-[#64748B]">Mots</div>
                    </div>
                    <div className="bg-white border border-[#E1EAF8] rounded-lg p-2.5 text-center">
                      <div className="text-sm font-mono font-bold tabular-nums text-[#0B56A4]">
                        {pageCount}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {pageCount > 1 ? 'Pages A4' : 'Page A4'}
                      </div>
                    </div>
                    <div className="bg-white border border-[#E1EAF8] rounded-lg p-2.5 text-center">
                      <div className="text-sm font-mono font-bold tabular-nums text-[#050A38]">
                        ~{metrics.readingSeconds}s
                      </div>
                      <div className="text-[10px] text-[#64748B]">Lecture</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyPlainText}
                      className={`h-9 px-3 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      {copiedText ? (
                        <Check size={13} className="text-[#0B56A4]" />
                      ) : (
                        <Copy size={13} className="text-[#0B56A4]" />
                      )}
                      <span>{copiedText ? 'Copié' : 'Copier texte'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTxt}
                      className={`h-9 px-3 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <Download size={13} className="text-[#0B56A4]" />
                      <span>Export .txt</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 5 : EN-TÊTES ── */}
            {activeTab === 'entetes' && (
              <div className="space-y-3">
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#050A38]">
                      <LayoutTemplate size={13} className="text-[#0B56A4]" />
                      <span>Papiers à en-tête officiels</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                      {LETTERHEAD_LAYOUTS.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {LETTERHEAD_LAYOUTS.map((layout) => {
                      const active = activeLetter.layoutStyle === layout.id;
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() =>
                            setActiveLetter((prev) => ({
                              ...prev,
                              layoutStyle: layout.id,
                              accentOverride: undefined,
                            }))
                          }
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${FOCUS_RING} ${
                            active
                              ? 'bg-[#E7F0FF] border-[#0B56A4] ring-1 ring-[#0B56A4]/30'
                              : 'bg-white border-[#E1EAF8] hover:border-[#0B56A4]/40'
                          }`}
                        >
                          <LetterheadThumbnail style={layout.id} />
                          <div className="text-[11px] font-bold text-[#050A38] truncate">
                            {layout.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#050A38]">
                      Mises en page classiques &amp; assorties
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                      {CLASSIC_LAYOUTS.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CLASSIC_LAYOUTS.map((layout) => {
                      const active = activeLetter.layoutStyle === layout.id;
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() =>
                            setActiveLetter((prev) => ({
                              ...prev,
                              layoutStyle: layout.id,
                            }))
                          }
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${FOCUS_RING} ${
                            active
                              ? 'bg-[#E7F0FF] border-[#0B56A4] ring-1 ring-[#0B56A4]/30'
                              : 'bg-white border-[#E1EAF8] hover:border-[#0B56A4]/40'
                          }`}
                        >
                          <LetterheadThumbnail
                            style={layout.id}
                            accentOverride={
                              activeLetter.accentOverride || activeTemplate.vars.accent
                            }
                          />
                          <div className="text-[11px] font-bold text-[#050A38] truncate">
                            {layout.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 6 : STYLE ── */}
            {activeTab === 'style' && (
              <div className="space-y-3">
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#050A38]">
                    <Palette size={13} className="text-[#0B56A4]" />
                    <span>Couleur principale</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_PALETTE.map((swatch) => {
                      const currentHex =
                        activeLetter.accentOverride ||
                        (isLetterhead
                          ? layoutConfig.defaultPrimary
                          : activeTemplate.vars.accent);
                      const selected =
                        currentHex.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.label}
                          onClick={() =>
                            setActiveLetter((prev) => ({
                              ...prev,
                              accentOverride: swatch.hex,
                            }))
                          }
                          aria-label={`Choisir la couleur ${swatch.label}`}
                          className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${FOCUS_RING} ${
                            selected
                              ? 'border-[#050A38] scale-110'
                              : 'border-white shadow-xs'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {isLetterhead && (
                      <button
                        type="button"
                        onClick={() =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            accentOverride: undefined,
                          }))
                        }
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-[#050A38] bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] rounded-lg cursor-pointer transition-colors"
                      >
                        Couleurs d&apos;origine
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setActiveLetter((prev) => ({
                          ...prev,
                          templateId: linkedCv.templateId,
                          accentOverride: linkedCv.accentOverride,
                        }))
                      }
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-[#0B56A4] bg-[#E7F0FF] hover:bg-[#E1EAF8] rounded-lg cursor-pointer transition-colors"
                    >
                      Couleur du CV ({linkedCvTemplateName})
                    </button>
                  </div>
                </div>

                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#050A38]">
                      Assortir à un modèle CV
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                      {CV_TEMPLATES.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {CV_TEMPLATES.map((tpl) => {
                      const active = activeLetter.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setActiveLetter((prev) => ({
                              ...prev,
                              templateId: tpl.id,
                              accentOverride: undefined,
                            }))
                          }
                          className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-colors cursor-pointer ${FOCUS_RING} ${
                            active
                              ? 'bg-[#E7F0FF] border-[#0B56A4]'
                              : 'bg-white border-[#E1EAF8] hover:border-[#0B56A4]/40'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: tpl.color.hex }}
                          />
                          <span className="text-[11.5px] font-semibold text-[#050A38] truncate">
                            {tpl.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 7 : ASSISTANT IA & STRUCTURES ── */}
            {activeTab === 'ia' && (
              <div className="space-y-3">
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#050A38] truncate">
                      <Sparkles size={13} className="text-[#0B56A4] shrink-0" />
                      <span className="truncate">
                        Rédaction IA · {linkedCv.docTitle}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="lm-ai-role" className={LABEL_CLS}>
                        Poste ciblé
                      </label>
                      <input
                        id="lm-ai-role"
                        type="text"
                        value={aiTargetRole}
                        onChange={(e) => setAiTargetRole(e.target.value)}
                        placeholder={linkedCv.personal.title || 'Chef de projet'}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-ai-company" className={LABEL_CLS}>
                        Entreprise visée
                      </label>
                      <input
                        id="lm-ai-company"
                        type="text"
                        value={aiCompany}
                        onChange={(e) => setAiCompany(e.target.value)}
                        placeholder={activeLetter.recipient.company || 'AfriTech'}
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>

                  <div>
                    <div className={LABEL_CLS}>Ton de la lettre</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {LETTER_TONES.map((t) => {
                        const active = activeLetter.tone === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() =>
                              setActiveLetter((prev) => ({ ...prev, tone: t.id }))
                            }
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${FOCUS_RING} ${
                              active
                                ? 'bg-[#0B56A4] text-white'
                                : 'bg-white text-[#64748B] hover:text-[#050A38] border border-[#E1EAF8]'
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lm-ai-job" className={LABEL_CLS}>
                      Offre d&apos;emploi ou contexte (optionnel)
                    </label>
                    <textarea
                      id="lm-ai-job"
                      rows={3}
                      value={aiJobDesc}
                      onChange={(e) => setAiJobDesc(e.target.value)}
                      placeholder="Collez ici les missions clés de l'offre pour adapter vos arguments…"
                      className={`${INPUT_CLS} resize-y leading-relaxed`}
                    />
                  </div>

                  <div>
                    <label htmlFor="lm-ai-instructions" className={LABEL_CLS}>
                      Consignes personnalisées (optionnel)
                    </label>
                    <input
                      id="lm-ai-instructions"
                      type="text"
                      value={aiInstructions}
                      onChange={(e) => setAiInstructions(e.target.value)}
                      placeholder="Ex. Insister sur mon anglais courant et ma disponibilité immédiate"
                      className={INPUT_CLS}
                    />
                  </div>

                  <label className="flex items-center gap-2 text-[11.5px] text-[#334155] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={aiRefineCurrent}
                      onChange={(e) => setAiRefineCurrent(e.target.checked)}
                      className="rounded border-[#CBD5E1] text-[#0B56A4] focus:ring-[#0B56A4]"
                    />
                    <span>Améliorer mon brouillon actuel au lieu de repartir de zéro</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleGenerateWithAi}
                    disabled={aiLoading}
                    className={`w-full h-9 px-4 bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
                  >
                    {aiLoading ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    <span>
                      {aiLoading
                        ? 'Rédaction en cours…'
                        : `Rédiger ma lettre avec l’IA · ${formatAiActionCostShort(getAiActionCost('ai_cover_letter'))}`}
                    </span>
                  </button>

                  {aiFeedback && (
                    <div
                      className={`p-2.5 rounded-lg border text-[11.5px] leading-snug ${
                        aiFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-700'
                      }`}
                    >
                      <div>{aiFeedback.message}</div>
                      {aiFeedback.type === 'success' && (
                        <button
                          type="button"
                          onClick={() => selectPanelTab('redaction')}
                          className="mt-1.5 font-semibold text-emerald-900 underline cursor-pointer"
                        >
                          Voir et modifier les paragraphes
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Instant Presets */}
                <div className="bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl p-3 space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-[#050A38]">
                      Structures types instantanées
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                      Remplit les 4 paragraphes avec vos expériences du CV actif.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {COVER_LETTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className={`w-full p-2.5 rounded-lg bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] hover:border-[#0B56A4]/50 text-left transition-colors cursor-pointer ${FOCUS_RING}`}
                      >
                        <div className="text-xs font-bold text-[#050A38]">
                          {preset.label}
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                          {preset.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* ──── RIGHT PANEL : FULL-HEIGHT A4 DRAFTING CANVAS ──── */}
        <section
          aria-label="Aperçu A4 de la lettre de motivation"
          className={`bg-[#E6EEF8] min-h-0 flex flex-col overflow-hidden ${
            mobileView === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Non-overlapping Single-Row Studio Preview Toolbar */}
          <div className="no-print shrink-0 h-11 px-3.5 sm:px-5 bg-white border-b border-[#E1EAF8] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 text-xs text-[#64748B]">
              <span className="font-semibold text-[#050A38] truncate">
                {layoutConfig.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums whitespace-nowrap">
                {metrics.wordCount} mots
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums whitespace-nowrap">
                A4 · {pageCount} {pageCount > 1 ? 'pages' : 'page'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Contrôle du zoom A4">
              {pageCount > 1 && (
                <>
                  <div className="hidden sm:flex items-center gap-1" role="group" aria-label="Aller à la page">
                    {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => scrollToLetterPage(p)}
                        title={`Aller à la page ${p}`}
                        className="w-6 h-6 text-[11px] font-mono tabular-nums rounded-md bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <span className="hidden sm:inline text-[#E1EAF8]" aria-hidden="true">
                    |
                  </span>
                </>
              )}

              <button
                type="button"
                onClick={() => changeZoom(-10)}
                aria-label="Réduire le zoom"
                className="w-7 h-7 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Minus size={12} />
              </button>
              <button
                type="button"
                onClick={() => setManualZoom(null)}
                title="Ajuster automatiquement à la fenêtre"
                className="min-w-[44px] h-7 px-1.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[11px] font-mono font-semibold tabular-nums text-[#050A38] cursor-pointer transition-colors"
              >
                {effectiveZoom}%
              </button>
              <button
                type="button"
                onClick={() => changeZoom(10)}
                aria-label="Agrandir le zoom"
                className="w-7 h-7 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>

          {/* Scrollable Centered Sheet Stage */}
          <div
            ref={previewScrollRef}
            className="flex-1 min-h-0 overflow-auto px-4 sm:px-8 py-6 sm:py-8 flex justify-center items-start"
          >
            <div
              ref={pdfCaptureRef}
              className="print-reset-transform shrink-0"
              style={{ width: `${previewSheetWidth}px` }}
            >
              <CoverLetterRenderer
                letter={activeLetter}
                onPageCountChange={setRenderedPageCount}
              />
            </div>
          </div>
        </section>
      </div>

      {dossierOpen && (
        <DossierPreviewModal
          cv={linkedCv}
          letter={activeLetter}
          canExport={canExportTemplate(linkedCv.templateId)}
          onRequireUpgrade={() => {
            notify(
              'Débloquez le modèle associé (100 crédits) ou activez un Pass (30j / 90j) pour exporter le dossier complet en PDF.',
              'info'
            );
            openDashboardTab('credits');
          }}
          onClose={() => setDossierOpen(false)}
        />
      )}
    </div>
  );
}
