import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  ListTree,
  Loader2,
  Lock,
  Mail,
  Monitor,
  PanelRight,
  Plus,
  Redo2,
  Smartphone,
  Tablet,
  Undo2,
  Upload,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  CVDocument,
  PortfolioData,
  PortfolioGalleryImage,
  PortfolioThemeId,
} from '../../types/wemantche';
import { getPortfolioTemplateMeta } from '../../data/portfolioTemplates';
import {
  buildThemeJsonForPortfolioTheme,
  GutenbergPatternId,
} from '../../data/gutenbergThemeJson';
import {
  buildLockedPortfolioPatterns,
  isContentOnlyLocked,
  serializePatternToGutenbergHtml,
  serializePortfolioToGutenbergHtml,
} from '../../utils/gutenbergBlocks';
import {
  compressPortfolioImage,
  upsertHeroGalleryImage,
} from '../../utils/portfolioHelpers';

interface GutenbergBlockEditorPanelProps {
  cv: CVDocument;
  themeId: PortfolioThemeId;
  data: PortfolioData;
  onPortfolioChange: (next: PortfolioData) => void;
  onCvChange: (updater: (prev: CVDocument) => CVDocument) => void;
  onUploadImage: (dataUrl: string) => Promise<{ url: string; storage: 'inline' | 'upload' }>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  onBack?: () => void;
  onSave?: () => void;
  saving?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  fullWidth?: boolean;
}

const PATTERN_ICONS: Record<
  GutenbergPatternId,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  hero: LayoutTemplate,
  about: User,
  skills: Wrench,
  experiences: Briefcase,
  projects: FolderKanban,
  contact: Mail,
};

const PATTERN_CHILDREN_LABELS: Record<GutenbergPatternId, string[]> = {
  hero: ['Paragraphe (badge)', 'Titre (H1)', 'Paragraphe (accroche)', 'Boutons', 'Image (portrait)'],
  about: ['Image (photo)', 'Titre (H2)', 'Paragraphe (bio)', 'Citation'],
  skills: ['Titre (H2)', 'Liste de compétences'],
  experiences: ['Titre (H2)', 'Chronologie des postes'],
  projects: ['Titre (H2)', 'Grille de réalisations'],
  contact: ['Titre (H2)', 'Coordonnées', 'Bouton e-mail'],
};

const INSPECTOR_INPUT =
  'w-full rounded-[2px] border border-[#8c8f94] bg-white px-2.5 py-1.5 text-xs text-[#1e1e1e] placeholder:text-[#757575] focus:outline-none focus:border-[#3858e9] focus:ring-1 focus:ring-[#3858e9] transition-colors';

function findImageUrlBySlot(data: PortfolioData, slot: 'hero' | 'about'): string {
  return (data.galleryImages || []).find((img) => img.slot === slot)?.url || '';
}

function upsertSlotImage(
  images: PortfolioGalleryImage[],
  slot: 'hero' | 'about',
  uploaded: { url: string; storage: 'inline' | 'upload' },
  label: string
): PortfolioGalleryImage[] {
  const existingIdx = images.findIndex((img) => img.slot === slot);
  if (existingIdx >= 0) {
    return images.map((img, i) =>
      i === existingIdx ? { ...img, url: uploaded.url, storage: uploaded.storage, label } : img
    );
  }
  return [
    ...images,
    {
      id: `gb-${slot}-${Date.now()}`,
      label,
      url: uploaded.url,
      storage: uploaded.storage,
      slot,
    },
  ];
}

interface InlineTextProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
  multiline?: boolean;
  ariaLabel: string;
  style?: React.CSSProperties;
}

/**
 * Champ d'édition directe sur le canevas (style WordPress Gutenberg),
 * sans bug de curseur contentEditable et sans injection HTML.
 */
function InlineText({
  value,
  onChange,
  placeholder,
  className = '',
  multiline = false,
  ariaLabel,
  style,
}: InlineTextProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || !multiline) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, multiline]);

  const sharedClass =
    `w-full bg-transparent border border-transparent hover:border-[#3858e9]/45 focus:border-[#3858e9] focus:bg-[#3858e9]/[0.06] focus:outline-none rounded-[2px] px-1 -mx-1 py-0.5 transition-colors ${className}`;

  if (multiline) {
    return (
      <textarea
        ref={textareaRef}
        rows={1}
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        style={style}
        onChange={(e) => onChange(e.target.value)}
        className={`${sharedClass} resize-none overflow-hidden block`}
      />
    );
  }

  return (
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      style={style}
      onChange={(e) => onChange(e.target.value)}
      className={sharedClass}
    />
  );
}

export function GutenbergBlockEditorPanel({
  cv,
  themeId,
  data,
  onPortfolioChange,
  onCvChange,
  onUploadImage,
  onNotify,
  onBack,
  onSave,
  saving = false,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}: GutenbergBlockEditorPanelProps) {
  const [selectedPatternId, setSelectedPatternId] = useState<GutenbergPatternId>('hero');
  const [leftOpen, setLeftOpen] = useState(true);
  const [leftTab, setLeftTab] = useState<'list' | 'patterns'>('list');
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'block' | 'page'>('block');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({ hero: true });

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const aboutFileRef = useRef<HTMLInputElement | null>(null);
  const projectFileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const templateMeta = useMemo(() => getPortfolioTemplateMeta(themeId), [themeId]);
  const accent = data.style?.accentColor?.trim() || templateMeta.defaultAccent;
  const mutedText = templateMeta.isDark ? '#A1A1AA' : '#5B7083';
  const borderCol = templateMeta.isDark ? 'rgba(255,255,255,0.12)' : '#DCE7F0';

  const patterns = useMemo(() => buildLockedPortfolioPatterns(cv, data), [cv, data]);
  const themeJson = useMemo(
    () => buildThemeJsonForPortfolioTheme(themeId, data.style?.accentColor),
    [themeId, data.style?.accentColor]
  );
  const activePattern = patterns.find((p) => p.id === selectedPatternId) || patterns[0];
  const activePatternMarkup = useMemo(
    () => serializePatternToGutenbergHtml(activePattern),
    [activePattern]
  );
  const fullMarkup = useMemo(
    () => serializePortfolioToGutenbergHtml(cv, data),
    [cv, data]
  );

  const heroImageUrl = findImageUrlBySlot(data, 'hero') || cv.personal.photoDataUrl || '';
  const aboutImageUrl = findImageUrlBySlot(data, 'about') || '';

  const selectAndScrollTo = (id: GutenbergPatternId) => {
    setSelectedPatternId(id);
    setRightTab('block');
    const el = sectionRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCopy = async (key: string, text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(successMessage, 'success');
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      onNotify('Copie impossible depuis ce navigateur.', 'error');
    }
  };

  const handleDownloadThemeJson = () => {
    try {
      const blob = new Blob([JSON.stringify(themeJson, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'theme.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Fichier theme.json téléchargé.', 'success');
    } catch {
      onNotify('Téléchargement impossible.', 'error');
    }
  };

  const handleUploadSlot = async (slot: 'hero' | 'about', file: File) => {
    setUploadingKey(slot);
    try {
      const compressed = await compressPortfolioImage(file);
      const uploaded = await onUploadImage(compressed);
      if (slot === 'hero') {
        const result = upsertHeroGalleryImage(data.galleryImages || [], uploaded, file.name);
        if (!result.ok) {
          onNotify(result.error, 'error');
          return;
        }
        onPortfolioChange({ ...data, galleryImages: result.next });
      } else {
        onPortfolioChange({
          ...data,
          galleryImages: upsertSlotImage(
            data.galleryImages || [],
            'about',
            uploaded,
            file.name || 'Photo à propos'
          ),
        });
      }
      onNotify('Image du bloc mise à jour.', 'success');
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : 'Erreur lors de l’import de l’image.',
        'error'
      );
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUploadProjectImage = async (projectId: string, file: File) => {
    setUploadingKey(`proj-${projectId}`);
    try {
      const compressed = await compressPortfolioImage(file);
      const uploaded = await onUploadImage(compressed);
      const prevMeta = data.projectMeta?.[projectId] || {
        projectId,
        category: 'Projet',
      };
      onPortfolioChange({
        ...data,
        projectMeta: {
          ...data.projectMeta,
          [projectId]: {
            ...prevMeta,
            imageUrl: uploaded.url,
          },
        },
      });
      onNotify('Image du projet mise à jour.', 'success');
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : 'Erreur lors de l’import de l’image.',
        'error'
      );
    } finally {
      setUploadingKey(null);
    }
  };

  const canvasWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full'
      : viewport === 'tablet'
        ? 'w-[780px] max-w-full'
        : 'w-full max-w-[1040px]';

  const blockFrameClass = (id: GutenbergPatternId) => {
    const selected = selectedPatternId === id;
    return `relative group transition-all cursor-text ${
      selected
        ? 'ring-[2px] ring-[#3858e9] z-10'
        : 'hover:ring-[1px] hover:ring-[#3858e9]/55'
    }`;
  };

  const renderFloatingToolbar = (id: GutenbergPatternId) => {
    const pat = patterns.find((p) => p.id === id);
    if (!pat || selectedPatternId !== id) return null;
    const Icon = PATTERN_ICONS[id];
    return (
      <div
        role="toolbar"
        aria-label={`Outils du bloc ${pat.shortLabel}`}
        onClick={(e) => e.stopPropagation()}
        className="absolute -top-9 left-0 z-20 inline-flex items-center bg-white border border-[#1e1e1e] rounded-[2px] shadow-xs text-[#1e1e1e] text-[11px] font-medium h-8 divide-x divide-[#e0e0e0]"
      >
        <span className="px-2.5 h-full inline-flex items-center gap-1.5 font-semibold whitespace-nowrap">
          <Icon size={13} />
          <span>{pat.shortLabel}</span>
        </span>
        <span
          title="templateLock: contentOnly · move & remove verrouillés"
          className="px-2 h-full inline-flex items-center gap-1 text-[#50575e] whitespace-nowrap"
        >
          <Lock size={11} className="text-[#3858e9]" />
          <span className="hidden sm:inline">Contenu uniquement</span>
        </span>
        <button
          type="button"
          onClick={() =>
            void handleCopy(
              `tb-${id}`,
              serializePatternToGutenbergHtml(pat),
              `Bloc « ${pat.shortLabel} » copié au format Gutenberg.`
            )
          }
          className="px-2.5 h-full inline-flex items-center gap-1 hover:bg-[#f0f0f0] text-[#1e1e1e] cursor-pointer whitespace-nowrap"
        >
          {copiedKey === `tb-${id}` ? (
            <Check size={12} className="text-[#3858e9]" />
          ) : (
            <Copy size={12} />
          )}
          <span className="hidden sm:inline">
            {copiedKey === `tb-${id}` ? 'Copié' : 'Copier'}
          </span>
        </button>
      </div>
    );
  };

  return (
    <div
      className="flex flex-col h-full w-full min-h-0 bg-[#f0f0f0] text-[#1e1e1e] overflow-hidden"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }}
    >
      {/* Hidden shared upload inputs */}
      <input
        ref={heroFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void handleUploadSlot('hero', file);
        }}
      />
      <input
        ref={aboutFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void handleUploadSlot('about', file);
        }}
      />

      {/* ════════ WORDPRESS GUTENBERG TOP TOOLBAR ════════ */}
      <header className="h-[52px] shrink-0 bg-white border-b border-[#e0e0e0] px-2 sm:px-3 flex items-center justify-between gap-2 z-30">
        {/* Left Tools */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              title="Retour aux onglets CV en ligne"
              aria-label="Retour aux onglets CV en ligne"
              className="h-9 w-9 shrink-0 rounded-[2px] bg-[#1e1e1e] hover:bg-[#3858e9] text-white inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ArrowLeft size={16} />
            </button>
          )}

          {/* Classic WordPress '+' Block Inserter */}
          <button
            type="button"
            title="Motifs verrouillés"
            aria-label="Ouvrir les motifs"
            aria-pressed={leftOpen && leftTab === 'patterns'}
            onClick={() => {
              if (leftOpen && leftTab === 'patterns') {
                setLeftOpen(false);
              } else {
                setLeftTab('patterns');
                setLeftOpen(true);
              }
            }}
            className={`h-8 w-8 shrink-0 rounded-[2px] inline-flex items-center justify-center cursor-pointer transition-colors ${
              leftOpen && leftTab === 'patterns'
                ? 'bg-[#1e1e1e] text-white'
                : 'bg-[#3858e9] hover:bg-[#2145e6] text-white'
            }`}
          >
            <Plus size={18} strokeWidth={2.2} />
          </button>

          {/* Undo / Redo */}
          <div className="hidden sm:flex items-center gap-0.5 pl-1">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Annuler"
              aria-label="Annuler"
              className="h-8 w-8 rounded-[2px] inline-flex items-center justify-center text-[#1e1e1e] hover:bg-[#f0f0f0] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Rétablir"
              aria-label="Rétablir"
              className="h-8 w-8 rounded-[2px] inline-flex items-center justify-center text-[#1e1e1e] hover:bg-[#f0f0f0] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Redo2 size={15} />
            </button>
          </div>

          {/* Document Outline / List View */}
          <button
            type="button"
            title="Vue liste des blocs"
            aria-label="Vue liste des blocs"
            aria-pressed={leftOpen && leftTab === 'list'}
            onClick={() => {
              if (leftOpen && leftTab === 'list') {
                setLeftOpen(false);
              } else {
                setLeftTab('list');
                setLeftOpen(true);
              }
            }}
            className={`h-8 w-8 shrink-0 rounded-[2px] inline-flex items-center justify-center cursor-pointer transition-colors ${
              leftOpen && leftTab === 'list'
                ? 'bg-[#1e1e1e] text-white'
                : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
            }`}
          >
            <ListTree size={16} />
          </button>
        </div>

        {/* Center Command / Document Title Bar */}
        <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[#f0f0f0] border border-transparent hover:border-[#dcdcde] text-[12px] min-w-0 max-w-[340px]">
          <Globe size={13} className="text-[#757575] shrink-0" />
          <span className="font-medium text-[#1e1e1e] truncate">
            {cv.personal.fullName || cv.docTitle || 'Portfolio / CV'}
          </span>
          <span className="text-[#8c8f94]">·</span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#3858e9] font-medium shrink-0">
            <Lock size={11} />
            <span>Contenu seul</span>
          </span>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Responsive Preview Toggle */}
          <div className="hidden lg:flex items-center border border-[#dcdcde] rounded-[2px] p-0.5 bg-white">
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Bureau' },
                { id: 'tablet', icon: Tablet, label: 'Tablette' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile' },
              ] as const
            ).map((vp) => {
              const VpIcon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  title={vp.label}
                  aria-label={vp.label}
                  onClick={() => setViewport(vp.id)}
                  className={`h-6 w-7 rounded-[1px] inline-flex items-center justify-center cursor-pointer transition-colors ${
                    viewport === vp.id
                      ? 'bg-[#1e1e1e] text-white'
                      : 'text-[#50575e] hover:text-[#1e1e1e]'
                  }`}
                >
                  <VpIcon size={13} />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              void handleCopy(
                'full-top',
                fullMarkup,
                'HTML Gutenberg complet copié.'
              )
            }
            className="hidden sm:inline-flex h-8 px-2.5 rounded-[2px] border border-[#dcdcde] bg-white hover:bg-[#f6f7f7] text-[#1e1e1e] text-[12px] font-medium items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedKey === 'full-top' ? (
              <Check size={13} className="text-[#3858e9]" />
            ) : (
              <Copy size={13} />
            )}
            <span>{copiedKey === 'full-top' ? 'Copié' : 'HTML WP'}</span>
          </button>

          <button
            type="button"
            title="Inspecteur de blocs et réglages"
            aria-label="Inspecteur de blocs"
            aria-pressed={rightOpen}
            onClick={() => setRightOpen((prev) => !prev)}
            className={`h-8 w-8 rounded-[2px] inline-flex items-center justify-center cursor-pointer transition-colors ${
              rightOpen
                ? 'bg-[#1e1e1e] text-white'
                : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
            }`}
          >
            <PanelRight size={16} />
          </button>

          {onSave && (
            <button
              type="button"
              disabled={saving}
              onClick={onSave}
              className="h-8 px-3.5 rounded-[2px] bg-[#3858e9] hover:bg-[#2145e6] disabled:opacity-60 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              <span>Enregistrer</span>
            </button>
          )}
        </div>
      </header>

      {/* ════════ 3-PANE WORDPRESS GUTENBERG WORKSPACE ════════ */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* ──── LEFT SIDEBAR : VUE LISTE / MOTIFS ──── */}
        {leftOpen && (
          <aside
            aria-label="Vue liste et motifs WordPress"
            className="w-[264px] shrink-0 bg-white border-r border-[#e0e0e0] flex flex-col min-h-0 overflow-hidden absolute md:relative inset-y-0 left-0 z-20 shadow-lg md:shadow-none"
          >
            <div className="h-11 shrink-0 border-b border-[#e0e0e0] flex items-center justify-between pr-1">
              <div className="flex h-full">
                <button
                  type="button"
                  onClick={() => setLeftTab('list')}
                  className={`px-3.5 h-full text-[12px] font-medium border-b-2 cursor-pointer transition-colors ${
                    leftTab === 'list'
                      ? 'border-[#3858e9] text-[#1e1e1e]'
                      : 'border-transparent text-[#50575e] hover:text-[#1e1e1e]'
                  }`}
                >
                  Vue liste
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('patterns')}
                  className={`px-3.5 h-full text-[12px] font-medium border-b-2 cursor-pointer transition-colors ${
                    leftTab === 'patterns'
                      ? 'border-[#3858e9] text-[#1e1e1e]'
                      : 'border-transparent text-[#50575e] hover:text-[#1e1e1e]'
                  }`}
                >
                  Motifs
                </button>
              </div>
              <button
                type="button"
                aria-label="Fermer le panneau gauche"
                onClick={() => setLeftOpen(false)}
                className="h-7 w-7 rounded-[2px] hover:bg-[#f0f0f0] inline-flex items-center justify-center text-[#50575e] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
              {leftTab === 'list' ? (
                <>
                  <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#757575]">
                    Structure de la page (6 blocs)
                  </div>
                  {patterns.map((pattern) => {
                    const Icon = PATTERN_ICONS[pattern.id];
                    const isSelected = selectedPatternId === pattern.id;
                    const isExpanded = Boolean(expandedNodes[pattern.id]);
                    const locked = isContentOnlyLocked(pattern);

                    return (
                      <div key={pattern.id}>
                        <div
                          className={`flex items-center gap-1 rounded-[2px] px-1 py-1.5 text-[12px] cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#3858e9] text-white'
                              : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
                          }`}
                        >
                          <button
                            type="button"
                            aria-label={isExpanded ? 'Réduire' : 'Déplier'}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedNodes((prev) => ({
                                ...prev,
                                [pattern.id]: !prev[pattern.id],
                              }));
                            }}
                            className="w-5 h-5 inline-flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown size={13} />
                            ) : (
                              <ChevronRight size={13} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => selectAndScrollTo(pattern.id)}
                            className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                          >
                            <Icon size={14} className="shrink-0" />
                            <span className="truncate font-medium">
                              {pattern.shortLabel}
                            </span>
                            {locked && (
                              <Lock
                                size={11}
                                className={`ml-auto shrink-0 ${
                                  isSelected ? 'text-white/85' : 'text-[#757575]'
                                }`}
                              />
                            )}
                          </button>
                        </div>
                        {isExpanded && (
                          <div className="pl-7 pr-2 py-0.5 space-y-0.5">
                            {PATTERN_CHILDREN_LABELS[pattern.id].map((childLabel) => (
                              <button
                                key={childLabel}
                                type="button"
                                onClick={() => selectAndScrollTo(pattern.id)}
                                className="w-full text-left px-2 py-1 rounded-[2px] text-[11px] text-[#50575e] hover:bg-[#f0f0f0] hover:text-[#1e1e1e] truncate cursor-pointer"
                              >
                                {childLabel}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <div className="space-y-2 p-1">
                  <div className="px-1 text-[11px] text-[#50575e] leading-relaxed">
                    Cliquez sur un motif pour l’éditer directement sur la page. La structure est verrouillée (<code className="text-[10px]">contentOnly</code>).
                  </div>
                  {patterns.map((pattern) => {
                    const Icon = PATTERN_ICONS[pattern.id];
                    const active = selectedPatternId === pattern.id;
                    return (
                      <button
                        key={pattern.id}
                        type="button"
                        onClick={() => selectAndScrollTo(pattern.id)}
                        className={`w-full text-left p-2.5 rounded-[2px] border transition-colors cursor-pointer space-y-1 ${
                          active
                            ? 'border-[#3858e9] bg-[#f4f6ff]'
                            : 'border-[#e0e0e0] bg-white hover:border-[#3858e9]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1e1e1e]">
                            <Icon size={13} className="text-[#3858e9]" />
                            {pattern.title}
                          </span>
                          <Lock size={11} className="text-[#757575]" />
                        </div>
                        <p className="text-[11px] text-[#50575e] leading-snug">
                          {pattern.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* ──── CENTER : EDITABLE WORDPRESS CANVAS (#f0f0f0) ──── */}
        <main className="flex-1 min-w-0 min-h-0 overflow-auto bg-[#f0f0f0] px-3 sm:px-6 lg:px-8 pt-10 pb-16 flex flex-col items-center">
          <div className="mb-3 w-full max-w-[1040px] flex items-center justify-between gap-2 text-[11px] text-[#50575e]">
            <span>Cliquez sur n’importe quel texte ou image de la page pour le modifier à la main.</span>
            <span className="hidden sm:inline font-mono text-[10px] text-[#757575]">
              templateLock: contentOnly
            </span>
          </div>

          <div
            className={`${canvasWidthClass} shadow-[0_1px_3px_rgba(0,0,0,0.08),0_12px_32px_rgba(0,0,0,0.06)] border border-[#dcdcde] transition-all shrink-0`}
            style={{
              backgroundColor: templateMeta.canvasBg,
              color: templateMeta.inkColor,
            }}
          >
            {/* ── BLOCK 1 : EN-TÊTE (HÉRO) ── */}
            <section
              ref={(el) => {
                sectionRefs.current.hero = el;
              }}
              onClick={() => selectAndScrollTo('hero')}
              className={`${blockFrameClass('hero')} px-6 sm:px-10 py-10 sm:py-14`}
              style={{
                backgroundColor: templateMeta.surfaceBg,
                borderBottom: `1px solid ${borderCol}`,
              }}
            >
              {renderFloatingToolbar('hero')}
              <div
                className={`grid gap-8 items-center ${
                  viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-[1.35fr_0.9fr]'
                }`}
              >
                <div className="space-y-4 min-w-0">
                  <InlineText
                    value={data.availabilityText || ''}
                    onChange={(val) =>
                      onPortfolioChange({ ...data, availabilityText: val })
                    }
                    placeholder="Disponible pour nouvelles opportunités"
                    ariaLabel="Badge de disponibilité"
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: accent }}
                  />
                  <InlineText
                    multiline
                    value={data.headline || ''}
                    onChange={(val) => onPortfolioChange({ ...data, headline: val })}
                    placeholder={
                      cv.personal.fullName
                        ? `${cv.personal.fullName} — ${cv.personal.title || 'Votre titre'}`
                        : 'Votre Nom — Votre Titre'
                    }
                    ariaLabel="Titre principal de la page"
                    className={`font-bold leading-[1.08] tracking-tight ${
                      viewport === 'mobile' ? 'text-2xl' : 'text-3xl sm:text-[40px]'
                    }`}
                    style={{ color: templateMeta.inkColor }}
                  />
                  <InlineText
                    multiline
                    value={data.subheadline || ''}
                    onChange={(val) =>
                      onPortfolioChange({ ...data, subheadline: val })
                    }
                    placeholder="Cliquez ici pour rédiger votre accroche en 1 à 2 phrases."
                    ariaLabel="Accroche de la page"
                    className="text-sm sm:text-base leading-relaxed"
                    style={{ color: mutedText }}
                  />
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <span
                      className="inline-flex items-center rounded-[4px] px-4 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: accent,
                        color: templateMeta.isDark ? '#0D0E0D' : '#FFFFFF',
                      }}
                    >
                      <InlineText
                        value={data.ctaPrimaryLabel || ''}
                        onChange={(val) =>
                          onPortfolioChange({ ...data, ctaPrimaryLabel: val })
                        }
                        placeholder="Voir mes projets"
                        ariaLabel="Libellé du bouton principal"
                        className="text-center font-semibold min-w-[110px]"
                        style={{
                          color: templateMeta.isDark ? '#0D0E0D' : '#FFFFFF',
                        }}
                      />
                    </span>
                    <span
                      className="inline-flex items-center rounded-[4px] px-4 py-2 text-xs font-semibold border"
                      style={{
                        borderColor: borderCol,
                        color: templateMeta.inkColor,
                      }}
                    >
                      <InlineText
                        value={data.ctaSecondaryLabel || ''}
                        onChange={(val) =>
                          onPortfolioChange({ ...data, ctaSecondaryLabel: val })
                        }
                        placeholder="Me contacter"
                        ariaLabel="Libellé du bouton secondaire"
                        className="text-center font-semibold min-w-[100px]"
                        style={{ color: templateMeta.inkColor }}
                      />
                    </span>
                  </div>
                </div>

                {/* Clickable portrait right on canvas */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPatternId('hero');
                    heroFileRef.current?.click();
                  }}
                  className="relative group/img w-full aspect-[4/4.6] rounded-[6px] overflow-hidden border cursor-pointer flex items-center justify-center"
                  style={{ borderColor: borderCol, backgroundColor: templateMeta.canvasBg }}
                >
                  {heroImageUrl ? (
                    <img
                      src={heroImageUrl}
                      alt="Portrait d’en-tête"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-4 space-y-1.5" style={{ color: mutedText }}>
                      <ImageIcon size={28} className="mx-auto opacity-70" />
                      <div className="text-xs font-medium">Cliquez pour ajouter une photo</div>
                    </div>
                  )}
                  <span className="absolute inset-0 bg-[#1e1e1e]/55 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold">
                    {uploadingKey === 'hero' ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Upload size={14} />
                    )}
                    <span>{heroImageUrl ? 'Remplacer la photo' : 'Importer une photo'}</span>
                  </span>
                </button>
              </div>
            </section>

            {/* ── BLOCK 2 : À PROPOS ── */}
            <section
              ref={(el) => {
                sectionRefs.current.about = el;
              }}
              onClick={() => selectAndScrollTo('about')}
              className={`${blockFrameClass('about')} px-6 sm:px-10 py-10 sm:py-12`}
              style={{
                backgroundColor: templateMeta.canvasBg,
                borderBottom: `1px solid ${borderCol}`,
              }}
            >
              {renderFloatingToolbar('about')}
              <div
                className={`grid gap-8 items-center ${
                  viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-[0.8fr_1.4fr]'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPatternId('about');
                    aboutFileRef.current?.click();
                  }}
                  className="relative group/img w-full aspect-[4/3] rounded-[6px] overflow-hidden border cursor-pointer flex items-center justify-center"
                  style={{ borderColor: borderCol, backgroundColor: templateMeta.surfaceBg }}
                >
                  {aboutImageUrl ? (
                    <img
                      src={aboutImageUrl}
                      alt="Photo À propos"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-4 space-y-1.5" style={{ color: mutedText }}>
                      <ImageIcon size={24} className="mx-auto opacity-70" />
                      <div className="text-[11px] font-medium">Photo « À propos »</div>
                    </div>
                  )}
                  <span className="absolute inset-0 bg-[#1e1e1e]/55 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold">
                    {uploadingKey === 'about' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Upload size={14} />
                    )}
                    <span>Remplacer</span>
                  </span>
                </button>

                <div className="space-y-3 min-w-0">
                  <div
                    className="text-[11px] font-semibold uppercase tracking-widest"
                    style={{ color: accent }}
                  >
                    À propos
                  </div>
                  <InlineText
                    value={cv.personal.fullName || ''}
                    onChange={(val) =>
                      onCvChange((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, fullName: val },
                      }))
                    }
                    placeholder="Votre nom complet"
                    ariaLabel="Nom complet"
                    className="text-xl sm:text-2xl font-bold"
                    style={{ color: templateMeta.inkColor }}
                  />
                  <InlineText
                    multiline
                    value={cv.personal.summary || ''}
                    onChange={(val) =>
                      onCvChange((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, summary: val },
                      }))
                    }
                    placeholder="Présentez votre parcours, vos forces et votre approche."
                    ariaLabel="Biographie"
                    className="text-sm leading-relaxed"
                    style={{ color: mutedText }}
                  />
                  <blockquote
                    className="pl-3.5 border-l-2 italic text-sm"
                    style={{ borderColor: accent, color: templateMeta.inkColor }}
                  >
                    <InlineText
                      multiline
                      value={data.quoteText || ''}
                      onChange={(val) =>
                        onPortfolioChange({ ...data, quoteText: val })
                      }
                      placeholder="Ajoutez une citation courte qui vous représente."
                      ariaLabel="Citation éditoriale"
                      style={{ color: templateMeta.inkColor }}
                    />
                  </blockquote>
                </div>
              </div>
            </section>

            {/* ── BLOCK 3 : COMPÉTENCES ── */}
            <section
              ref={(el) => {
                sectionRefs.current.skills = el;
              }}
              onClick={() => selectAndScrollTo('skills')}
              className={`${blockFrameClass('skills')} px-6 sm:px-10 py-10`}
              style={{
                backgroundColor: templateMeta.surfaceBg,
                borderBottom: `1px solid ${borderCol}`,
              }}
            >
              {renderFloatingToolbar('skills')}
              <div className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-bold" style={{ color: templateMeta.inkColor }}>
                  Compétences
                </h2>
                {(cv.skills || []).length === 0 ? (
                  <p className="text-xs" style={{ color: mutedText }}>
                    Aucune compétence dans ce CV. Ajoutez-les depuis le Studio CV.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {cv.skills.map((skill) => (
                      <div
                        key={skill.id}
                        className="rounded-[4px] border px-3 py-1.5 min-w-[110px]"
                        style={{
                          borderColor: borderCol,
                          backgroundColor: templateMeta.canvasBg,
                        }}
                      >
                        <InlineText
                          value={skill.name}
                          onChange={(val) =>
                            onCvChange((prev) => ({
                              ...prev,
                              skills: prev.skills.map((s) =>
                                s.id === skill.id ? { ...s, name: val } : s
                              ),
                            }))
                          }
                          ariaLabel={`Compétence ${skill.name}`}
                          className="text-xs font-medium"
                          style={{ color: templateMeta.inkColor }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* ── BLOCK 4 : EXPÉRIENCES ── */}
            <section
              ref={(el) => {
                sectionRefs.current.experiences = el;
              }}
              onClick={() => selectAndScrollTo('experiences')}
              className={`${blockFrameClass('experiences')} px-6 sm:px-10 py-10`}
              style={{
                backgroundColor: templateMeta.canvasBg,
                borderBottom: `1px solid ${borderCol}`,
              }}
            >
              {renderFloatingToolbar('experiences')}
              <div className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-bold" style={{ color: templateMeta.inkColor }}>
                  Expériences
                </h2>
                {(cv.experiences || []).length === 0 ? (
                  <p className="text-xs" style={{ color: mutedText }}>
                    Aucune expérience enregistrée dans ce CV.
                  </p>
                ) : (
                  <div className="divide-y" style={{ borderColor: borderCol }}>
                    {cv.experiences.map((exp) => (
                      <div
                        key={exp.id}
                        className={`py-4 grid gap-3 ${
                          viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-[0.35fr_1fr]'
                        }`}
                        style={{ borderColor: borderCol }}
                      >
                        <div>
                          <InlineText
                            value={exp.period}
                            onChange={(val) =>
                              onCvChange((prev) => ({
                                ...prev,
                                experiences: prev.experiences.map((item) =>
                                  item.id === exp.id ? { ...item, period: val } : item
                                ),
                              }))
                            }
                            placeholder="2023 — Présent"
                            ariaLabel="Période de l'expérience"
                            className="text-xs font-mono"
                            style={{ color: mutedText }}
                          />
                        </div>
                        <div className="space-y-1.5 min-w-0">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            <InlineText
                              value={exp.role}
                              onChange={(val) =>
                                onCvChange((prev) => ({
                                  ...prev,
                                  experiences: prev.experiences.map((item) =>
                                    item.id === exp.id ? { ...item, role: val } : item
                                  ),
                                }))
                              }
                              placeholder="Poste"
                              ariaLabel="Intitulé du poste"
                              className="text-sm font-bold"
                              style={{ color: templateMeta.inkColor }}
                            />
                            <InlineText
                              value={exp.company}
                              onChange={(val) =>
                                onCvChange((prev) => ({
                                  ...prev,
                                  experiences: prev.experiences.map((item) =>
                                    item.id === exp.id ? { ...item, company: val } : item
                                  ),
                                }))
                              }
                              placeholder="Entreprise"
                              ariaLabel="Nom de l'entreprise"
                              className="text-sm font-medium"
                              style={{ color: accent }}
                            />
                          </div>
                          <InlineText
                            multiline
                            value={exp.description}
                            onChange={(val) =>
                              onCvChange((prev) => ({
                                ...prev,
                                experiences: prev.experiences.map((item) =>
                                  item.id === exp.id ? { ...item, description: val } : item
                                ),
                              }))
                            }
                            placeholder="Décrivez vos réalisations concrètes."
                            ariaLabel="Description de l'expérience"
                            className="text-xs sm:text-sm leading-relaxed"
                            style={{ color: mutedText }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* ── BLOCK 5 : PROJETS ── */}
            <section
              ref={(el) => {
                sectionRefs.current.projects = el;
              }}
              onClick={() => selectAndScrollTo('projects')}
              className={`${blockFrameClass('projects')} px-6 sm:px-10 py-10`}
              style={{
                backgroundColor: templateMeta.surfaceBg,
                borderBottom: `1px solid ${borderCol}`,
              }}
            >
              {renderFloatingToolbar('projects')}
              <div className="space-y-5">
                <h2 className="text-xl sm:text-2xl font-bold" style={{ color: templateMeta.inkColor }}>
                  Projets sélectionnés
                </h2>
                {(cv.projects || []).length === 0 ? (
                  <p className="text-xs" style={{ color: mutedText }}>
                    Aucun projet enregistré dans ce CV.
                  </p>
                ) : (
                  <div
                    className={`grid gap-5 ${
                      viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
                    }`}
                  >
                    {cv.projects.slice(0, 6).map((project) => {
                      const meta = data.projectMeta?.[project.id];
                      const titleVal = meta?.title ?? project.title;
                      const descVal = meta?.description ?? project.description;
                      const catVal = meta?.category ?? project.role ?? '';
                      const imgUrl = meta?.imageUrl || '';

                      return (
                        <article
                          key={project.id}
                          className="rounded-[6px] overflow-hidden border flex flex-col"
                          style={{
                            borderColor: borderCol,
                            backgroundColor: templateMeta.canvasBg,
                          }}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPatternId('projects');
                              projectFileRefs.current[project.id]?.click();
                            }}
                            className="relative group/img w-full aspect-[16/10] overflow-hidden flex items-center justify-center border-b cursor-pointer"
                            style={{
                              borderColor: borderCol,
                              backgroundColor: templateMeta.surfaceBg,
                            }}
                          >
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={titleVal}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="text-center p-3 space-y-1" style={{ color: mutedText }}>
                                <ImageIcon size={22} className="mx-auto opacity-65" />
                                <span className="text-[11px] block">Cliquez pour ajouter une image</span>
                              </div>
                            )}
                            <span className="absolute inset-0 bg-[#1e1e1e]/55 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold">
                              {uploadingKey === `proj-${project.id}` ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Upload size={13} />
                              )}
                              <span>{imgUrl ? 'Changer l’image' : 'Ajouter une image'}</span>
                            </span>
                          </button>
                          <input
                            ref={(el) => {
                              projectFileRefs.current[project.id] = el;
                            }}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) void handleUploadProjectImage(project.id, file);
                            }}
                          />
                          <div className="p-4 space-y-1.5">
                            <InlineText
                              value={catVal}
                              onChange={(val) =>
                                onPortfolioChange({
                                  ...data,
                                  projectMeta: {
                                    ...data.projectMeta,
                                    [project.id]: {
                                      ...(meta || { projectId: project.id, category: '' }),
                                      category: val,
                                    },
                                  },
                                })
                              }
                              placeholder="Catégorie"
                              ariaLabel="Catégorie du projet"
                              className="text-[11px] font-semibold uppercase tracking-wide"
                              style={{ color: accent }}
                            />
                            <InlineText
                              value={titleVal}
                              onChange={(val) => {
                                onPortfolioChange({
                                  ...data,
                                  projectMeta: {
                                    ...data.projectMeta,
                                    [project.id]: {
                                      ...(meta || { projectId: project.id, category: '' }),
                                      title: val,
                                    },
                                  },
                                });
                                onCvChange((prev) => ({
                                  ...prev,
                                  projects: prev.projects.map((p) =>
                                    p.id === project.id ? { ...p, title: val } : p
                                  ),
                                }));
                              }}
                              placeholder="Titre du projet"
                              ariaLabel="Titre du projet"
                              className="text-base font-bold"
                              style={{ color: templateMeta.inkColor }}
                            />
                            <InlineText
                              multiline
                              value={descVal}
                              onChange={(val) => {
                                onPortfolioChange({
                                  ...data,
                                  projectMeta: {
                                    ...data.projectMeta,
                                    [project.id]: {
                                      ...(meta || { projectId: project.id, category: '' }),
                                      description: val,
                                    },
                                  },
                                });
                                onCvChange((prev) => ({
                                  ...prev,
                                  projects: prev.projects.map((p) =>
                                    p.id === project.id ? { ...p, description: val } : p
                                  ),
                                }));
                              }}
                              placeholder="Résumé du projet et résultats."
                              ariaLabel="Description du projet"
                              className="text-xs leading-relaxed"
                              style={{ color: mutedText }}
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* ── BLOCK 6 : CONTACT ── */}
            <section
              ref={(el) => {
                sectionRefs.current.contact = el;
              }}
              onClick={() => selectAndScrollTo('contact')}
              className={`${blockFrameClass('contact')} px-6 sm:px-10 py-10 sm:py-12 bg-[#0B1F33] text-white`}
            >
              {renderFloatingToolbar('contact')}
              <div className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-bold text-white">
                  Discutons de votre projet
                </h2>
                <div
                  className={`grid gap-3 ${
                    viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-white/60 mb-0.5">
                      E-mail
                    </div>
                    <InlineText
                      value={cv.personal.email || ''}
                      onChange={(val) =>
                        onCvChange((prev) => ({
                          ...prev,
                          personal: { ...prev.personal, email: val },
                        }))
                      }
                      placeholder="contact@exemple.com"
                      ariaLabel="Adresse e-mail"
                      className="text-sm text-white placeholder:text-white/40"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-white/60 mb-0.5">
                      Téléphone
                    </div>
                    <InlineText
                      value={cv.personal.phone || ''}
                      onChange={(val) =>
                        onCvChange((prev) => ({
                          ...prev,
                          personal: { ...prev.personal, phone: val },
                        }))
                      }
                      placeholder="+33 6 00 00 00 00"
                      ariaLabel="Numéro de téléphone"
                      className="text-sm text-white placeholder:text-white/40"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-white/60 mb-0.5">
                      Ville
                    </div>
                    <InlineText
                      value={cv.personal.location || ''}
                      onChange={(val) =>
                        onCvChange((prev) => ({
                          ...prev,
                          personal: { ...prev.personal, location: val },
                        }))
                      }
                      placeholder="Paris / Remote"
                      ariaLabel="Ville ou localisation"
                      className="text-sm text-white placeholder:text-white/40"
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        </main>

        {/* ──── RIGHT INSPECTOR SIDEBAR : BLOC | PAGE ──── */}
        {rightOpen && (
          <aside
            aria-label="Inspecteur WordPress"
            className="w-[280px] shrink-0 bg-white border-l border-[#e0e0e0] flex flex-col min-h-0 overflow-hidden absolute md:relative inset-y-0 right-0 z-20 shadow-lg md:shadow-none"
          >
            <div className="h-11 shrink-0 border-b border-[#e0e0e0] flex items-center justify-between pr-1">
              <div className="flex h-full">
                <button
                  type="button"
                  onClick={() => setRightTab('block')}
                  className={`px-4 h-full text-[12px] font-medium border-b-2 cursor-pointer transition-colors ${
                    rightTab === 'block'
                      ? 'border-[#3858e9] text-[#1e1e1e]'
                      : 'border-transparent text-[#50575e] hover:text-[#1e1e1e]'
                  }`}
                >
                  Bloc
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('page')}
                  className={`px-4 h-full text-[12px] font-medium border-b-2 cursor-pointer transition-colors ${
                    rightTab === 'page'
                      ? 'border-[#3858e9] text-[#1e1e1e]'
                      : 'border-transparent text-[#50575e] hover:text-[#1e1e1e]'
                  }`}
                >
                  Page
                </button>
              </div>
              <button
                type="button"
                aria-label="Fermer l'inspecteur"
                onClick={() => setRightOpen(false)}
                className="h-7 w-7 rounded-[2px] hover:bg-[#f0f0f0] inline-flex items-center justify-center text-[#50575e] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#e0e0e0]">
              {rightTab === 'block' ? (
                <>
                  {/* Selected block header */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-start gap-2.5">
                      {React.createElement(PATTERN_ICONS[activePattern.id], {
                        size: 18,
                        className: 'text-[#1e1e1e] shrink-0 mt-0.5',
                      })}
                      <div className="min-w-0">
                        <h3 className="text-[13px] font-semibold text-[#1e1e1e]">
                          {activePattern.title}
                        </h3>
                        <p className="text-[11px] text-[#50575e] leading-snug mt-0.5">
                          {activePattern.description}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-[2px] border border-[#e0e0e0] bg-[#f6f7f7] px-2.5 py-2 text-[11px] text-[#1e1e1e] flex items-start gap-1.5">
                      <Lock size={12} className="text-[#3858e9] shrink-0 mt-0.5" />
                      <span>
                        Mise en page verrouillée (<code>contentOnly</code>) : seuls le texte et les images sont modifiables.
                      </span>
                    </div>
                  </div>

                  {/* Quick Inspector actions for active block */}
                  {activePattern.id === 'hero' && (
                    <div className="p-4 space-y-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#50575e]">
                        Image &amp; actions
                      </div>
                      <button
                        type="button"
                        disabled={uploadingKey === 'hero'}
                        onClick={() => heroFileRef.current?.click()}
                        className="w-full h-8 px-3 rounded-[2px] border border-[#3858e9] text-[#3858e9] hover:bg-[#f4f6ff] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {uploadingKey === 'hero' ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Upload size={13} />
                        )}
                        <span>Remplacer le portrait</span>
                      </button>
                      <div>
                        <label className="block text-[11px] text-[#50575e] mb-1">
                          Texte bouton principal
                        </label>
                        <input
                          type="text"
                          value={data.ctaPrimaryLabel || ''}
                          onChange={(e) =>
                            onPortfolioChange({ ...data, ctaPrimaryLabel: e.target.value })
                          }
                          className={INSPECTOR_INPUT}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#50575e] mb-1">
                          Texte bouton secondaire
                        </label>
                        <input
                          type="text"
                          value={data.ctaSecondaryLabel || ''}
                          onChange={(e) =>
                            onPortfolioChange({ ...data, ctaSecondaryLabel: e.target.value })
                          }
                          className={INSPECTOR_INPUT}
                        />
                      </div>
                    </div>
                  )}

                  {activePattern.id === 'about' && (
                    <div className="p-4 space-y-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#50575e]">
                        Média du bloc
                      </div>
                      <button
                        type="button"
                        disabled={uploadingKey === 'about'}
                        onClick={() => aboutFileRef.current?.click()}
                        className="w-full h-8 px-3 rounded-[2px] border border-[#3858e9] text-[#3858e9] hover:bg-[#f4f6ff] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {uploadingKey === 'about' ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Upload size={13} />
                        )}
                        <span>Remplacer la photo</span>
                      </button>
                    </div>
                  )}

                  {activePattern.id === 'projects' && (
                    <div className="p-4 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#50575e]">
                        Images des projets
                      </div>
                      <p className="text-[11px] text-[#50575e] leading-snug">
                        Cliquez directement sur l’image d’une carte projet au centre pour la remplacer.
                      </p>
                    </div>
                  )}

                  {/* Gutenberg markup export for active block */}
                  <div className="p-4 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#50575e]">
                      Export Gutenberg
                    </div>
                    <div className="text-[10.5px] font-mono text-[#757575] truncate">
                      {activePattern.slug}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          `ins-${activePattern.id}`,
                          activePatternMarkup,
                          `Motif « ${activePattern.shortLabel} » copié.`
                        )
                      }
                      className="w-full h-8 px-3 rounded-[2px] border border-[#dcdcde] bg-white hover:bg-[#f6f7f7] text-[#1e1e1e] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === `ins-${activePattern.id}` ? (
                        <Check size={13} className="text-[#3858e9]" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>
                        {copiedKey === `ins-${activePattern.id}`
                          ? 'Bloc copié'
                          : 'Copier ce bloc HTML'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCodePreview((prev) => !prev)}
                      className="w-full py-1.5 flex items-center justify-between text-[11px] font-medium text-[#3858e9] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Code2 size={12} />
                        <span>{showCodePreview ? 'Masquer le code' : 'Voir le code HTML'}</span>
                      </span>
                      {showCodePreview ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                    {showCodePreview && (
                      <pre className="p-2.5 rounded-[2px] bg-[#1e1e1e] text-[#e0e0e0] text-[10px] leading-relaxed font-mono overflow-x-auto max-h-48">
                        {activePatternMarkup}
                      </pre>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="p-4 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#50575e]">
                      Thème de blocs (theme.json v3)
                    </div>
                    <div className="text-[12px] font-semibold text-[#1e1e1e]">
                      {templateMeta.name}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {themeJson.settings.color.palette.map((swatch) => (
                        <div
                          key={swatch.slug}
                          className="border border-[#e0e0e0] rounded-[2px] overflow-hidden"
                        >
                          <div
                            className="h-7 w-full"
                            style={{ backgroundColor: swatch.color }}
                          />
                          <div className="px-1.5 py-1 text-[9.5px] text-[#50575e] truncate">
                            {swatch.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 space-y-2 text-[11px] text-[#50575e]">
                    <div className="font-semibold uppercase tracking-wide">
                      Mise en page
                    </div>
                    <div className="flex justify-between">
                      <span>Largeur contenu</span>
                      <span className="font-mono text-[#1e1e1e]">
                        {themeJson.settings.layout.contentSize}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Largeur étendue</span>
                      <span className="font-mono text-[#1e1e1e]">
                        {themeJson.settings.layout.wideSize}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Verrouillage</span>
                      <span className="font-mono text-[#3858e9]">contentOnly</span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#50575e]">
                      Exporter vers WordPress
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          'full-page',
                          fullMarkup,
                          'HTML Gutenberg complet copié dans le presse-papiers.'
                        )
                      }
                      className="w-full h-8 px-3 rounded-[2px] bg-[#3858e9] hover:bg-[#2145e6] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'full-page' ? <Check size={13} /> : <Copy size={13} />}
                      <span>
                        {copiedKey === 'full-page' ? 'Copié' : 'Copier HTML complet'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadThemeJson}
                      className="w-full h-8 px-3 rounded-[2px] border border-[#dcdcde] bg-white hover:bg-[#f6f7f7] text-[#1e1e1e] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} className="text-[#3858e9]" />
                      <span>Télécharger theme.json</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
