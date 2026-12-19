import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileEdit,
  FileText,
  Palette,
  Plus,
  Printer,
  RefreshCw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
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
import { apiUrl, parseApiJson } from '../../utils/api';
import { CoverLetterRenderer } from '../renderers/CoverLetterRenderer';
import { LetterheadThumbnail } from '../renderers/LetterheadChrome';

type LetterToolTab = 'editor' | 'style' | 'assistant';

const LETTERHEAD_LAYOUTS = LETTER_LAYOUT_CONFIGS.filter((l) => l.group === 'letterhead');
const CLASSIC_LAYOUTS = LETTER_LAYOUT_CONFIGS.filter((l) => l.group === 'classic');

const LETTER_TONES: { id: CoverLetterTone; label: string }[] = [
  { id: 'moderne', label: 'Moderne & direct' },
  { id: 'formel', label: 'Formel / Direction' },
  { id: 'percutant', label: 'Percutant / Résultats' },
  { id: 'academique', label: 'Stage / Académique' },
];

const ACCENT_PALETTE = [
  '#0057B8',
  '#063B73',
  '#C59B27',
  '#0F766E',
  '#B91C1C',
  '#6C4CE6',
  '#1E293B',
  '#9A3412',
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
    notify,
  } = useWemantche();

  const [toolTab, setToolTab] = useState<LetterToolTab>('editor');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [previewZoom, setPreviewZoom] = useState<0.75 | 0.9 | 1>(0.9);
  const [copiedText, setCopiedText] = useState(false);

  // AI Assistant state
  const [aiTargetRole, setAiTargetRole] = useState('');
  const [aiCompany, setAiCompany] = useState('');
  const [aiJobDesc, setAiJobDesc] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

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
  const pageCount = useMemo(() => paginateCoverLetter(activeLetter).length, [activeLetter]);
  const extraParagraphs = activeLetter.content.extraParagraphs || [];
  const effectiveCursive =
    activeLetter.content.showCursiveSignature !== undefined
      ? activeLetter.content.showCursiveSignature
      : layoutConfig.defaultCursiveSignature;

  const scrollToLetterPage = (pageNum: number) => {
    const target = document.querySelector(
      `[aria-label="Aperçu A4 de la lettre de motivation"] [data-a4-page="${pageNum}"]`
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

    setAiLoading(true);
    try {
      const res = await fetch(apiUrl('/api/ai/cover-letter'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      notify('Lettre rédigée à partir de votre CV.', 'success');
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

  const navTools: {
    id: LetterToolTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    meta?: string;
  }[] = [
    {
      id: 'editor',
      label: 'Contenu',
      icon: FileEdit,
      meta: `${metrics.wordCount}`,
    },
    {
      id: 'style',
      label: 'En-têtes & style',
      icon: Palette,
      meta: `${LETTER_LAYOUT_CONFIGS.length}`,
    },
    {
      id: 'assistant',
      label: 'Assistant IA',
      icon: Wand2,
    },
  ];

  return (
    <div
      className={
        embedded
          ? 'space-y-4'
          : 'max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 space-y-4'
      }
    >
      {/* TOP WORKSPACE TOOLBAR */}
      <div className="no-print bg-white border border-[#DCE7F0] rounded-2xl px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-xs font-semibold text-[#5B7083] whitespace-nowrap">
            Lettre A4
          </span>
          <span className="text-[#DCE7F0]" aria-hidden="true">
            /
          </span>

          <select
            aria-label="Sélectionner une lettre de motivation"
            value={activeLetter.id}
            onChange={(e) => selectLetter(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg max-w-[165px] truncate cursor-pointer focus:outline-none focus:border-[#0057B8]"
          >
            {coverLetters.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.docTitle || doc.recipient.company}
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Titre de la lettre"
            value={activeLetter.docTitle}
            onChange={(e) =>
              setActiveLetter((prev) => ({ ...prev, docTitle: e.target.value }))
            }
            placeholder="Titre du document"
            className="px-2.5 py-1.5 text-xs font-medium text-[#0B1F33] bg-white border border-[#DCE7F0] rounded-lg w-40 xl:w-48 focus:outline-none focus:border-[#0057B8]"
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => createNewLetter({ cvId: linkedCv.id })}
              className="px-2.5 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus size={13} />
              <span>Nouvelle</span>
            </button>
            <button
              type="button"
              onClick={() => duplicateLetter(activeLetter.id)}
              title="Dupliquer cette lettre"
              className="px-2.5 py-1.5 text-xs font-medium text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Copy size={12} />
              <span className="hidden sm:inline">Dupliquer</span>
            </button>
            {coverLetters.length > 1 && (
              <button
                type="button"
                onClick={() => deleteLetter(activeLetter.id)}
                title="Supprimer cette lettre"
                aria-label="Supprimer cette lettre"
                className="p-1.5 text-[#5B7083] hover:text-red-600 bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#5B7083] pr-1">
            <span className="font-mono tabular-nums font-bold text-[#0B1F33]">
              {metrics.wordCount} mots
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-[#0057B8]">
              {pageCount} {pageCount > 1 ? 'pages A4' : 'page A4'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyPlainText}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {copiedText ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} className="text-[#0057B8]" />}
            <span>{copiedText ? 'Copié' : 'Copier texte'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportTxt}
            title="Exporter en fichier texte (.txt)"
            aria-label="Exporter en fichier texte"
            className="p-2 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
          >
            <Download size={14} />
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Printer size={14} />
            <span>Exporter PDF A4</span>
          </button>
        </div>
      </div>

      {/* MOBILE PANE SWITCHER */}
      <div className="no-print lg:hidden flex p-1 bg-[#EAF2F8] rounded-xl border border-[#DCE7F0]">
        <button
          type="button"
          onClick={() => setMobilePane('edit')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mobilePane === 'edit' ? 'bg-white text-[#0057B8] shadow-xs' : 'text-[#5B7083]'
          }`}
        >
          Rédaction &amp; Outils
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mobilePane === 'preview' ? 'bg-white text-[#0057B8] shadow-xs' : 'text-[#5B7083]'
          }`}
        >
          Aperçu A4 en direct
        </button>
      </div>

      {/* 3-COLUMN WORKSPACE */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* COLUMN 1: LEFT SIDEBAR */}
        <aside
          aria-label="Outils de la lettre de motivation"
          className={`no-print w-full ${
            embedded ? 'lg:w-48 xl:w-52' : 'lg:w-60 xl:w-64'
          } shrink-0 bg-white border border-[#DCE7F0] rounded-2xl p-3 space-y-5 ${
            mobilePane === 'preview' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#5B7083]">
              Outils Lettre
            </div>
            {navTools.map((item) => {
              const Icon = item.icon;
              const isActive = toolTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setToolTab(item.id);
                    setMobilePane('edit');
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#EAF2F8] text-[#0057B8]'
                      : 'text-[#5B7083] hover:text-[#0B1F33] hover:bg-[#F4F8FC]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon size={15} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.meta && (
                    <span className="font-mono text-[11px] tabular-nums shrink-0 opacity-80">
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Linked CV Quick Sync */}
          <div className="pt-4 border-t border-[#DCE7F0] space-y-2.5">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[#5B7083]">
              CV associé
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
              className="w-full px-2.5 py-2 text-xs font-medium text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl truncate cursor-pointer focus:outline-none focus:border-[#0057B8]"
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
              className="w-full py-2 px-3 rounded-xl bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw size={13} />
              <span>Synchroniser depuis le CV</span>
            </button>
            <button
              type="button"
              onClick={() => selectCv(linkedCv.id)}
              className="w-full py-2 px-3 rounded-xl bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#0B1F33] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileText size={13} />
              <span>Ouvrir le CV associé</span>
            </button>
          </div>

          {/* Readability & Calibration Box */}
          <div className="pt-4 border-t border-[#DCE7F0] space-y-2 text-xs px-1">
            <div className="flex items-center justify-between text-[#5B7083]">
              <span>Complétude</span>
              <span className="font-mono font-bold tabular-nums text-[#0B1F33]">
                {metrics.pct}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#EAF2F8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0057B8] rounded-full transition-all duration-200"
                style={{ width: `${metrics.pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#5B7083] pt-1">
              <span>Lecture estimée</span>
              <span className="font-mono tabular-nums">~{metrics.readingSeconds} s</span>
            </div>
          </div>
        </aside>

        {/* COLUMN 2: CENTER EDITOR / STYLE / ASSISTANT */}
        <section
          aria-label="Éditeur de la lettre de motivation"
          className={`no-print flex-1 min-w-0 w-full bg-white border border-[#DCE7F0] rounded-2xl overflow-hidden ${
            mobilePane === 'preview' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="px-5 py-3.5 border-b border-[#DCE7F0] bg-[#F4F8FC]">
            <h2 className="text-sm font-bold text-[#0B1F33]">
              {toolTab === 'editor' && 'Contenu structuré de la lettre'}
              {toolTab === 'style' && 'Architecture A4 & harmonisation avec le CV'}
              {toolTab === 'assistant' && 'Assistant rédaction IA & structures types'}
            </h2>
            <p className="text-xs text-[#5B7083]">
              {toolTab === 'editor' &&
                'Renseignez expéditeur, destinataire, objet et paragraphes : la feuille A4 se met à jour en direct.'}
              {toolTab === 'style' &&
                'Choisissez la mise en page A4 et harmonisez la police et la couleur avec votre modèle de CV.'}
              {toolTab === 'assistant' &&
                'Rédigez une lettre personnalisée depuis votre CV et l’offre ou appliquez une structure éprouvée.'}
            </p>
          </div>

          <div className="p-5 sm:p-6 lg:max-h-[calc(100vh-195px)] lg:overflow-y-auto space-y-6">
            {toolTab === 'editor' && (
              <>
                {/* Sender Coordinates */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083] truncate">
                      1. Expéditeur (coordonnées)
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleSyncFromCv(linkedCv.id)}
                      className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Reprendre du CV
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="lm-sender-name" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-sender-title" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-sender-email" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-sender-phone" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-sender-loc" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-sender-linkedin" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                  </div>
                </div>

                {/* Recipient & Object */}
                <div className="pt-5 border-t border-[#DCE7F0] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                    2. Destinataire, date &amp; objet
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="lm-rec-company" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-rec-name" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                        Nom du recruteur (optionnel)
                      </label>
                      <input
                        id="lm-rec-name"
                        type="text"
                        value={activeLetter.recipient.recipientName}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            recipient: { ...prev.recipient, recipientName: e.target.value },
                          }))
                        }
                        placeholder="Ex. Mme Diallo"
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-rec-role" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                        Service / Fonction destinataire
                      </label>
                      <input
                        id="lm-rec-role"
                        type="text"
                        value={activeLetter.recipient.recipientRole}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            recipient: { ...prev.recipient, recipientRole: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-rec-address" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                        Ville / Adresse entreprise
                      </label>
                      <input
                        id="lm-rec-address"
                        type="text"
                        value={activeLetter.recipient.companyAddress}
                        onChange={(e) =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            recipient: { ...prev.recipient, companyAddress: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="lm-city-date" className="text-xs font-semibold text-[#0B1F33]">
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
                          className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-ref-code" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                        Référence annonce (optionnel)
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
                        placeholder="Ex. REF-2026-DEV"
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lm-object" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                      className="w-full px-3 py-2 text-xs sm:text-sm font-medium border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>
                </div>

                {/* Body Paragraphs */}
                <div className="pt-5 border-t border-[#DCE7F0] space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                      3. Corps de la lettre
                    </h3>
                    <button
                      type="button"
                      onClick={() => setToolTab('assistant')}
                      className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles size={12} />
                      <span>Rédiger avec l&apos;assistant</span>
                    </button>
                  </div>

                  <div>
                    <label htmlFor="lm-salutation" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                      className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  <div>
                    <label htmlFor="lm-hook" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                      className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  <div>
                    <label htmlFor="lm-pitch" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                      className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  <div>
                    <label htmlFor="lm-fit" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                      className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  {/* Additional paragraphs for multi-page letters */}
                  {extraParagraphs.map((para, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`lm-extra-${idx}`}
                          className="block text-xs font-semibold text-[#0B1F33]"
                        >
                          Paragraphe supplémentaire {idx + 1}
                        </label>
                        <button
                          type="button"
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
                          className="text-[11px] font-medium text-[#5B7083] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={11} />
                          <span>Retirer</span>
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
                        placeholder="Développez une réalisation, un projet clé ou un argumentaire détaillé (pagination automatique sur plusieurs pages A4)…"
                        className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                  ))}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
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
                      className="px-3 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus size={13} />
                      <span>Ajouter un paragraphe (multi-pages)</span>
                    </button>
                    <span className="text-[11px] text-[#5B7083] font-mono tabular-nums">
                      {pageCount} {pageCount > 1 ? 'pages' : 'page'} A4
                    </span>
                  </div>

                  <div>
                    <label htmlFor="lm-closing" className="block text-xs font-semibold text-[#0B1F33] mb-1">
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
                      className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                    <div>
                      <label htmlFor="lm-signature" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                        Signature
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
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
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
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        effectiveCursive
                          ? 'bg-[#EAF2F8] border-[#0057B8] text-[#0057B8]'
                          : 'bg-white border-[#DCE7F0] text-[#5B7083] hover:text-[#0B1F33]'
                      }`}
                    >
                      {effectiveCursive ? 'Signature manuscrite : Oui' : 'Signature manuscrite : Non'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {toolTab === 'style' && (
              <div className="space-y-6">
                {/* 8 Corporate Letterheads Visual Gallery */}
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                      Papiers à en-tête officiels ({LETTERHEAD_LAYOUTS.length})
                    </h3>
                    <span className="text-[11px] text-[#5B7083]">
                      Multi-pages A4
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 ${
                            active
                              ? 'bg-[#EAF2F8] border-[#0057B8] ring-1 ring-[#0057B8]/30'
                              : 'bg-white border-[#DCE7F0] hover:border-[#0057B8]/40'
                          }`}
                        >
                          <LetterheadThumbnail style={layout.id} />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[#0B1F33] truncate">
                              {layout.label}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Classic / CV-matched Layouts */}
                <div className="pt-5 border-t border-[#DCE7F0] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                    Mises en page classiques &amp; assorties au CV ({CLASSIC_LAYOUTS.length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 ${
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

                {/* Color Accent & Reset */}
                <div className="pt-5 border-t border-[#DCE7F0] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                    Couleur principale
                  </h3>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {ACCENT_PALETTE.map((hex) => {
                      const currentHex =
                        activeLetter.accentOverride ||
                        (isLetterhead ? layoutConfig.defaultPrimary : activeTemplate.vars.accent);
                      const selected =
                        currentHex.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            setActiveLetter((prev) => ({
                              ...prev,
                              accentOverride: hex,
                            }))
                          }
                          aria-label={`Choisir la couleur ${hex}`}
                          className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                            selected ? 'border-[#0B1F33] scale-110' : 'border-white shadow-xs'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                    {isLetterhead && (
                      <button
                        type="button"
                        onClick={() =>
                          setActiveLetter((prev) => ({
                            ...prev,
                            accentOverride: undefined,
                          }))
                        }
                        className="px-3 py-1.5 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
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
                      className="px-3 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg cursor-pointer transition-colors"
                    >
                      Couleur du CV ({linkedCvTemplateName})
                    </button>
                  </div>
                </div>

                {/* CV Template Identity Selector */}
                <div className="pt-5 border-t border-[#DCE7F0] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                    Assortir à un modèle CV ({CV_TEMPLATES.length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#EAF2F8] border-[#0057B8]'
                              : 'bg-white border-[#DCE7F0] hover:border-[#0057B8]/40'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: tpl.color.hex }}
                          />
                          <span className="text-xs font-semibold text-[#0B1F33] truncate">
                            {tpl.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {toolTab === 'assistant' && (
              <div className="space-y-6">
                {/* Tone & AI Generator */}
                <div className="space-y-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                    Rédaction IA depuis « {linkedCv.docTitle} »
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="lm-ai-role" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                        Poste ciblé
                      </label>
                      <input
                        id="lm-ai-role"
                        type="text"
                        value={aiTargetRole}
                        onChange={(e) => setAiTargetRole(e.target.value)}
                        placeholder={linkedCv.personal.title || 'Ex. Chef de projet'}
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                    <div>
                      <label htmlFor="lm-ai-company" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                        Entreprise visée
                      </label>
                      <input
                        id="lm-ai-company"
                        type="text"
                        value={aiCompany}
                        onChange={(e) => setAiCompany(e.target.value)}
                        placeholder={activeLetter.recipient.company || 'Ex. AfriTech'}
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-[#0B1F33] mb-1.5">
                      Ton de la lettre
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {LETTER_TONES.map((t) => {
                        const active = activeLetter.tone === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() =>
                              setActiveLetter((prev) => ({ ...prev, tone: t.id }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-[#0057B8] text-white'
                                : 'bg-[#F4F8FC] text-[#5B7083] hover:text-[#0B1F33] border border-[#DCE7F0]'
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lm-ai-job" className="block text-xs font-semibold text-[#0B1F33] mb-1">
                      Offre d&apos;emploi ou contexte (optionnel)
                    </label>
                    <textarea
                      id="lm-ai-job"
                      rows={5}
                      value={aiJobDesc}
                      onChange={(e) => setAiJobDesc(e.target.value)}
                      placeholder="Collez ici les missions clés de l'offre pour adapter automatiquement vos arguments…"
                      className="w-full px-3 py-2.5 text-xs sm:text-sm border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateWithAi}
                    disabled={aiLoading}
                    className="w-full py-2.5 px-4 bg-[#0057B8] hover:bg-[#063B73] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {aiLoading ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>
                      {aiLoading
                        ? 'Rédaction en cours…'
                        : 'Rédiger ma lettre avec l’IA'}
                    </span>
                  </button>
                </div>

                {/* Instant Presets */}
                <div className="pt-5 border-t border-[#DCE7F0] space-y-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#5B7083]">
                      Structures types instantanées (sans attente)
                    </h3>
                    <p className="text-xs text-[#5B7083] mt-0.5">
                      Génère immédiatement les 4 paragraphes avec vos expériences et compétences du CV actif.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {COVER_LETTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className="p-3.5 rounded-xl bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] hover:border-[#0057B8]/50 text-left transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-bold text-[#0B1F33]">
                          {preset.label}
                        </div>
                        <p className="text-[11px] text-[#5B7083] mt-1 leading-relaxed">
                          {preset.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* COLUMN 3: LIVE A4 PREVIEW */}
        <aside
          aria-label="Aperçu A4 de la lettre de motivation"
          className={`w-full ${
            embedded ? 'lg:w-[355px] xl:w-[400px]' : 'lg:w-[430px] xl:w-[495px]'
          } shrink-0 space-y-3 lg:sticky lg:top-20 ${
            mobilePane === 'edit' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="no-print bg-white px-4 py-2.5 rounded-2xl border border-[#DCE7F0] flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-xs text-[#5B7083] truncate">
              <strong className="text-[#0B1F33]">{layoutConfig.label}</strong>
              {' · '}
              <span className="font-mono tabular-nums">
                A4 · {pageCount} {pageCount > 1 ? 'pages' : 'page'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {pageCount > 1 && (
                <div className="flex items-center gap-1 mr-1" role="group" aria-label="Aller à la page">
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => scrollToLetterPage(p)}
                      className="w-6 h-6 text-[10.5px] font-mono tabular-nums font-semibold rounded-md bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] text-[#0B1F33] cursor-pointer transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setToolTab('style')}
                className="px-2.5 py-1 text-[11px] font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Palette size={12} />
                <span>En-têtes</span>
              </button>
              <div
                className="flex items-center p-0.5 bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg"
                role="group"
                aria-label="Zoom de l'aperçu A4"
              >
                {([0.75, 0.9, 1] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded-md cursor-pointer transition-colors ${
                      previewZoom === z
                        ? 'bg-white text-[#0057B8] font-bold shadow-xs'
                        : 'text-[#5B7083] hover:text-[#0B1F33]'
                    }`}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-[#EAF2F8] p-3 sm:p-4 rounded-2xl border border-[#DCE7F0] overflow-auto">
            <div
              className="print-reset-transform mx-auto transition-transform duration-150 origin-top"
              style={{
                width: previewZoom !== 1 ? `${Math.round(previewZoom * 100)}%` : '100%',
              }}
            >
              <CoverLetterRenderer letter={activeLetter} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
