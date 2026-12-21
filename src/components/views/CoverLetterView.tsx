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
  Minus,
  MoreHorizontal,
  Palette,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CREDIT_COSTS } from '../../data/defaultData';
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
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';

const INPUT_CLS =
  'w-full px-2.5 py-2 text-[13px] bg-white border border-[#DCE7F0] rounded-lg text-[#0B1F33] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0057B8] focus:ring-2 focus:ring-[#0057B8]/12 transition-colors';

const LABEL_CLS = 'block text-[11px] font-medium text-[#5B7083] mb-1';

const LETTERHEAD_LAYOUTS = LETTER_LAYOUT_CONFIGS.filter((l) => l.group === 'letterhead');
const CLASSIC_LAYOUTS = LETTER_LAYOUT_CONFIGS.filter((l) => l.group === 'classic');

const LETTER_TONES: { id: CoverLetterTone; label: string }[] = [
  { id: 'moderne', label: 'Moderne & direct' },
  { id: 'formel', label: 'Formel / Direction' },
  { id: 'percutant', label: 'Percutant / Résultats' },
  { id: 'academique', label: 'Stage / Académique' },
];

const ACCENT_PALETTE = [
  { label: 'Cobalt Wemantche', hex: '#0057B8' },
  { label: 'Bleu Nuit', hex: '#063B73' },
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
    notify,
  } = useWemantche();

  const [activeTab, setActiveTab] = useState<ActiveLetterTab>('redaction');
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [actionsOpen, setActionsOpen] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  // Preview auto-zoom state (mirrors CVStudioView)
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [autoZoom, setAutoZoom] = useState<number>(68);
  const [renderedPageCount, setRenderedPageCount] = useState<number | null>(null);

  // AI Assistant state
  const [aiTargetRole, setAiTargetRole] = useState('');
  const [aiCompany, setAiCompany] = useState('');
  const [aiJobDesc, setAiJobDesc] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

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

    if (!targetRole && !targetCompany && !aiJobDesc.trim()) {
      notify('Précisez au moins le poste, l’entreprise ou collez l’offre.', 'error');
      return;
    }

    if (!ensureCredits(CREDIT_COSTS.ai_cover_letter, 'Rédaction lettre de motivation IA')) {
      return;
    }

    setAiLoading(true);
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

      spendCredits(CREDIT_COSTS.ai_cover_letter, 'Studio Lettre · Rédaction IA');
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
      notify('Lettre rédigée à partir de votre CV (-5 cr.).', 'success');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Service IA indisponible : utilisez une structure type ci-dessous.';
      notify(msg, 'error');
    } finally {
      setAiLoading(false);
    }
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
      className={`flex flex-col overflow-hidden bg-[#F4F8FC] ${
        embedded
          ? 'h-[calc(100vh-56px)]'
          : 'h-[calc(100vh-64px)] border-t border-[#DCE7F0]'
      }`}
    >
      {/* Mobile View Switcher (mirrors CVStudioView) */}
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
          aria-label="Panneau d'édition du Studio Lettre"
          className={`no-print flex flex-col bg-white border-r border-[#DCE7F0] min-h-0 overflow-hidden ${
            mobileView === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* 1. Panel Topbar (Éditeur + Télécharger PDF) */}
          <div className="shrink-0 px-3.5 py-2.5 bg-[#F4F8FC] border-b border-[#DCE7F0] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#0B1F33] whitespace-nowrap">
              <SlidersHorizontal size={14} className="text-[#0057B8]" />
              <span>Éditeur</span>
            </span>

            <button
              type="button"
              onClick={() => window.print()}
              className={`h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-xs ${FOCUS_RING}`}
            >
              <Printer size={13} />
              <span>Télécharger PDF</span>
            </button>
          </div>

          {/* 2. Slim Document Strip (Select + New + Actions Menu) */}
          <div className="shrink-0 px-3 py-2 bg-white border-b border-[#E6EEF5] flex items-center gap-1.5">
            <select
              aria-label="Sélectionner une lettre de motivation"
              value={activeLetter.id}
              onChange={(e) => selectLetter(e.target.value)}
              className={`flex-1 min-w-0 h-8 px-2 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg truncate cursor-pointer ${FOCUS_RING}`}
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
              className={`w-8 h-8 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={14} />
            </button>

            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setActionsOpen((v) => !v)}
                aria-label="Plus d'actions sur cette lettre"
                aria-expanded={actionsOpen}
                className={`w-8 h-8 rounded-lg bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#5B7083] hover:text-[#0B1F33] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <MoreHorizontal size={15} />
              </button>

              {actionsOpen && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white border border-[#DCE7F0] rounded-xl shadow-lg shadow-[#0B1F33]/10 p-2 z-40 space-y-1">
                  <div className="px-2 py-1.5 space-y-1 border-b border-[#E6EEF5] mb-1">
                    <label
                      htmlFor="letter-doc-title-input"
                      className="block text-[10px] font-semibold text-[#5B7083]"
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
                      className="w-full h-7 px-2 text-xs text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-md focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  <div className="px-2 py-1.5 space-y-1.5 border-b border-[#E6EEF5] mb-1">
                    <label
                      htmlFor="letter-linked-cv-select"
                      className="block text-[10px] font-semibold text-[#5B7083]"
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
                      className="w-full h-7 px-2 text-xs font-medium text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-md truncate cursor-pointer focus:outline-none focus:border-[#0057B8]"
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
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw size={13} className="text-[#0057B8]" />
                    <span>Synchroniser depuis le CV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      selectCv(linkedCv.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                  >
                    <FileText size={13} className="text-[#5B7083]" />
                    <span>Ouvrir le CV associé</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      duplicateLetter(activeLetter.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                  >
                    <Copy size={13} className="text-[#5B7083]" />
                    <span>Dupliquer cette lettre</span>
                  </button>

                  <div className="border-t border-[#E6EEF5] pt-1 mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        handleCopyPlainText();
                        setActionsOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                    >
                      {copiedText ? (
                        <Check size={13} className="text-emerald-600" />
                      ) : (
                        <Copy size={13} className="text-[#0057B8]" />
                      )}
                      <span>{copiedText ? 'Texte copié' : 'Copier le texte brut'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleExportTxt();
                        setActionsOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[#0B1F33] hover:bg-[#F4F8FC] flex items-center gap-2 cursor-pointer"
                    >
                      <Download size={13} className="text-[#5B7083]" />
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

                  <div className="border-t border-[#E6EEF5] pt-1.5 mt-1 px-2 flex items-center justify-between text-[10.5px] text-[#5B7083]">
                    <span className="font-mono tabular-nums">
                      {metrics.wordCount} mots · ~{metrics.readingSeconds} s
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#0057B8]">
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

            {/* Full-width Assistant IA bar — mirrors CVStudioView Studio IA */}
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
              <span>Assistant IA · Rédaction &amp; Structures</span>
            </button>
          </div>

          {/* 4. Scrollable Tab Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-white">
            {/* ── TAB 1 : EXPÉDITEUR ── */}
            {activeTab === 'expediteur' && (
              <div className="space-y-3">
                {/* Linked CV Sync Card */}
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                      <FileText size={13} className="text-[#0057B8]" />
                      <span>CV associé</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => selectCv(linkedCv.id)}
                      className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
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
                    className={`w-full py-2 px-3 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <RefreshCw size={12} />
                    <span>Synchroniser depuis le CV</span>
                  </button>
                </div>

                {/* Coordinates Card */}
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                    <User size={13} className="text-[#0057B8]" />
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
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                    <Building2 size={13} className="text-[#0057B8]" />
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

                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="text-xs font-bold text-[#0B1F33]">
                    Date, référence &amp; objet
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="lm-city-date"
                          className="text-[11px] font-medium text-[#5B7083]"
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
                          className="text-[10.5px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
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
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#0B1F33]">
                      Complétude · {metrics.wordCount} mots
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#0057B8]">
                      {metrics.pct}% · ~{metrics.readingSeconds} s
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E6EEF5] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0057B8] rounded-full transition-all duration-200"
                      style={{ width: `${metrics.pct}%` }}
                    />
                  </div>
                </div>

                {/* Body Card */}
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                      <FileEdit size={13} className="text-[#0057B8]" />
                      <span>Corps de la lettre</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => selectPanelTab('ia')}
                      className="px-2 py-0.5 text-[11px] font-semibold text-[#0057B8] bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Sparkles size={10} />
                      <span>Rédiger IA</span>
                    </button>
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
                    <label htmlFor="lm-hook" className={LABEL_CLS}>
                      Paragraphe 1 · Accroche &amp; contexte (Vous)
                    </label>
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
                    <label htmlFor="lm-pitch" className={LABEL_CLS}>
                      Paragraphe 2 · Expériences &amp; valeur ajoutée (Moi)
                    </label>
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
                    <label htmlFor="lm-fit" className={LABEL_CLS}>
                      Paragraphe 3 · Projection &amp; collaboration (Nous)
                    </label>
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
                      className="p-2.5 rounded-lg bg-white border border-[#DCE7F0] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`lm-extra-${idx}`}
                          className="text-[11px] font-bold text-[#0057B8]"
                        >
                          Paragraphe supplémentaire {idx + 1}
                        </label>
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
                    className={`w-full py-2 rounded-lg border border-dashed border-[#0057B8]/40 bg-white hover:bg-[#EAF2F8] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <Plus size={13} />
                    <span>Ajouter un paragraphe (multi-pages)</span>
                  </button>

                  <div>
                    <label htmlFor="lm-closing" className={LABEL_CLS}>
                      Formule de politesse &amp; disponibilité
                    </label>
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
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                    <PenTool size={13} className="text-[#0057B8]" />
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
                        ? 'bg-[#EAF2F8] border-[#0057B8] text-[#0057B8]'
                        : 'bg-white border-[#DCE7F0] text-[#5B7083] hover:text-[#0B1F33]'
                    }`}
                  >
                    <span>Signature manuscrite</span>
                    <span className="font-mono text-[11px]">
                      {effectiveCursive ? 'Activée' : 'Désactivée'}
                    </span>
                  </button>
                </div>

                {/* Summary Metrics & Quick Export */}
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-3">
                  <div className="text-xs font-bold text-[#0B1F33]">
                    Calibrage &amp; export rapide
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white border border-[#DCE7F0] rounded-lg p-2.5 text-center">
                      <div className="text-sm font-mono font-bold tabular-nums text-[#0B1F33]">
                        {metrics.wordCount}
                      </div>
                      <div className="text-[10px] text-[#5B7083]">Mots</div>
                    </div>
                    <div className="bg-white border border-[#DCE7F0] rounded-lg p-2.5 text-center">
                      <div className="text-sm font-mono font-bold tabular-nums text-[#0057B8]">
                        {pageCount}
                      </div>
                      <div className="text-[10px] text-[#5B7083]">
                        {pageCount > 1 ? 'Pages A4' : 'Page A4'}
                      </div>
                    </div>
                    <div className="bg-white border border-[#DCE7F0] rounded-lg p-2.5 text-center">
                      <div className="text-sm font-mono font-bold tabular-nums text-[#0B1F33]">
                        ~{metrics.readingSeconds}s
                      </div>
                      <div className="text-[10px] text-[#5B7083]">Lecture</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyPlainText}
                      className={`h-9 px-3 rounded-lg bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#0B1F33] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      {copiedText ? (
                        <Check size={13} className="text-emerald-600" />
                      ) : (
                        <Copy size={13} className="text-[#0057B8]" />
                      )}
                      <span>{copiedText ? 'Copié' : 'Copier texte'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTxt}
                      className={`h-9 px-3 rounded-lg bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#0B1F33] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <Download size={13} className="text-[#0057B8]" />
                      <span>Export .txt</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 5 : EN-TÊTES ── */}
            {activeTab === 'entetes' && (
              <div className="space-y-3">
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                      <LayoutTemplate size={13} className="text-[#0057B8]" />
                      <span>Papiers à en-tête officiels</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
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
                              ? 'bg-[#EAF2F8] border-[#0057B8] ring-1 ring-[#0057B8]/30'
                              : 'bg-white border-[#DCE7F0] hover:border-[#0057B8]/40'
                          }`}
                        >
                          <LetterheadThumbnail style={layout.id} />
                          <div className="text-[11px] font-bold text-[#0B1F33] truncate">
                            {layout.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B1F33]">
                      Mises en page classiques &amp; assorties
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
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
                              ? 'bg-[#EAF2F8] border-[#0057B8] ring-1 ring-[#0057B8]/30'
                              : 'bg-white border-[#DCE7F0] hover:border-[#0057B8]/40'
                          }`}
                        >
                          <LetterheadThumbnail
                            style={layout.id}
                            accentOverride={
                              activeLetter.accentOverride || activeTemplate.vars.accent
                            }
                          />
                          <div className="text-[11px] font-bold text-[#0B1F33] truncate">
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
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
                    <Palette size={13} className="text-[#0057B8]" />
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
                              ? 'border-[#0B1F33] scale-110'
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
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-[#0B1F33] bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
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
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
                    >
                      Couleur du CV ({linkedCvTemplateName})
                    </button>
                  </div>
                </div>

                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B1F33]">
                      Assortir à un modèle CV
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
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
                              ? 'bg-[#EAF2F8] border-[#0057B8]'
                              : 'bg-white border-[#DCE7F0] hover:border-[#0057B8]/40'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: tpl.color.hex }}
                          />
                          <span className="text-[11.5px] font-semibold text-[#0B1F33] truncate">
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
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33] truncate">
                      <Sparkles size={13} className="text-[#0057B8] shrink-0" />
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
                                ? 'bg-[#0057B8] text-white'
                                : 'bg-white text-[#5B7083] hover:text-[#0B1F33] border border-[#DCE7F0]'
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
                      rows={4}
                      value={aiJobDesc}
                      onChange={(e) => setAiJobDesc(e.target.value)}
                      placeholder="Collez ici les missions clés de l'offre pour adapter automatiquement vos arguments…"
                      className={`${INPUT_CLS} resize-y leading-relaxed`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateWithAi}
                    disabled={aiLoading}
                    className={`w-full h-9 px-4 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
                  >
                    {aiLoading ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    <span>
                      {aiLoading
                        ? 'Rédaction en cours…'
                        : 'Rédiger ma lettre avec l’IA'}
                    </span>
                  </button>
                </div>

                {/* Instant Presets */}
                <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-[#0B1F33]">
                      Structures types instantanées
                    </div>
                    <p className="text-[11px] text-[#5B7083] mt-0.5 leading-relaxed">
                      Remplit les 4 paragraphes avec vos expériences du CV actif.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {COVER_LETTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className={`w-full p-2.5 rounded-lg bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] hover:border-[#0057B8]/50 text-left transition-colors cursor-pointer ${FOCUS_RING}`}
                      >
                        <div className="text-xs font-bold text-[#0B1F33]">
                          {preset.label}
                        </div>
                        <p className="text-[11px] text-[#5B7083] mt-0.5 leading-relaxed">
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
          className={`relative bg-[#D5E2EE] min-h-0 flex flex-col overflow-hidden ${
            mobileView === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Floating Top-Right Translucent Zoom Bar (mirrors CVStudioView) */}
          <div
            className="no-print absolute top-3 right-3.5 z-20 flex items-center gap-1.5 bg-[#0B1F33]/82 backdrop-blur-md text-white rounded-lg px-2 py-1 shadow-md"
            role="group"
            aria-label="Contrôle du zoom A4"
          >
            {pageCount > 1 && (
              <>
                <div className="flex items-center gap-0.5" role="group" aria-label="Aller à la page">
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => scrollToLetterPage(p)}
                      title={`Aller à la page ${p}`}
                      className="w-5 h-5 text-[10px] font-mono tabular-nums rounded bg-white/12 hover:bg-white/24 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <span className="text-white/30 text-[10px]" aria-hidden="true">
                  |
                </span>
              </>
            )}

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
              A4{pageCount > 1 ? ` · ${pageCount}p` : ''}
            </span>
          </div>

          {/* Scrollable Centered Sheet Stage */}
          <div
            ref={previewScrollRef}
            className="flex-1 min-h-0 overflow-auto px-3 sm:px-6 pt-14 pb-10 flex justify-center items-start"
          >
            <div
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
    </div>
  );
}
