import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  History,
  Image as ImageIcon,
  Inbox,
  LayoutList,
  Layers,
  Link2,
  ListTree,
  Loader2,
  Lock,
  Mail,
  Maximize2,
  Menu,
  MessageCircle,
  Monitor,
  Palette,
  PanelRight,
  Plus,
  Redo2,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  CVDocument,
  OnlineCvAnalytics,
  OnlineCVRecord,
  OnlineCvMessageRecord,
  PortfolioData,
  PortfolioFooterConfig,
  PortfolioRevisionDetailRecord,
  PortfolioSection,
  PortfolioSectionBlock,
  PortfolioSectionType,
  PortfolioThemeId,
} from '../../types/wemantche';
import { PORTFOLIO_TEMPLATES, getPortfolioTemplateMeta } from '../../data/portfolioTemplates';
import { buildThemeJsonForPortfolioTheme } from '../../data/gutenbergThemeJson';
import {
  addSectionToList,
  buildDefaultSectionsFromPortfolio,
  duplicateSectionInList,
  moveSectionInList,
  moveSectionToIndex,
  PORTFOLIO_SECTION_CATALOG,
  removeSectionFromList,
  syncLegacyFromSections,
  toggleSectionEnabledInList,
  updateSectionInList,
} from '../../utils/portfolioSchema';
import {
  buildLockedPortfolioPatterns,
  serializePatternToGutenbergHtml,
  serializePortfolioToGutenbergHtml,
  serializeSectionToGutenbergHtml,
} from '../../utils/gutenbergBlocks';
import {
  compressPortfolioImage,
  upsertHeroGalleryImage,
} from '../../utils/portfolioHelpers';
import { formatExpiryDateFr, formatSubscriptionPriceLabel } from '../../utils/subscriptions';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { ClassicA4ProjectsShowcase } from '../portfolio/sharedPortfolio';
import { CVRenderer } from '../renderers/CVRenderer';
import { ResponsivePreviewFrame } from './ResponsivePreviewFrame';
import { PortfolioNavbarEditor } from './PortfolioNavbarEditor';
import { PortfolioSectionsManager } from './PortfolioSectionsManager';
import { PortfolioContentEditor, PortfolioEditorTab } from './PortfolioContentEditor';
import { PortfolioThemePanel } from './PortfolioThemePanel';
import { PortfolioFaviconPicker } from './PortfolioFaviconPicker';
import { PortfolioFreeBlocksEditor } from './PortfolioFreeBlocksEditor';
import { PortfolioBlockStyleEditor } from './PortfolioBlockStyleEditor';
import { OnlineCvAnalyticsPanel } from './OnlineCvAnalyticsPanel';
import { OnlineCvMessagesPanel } from './OnlineCvMessagesPanel';
import { OnlineCvHistoryPanel } from './OnlineCvHistoryPanel';
import {
  buildOnlineCvShareLinks,
  computeOnlineCvReadiness,
  isShortDisplayUrl,
  resolveBlockEditorTarget,
} from '../../utils/onlineCvUx';
import {
  buildManagedItemsPatch,
  getEffectiveSectionItems,
} from '../../utils/portfolioSectionEditors';

const ALL_SECTION_TYPES = Object.keys(PORTFOLIO_SECTION_CATALOG) as PortfolioSectionType[];

const INSPECTOR_INPUT =
  'w-full rounded-[2px] border border-[#8c8f94] bg-white px-2.5 py-1.5 text-xs text-[#1e1e1e] placeholder:text-[#757575] focus:outline-none focus:border-[#3858e9] focus:ring-1 focus:ring-[#3858e9] transition-colors';

const CORE_CONTENT_TABS: { id: PortfolioEditorTab; label: string }[] = [
  { id: 'projects', label: 'Projets' },
  { id: 'services', label: 'Services' },
  { id: 'stats', label: 'Chiffres' },
  { id: 'social-proof', label: 'Avis & Équipe' },
  { id: 'gallery', label: 'Galerie' },
];

type SpecialBlockId = '__header__' | '__hero__' | '__contact__';
type ActivityDrawerId = 'stats' | 'messages' | 'historique' | null;

export interface GutenbergBlockEditorPanelProps {
  cvList: CVDocument[];
  selectedCv: CVDocument | null;
  selectedCvId: string;
  onSelectCvId: (id: string) => void;
  onOpenCreateCv: () => void;
  themeId: PortfolioThemeId;
  onChooseTheme: (themeId: PortfolioThemeId) => void;
  data: PortfolioData | null;
  previewDoc: CVDocument | null;
  onPortfolioChange: (next: PortfolioData) => void;
  onCvChange: (updater: (prev: CVDocument) => CVDocument) => void;
  onUploadImage: (dataUrl: string) => Promise<{ url: string; storage: 'inline' | 'upload' }>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  onPublish: () => void;
  saving: boolean;
  canPublish: boolean;
  hasUnsavedChanges?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenFullscreenPreview: () => void;
  // Link & publication state
  slugInput: string;
  onSlugInputChange: (val: string) => void;
  cleanSlug: string;
  slugError?: string | null;
  liveUrl: string;
  isPublic: boolean;
  onIsPublicChange: (val: boolean) => void;
  showContact: boolean;
  onShowContactChange: (val: boolean) => void;
  allowPdfDownload: boolean;
  onAllowPdfDownloadChange: (val: boolean) => void;
  existingForSelected: OnlineCVRecord | null;
  onlineCvMap: Map<string, OnlineCVRecord>;
  copiedSlug: string | null;
  onCopySlug: (slug: string) => void;
  deletingId: string | null;
  onDeleteOnlineCv: (record: OnlineCVRecord) => void;
  statusLabel: string;
  // Subscription & navigation
  hasActiveSubscription: boolean;
  subscriptionExpiresAt?: string | null;
  onlinePlanPriceXof: number;
  onlinePlanDurationDays: number;
  isAdmin: boolean;
  onGoToCredits: () => void;
  onGoToSettings: () => void;
  onGoToTalents: () => void;
  // Activity drawers
  unreadMessagesCount: number;
  onUnreadCountChange: (count: number) => void;
  fetchAnalytics: (onlineCvId: string, days: number) => Promise<OnlineCvAnalytics | null>;
  fetchMessages: (
    onlineCvId: string,
    unreadOnly?: boolean
  ) => Promise<{ messages: OnlineCvMessageRecord[]; unreadCount: number }>;
  onToggleMessageRead: (onlineCvId: string, messageId: string, isRead: boolean) => Promise<void>;
  onDeleteMessage: (onlineCvId: string, messageId: string) => Promise<void>;
  fetchRevisions: (onlineCvId: string) => Promise<PortfolioRevisionDetailRecord[]>;
  onRollbackRevision: (
    onlineCvId: string,
    revisionId: string
  ) => Promise<{
    onlineCv: OnlineCVRecord;
    snapshot: CVDocument;
    slugConflict?: boolean;
    requestedSlug?: string;
  }>;
  onRevisionRestored: (result: {
    onlineCv: OnlineCVRecord;
    snapshot: CVDocument;
    slugConflict?: boolean;
    requestedSlug?: string;
  }) => void;
}

export function GutenbergBlockEditorPanel(props: GutenbergBlockEditorPanelProps) {
  const {
    cvList,
    selectedCv,
    selectedCvId,
    onSelectCvId,
    onOpenCreateCv,
    themeId,
    onChooseTheme,
    data,
    previewDoc,
    onPortfolioChange,
    onCvChange,
    onUploadImage,
    onNotify,
    onPublish,
    saving,
    canPublish,
    hasUnsavedChanges = false,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
    onOpenFullscreenPreview,
    slugInput,
    onSlugInputChange,
    cleanSlug,
    slugError = null,
    liveUrl,
    isPublic,
    onIsPublicChange,
    showContact,
    onShowContactChange,
    allowPdfDownload,
    onAllowPdfDownloadChange,
    existingForSelected,
    onlineCvMap,
    copiedSlug,
    onCopySlug,
    deletingId,
    onDeleteOnlineCv,
    statusLabel,
    hasActiveSubscription,
    subscriptionExpiresAt,
    onlinePlanPriceXof,
    onlinePlanDurationDays,
    isAdmin,
    onGoToCredits,
    onGoToSettings,
    onGoToTalents,
    unreadMessagesCount,
    onUnreadCountChange,
    fetchAnalytics,
    fetchMessages,
    onToggleMessageRead,
    onDeleteMessage,
    fetchRevisions,
    onRollbackRevision,
    onRevisionRestored,
  } = props;

  const [selectedBlockId, setSelectedBlockId] = useState<string>('__hero__');
  // Collapsed by default so the live portfolio canvas gets full breathing room on desktop
  const [leftOpen, setLeftOpen] = useState(false);
  const [leftTab, setLeftTab] = useState<'list' | 'inserter'>('list');
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );
  const [rightTab, setRightTab] = useState<'block' | 'page'>('block');
  const [pageSubTab, setPageSubTab] = useState<'modele' | 'design' | 'lien'>('lien');
  const [coreContentTab, setCoreContentTab] = useState<PortfolioEditorTab>('projects');
  const [blockEditMode, setBlockEditMode] = useState<'section' | 'content' | 'blocks' | 'style'>('section');
  const [activityDrawer, setActivityDrawer] = useState<ActivityDrawerId>(null);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [showAdvancedWp, setShowAdvancedWp] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [sectionSearch, setSectionSearch] = useState('');
  const [dragSectionId, setDragSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const slugInputRef = useRef<HTMLInputElement | null>(null);

  const templateMeta = useMemo(() => getPortfolioTemplateMeta(themeId), [themeId]);

  const sections: PortfolioSection[] = useMemo(() => {
    if (!data || !selectedCv) return [];
    const raw =
      Array.isArray(data.sections) && data.sections.length > 0
        ? data.sections
        : buildDefaultSectionsFromPortfolio(selectedCv, data);
    return [...raw].sort((a, b) => a.order - b.order);
  }, [data, selectedCv]);

  const selectedSection = useMemo(
    () =>
      selectedBlockId && !selectedBlockId.startsWith('__')
        ? sections.find((s) => s.id === selectedBlockId) || null
        : null,
    [sections, selectedBlockId]
  );

  const readiness = useMemo(
    () =>
      computeOnlineCvReadiness({
        cv: selectedCv,
        data,
        sections,
        cleanSlug,
        existingRecord: existingForSelected,
        hasUnsavedChanges,
      }),
    [selectedCv, data, sections, cleanSlug, existingForSelected, hasUnsavedChanges]
  );

  const shareLinks = useMemo(
    () =>
      buildOnlineCvShareLinks(
        existingForSelected
          ? `${typeof window !== 'undefined' ? window.location.origin : ''}/?cv=${encodeURIComponent(existingForSelected.slug)}`
          : liveUrl,
        selectedCv?.personal.fullName || selectedCv?.docTitle
      ),
    [existingForSelected, liveUrl, selectedCv?.personal.fullName, selectedCv?.docTitle]
  );

  const shortPublishedUrl = useMemo(
    () =>
      existingForSelected
        ? isShortDisplayUrl(
            `${typeof window !== 'undefined' ? window.location.origin : ''}/?cv=${encodeURIComponent(existingForSelected.slug)}`,
            existingForSelected.slug
          )
        : isShortDisplayUrl(liveUrl, cleanSlug),
    [existingForSelected, liveUrl, cleanSlug]
  );

  const themeJson = useMemo(
    () => buildThemeJsonForPortfolioTheme(themeId, data?.style?.accentColor),
    [themeId, data?.style?.accentColor]
  );

  const fullMarkup = useMemo(
    () => (selectedCv && data ? serializePortfolioToGutenbergHtml(selectedCv, data) : ''),
    [selectedCv, data]
  );

  const selectedBlockMarkup = useMemo(() => {
    if (!selectedCv || !data) return '';
    if (selectedBlockId === '__hero__') {
      const pat = buildLockedPortfolioPatterns(selectedCv, data).find((p) => p.id === 'hero');
      return pat ? serializePatternToGutenbergHtml(pat) : '';
    }
    if (selectedBlockId === '__contact__') {
      const pat = buildLockedPortfolioPatterns(selectedCv, data).find((p) => p.id === 'contact');
      return pat ? serializePatternToGutenbergHtml(pat) : '';
    }
    if (selectedSection) {
      return serializeSectionToGutenbergHtml(selectedSection, selectedCv, data);
    }
    return fullMarkup;
  }, [selectedCv, data, selectedBlockId, selectedSection, fullMarkup]);

  const handleCopy = async (key: string, text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(msg, 'success');
      window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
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

  const scrollCanvasToBlock = (blockId: string) => {
    const targetId =
      blockId === '__header__'
        ? null
        : blockId === '__hero__'
          ? 'pf-hero'
          : blockId === '__contact__'
            ? 'pf-contact'
            : `pf-section-${blockId}`;
    if (targetId) {
      const el =
        document.getElementById(targetId) ||
        document.querySelector(`[data-wp-block-id="${blockId}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const openLinkSettings = () => {
    setRightTab('page');
    setPageSubTab('lien');
    setRightOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setLeftOpen(false);
    }
    window.setTimeout(() => slugInputRef.current?.focus(), 100);
  };

  const handlePublishClick = () => {
    if (!selectedCv) {
      onOpenCreateCv();
      return;
    }
    if (slugError || cleanSlug.length < 3) {
      openLinkSettings();
      onNotify(
        slugError || 'Choisissez d’abord un lien personnalisé d’au moins 3 caractères.',
        'error'
      );
      return;
    }
    onPublish();
  };

  const handleNextReadinessAction = () => {
    switch (readiness.nextActionTarget) {
      case 'hero':
        handleSelectBlock('__hero__');
        break;
      case 'sections':
        setLeftTab('inserter');
        setLeftOpen(true);
        break;
      case 'contact':
        handleSelectBlock('__contact__');
        break;
      case 'lien':
        openLinkSettings();
        break;
      case 'publish':
        handlePublishClick();
        break;
      default:
        if (existingForSelected) onCopySlug(existingForSelected.slug);
        break;
    }
  };

  const handleSelectBlock = (blockId: string) => {
    setSelectedBlockId(blockId);
    setRightTab('block');
    if (!blockId.startsWith('__')) {
      const sec = sections.find((s) => s.id === blockId);
      const target = resolveBlockEditorTarget(sec?.type);
      setBlockEditMode(target.mode);
      if (target.coreTab) setCoreContentTab(target.coreTab);
    } else {
      setBlockEditMode('section');
    }
    setRightOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setLeftOpen(false);
    }
    scrollCanvasToBlock(blockId);
  };

  const commitSections = (nextSections: PortfolioSection[]) => {
    if (!data) return;
    onPortfolioChange(syncLegacyFromSections(data, nextSections));
  };

  const handleAddSection = (type: PortfolioSectionType) => {
    if (!data || !selectedCv) return;
    const { next, added } = addSectionToList(sections, type, data, selectedCv);
    commitSections(next);
    setSelectedBlockId(added.id);
    setRightTab('block');
    setBlockEditMode('section');
    setRightOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setLeftOpen(false);
    }
    onNotify(`Section « ${PORTFOLIO_SECTION_CATALOG[type].label} » ajoutée.`, 'success');
    window.setTimeout(() => scrollCanvasToBlock(added.id), 120);
  };

  const handleMoveSection = (sectionId: string, direction: 'up' | 'down') => {
    commitSections(moveSectionInList(sections, sectionId, direction));
  };

  const handleToggleSection = (sectionId: string) => {
    const target = sections.find((s) => s.id === sectionId);
    commitSections(toggleSectionEnabledInList(sections, sectionId));
    if (target) {
      onNotify(
        target.enabled
          ? `Section « ${target.title} » masquée.`
          : `Section « ${target.title} » affichée.`,
        'info'
      );
    }
  };

  const handleCopySectionHtml = (sectionId: string) => {
    if (!selectedCv || !data) return;
    const sec = sections.find((s) => s.id === sectionId);
    if (!sec) return;
    void handleCopy(
      `sec-${sectionId}`,
      serializeSectionToGutenbergHtml(sec, selectedCv, data),
      `Bloc « ${sec.title} » copié au format Gutenberg.`
    );
  };

  const handleHeroFileUpload = async (file: File) => {
    if (!data) return;
    setHeroUploading(true);
    try {
      const compressed = await compressPortfolioImage(file);
      const uploaded = await onUploadImage(compressed);
      const res = upsertHeroGalleryImage(data.galleryImages || [], uploaded, file.name);
      if (!res.ok) {
        onNotify(res.error, 'error');
        return;
      }
      onPortfolioChange({ ...data, galleryImages: res.next });
      onNotify('Portrait mis à jour.', 'success');
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : 'Erreur lors de l’import de la photo.',
        'error'
      );
    } finally {
      setHeroUploading(false);
    }
  };

  const filteredSectionTypes = useMemo(() => {
    const q = sectionSearch.trim().toLowerCase();
    if (!q) return ALL_SECTION_TYPES;
    return ALL_SECTION_TYPES.filter((type) => {
      const meta = PORTFOLIO_SECTION_CATALOG[type];
      return (
        meta.label.toLowerCase().includes(q) ||
        meta.description.toLowerCase().includes(q) ||
        type.toLowerCase().includes(q)
      );
    });
  }, [sectionSearch]);

  const previewFrameClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full'
      : viewport === 'tablet'
        ? 'w-[780px] max-w-full'
        : 'w-full max-w-[1180px]';

  const blockLabel = (id: string) => {
    if (id === '__header__') return 'En-tête & Menu';
    if (id === '__hero__') return 'Héro & Identité';
    if (id === '__contact__') return 'Contact & Pied de page';
    const sec = sections.find((s) => s.id === id);
    return sec?.title || sec?.type || 'Bloc';
  };

  const handleUpdateHeroField = (
    field:
      | 'headline'
      | 'subheadline'
      | 'quoteText'
      | 'ctaPrimaryLabel'
      | 'ctaSecondaryLabel'
      | 'badgeLabel'
      | 'availabilityText'
      | 'signatureName',
    value: string
  ) => {
    if (!data) return;
    onPortfolioChange({ ...data, [field]: value });
  };

  const handleUpdatePersonalField = (
    field: 'fullName' | 'title' | 'email' | 'phone' | 'location' | 'summary',
    value: string
  ) => {
    onCvChange((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value },
    }));
  };

  const handleUpdateFooterField = (patch: Partial<PortfolioFooterConfig>) => {
    if (!data) return;
    onPortfolioChange({
      ...data,
      footer: {
        ...(data.footer || {}),
        ...patch,
      },
    });
  };

  const handleUpdateSectionField = (
    sectionId: string,
    field: 'title' | 'subtitle' | 'body',
    value: string
  ) => {
    if (!data) return;
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    if (field === 'body') {
      commitSections(
        updateSectionInList(sections, sectionId, {
          data: { ...(target.data || {}), body: value },
        })
      );
    } else {
      commitSections(updateSectionInList(sections, sectionId, { [field]: value }));
    }
  };

  const handleUpdateSectionDataField = (
    sectionId: string,
    patch: Record<string, unknown>
  ) => {
    if (!data) return;
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    commitSections(
      updateSectionInList(sections, sectionId, {
        data: { ...(target.data || {}), ...patch },
      })
    );
  };

  const handleUpdateSectionItemField = (
    sectionId: string,
    itemIndex: number,
    patch: Record<string, unknown>
  ) => {
    if (!data || !selectedCv) return;
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    const seeded = getEffectiveSectionItems(target, selectedCv, data);
    if (itemIndex < 0 || itemIndex >= seeded.length) return;
    const nextItems = seeded.map((item, idx) =>
      idx === itemIndex ? { ...item, ...patch } : item
    );
    commitSections(
      updateSectionInList(sections, sectionId, {
        data: {
          ...(target.data || {}),
          ...buildManagedItemsPatch(nextItems),
        },
      })
    );
  };

  const handleDuplicateSection = (sectionId: string) => {
    const { next, added } = duplicateSectionInList(sections, sectionId);
    if (!added) return;
    commitSections(next);
    setSelectedBlockId(added.id);
    setRightTab('block');
    setBlockEditMode('section');
    onNotify(`Section « ${added.title} » dupliquée.`, 'success');
    window.setTimeout(() => scrollCanvasToBlock(added.id), 120);
  };

  const handleDeleteSection = (sectionId: string) => {
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    const next = removeSectionFromList(sections, sectionId);
    commitSections(next);
    if (selectedBlockId === sectionId) {
      setSelectedBlockId(next[0]?.id || '__hero__');
    }
    onNotify(`Section « ${target.title} » supprimée.`, 'info');
  };

  const handleAddTextBlockToSection = (sectionId: string) => {
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    const existingBlocks = Array.isArray(target.data?.blocks)
      ? (target.data.blocks as PortfolioSectionBlock[])
      : [];
    const newBlock: PortfolioSectionBlock = {
      id: `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'text',
      body: 'Nouveau paragraphe — cliquez ici pour modifier ou effacer ce texte.',
    };
    commitSections(
      updateSectionInList(sections, sectionId, {
        data: { ...(target.data || {}), blocks: [...existingBlocks, newBlock] },
      })
    );
    setSelectedBlockId(sectionId);
    onNotify('Paragraphe ajouté dans la section.', 'success');
  };

  const handleUpdateFreeBlock = (
    sectionId: string,
    blockIndex: number,
    patch: Partial<PortfolioSectionBlock>
  ) => {
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    const existingBlocks = Array.isArray(target.data?.blocks)
      ? (target.data.blocks as PortfolioSectionBlock[])
      : [];
    if (blockIndex < 0 || blockIndex >= existingBlocks.length) return;
    const nextBlocks = existingBlocks.map((b, idx) =>
      idx === blockIndex ? { ...b, ...patch } : b
    );
    commitSections(
      updateSectionInList(sections, sectionId, {
        data: { ...(target.data || {}), blocks: nextBlocks },
      })
    );
  };

  const handleRemoveFreeBlock = (sectionId: string, blockIndex: number) => {
    const target = sections.find((s) => s.id === sectionId);
    if (!target) return;
    const existingBlocks = Array.isArray(target.data?.blocks)
      ? (target.data.blocks as PortfolioSectionBlock[])
      : [];
    const nextBlocks = existingBlocks.filter((_, idx) => idx !== blockIndex);
    commitSections(
      updateSectionInList(sections, sectionId, {
        data: { ...(target.data || {}), blocks: nextBlocks },
      })
    );
    onNotify('Bloc supprimé.', 'info');
  };

  const handleOpenInserter = () => {
    setLeftTab('inserter');
    setLeftOpen(true);
  };

  const blockEditorBridge = useMemo(
    () => ({
      selectedBlockId,
      onSelectBlock: handleSelectBlock,
      onMoveSection: handleMoveSection,
      onToggleSection: handleToggleSection,
      onDuplicateSection: handleDuplicateSection,
      onDeleteSection: handleDeleteSection,
      onAddTextBlockToSection: handleAddTextBlockToSection,
      onUpdateFreeBlock: handleUpdateFreeBlock,
      onRemoveFreeBlock: handleRemoveFreeBlock,
      onOpenInserter: handleOpenInserter,
      onCopySectionHtml: handleCopySectionHtml,
      onUpdateHeroField: handleUpdateHeroField,
      onUpdatePersonalField: handleUpdatePersonalField,
      onUpdateFooterField: handleUpdateFooterField,
      onUpdateSectionField: handleUpdateSectionField,
      onUpdateSectionDataField: handleUpdateSectionDataField,
      onUpdateSectionItemField: handleUpdateSectionItemField,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedBlockId, sections, data, selectedCv]
  );

  return (
    <div
      className="h-[calc(100dvh-56px)] min-h-[520px] flex flex-col w-full max-w-full overflow-hidden bg-[#f0f0f0] text-[#1e1e1e]"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }}
    >
      <input
        ref={heroFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleHeroFileUpload(f);
        }}
      />

      {/* ════════ WORDPRESS GUTENBERG TOP TOOLBAR ════════ */}
      <header className="shrink-0 bg-white border-b border-[#e0e0e0] z-30">
        <div className="h-[52px] px-2 sm:px-3 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: Add section + Structure + Undo/Redo + CV Selector */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 md:flex-initial">
          <button
            type="button"
            title="Ajouter une section"
            aria-label="Ajouter une section"
            aria-pressed={leftOpen && leftTab === 'inserter'}
            onClick={() => {
              if (leftOpen && leftTab === 'inserter') setLeftOpen(false);
              else {
                setLeftTab('inserter');
                setLeftOpen(true);
              }
            }}
            className={`h-8 px-2.5 shrink-0 rounded-[4px] inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
              leftOpen && leftTab === 'inserter'
                ? 'bg-[#1e1e1e] text-white'
                : 'bg-[#3858e9] hover:bg-[#2145e6] text-white'
            }`}
          >
            <Plus size={15} strokeWidth={2.3} />
            <span className="hidden sm:inline">Section</span>
          </button>

          <button
            type="button"
            title="Plan de la page"
            aria-label="Plan des sections"
            aria-pressed={leftOpen && leftTab === 'list'}
            onClick={() => {
              if (leftOpen && leftTab === 'list') setLeftOpen(false);
              else {
                setLeftTab('list');
                setLeftOpen(true);
              }
            }}
            className={`h-8 px-2 shrink-0 rounded-[4px] inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
              leftOpen && leftTab === 'list'
                ? 'bg-[#1e1e1e] text-white'
                : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
            }`}
          >
            <ListTree size={15} />
            <span className="hidden xl:inline">Plan</span>
          </button>

          <div className="hidden sm:flex items-center gap-0.5 pl-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Annuler (Ctrl+Z)"
              aria-label="Annuler"
              className="h-8 w-8 rounded-[4px] inline-flex items-center justify-center text-[#1e1e1e] hover:bg-[#f0f0f0] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Rétablir (Ctrl+Y)"
              aria-label="Rétablir"
              className="h-8 w-8 rounded-[4px] inline-flex items-center justify-center text-[#1e1e1e] hover:bg-[#f0f0f0] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Redo2 size={15} />
            </button>
          </div>

          <div className="h-5 w-px bg-[#e0e0e0] mx-1 hidden md:block" />

          {/* Active CV switcher */}
          <div className="flex items-center gap-1 min-w-0">
            <select
              aria-label="Choisir le CV en ligne"
              value={selectedCvId}
              onChange={(e) => onSelectCvId(e.target.value)}
              className="h-8 w-full min-w-0 max-w-[165px] sm:max-w-[210px] rounded-[4px] border border-[#dcdcde] bg-[#f6f7f7] px-2 text-[12px] font-medium text-[#1e1e1e] focus:outline-none focus:border-[#3858e9] truncate"
            >
              {cvList.map((doc) => {
                const rec = onlineCvMap.get(doc.id);
                const label = doc.docTitle || doc.personal.fullName || 'CV sans titre';
                return (
                  <option key={doc.id} value={doc.id}>
                    {label} · {rec ? (rec.isPublic ? 'En ligne' : 'Privé') : 'Brouillon'}
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              title="Créer un nouveau CV"
              aria-label="Nouveau CV"
              onClick={onOpenCreateCv}
              className="hidden sm:inline-flex h-8 w-8 rounded-[4px] border border-[#dcdcde] bg-white hover:bg-[#f6f7f7] items-center justify-center text-[#1e1e1e] cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {/* Center: Quick Model Selector */}
        <div className="hidden xl:flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-[4px] bg-[#f6f7f7] border border-[#e0e0e0]">
            <Palette size={13} className="text-[#3858e9] shrink-0" />
            <select
              aria-label="Choisir le modèle"
              value={themeId}
              onChange={(e) => onChooseTheme(e.target.value as PortfolioThemeId)}
              className="bg-transparent text-[12px] font-medium text-[#1e1e1e] focus:outline-none cursor-pointer"
            >
              {PORTFOLIO_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right: Viewport + Activity Drawers + Inspector + Publish */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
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

          {/* Stats / Messages / Historique integrated drawers (desktop & tablet) */}
          <button
            type="button"
            title="Statistiques"
            aria-label="Statistiques"
            onClick={() => setActivityDrawer((p) => (p === 'stats' ? null : 'stats'))}
            className={`hidden md:inline-flex h-8 w-8 rounded-[2px] items-center justify-center cursor-pointer transition-colors ${
              activityDrawer === 'stats'
                ? 'bg-[#1e1e1e] text-white'
                : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
            }`}
          >
            <BarChart3 size={15} />
          </button>

          <button
            type="button"
            title="Messages reçus"
            aria-label="Messages reçus"
            onClick={() => setActivityDrawer((p) => (p === 'messages' ? null : 'messages'))}
            className={`relative hidden md:inline-flex h-8 w-8 rounded-[2px] items-center justify-center cursor-pointer transition-colors ${
              activityDrawer === 'messages'
                ? 'bg-[#1e1e1e] text-white'
                : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
            }`}
          >
            <Inbox size={15} />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            title="Historique & restauration"
            aria-label="Historique"
            onClick={() => setActivityDrawer((p) => (p === 'historique' ? null : 'historique'))}
            className={`hidden md:inline-flex h-8 w-8 rounded-[2px] items-center justify-center cursor-pointer transition-colors ${
              activityDrawer === 'historique'
                ? 'bg-[#1e1e1e] text-white'
                : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
            }`}
          >
            <History size={15} />
          </button>

          <button
            type="button"
            title="Aperçu plein écran"
            aria-label="Aperçu plein écran"
            onClick={onOpenFullscreenPreview}
            className="hidden sm:inline-flex h-8 w-8 rounded-[2px] items-center justify-center text-[#1e1e1e] hover:bg-[#f0f0f0] cursor-pointer"
          >
            <Maximize2 size={14} />
          </button>

          <button
            type="button"
            title="Réglages de la section ou de la page"
            aria-label="Réglages"
            aria-pressed={rightOpen}
            onClick={() => {
              setRightOpen((prev) => {
                const next = !prev;
                if (next && typeof window !== 'undefined' && window.innerWidth < 1024) {
                  setLeftOpen(false);
                }
                return next;
              });
            }}
            className={`h-8 px-2 rounded-[4px] inline-flex items-center gap-1 text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
              rightOpen ? 'bg-[#1e1e1e] text-white' : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
            }`}
          >
            <PanelRight size={15} />
            <span className="hidden xl:inline">Réglages</span>
          </button>

          <button
            type="button"
            disabled={saving || !canPublish}
            onClick={handlePublishClick}
            className="h-8 px-3 sm:px-3.5 rounded-[4px] bg-[#3858e9] hover:bg-[#2145e6] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            {saving ? (
              <Loader2 size={13} className="animate-spin" />
            ) : isPublic && !hasActiveSubscription ? (
              <Lock size={12} />
            ) : (
              <Globe size={13} />
            )}
            <span className="hidden min-[400px]:inline">
              {existingForSelected
                ? hasUnsavedChanges
                  ? 'Mettre à jour'
                  : 'À jour'
                : 'Publier'}
            </span>
          </button>
        </div>
        </div>

        {/* Mobile secondary toolbar: zero clipping, all controls 1 tap away */}
        <div className="md:hidden px-2 py-1.5 border-t border-[#f0f0f0] bg-[#fafafa] flex items-center justify-between gap-1.5 overflow-x-auto">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              aria-label="Annuler"
              className="h-7 w-7 rounded-[2px] border border-[#e0e0e0] bg-white inline-flex items-center justify-center text-[#1e1e1e] disabled:opacity-35 cursor-pointer"
            >
              <Undo2 size={13} />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label="Rétablir"
              className="h-7 w-7 rounded-[2px] border border-[#e0e0e0] bg-white inline-flex items-center justify-center text-[#1e1e1e] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 size={13} />
            </button>
            <button
              type="button"
              onClick={onOpenCreateCv}
              aria-label="Nouveau CV"
              className="sm:hidden h-7 w-7 rounded-[2px] border border-[#e0e0e0] bg-white inline-flex items-center justify-center text-[#1e1e1e] cursor-pointer"
            >
              <Plus size={13} />
            </button>
          </div>

          <select
            aria-label="Modèle actif"
            value={themeId}
            onChange={(e) => onChooseTheme(e.target.value as PortfolioThemeId)}
            className="h-7 min-w-0 flex-1 max-w-[165px] rounded-[2px] border border-[#dcdcde] bg-white px-1.5 text-[11px] font-medium text-[#1e1e1e] focus:outline-none focus:border-[#3858e9]"
          >
            {PORTFOLIO_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label="Statistiques"
              onClick={() => setActivityDrawer((p) => (p === 'stats' ? null : 'stats'))}
              className={`h-7 w-7 rounded-[2px] border inline-flex items-center justify-center cursor-pointer ${
                activityDrawer === 'stats'
                  ? 'border-[#1e1e1e] bg-[#1e1e1e] text-white'
                  : 'border-[#e0e0e0] bg-white text-[#1e1e1e]'
              }`}
            >
              <BarChart3 size={13} />
            </button>
            <button
              type="button"
              aria-label="Messages reçus"
              onClick={() => setActivityDrawer((p) => (p === 'messages' ? null : 'messages'))}
              className={`relative h-7 w-7 rounded-[2px] border inline-flex items-center justify-center cursor-pointer ${
                activityDrawer === 'messages'
                  ? 'border-[#1e1e1e] bg-[#1e1e1e] text-white'
                  : 'border-[#e0e0e0] bg-white text-[#1e1e1e]'
              }`}
            >
              <Inbox size={13} />
              {unreadMessagesCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-600 text-white text-[8px] font-bold flex items-center justify-center">
                  {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                </span>
              )}
            </button>
            <button
              type="button"
              aria-label="Historique"
              onClick={() => setActivityDrawer((p) => (p === 'historique' ? null : 'historique'))}
              className={`h-7 w-7 rounded-[2px] border inline-flex items-center justify-center cursor-pointer ${
                activityDrawer === 'historique'
                  ? 'border-[#1e1e1e] bg-[#1e1e1e] text-white'
                  : 'border-[#e0e0e0] bg-white text-[#1e1e1e]'
              }`}
            >
              <History size={13} />
            </button>
            <button
              type="button"
              aria-label="Aperçu plein écran"
              onClick={onOpenFullscreenPreview}
              className="sm:hidden h-7 w-7 rounded-[2px] border border-[#e0e0e0] bg-white inline-flex items-center justify-center text-[#1e1e1e] cursor-pointer"
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>
      </header>

      {/* Quick Status & 1-Click Share Strip — removes guesswork after publishing */}
      {selectedCv && (
        <div
          className={`shrink-0 px-3 py-1.5 border-b text-[11.5px] flex flex-wrap items-center justify-between gap-2 ${
            hasUnsavedChanges && existingForSelected
              ? 'bg-[#fffbeb] border-[#f59e0b]/35 text-[#1e1e1e]'
              : existingForSelected?.isPublic && hasActiveSubscription
                ? 'bg-[#f4f8ff] border-[#d8e4fb] text-[#1e1e1e]'
                : 'bg-[#fafafa] border-[#e0e0e0] text-[#50575e]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            {existingForSelected?.isPublic ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#050A38] whitespace-nowrap">
                <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                <span>{statusLabel}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-[#50575e] whitespace-nowrap">
                <Globe size={13} className="text-[#3858e9] shrink-0" />
                <span>{statusLabel}</span>
              </span>
            )}

            <span aria-hidden="true" className="text-[#94a3b8]">·</span>

            {hasUnsavedChanges && existingForSelected ? (
              <span className="inline-flex items-center gap-1 font-medium text-amber-800 whitespace-nowrap">
                <AlertCircle size={12} className="shrink-0" />
                <span>Modifications non publiées</span>
              </span>
            ) : existingForSelected ? (
              <span className="font-mono text-[11px] text-[#3858e9] truncate max-w-[230px] sm:max-w-[300px]">
                {shortPublishedUrl}
              </span>
            ) : (
              <span className="truncate">
                Prêt à <strong className="text-[#1e1e1e] tabular-nums">{readiness.percent}%</strong>
                {' — '}cliquez sur «&nbsp;{readiness.nextActionLabel}&nbsp;» pour avancer
              </span>
            )}

            {existingForSelected && existingForSelected.viewsCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#94a3b8] hidden sm:inline">·</span>
                <span className="text-[#50575e] tabular-nums hidden sm:inline">
                  {existingForSelected.viewsCount} vue{existingForSelected.viewsCount > 1 ? 's' : ''}
                </span>
              </>
            )}

            {!isAdmin && hasActiveSubscription && subscriptionExpiresAt && (
              <>
                <span aria-hidden="true" className="text-[#94a3b8] hidden lg:inline">·</span>
                <span className="text-[#50575e] hidden lg:inline">
                  Actif jusqu’au {formatExpiryDateFr(subscriptionExpiresAt)}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isAdmin && !hasActiveSubscription ? (
              <button
                type="button"
                onClick={onGoToCredits}
                className="h-6.5 px-2.5 rounded-[4px] bg-[#3858e9] hover:bg-[#2145e6] text-white text-[11px] font-medium cursor-pointer whitespace-nowrap"
              >
                Activer ({formatSubscriptionPriceLabel(onlinePlanPriceXof, onlinePlanDurationDays)})
              </button>
            ) : existingForSelected?.isPublic ? (
              <>
                <button
                  type="button"
                  onClick={() => onCopySlug(existingForSelected.slug)}
                  className="h-6.5 px-2.5 rounded-[4px] border border-[#dcdcde] bg-white hover:bg-[#f0f0f0] text-[#1e1e1e] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copiedSlug === existingForSelected.slug ? (
                    <Check size={11} className="text-emerald-600" />
                  ) : (
                    <Copy size={11} />
                  )}
                  <span>{copiedSlug === existingForSelected.slug ? 'Copié' : 'Copier le lien'}</span>
                </button>
                <a
                  href={`/?cv=${encodeURIComponent(existingForSelected.slug)}`}
                  className="h-6.5 px-2.5 rounded-[4px] border border-[#3858e9]/40 bg-white hover:bg-[#eef2ff] text-[#3858e9] text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <ExternalLink size={11} />
                  <span className="hidden sm:inline">Voir</span>
                </a>
                <a
                  href={shareLinks.whatsapp}
                  title="Partager sur WhatsApp"
                  className="hidden sm:inline-flex h-6.5 px-2 rounded-[4px] border border-[#dcdcde] bg-white hover:bg-[#f0f0f0] text-[#1e1e1e] text-[11px] font-medium items-center gap-1 whitespace-nowrap"
                >
                  <MessageCircle size={11} className="text-emerald-600" />
                  <span>WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={openLinkSettings}
                  className="hidden md:inline-flex h-6.5 px-2 rounded-[4px] text-[#50575e] hover:text-[#1e1e1e] hover:bg-black/5 text-[11px] font-medium items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Link2 size={11} />
                  <span>Modifier le lien</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleNextReadinessAction}
                className="h-6.5 px-2.5 rounded-[4px] bg-[#3858e9] hover:bg-[#2145e6] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Share2 size={11} />
                <span>{readiness.nextActionLabel}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ════════ 3-PANE WORDPRESS GUTENBERG WORKSPACE ════════ */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Mobile/Tablet Backdrop when a drawer overlays the canvas */}
        {(leftOpen || rightOpen) && (
          <div
            aria-hidden="true"
            onClick={() => {
              setLeftOpen(false);
              setRightOpen(false);
            }}
            className="absolute inset-0 bg-black/25 z-10 lg:hidden"
          />
        )}

        {/* ──── LEFT DRAWER : VUE LISTE & INSERTEUR (23 SECTIONS + 5 MODÈLES) ──── */}
        {leftOpen && (
          <aside
            aria-label="Plan et ajout de sections"
            className="w-[min(280px,88vw)] sm:w-[272px] shrink-0 bg-white border-r border-[#e0e0e0] flex flex-col min-h-0 overflow-hidden absolute lg:relative inset-y-0 left-0 z-20 shadow-xl lg:shadow-none"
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
                  onClick={() => setLeftTab('inserter')}
                  className={`px-3.5 h-full text-[12px] font-medium border-b-2 cursor-pointer transition-colors ${
                    leftTab === 'inserter'
                      ? 'border-[#3858e9] text-[#1e1e1e]'
                      : 'border-transparent text-[#50575e] hover:text-[#1e1e1e]'
                  }`}
                >
                  Insérer ({ALL_SECTION_TYPES.length})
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
                  <div className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wide text-[#757575]">
                    Structure ({sections.length + 3} blocs)
                  </div>

                  {/* Header / Menu */}
                  <button
                    type="button"
                    onClick={() => handleSelectBlock('__header__')}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-[2px] text-[12px] text-left cursor-pointer transition-colors ${
                      selectedBlockId === '__header__'
                        ? 'bg-[#3858e9] text-white'
                        : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
                    }`}
                  >
                    <Menu size={13} className="shrink-0" />
                    <span className="truncate font-medium">En-tête &amp; Menu flottant</span>
                  </button>

                  {/* Hero / Identity */}
                  <button
                    type="button"
                    onClick={() => handleSelectBlock('__hero__')}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-[2px] text-[12px] text-left cursor-pointer transition-colors ${
                      selectedBlockId === '__hero__'
                        ? 'bg-[#3858e9] text-white'
                        : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
                    }`}
                  >
                    <Sparkles size={13} className="shrink-0" />
                    <span className="truncate font-medium">Héro &amp; Identité</span>
                  </button>

                  <div className="border-t border-[#e0e0e0] my-1.5 pt-1.5">
                    <div className="px-2 pb-1 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-[#757575]">
                      <span>Sections ({sections.length})</span>
                      <button
                        type="button"
                        onClick={() => setLeftTab('inserter')}
                        className="text-[#3858e9] normal-case font-medium hover:underline cursor-pointer"
                      >
                        + Ajouter
                      </button>
                    </div>

                    {sections.map((sec, idx) => {
                      const isSel = selectedBlockId === sec.id;
                      const isDragOver = dragOverSectionId === sec.id && dragSectionId !== sec.id;
                      const cat = PORTFOLIO_SECTION_CATALOG[sec.type];
                      return (
                        <div
                          key={sec.id}
                          draggable
                          onDragStart={(e) => {
                            setDragSectionId(sec.id);
                            e.dataTransfer.effectAllowed = 'move';
                            try {
                              e.dataTransfer.setData('text/plain', sec.id);
                            } catch {
                              // ignore
                            }
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragSectionId && dragSectionId !== sec.id) {
                              setDragOverSectionId(sec.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverSectionId === sec.id) setDragOverSectionId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const sourceId = dragSectionId || e.dataTransfer.getData('text/plain');
                            setDragSectionId(null);
                            setDragOverSectionId(null);
                            if (sourceId && sourceId !== sec.id) {
                              commitSections(moveSectionToIndex(sections, sourceId, sec.id));
                            }
                          }}
                          onDragEnd={() => {
                            setDragSectionId(null);
                            setDragOverSectionId(null);
                          }}
                          className={`group flex items-center gap-0.5 px-1 py-1 rounded-[2px] text-[12px] transition-colors ${
                            isDragOver
                              ? 'border-t-2 border-[#3858e9]'
                              : ''
                          } ${
                            isSel
                              ? 'bg-[#3858e9] text-white'
                              : sec.enabled
                                ? 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
                                : 'text-[#757575] opacity-65 hover:bg-[#f0f0f0]'
                          }`}
                        >
                          <span
                            title="Glisser pour déplacer"
                            className="cursor-grab active:cursor-grabbing opacity-50 hover:opacity-100 shrink-0"
                          >
                            <GripVertical size={12} />
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSelectBlock(sec.id)}
                            className="flex-1 flex items-center gap-1 min-w-0 text-left py-0.5 cursor-pointer"
                          >
                            <span className="truncate font-medium">
                              {sec.title || cat?.label || sec.type}
                            </span>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              title="Monter"
                              aria-label="Monter la section"
                              onClick={() => handleMoveSection(sec.id, 'up')}
                              className="w-4.5 h-5 rounded-[2px] inline-flex items-center justify-center hover:bg-black/10 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp size={10} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === sections.length - 1}
                              title="Descendre"
                              aria-label="Descendre la section"
                              onClick={() => handleMoveSection(sec.id, 'down')}
                              className="w-4.5 h-5 rounded-[2px] inline-flex items-center justify-center hover:bg-black/10 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown size={10} />
                            </button>
                            <button
                              type="button"
                              title="Dupliquer"
                              aria-label="Dupliquer la section"
                              onClick={() => handleDuplicateSection(sec.id)}
                              className="w-4.5 h-5 rounded-[2px] inline-flex items-center justify-center hover:bg-black/10 cursor-pointer"
                            >
                              <Copy size={10} />
                            </button>
                            <button
                              type="button"
                              title={sec.enabled ? 'Masquer' : 'Afficher'}
                              aria-label={sec.enabled ? 'Masquer la section' : 'Afficher la section'}
                              onClick={() => handleToggleSection(sec.id)}
                              className="w-4.5 h-5 rounded-[2px] inline-flex items-center justify-center hover:bg-black/10 cursor-pointer"
                            >
                              {sec.enabled ? <Eye size={10} /> : <EyeOff size={10} />}
                            </button>
                            <button
                              type="button"
                              title="Supprimer"
                              aria-label="Supprimer la section"
                              onClick={() => handleDeleteSection(sec.id)}
                              className={`w-4.5 h-5 rounded-[2px] inline-flex items-center justify-center cursor-pointer ${
                                isSel ? 'hover:bg-white/20 text-white' : 'hover:bg-rose-50 text-rose-600'
                              }`}
                            >
                              <Trash2 size={10} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setLeftTab('inserter')}
                      className="w-full mt-2 py-1.5 px-2 rounded-[2px] border border-dashed border-[#3858e9]/45 text-[#3858e9] hover:bg-[#eef2ff] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>Ajouter une section</span>
                    </button>
                  </div>

                  {/* Contact Footer */}
                  <button
                    type="button"
                    onClick={() => handleSelectBlock('__contact__')}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-[2px] text-[12px] text-left cursor-pointer transition-colors ${
                      selectedBlockId === '__contact__'
                        ? 'bg-[#3858e9] text-white'
                        : 'text-[#1e1e1e] hover:bg-[#f0f0f0]'
                    }`}
                  >
                    <Mail size={13} className="shrink-0" />
                    <span className="truncate font-medium">Contact &amp; Pied de page</span>
                  </button>
                </>
              ) : (
                <div className="space-y-3 p-1">
                  {/* Search */}
                  <input
                    type="text"
                    value={sectionSearch}
                    onChange={(e) => setSectionSearch(e.target.value)}
                    placeholder="Rechercher une section..."
                    className={INSPECTOR_INPUT}
                  />

                  {/* All 23 section types */}
                  <div className="space-y-1">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#757575]">
                      Blocs &amp; Sections ({filteredSectionTypes.length})
                    </div>
                    <div className="space-y-1">
                      {filteredSectionTypes.map((type) => {
                        const meta = PORTFOLIO_SECTION_CATALOG[type];
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => handleAddSection(type)}
                            className="w-full text-left px-2.5 py-2 rounded-[2px] border border-[#e0e0e0] bg-white hover:border-[#3858e9] hover:bg-[#f4f6ff] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#1e1e1e]">
                              <span className="truncate">{meta.label}</span>
                              <Plus size={12} className="text-[#3858e9] shrink-0" />
                            </div>
                            <p className="text-[10.5px] text-[#50575e] leading-snug line-clamp-2 mt-0.5">
                              {meta.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick 5 model switcher */}
                  <div className="pt-2 border-t border-[#e0e0e0] space-y-1.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#757575]">
                      Modèles ({PORTFOLIO_TEMPLATES.length})
                    </div>
                    {PORTFOLIO_TEMPLATES.map((tpl) => {
                      const active = themeId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            onChooseTheme(tpl.id);
                            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                              setLeftOpen(false);
                            }
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-[2px] border text-[11.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'border-[#3858e9] bg-[#f4f6ff] font-semibold text-[#1e1e1e]'
                              : 'border-[#e0e0e0] bg-white hover:border-[#3858e9]/60 text-[#1e1e1e]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-[2px] border border-black/15 shrink-0"
                              style={{ backgroundColor: tpl.defaultAccent }}
                            />
                            <span className="truncate">{tpl.name}</span>
                          </span>
                          {active && <Check size={12} className="text-[#3858e9] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* ──── CENTER : REAL LIVE MODEL CANVAS (#f0f0f0) ──── */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#f0f0f0] overflow-hidden relative">
          {/* Quick Inline Edit Ribbon directly above the real model */}
          {selectedCv && data && (selectedBlockId === '__hero__' || selectedSection) && (
            <div className="shrink-0 bg-white/95 border-b border-[#e0e0e0] px-3 py-2 flex flex-wrap items-center gap-2 text-[11px] z-10">
              <span className="inline-flex items-center gap-1 font-semibold text-[#3858e9] shrink-0">
                <span>{blockLabel(selectedBlockId)}</span>
              </span>
              {selectedBlockId === '__hero__' ? (
                <>
                  <input
                    type="text"
                    value={data.headline || ''}
                    onChange={(e) => onPortfolioChange({ ...data, headline: e.target.value })}
                    placeholder="Titre principal (H1)..."
                    aria-label="Édition rapide du titre principal"
                    className="flex-1 min-w-[160px] h-7 px-2 rounded-[2px] border border-[#dcdcde] text-[11.5px] text-[#1e1e1e] focus:outline-none focus:border-[#3858e9]"
                  />
                  <input
                    type="text"
                    value={data.subheadline || ''}
                    onChange={(e) => onPortfolioChange({ ...data, subheadline: e.target.value })}
                    placeholder="Accroche..."
                    aria-label="Édition rapide de l’accroche"
                    className="hidden lg:block flex-1 min-w-[180px] h-7 px-2 rounded-[2px] border border-[#dcdcde] text-[11.5px] text-[#1e1e1e] focus:outline-none focus:border-[#3858e9]"
                  />
                  <button
                    type="button"
                    disabled={heroUploading}
                    onClick={() => heroFileRef.current?.click()}
                    className="h-7 px-2.5 rounded-[2px] border border-[#3858e9] text-[#3858e9] hover:bg-[#f4f6ff] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {heroUploading ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Upload size={11} />
                    )}
                    <span>Portrait</span>
                  </button>
                </>
              ) : selectedSection ? (
                <>
                  <input
                    type="text"
                    value={selectedSection.title}
                    onChange={(e) =>
                      commitSections(
                        updateSectionInList(sections, selectedSection.id, {
                          title: e.target.value,
                        })
                      )
                    }
                    placeholder="Titre de la section..."
                    aria-label="Édition rapide du titre de section"
                    className="flex-1 min-w-[140px] h-7 px-2 rounded-[2px] border border-[#dcdcde] text-[11.5px] text-[#1e1e1e] focus:outline-none focus:border-[#3858e9]"
                  />
                  <input
                    type="text"
                    value={selectedSection.subtitle || ''}
                    onChange={(e) =>
                      commitSections(
                        updateSectionInList(sections, selectedSection.id, {
                          subtitle: e.target.value,
                        })
                      )
                    }
                    placeholder="Sous-titre..."
                    aria-label="Édition rapide du sous-titre"
                    className="hidden lg:block flex-1 min-w-[160px] h-7 px-2 rounded-[2px] border border-[#dcdcde] text-[11.5px] text-[#1e1e1e] focus:outline-none focus:border-[#3858e9]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddTextBlockToSection(selectedSection.id)}
                    title="Ajouter un paragraphe de texte dans cette section"
                    className="h-7 px-2 rounded-[2px] border border-[#3858e9]/40 text-[#3858e9] hover:bg-[#eef2ff] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Type size={11} />
                    <span className="hidden sm:inline">+ Texte</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateSection(selectedSection.id)}
                    title="Dupliquer la section"
                    className="h-7 px-2 rounded-[2px] border border-[#dcdcde] text-[#1e1e1e] hover:bg-[#f0f0f0] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleSection(selectedSection.id)}
                    className="h-7 px-2 rounded-[2px] border border-[#dcdcde] text-[#1e1e1e] hover:bg-[#f0f0f0] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {selectedSection.enabled ? <EyeOff size={11} /> : <Eye size={11} />}
                    <span className="hidden sm:inline">
                      {selectedSection.enabled ? 'Masquer' : 'Afficher'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSection(selectedSection.id)}
                    title="Supprimer la section"
                    className="h-7 px-2 rounded-[2px] border border-rose-200 text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Trash2 size={11} />
                  </button>
                </>
              ) : null}
            </div>
          )}

          {/* Scrollable Live Model Canvas */}
          <div className="flex-1 min-h-0 overflow-auto p-2 sm:p-4 lg:p-6 flex justify-center items-start">
            {previewDoc ? (
              <div
                className={`${previewFrameClass} min-w-0 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08),0_12px_32px_rgba(0,0,0,0.08)] border border-[#dcdcde] overflow-hidden shrink-0 transition-all`}
              >
                {themeId === 'classic-a4' ? (
                  <div className="p-2.5 sm:p-4 flex flex-col items-center bg-[#EFF4FA] gap-4">
                    <div className="w-full max-w-[210mm] mx-auto">
                      <CVRenderer doc={previewDoc} />
                    </div>
                    <ClassicA4ProjectsShowcase
                      doc={previewDoc}
                      showContact={showContact}
                      editMode
                      onEditProjects={() => {
                        setSelectedBlockId('__hero__');
                        setRightTab('block');
                        setBlockEditMode('content');
                        setCoreContentTab('projects');
                        setRightOpen(true);
                      }}
                    />
                  </div>
                ) : viewport === 'desktop' ? (
                  <PortfolioRenderer
                    doc={previewDoc}
                    themeId={themeId}
                    showContact={showContact}
                    editMode
                    onSelectSection={handleSelectBlock}
                    onUploadHeroFile={(file) => void handleHeroFileUpload(file)}
                    heroUploading={heroUploading}
                    blockEditor={blockEditorBridge}
                  />
                ) : (
                  <ResponsivePreviewFrame
                    width={viewport === 'mobile' ? 390 : 780}
                    title={`Aperçu ${viewport === 'mobile' ? 'mobile' : 'tablette'} du portfolio`}
                  >
                    <PortfolioRenderer
                      doc={previewDoc}
                      themeId={themeId}
                      showContact={showContact}
                      editMode
                      onSelectSection={handleSelectBlock}
                      onUploadHeroFile={(file) => void handleHeroFileUpload(file)}
                      heroUploading={heroUploading}
                      blockEditor={blockEditorBridge}
                    />
                  </ResponsivePreviewFrame>
                )}
              </div>
            ) : (
              <div className="my-auto p-8 rounded-[2px] bg-white border border-[#e0e0e0] text-center space-y-3 max-w-sm">
                <Globe size={24} className="mx-auto text-[#3858e9]" />
                <p className="text-sm font-semibold text-[#1e1e1e]">Aucun CV sélectionné</p>
                <p className="text-xs text-[#50575e]">
                  Créez ou choisissez un CV pour personnaliser et publier votre page en ligne.
                </p>
                <button
                  type="button"
                  onClick={onOpenCreateCv}
                  className="h-8 px-3.5 rounded-[2px] bg-[#3858e9] text-white text-xs font-medium cursor-pointer"
                >
                  Créer un CV
                </button>
              </div>
            )}
          </div>

          {/* Slide-Over Activity Drawer: Stats / Messages / Historique */}
          {activityDrawer && (
            <div
              role="dialog"
              aria-label={
                activityDrawer === 'stats'
                  ? 'Statistiques'
                  : activityDrawer === 'messages'
                    ? 'Messages reçus'
                    : 'Historique'
              }
              className="absolute inset-y-0 right-0 z-30 w-full max-w-[420px] bg-white border-l border-[#e0e0e0] shadow-xl flex flex-col"
            >
              <div className="h-11 shrink-0 px-3.5 border-b border-[#e0e0e0] flex items-center justify-between bg-[#f6f7f7]">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#1e1e1e]">
                  {activityDrawer === 'stats' && <BarChart3 size={14} className="text-[#3858e9]" />}
                  {activityDrawer === 'messages' && <Inbox size={14} className="text-[#3858e9]" />}
                  {activityDrawer === 'historique' && <History size={14} className="text-[#3858e9]" />}
                  <span>
                    {activityDrawer === 'stats'
                      ? 'Statistiques du CV en ligne'
                      : activityDrawer === 'messages'
                        ? 'Messages reçus'
                        : 'Historique & restauration'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Fermer le panneau"
                  onClick={() => setActivityDrawer(null)}
                  className="h-7 w-7 rounded-[2px] hover:bg-[#e0e0e0] inline-flex items-center justify-center text-[#1e1e1e] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5">
                {!existingForSelected ? (
                  <div className="p-5 rounded-[2px] bg-[#f6f7f7] border border-[#e0e0e0] text-center space-y-2.5">
                    <p className="text-xs font-semibold text-[#1e1e1e]">
                      Publiez d’abord ce CV en ligne
                    </p>
                    <p className="text-[11px] text-[#50575e] leading-relaxed">
                      Les statistiques, messages recruteurs et révisions s’activent dès la première publication.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActivityDrawer(null);
                        setRightTab('page');
                        setPageSubTab('lien');
                        setRightOpen(true);
                      }}
                      className="h-8 px-3 rounded-[2px] bg-[#3858e9] text-white text-xs font-medium cursor-pointer"
                    >
                      Configurer le lien
                    </button>
                  </div>
                ) : activityDrawer === 'stats' ? (
                  <OnlineCvAnalyticsPanel
                    onlineCvId={existingForSelected.id}
                    fetchAnalytics={fetchAnalytics}
                  />
                ) : activityDrawer === 'messages' ? (
                  <OnlineCvMessagesPanel
                    onlineCvId={existingForSelected.id}
                    fetchMessages={fetchMessages}
                    onToggleRead={onToggleMessageRead}
                    onDelete={onDeleteMessage}
                    onUnreadCountChange={onUnreadCountChange}
                    onNotify={onNotify}
                  />
                ) : (
                  <OnlineCvHistoryPanel
                    onlineCvId={existingForSelected.id}
                    fetchRevisions={fetchRevisions}
                    onRollback={onRollbackRevision}
                    onRestored={(result) => {
                      onRevisionRestored(result);
                      setActivityDrawer(null);
                    }}
                    onNotify={onNotify}
                  />
                )}
              </div>
            </div>
          )}
        </main>

        {/* ──── RIGHT INSPECTOR : BLOC | PAGE (ALL CONTROLS INTEGRATED) ──── */}
        {rightOpen && (
          <aside
            aria-label="Réglages du CV en ligne"
            className="w-[min(340px,92vw)] sm:w-[320px] shrink-0 bg-white border-l border-[#e0e0e0] flex flex-col min-h-0 overflow-hidden absolute lg:relative inset-y-0 right-0 z-20 shadow-xl lg:shadow-none"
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
                aria-label="Fermer les réglages"
                onClick={() => setRightOpen(false)}
                className="h-7 w-7 rounded-[2px] hover:bg-[#f0f0f0] inline-flex items-center justify-center text-[#50575e] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
              {rightTab === 'block' ? (
                selectedCv && data ? (
                  <div className="divide-y divide-[#e0e0e0]">
                    {/* Selected block summary + lock info */}
                    <div className="p-3.5 space-y-2 bg-[#f6f7f7]/60">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[#1e1e1e] truncate">
                          {blockLabel(selectedBlockId)}
                        </span>
                        <span className="text-[10.5px] font-medium text-[#64748b] shrink-0">
                          Modifiable
                        </span>
                      </div>

                      {/* Sub-switch: Texte / Éléments / Blocs libres / Style */}
                      <div className="grid grid-cols-4 gap-0.5 bg-[#e0e0e0]/60 p-0.5 rounded-[4px]">
                        {(
                          [
                            { id: 'section', label: 'Texte' },
                            { id: 'content', label: 'Éléments' },
                            { id: 'blocks', label: 'Blocs' },
                            { id: 'style', label: 'Style' },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setBlockEditMode(tab.id)}
                            className={`py-1 px-1 text-[10.5px] font-medium rounded-[2px] cursor-pointer transition-colors truncate ${
                              blockEditMode === tab.id
                                ? 'bg-white text-[#1e1e1e] shadow-2xs'
                                : 'text-[#50575e] hover:text-[#1e1e1e]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Active Block Editor */}
                    <div className="p-3.5">
                      {blockEditMode === 'blocks' ? (
                        selectedSection ? (
                          <PortfolioFreeBlocksEditor
                            blocks={
                              Array.isArray(selectedSection.data?.blocks)
                                ? (selectedSection.data.blocks as PortfolioSectionBlock[])
                                : []
                            }
                            onChange={(nextBlocks) =>
                              commitSections(
                                updateSectionInList(sections, selectedSection.id, {
                                  data: { ...(selectedSection.data || {}), blocks: nextBlocks },
                                })
                              )
                            }
                            onUploadImage={onUploadImage}
                            onNotify={onNotify}
                          />
                        ) : (
                          <div className="p-3 rounded-[2px] bg-[#f6f7f7] border border-[#e0e0e0] space-y-2 text-[11.5px] text-[#50575e]">
                            <p>
                              Sélectionnez une section du portfolio pour lui ajouter des textes longs, galeries, FAQ, citations, boutons ou séparateurs.
                            </p>
                            {sections.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedBlockId(sections[0].id)}
                                className="h-7 px-2.5 rounded-[2px] bg-[#3858e9] text-white text-[11px] font-medium cursor-pointer"
                              >
                                Ouvrir « {sections[0].title || sections[0].type} »
                              </button>
                            )}
                          </div>
                        )
                      ) : blockEditMode === 'style' ? (
                        selectedSection ? (
                          <PortfolioBlockStyleEditor
                            value={selectedSection.visualStyle}
                            accentFallback={data.style?.accentColor || '#3858e9'}
                            onChange={(nextVisualStyle) =>
                              commitSections(
                                updateSectionInList(sections, selectedSection.id, {
                                  visualStyle: nextVisualStyle,
                                })
                              )
                            }
                          />
                        ) : (
                          <div className="p-3 rounded-[2px] bg-[#f6f7f7] border border-[#e0e0e0] space-y-2 text-[11.5px] text-[#50575e]">
                            <p>
                              Sélectionnez une section pour personnaliser ses tailles, alignement, couleurs, espacements et colonnes. Pour le style global, ouvrez l’onglet Page → Design.
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {sections.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedBlockId(sections[0].id)}
                                  className="h-7 px-2.5 rounded-[2px] bg-[#3858e9] text-white text-[11px] font-medium cursor-pointer"
                                >
                                  Styliser « {sections[0].title || sections[0].type} »
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setRightTab('page');
                                  setPageSubTab('design');
                                }}
                                className="h-7 px-2.5 rounded-[2px] border border-[#dcdcde] bg-white text-[#1e1e1e] text-[11px] font-medium cursor-pointer"
                              >
                                Design global
                              </button>
                            </div>
                          </div>
                        )
                      ) : blockEditMode === 'content' ? (
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-1">
                            {CORE_CONTENT_TABS.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setCoreContentTab(t.id)}
                                className={`px-2 py-1 rounded-[2px] text-[10.5px] font-medium border cursor-pointer transition-colors ${
                                  coreContentTab === t.id
                                    ? 'border-[#3858e9] bg-[#f4f6ff] text-[#3858e9]'
                                    : 'border-[#dcdcde] bg-white text-[#50575e] hover:text-[#1e1e1e]'
                                }`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>
                          <PortfolioContentEditor
                            cv={selectedCv}
                            themeId={themeId}
                            data={data}
                            onChange={onPortfolioChange}
                            onSelectTheme={onChooseTheme}
                            onUploadImage={onUploadImage}
                            onNotify={onNotify}
                            canUndo={canUndo}
                            canRedo={canRedo}
                            onUndo={onUndo}
                            onRedo={onRedo}
                            externalTab={coreContentTab}
                            embedded
                            visibleTabs={[]}
                            hideHeroStrip
                          />
                        </div>
                      ) : selectedBlockId === '__header__' ? (
                        themeId !== 'classic-a4' ? (
                          <PortfolioNavbarEditor
                            value={data.navbar}
                            sections={sections}
                            brandFallback={
                              selectedCv.personal.fullName || selectedCv.docTitle || 'Votre Nom'
                            }
                            onChange={(nextNavbar) =>
                              onPortfolioChange({ ...data, navbar: nextNavbar })
                            }
                          />
                        ) : (
                          <p className="text-[11.5px] text-[#50575e]">
                            Le menu flottant est actif sur les 4 modèles portfolio (Agence, Designer, Développeur, UI/UX).
                          </p>
                        )
                      ) : selectedBlockId === '__hero__' ? (
                        <div className="space-y-3">
                          <button
                            type="button"
                            disabled={heroUploading}
                            onClick={() => heroFileRef.current?.click()}
                            className="w-full h-8 px-3 rounded-[2px] border border-[#3858e9] text-[#3858e9] hover:bg-[#f4f6ff] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {heroUploading ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <ImageIcon size={13} />
                            )}
                            <span>Remplacer la photo du héro</span>
                          </button>

                          <div className="p-2.5 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0] space-y-2">
                            <div className="text-[11px] font-semibold text-[#1e1e1e]">
                              Identité affichée
                            </div>
                            <div>
                              <label htmlFor="online-cv-hero-fullname" className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Nom complet
                              </label>
                              <input
                                id="online-cv-hero-fullname"
                                type="text"
                                value={selectedCv.personal.fullName || ''}
                                onChange={(e) =>
                                  onCvChange((prev) => ({
                                    ...prev,
                                    personal: { ...prev.personal, fullName: e.target.value },
                                  }))
                                }
                                placeholder="ex: Aminata Diallo"
                                className={INSPECTOR_INPUT}
                              />
                            </div>
                            <div>
                              <label htmlFor="online-cv-hero-title" className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Titre / Métier
                              </label>
                              <input
                                id="online-cv-hero-title"
                                type="text"
                                value={selectedCv.personal.title || ''}
                                onChange={(e) =>
                                  onCvChange((prev) => ({
                                    ...prev,
                                    personal: { ...prev.personal, title: e.target.value },
                                  }))
                                }
                                placeholder="ex: Designer Produit Senior"
                                className={INSPECTOR_INPUT}
                              />
                            </div>
                            <div>
                              <label htmlFor="online-cv-hero-location" className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Ville / Localisation
                              </label>
                              <input
                                id="online-cv-hero-location"
                                type="text"
                                value={selectedCv.personal.location || ''}
                                onChange={(e) =>
                                  onCvChange((prev) => ({
                                    ...prev,
                                    personal: { ...prev.personal, location: e.target.value },
                                  }))
                                }
                                placeholder="ex: Cotonou, Bénin"
                                className={INSPECTOR_INPUT}
                              />
                            </div>
                            <div>
                              <label htmlFor="online-cv-hero-summary" className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Résumé du profil
                              </label>
                              <textarea
                                id="online-cv-hero-summary"
                                rows={3}
                                value={selectedCv.personal.summary || ''}
                                onChange={(e) =>
                                  onCvChange((prev) => ({
                                    ...prev,
                                    personal: { ...prev.personal, summary: e.target.value },
                                  }))
                                }
                                placeholder="Décrivez brièvement votre profil…"
                                className="w-full px-2.5 py-2 rounded-[2px] border border-[#dcdcde] bg-white text-[12px] text-[#1e1e1e] leading-relaxed focus:outline-none focus:border-[#3858e9]"
                              />
                            </div>
                          </div>

                          <PortfolioContentEditor
                            cv={selectedCv}
                            themeId={themeId}
                            data={data}
                            onChange={onPortfolioChange}
                            onSelectTheme={onChooseTheme}
                            onUploadImage={onUploadImage}
                            onNotify={onNotify}
                            canUndo={canUndo}
                            canRedo={canRedo}
                            onUndo={onUndo}
                            onRedo={onRedo}
                            externalTab="presentation"
                            embedded
                            visibleTabs={[]}
                            hideHeroStrip={themeId === 'classic-a4'}
                          />
                        </div>
                      ) : selectedBlockId === '__contact__' ? (
                        <div className="space-y-3">
                          <div>
                            <label htmlFor="online-cv-contact-email" className="block text-[11px] font-medium text-[#50575e] mb-1">
                              E-mail
                            </label>
                            <input
                              id="online-cv-contact-email"
                              type="email"
                              value={selectedCv.personal.email || ''}
                              onChange={(e) =>
                                onCvChange((prev) => ({
                                  ...prev,
                                  personal: { ...prev.personal, email: e.target.value },
                                }))
                              }
                              className={INSPECTOR_INPUT}
                            />
                          </div>
                          <div>
                            <label htmlFor="online-cv-contact-phone" className="block text-[11px] font-medium text-[#50575e] mb-1">
                              Téléphone
                            </label>
                            <input
                              id="online-cv-contact-phone"
                              type="text"
                              value={selectedCv.personal.phone || ''}
                              onChange={(e) =>
                                onCvChange((prev) => ({
                                  ...prev,
                                  personal: { ...prev.personal, phone: e.target.value },
                                }))
                              }
                              className={INSPECTOR_INPUT}
                            />
                          </div>
                          <div>
                            <label htmlFor="online-cv-contact-location" className="block text-[11px] font-medium text-[#50575e] mb-1">
                              Ville / Localisation
                            </label>
                            <input
                              id="online-cv-contact-location"
                              type="text"
                              value={selectedCv.personal.location || ''}
                              onChange={(e) =>
                                onCvChange((prev) => ({
                                  ...prev,
                                  personal: { ...prev.personal, location: e.target.value },
                                }))
                              }
                              className={INSPECTOR_INPUT}
                            />
                          </div>
                          <div className="pt-2 border-t border-[#e0e0e0] space-y-2">
                            <div className="text-[11px] font-semibold text-[#1e1e1e]">
                              Liens sociaux
                            </div>
                            {(['linkedin', 'github', 'behance', 'website'] as const).map((key) => (
                              <div key={key}>
                                <label className="block text-[10.5px] capitalize text-[#50575e] mb-0.5">
                                  {key}
                                </label>
                                <input
                                  type="url"
                                  value={data.socialLinks?.[key] || ''}
                                  onChange={(e) =>
                                    onPortfolioChange({
                                      ...data,
                                      socialLinks: {
                                        ...data.socialLinks,
                                        [key]: e.target.value,
                                      },
                                    })
                                  }
                                  placeholder="https://..."
                                  className={INSPECTOR_INPUT}
                                />
                              </div>
                            ))}
                          </div>
                          <div className="pt-2 border-t border-[#e0e0e0] space-y-2.5">
                            <div className="text-[11px] font-semibold text-[#1e1e1e]">
                              Textes du contact &amp; pied de page
                            </div>
                            <div>
                              <label className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Surtitre
                              </label>
                              <input
                                type="text"
                                value={data.footer?.eyebrow ?? ''}
                                onChange={(e) => handleUpdateFooterField({ eyebrow: e.target.value })}
                                placeholder="Contact"
                                className={INSPECTOR_INPUT}
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Titre principal
                              </label>
                              <input
                                type="text"
                                value={data.footer?.heading ?? ''}
                                onChange={(e) => handleUpdateFooterField({ heading: e.target.value })}
                                placeholder="Parlons de votre prochain projet."
                                className={INSPECTOR_INPUT}
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Texte d&apos;introduction
                              </label>
                              <textarea
                                rows={2}
                                value={data.footer?.subtitle ?? ''}
                                onChange={(e) => handleUpdateFooterField({ subtitle: e.target.value })}
                                placeholder="Une opportunité, une mission freelance ou un partenariat ? Écrivez directement."
                                className={INSPECTOR_INPUT}
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] text-[#50575e] mb-0.5">
                                Ligne de copyright / pied de page
                              </label>
                              <input
                                type="text"
                                value={data.footer?.copyrightText ?? ''}
                                onChange={(e) => handleUpdateFooterField({ copyrightText: e.target.value })}
                                placeholder={`© ${new Date().getFullYear()} ${selectedCv.personal.fullName || 'Votre nom'}`}
                                className={INSPECTOR_INPUT}
                              />
                            </div>
                            <label className="flex items-center gap-2 text-[11px] text-[#1e1e1e] pt-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={data.footer?.showForm !== false}
                                onChange={(e) => handleUpdateFooterField({ showForm: e.target.checked })}
                                className="rounded border-[#8c8f94]"
                              />
                              <span>Afficher le formulaire de contact</span>
                            </label>
                            {data.footer?.showForm !== false && (
                              <div className="space-y-2 pt-1">
                                <div>
                                  <label className="block text-[10.5px] text-[#50575e] mb-0.5">
                                    Texte du bouton d&apos;envoi
                                  </label>
                                  <input
                                    type="text"
                                    value={data.footer?.formSubmitLabel ?? ''}
                                    onChange={(e) => handleUpdateFooterField({ formSubmitLabel: e.target.value })}
                                    placeholder="Envoyer le message"
                                    className={INSPECTOR_INPUT}
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10.5px] text-[#50575e] mb-0.5">
                                    Note sous le formulaire
                                  </label>
                                  <input
                                    type="text"
                                    value={data.footer?.formSecurityNote ?? ''}
                                    onChange={(e) => handleUpdateFooterField({ formSecurityNote: e.target.value })}
                                    placeholder="Message transmis directement et en toute sécurité."
                                    className={INSPECTOR_INPUT}
                                  />
                                </div>
                                <details className="pt-1">
                                  <summary className="text-[10.5px] font-medium text-[#50575e] cursor-pointer hover:text-[#1e1e1e]">
                                    Libellés des champs du formulaire
                                  </summary>
                                  <div className="space-y-1.5 pt-2">
                                    {([
                                      ['formNamePlaceholder', 'Champ Nom', 'Votre nom complet'],
                                      ['formEmailPlaceholder', 'Champ E-mail', 'vous@entreprise.com'],
                                      ['formCompanyPlaceholder', 'Champ Entreprise', 'Entreprise (optionnel)'],
                                      ['formSubjectPlaceholder', 'Champ Objet', 'Objet du message (optionnel)'],
                                      ['formMessagePlaceholder', 'Champ Message', 'Décrivez votre besoin ou votre proposition…'],
                                    ] as const).map(([key, label, placeholder]) => (
                                      <div key={key}>
                                        <label className="block text-[10px] text-[#646970] mb-0.5">
                                          {label}
                                        </label>
                                        <input
                                          type="text"
                                          value={data.footer?.[key] ?? ''}
                                          onChange={(e) => handleUpdateFooterField({ [key]: e.target.value })}
                                          placeholder={placeholder}
                                          className={INSPECTOR_INPUT}
                                        />
                                      </div>
                                    ))}
                                  </div>
                                </details>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <PortfolioSectionsManager
                          cv={selectedCv}
                          data={data}
                          selectedSectionId={selectedSection?.id || null}
                          onSelectSection={(id) => {
                            if (id) setSelectedBlockId(id);
                          }}
                          onChangeData={onPortfolioChange}
                          onUploadImage={onUploadImage}
                          onNotify={onNotify}
                          onJumpToCoreTab={(t) => {
                            if (t === 'presentation') {
                              setSelectedBlockId('__hero__');
                              setBlockEditMode('section');
                            } else {
                              setCoreContentTab(t);
                              setBlockEditMode('content');
                            }
                          }}
                          embedded
                        />
                      )}
                    </div>

                    {/* Collapsible Advanced WordPress Export */}
                    <div className="p-3.5">
                      <button
                        type="button"
                        onClick={() => setShowAdvancedWp((p) => !p)}
                        aria-expanded={showAdvancedWp}
                        className="w-full py-1 flex items-center justify-between text-[11px] font-medium text-[#50575e] hover:text-[#1e1e1e] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Code2 size={12} />
                          <span>Outils avancés (WordPress / HTML)</span>
                        </span>
                        {showAdvancedWp ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>
                      {showAdvancedWp && (
                        <div className="pt-2.5 space-y-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(
                                `blk-${selectedBlockId}`,
                                selectedBlockMarkup,
                                `Bloc « ${blockLabel(selectedBlockId)} » copié au format HTML.`
                              )
                            }
                            className="w-full h-8 px-3 rounded-[4px] border border-[#dcdcde] bg-white hover:bg-[#f6f7f7] text-[#1e1e1e] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {copiedKey === `blk-${selectedBlockId}` ? (
                              <Check size={12} className="text-[#3858e9]" />
                            ) : (
                              <Copy size={12} />
                            )}
                            <span>
                              {copiedKey === `blk-${selectedBlockId}`
                                ? 'Copié'
                                : 'Copier ce bloc HTML'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowCodePreview((p) => !p)}
                            className="w-full py-1 flex items-center justify-between text-[11px] font-medium text-[#3858e9] cursor-pointer"
                          >
                            <span>{showCodePreview ? 'Masquer le code' : 'Voir le code'}</span>
                            {showCodePreview ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          </button>
                          {showCodePreview && (
                            <pre className="p-2.5 rounded-[4px] bg-[#1e1e1e] text-[#e0e0e0] text-[10px] leading-relaxed font-mono overflow-x-auto max-h-44">
                              {selectedBlockMarkup}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 text-xs text-[#50575e]">
                    Sélectionnez un CV pour modifier ses blocs.
                  </div>
                )
              ) : (
                /* ──── INSPECTOR : PAGE (MODÈLE, DESIGN, LIEN, EXPORT WP) ──── */
                <div className="divide-y divide-[#e0e0e0]">
                  <div className="p-2.5 bg-[#f6f7f7] grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'modele', label: 'Modèle', icon: Palette },
                        { id: 'design', label: 'Design', icon: SlidersHorizontal },
                        { id: 'lien', label: 'Lien', icon: Link2 },
                      ] as const
                    ).map((st) => {
                      const StIcon = st.icon;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setPageSubTab(st.id)}
                          className={`py-1.5 rounded-[2px] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                            pageSubTab === st.id
                              ? 'bg-white text-[#1e1e1e] border border-[#dcdcde]'
                              : 'text-[#50575e] hover:text-[#1e1e1e]'
                          }`}
                        >
                          <StIcon size={12} />
                          <span>{st.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {pageSubTab === 'modele' && (
                    <div className="p-3.5 space-y-2.5">
                      <p className="text-[11px] text-[#50575e] leading-relaxed">
                        Changer de modèle modifie uniquement le design : vos textes, images et l’ordre des sections restent identiques.
                      </p>
                      <div className="space-y-2">
                        {PORTFOLIO_TEMPLATES.map((tpl) => {
                          const active = themeId === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => onChooseTheme(tpl.id)}
                              className={`w-full text-left p-2.5 rounded-[2px] border cursor-pointer transition-colors space-y-1 ${
                                active
                                  ? 'border-[#3858e9] bg-[#f4f6ff]'
                                  : 'border-[#e0e0e0] bg-white hover:border-[#3858e9]/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#1e1e1e]">
                                  <span
                                    className="w-4 h-4 rounded-[2px] border border-black/15 shrink-0"
                                    style={{ backgroundColor: tpl.defaultAccent }}
                                  />
                                  {tpl.name}
                                </span>
                                {active && <Check size={13} className="text-[#3858e9]" />}
                              </div>
                              <div className="text-[10.5px] text-[#50575e]">{tpl.audience}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {pageSubTab === 'design' && data && (
                    <div className="p-3.5 space-y-4">
                      <PortfolioThemePanel
                        themeId={themeId}
                        style={
                          data.style || {
                            paletteId: 'cobalt',
                            colorMode: templateMeta.isDark ? 'dark' : 'light',
                            fontPairing: 'modern-sans',
                            radius: 'rounded',
                            density: 'normal',
                            gridColumns: 3,
                            projectLayout: 'grid',
                          }
                        }
                        onChangeStyle={(nextStyle) =>
                          onPortfolioChange({ ...data, style: nextStyle })
                        }
                        onApplyPreset={(nextTheme, nextStyle) => {
                          onChooseTheme(nextTheme);
                          onPortfolioChange({ ...data, themeId: nextTheme, style: nextStyle });
                        }}
                        embedded
                      />

                      <div className="pt-3 border-t border-[#e0e0e0] space-y-2">
                        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#50575e]">
                          Palette theme.json (v3)
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {themeJson.settings.color.palette.map((sw) => (
                            <div key={sw.slug} className="border border-[#e0e0e0] rounded-[2px] overflow-hidden">
                              <div className="h-6 w-full" style={{ backgroundColor: sw.color }} />
                              <div className="px-1 py-0.5 text-[9px] text-[#50575e] truncate">
                                {sw.name}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {pageSubTab === 'lien' && (
                    <div className="p-3.5 space-y-3.5">
                      {/* Simple readiness checklist so users know what's left before sharing */}
                      <div className="p-2.5 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0] space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#1e1e1e]">
                            Mise en ligne
                          </span>
                          <span className="font-mono font-semibold text-[#3858e9] tabular-nums">
                            {readiness.percent}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#e2e8f0] overflow-hidden">
                          <div
                            className="h-full bg-[#3858e9] transition-all duration-200"
                            style={{ width: `${readiness.percent}%` }}
                          />
                        </div>
                        <ul className="space-y-1 text-[10.5px]">
                          {readiness.steps.map((step) => (
                            <li
                              key={step.id}
                              className={`flex items-center gap-1.5 ${
                                step.done ? 'text-[#50575e]' : 'text-[#1e1e1e] font-medium'
                              }`}
                            >
                              {step.done ? (
                                <CheckCircle2 size={11} className="text-emerald-600 shrink-0" />
                              ) : (
                                <AlertCircle size={11} className="text-amber-600 shrink-0" />
                              )}
                              <span>{step.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="online-cv-slug-input"
                          className="block text-[11px] font-semibold text-[#1e1e1e]"
                        >
                          Votre lien personnalisé
                        </label>
                        <input
                          ref={slugInputRef}
                          id="online-cv-slug-input"
                          type="text"
                          value={slugInput}
                          onChange={(e) => onSlugInputChange(e.target.value)}
                          placeholder="ex: jean-dupont"
                          maxLength={60}
                          aria-invalid={Boolean(slugError)}
                          aria-describedby="online-cv-slug-help"
                          className={`${INSPECTOR_INPUT} font-mono ${
                            slugError ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/30' : ''
                          }`}
                        />
                        {slugError ? (
                          <p
                            id="online-cv-slug-help"
                            className="text-[10.5px] font-medium text-rose-700"
                          >
                            {slugError}
                          </p>
                        ) : (
                          <div
                            id="online-cv-slug-help"
                            className="px-2 py-1.5 rounded-[4px] bg-[#f6f7f7] border border-[#e0e0e0] text-[10px] font-mono text-[#50575e] truncate"
                          >
                            {liveUrl}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2 text-[11.5px]">
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isPublic}
                            onChange={(e) => onIsPublicChange(e.target.checked)}
                            className="mt-0.5 accent-[#3858e9]"
                          />
                          <span>Accessible publiquement</span>
                        </label>
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showContact}
                            onChange={(e) => onShowContactChange(e.target.checked)}
                            className="mt-0.5 accent-[#3858e9]"
                          />
                          <span>Afficher e-mail et téléphone</span>
                        </label>
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowPdfDownload}
                            onChange={(e) => onAllowPdfDownloadChange(e.target.checked)}
                            className="mt-0.5 accent-[#3858e9]"
                          />
                          <span>Autoriser l’export PDF A4</span>
                        </label>
                      </div>

                      <div className="p-2.5 rounded-[2px] bg-[#f6f7f7] border border-[#e0e0e0] space-y-1 text-[11px]">
                        <div className="font-semibold text-[#1e1e1e] inline-flex items-center gap-1.5">
                          <Users size={12} className="text-[#3858e9]" />
                          <span>
                            Annuaire Talents :{' '}
                            {existingForSelected?.isPublic && existingForSelected?.isOpenToWork
                              ? 'Visible'
                              : 'Masqué'}
                          </span>
                        </div>
                        <div className="flex gap-3 pl-4">
                          <button
                            type="button"
                            onClick={onGoToSettings}
                            className="text-[#3858e9] hover:underline cursor-pointer"
                          >
                            Paramètres
                          </button>
                          <button
                            type="button"
                            onClick={onGoToTalents}
                            className="text-[#50575e] hover:text-[#1e1e1e] cursor-pointer"
                          >
                            Voir l’annuaire
                          </button>
                        </div>
                      </div>

                      {data && (
                        <PortfolioFaviconPicker
                          value={data.favicon}
                          siteTitle={
                            selectedCv?.personal.fullName
                              ? `${selectedCv.personal.fullName} — Portfolio`
                              : selectedCv?.docTitle || 'CV en ligne'
                          }
                          onChange={(nextFavicon) =>
                            onPortfolioChange({ ...data, favicon: nextFavicon })
                          }
                          onUploadImage={onUploadImage}
                          onNotify={onNotify}
                        />
                      )}

                      {existingForSelected && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!hasActiveSubscription}
                            onClick={() => onCopySlug(existingForSelected.slug)}
                            className="flex-1 h-8 px-2 rounded-[2px] border border-[#dcdcde] bg-white hover:bg-[#f6f7f7] disabled:opacity-50 text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            {copiedSlug === existingForSelected.slug ? (
                              <Check size={12} className="text-[#3858e9]" />
                            ) : (
                              <Copy size={12} />
                            )}
                            <span>{copiedSlug === existingForSelected.slug ? 'Copié' : 'Copier'}</span>
                          </button>
                          {hasActiveSubscription && (
                            <a
                              href={`/?cv=${encodeURIComponent(existingForSelected.slug)}`}
                              className="flex-1 h-8 px-2 rounded-[2px] border border-[#3858e9] text-[#3858e9] hover:bg-[#f4f6ff] text-[11px] font-medium inline-flex items-center justify-center gap-1"
                            >
                              <ExternalLink size={12} />
                              <span>Ouvrir</span>
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={deletingId === existingForSelected.id}
                            onClick={() => onDeleteOnlineCv(existingForSelected)}
                            aria-label="Retirer ce CV en ligne"
                            className="h-8 w-8 rounded-[2px] border border-red-200 bg-white hover:bg-red-50 text-red-600 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === existingForSelected.id ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Trash2 size={12} />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Collapsible WordPress Export Footer */}
                  <div className="p-3.5 bg-[#f6f7f7]">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedWp((p) => !p)}
                      aria-expanded={showAdvancedWp}
                      className="w-full py-0.5 flex items-center justify-between text-[11px] font-medium text-[#50575e] hover:text-[#1e1e1e] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Code2 size={12} />
                        <span>Outils avancés (WordPress / HTML)</span>
                      </span>
                      {showAdvancedWp ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                    {showAdvancedWp && (
                      <div className="pt-2.5 space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(
                              'full-wp',
                              fullMarkup,
                              'Page complète copiée au format HTML WordPress.'
                            )
                          }
                          className="w-full h-8 px-3 rounded-[4px] bg-[#3858e9] hover:bg-[#2145e6] text-white text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {copiedKey === 'full-wp' ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedKey === 'full-wp' ? 'Copié' : 'Copier HTML complet'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadThemeJson}
                          className="w-full h-8 px-3 rounded-[4px] border border-[#dcdcde] bg-white hover:bg-[#f0f0f0] text-[#1e1e1e] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Download size={12} className="text-[#3858e9]" />
                          <span>Télécharger theme.json</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
